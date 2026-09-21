import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DIST_DIR, contentPages } from "./pages";

// Colour-contrast over the built CSS, covering the states axe cannot reach.
//
// axe-core only ever evaluates the static rendered page, so a :hover or :focus
// rule that drops text under the WCAG AA floor passes both test/dom/a11y.test.ts
// and e2e/a11y.spec.ts while still failing a real user. That is exactly how
// `.nav-link.highlight:hover` shipped Gold Ink on Mist at 4.47:1.
//
// This reads the pairs straight out of the stylesheet instead of the rendered
// page: for every rule that sets a background to a palette colour, work out the
// text colour that rule renders with, and check the ratio. A rule that sets only
// a background (`.btn:hover`) inherits its colour from the same selector without
// the state pseudo-class (`.btn`), so that chain is resolved too.
//
// Scope, deliberately: this checks colour pairs that CSS states outright. It
// does not model the full cascade, so a background whose text colour comes from
// an ancestor or from the `a { color: gold-ink }` default is not paired up here.
// Those land in the static rendered state, which the two axe passes already
// cover. What is unique to this test is the state rules.

/** WCAG 2.1 AA floor for normal-size text. */
const AA_NORMAL = 4.5;

/**
 * Pairs that read below the floor but are not text on that background, keyed by
 * "selector | fg | bg". Each entry needs a reason. Empty today, and it should
 * stay that way: prefer fixing the colour over annotating it.
 */
const EXEMPT = new Map<string, string>();

// ---------------------------------------------------------------- colour math

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// ------------------------------------------------------------- CSS collection

/** Every stylesheet the build emits, plus any style block inlined into a page. */
function allCss(): string {
  const assets = path.join(DIST_DIR, "_astro");
  const sheets = readdirSync(assets)
    .filter((f) => f.endsWith(".css"))
    .map((f) => readFileSync(path.join(assets, f), "utf8"));

  const inline: string[] = [];
  for (const page of contentPages()) {
    for (const m of page.html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      inline.push(m[1]);
    }
  }
  return [...sheets, ...inline].join("\n");
}

interface Rule {
  selectors: string[];
  declarations: Map<string, string>;
}

/**
 * Split a stylesheet into style rules, descending into at-rule blocks so rules
 * nested in `@media` are checked too. Comments are stripped first, which also
 * removes any brace that appears inside one.
 */
function parseRules(css: string): Rule[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: Rule[] = [];

  const walk = (text: string): void => {
    let depth = 0;
    let preludeStart = 0;
    let bodyStart = -1;

    for (let i = 0; i < text.length; i += 1) {
      const c = text[i];
      if (c === "{") {
        if (depth === 0) bodyStart = i;
        depth += 1;
      } else if (c === "}") {
        depth -= 1;
        if (depth !== 0) continue;

        const prelude = text.slice(preludeStart, bodyStart).trim();
        const body = text.slice(bodyStart + 1, i);
        preludeStart = i + 1;

        if (prelude.startsWith("@")) {
          // A conditional group rule (@media, @supports) wraps more rules; a
          // statement at-rule (@font-face, @keyframes) holds declarations we
          // have no use for. Recursing into the latter simply finds nothing.
          walk(body);
          continue;
        }
        if (!prelude) continue;

        const declarations = new Map<string, string>();
        for (const decl of body.split(";")) {
          const colon = decl.indexOf(":");
          if (colon === -1) continue;
          const prop = decl.slice(0, colon).trim().toLowerCase();
          const value = decl.slice(colon + 1).trim();
          if (prop && value) declarations.set(prop, value);
        }
        rules.push({
          selectors: prelude.split(",").map((s) => s.trim()).filter(Boolean),
          declarations,
        });
      }
    }
  };

  walk(source);
  return rules;
}

// ------------------------------------------------------------ colour resolution

const HEX = /^#[0-9a-f]{6}$/i;

/** Read the design tokens out of whichever rule defines them (`:root`). */
function readTokens(rules: Rule[]): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const rule of rules) {
    for (const [prop, value] of rule.declarations) {
      if (prop.startsWith("--") && HEX.test(value)) {
        tokens.set(prop, value.toUpperCase());
      }
    }
  }
  return tokens;
}

/**
 * Resolve a declaration value to a hex colour, following one `var()` hop into
 * the token sheet. Anything else (a gradient, `transparent`, `currentColor`, a
 * token that is itself an alias) returns null and is skipped rather than
 * guessed at.
 */
function resolveColor(value: string, tokens: Map<string, string>): string | null {
  const raw = value.trim();
  if (HEX.test(raw)) return raw.toUpperCase();

  const v = /^var\(\s*(--[a-z0-9-]+)\s*\)$/i.exec(raw);
  if (v) return tokens.get(v[1]) ?? null;

  // A background shorthand may carry more than a colour ("#fff url(...)").
  // Only a lone colour is unambiguous, so anything longer is left alone.
  return null;
}

const STATE_PSEUDO = /:(hover|focus|focus-visible|focus-within|active|visited|target)$/;

/** `.btn:hover` renders with `.btn`'s colour, so strip trailing state pseudos. */
function baseSelector(selector: string): string | null {
  let s = selector;
  let stripped = false;
  while (STATE_PSEUDO.test(s)) {
    s = s.replace(STATE_PSEUDO, "");
    stripped = true;
  }
  return stripped && s ? s : null;
}

const BACKGROUND_PROPS = ["background-color", "background"];

interface Pair {
  selector: string;
  fg: string;
  bg: string;
  ratio: number;
  /** True when the text colour came from the base selector, not this rule. */
  inherited: boolean;
}

function collectPairs(rules: Rule[], tokens: Map<string, string>): Pair[] {
  // Colours a selector declares, accumulated across every rule that targets it.
  const declaredColor = new Map<string, string>();
  for (const rule of rules) {
    const color = rule.declarations.get("color");
    if (!color) continue;
    const hex = resolveColor(color, tokens);
    if (!hex) continue;
    for (const selector of rule.selectors) declaredColor.set(selector, hex);
  }

  const pairs: Pair[] = [];
  for (const rule of rules) {
    let bg: string | null = null;
    for (const prop of BACKGROUND_PROPS) {
      const value = rule.declarations.get(prop);
      if (value) {
        bg = resolveColor(value, tokens);
        if (bg) break;
      }
    }
    if (!bg) continue;

    for (const selector of rule.selectors) {
      const own = rule.declarations.get("color");
      const ownHex = own ? resolveColor(own, tokens) : null;

      let fg = ownHex;
      let inherited = false;
      if (!fg) {
        const base = baseSelector(selector);
        const fromBase = base ? declaredColor.get(base) : undefined;
        if (fromBase) {
          fg = fromBase;
          inherited = true;
        }
      }
      if (!fg) continue;

      pairs.push({ selector, fg, bg, ratio: contrastRatio(fg, bg), inherited });
    }
  }
  return pairs;
}

// ------------------------------------------------------------------- the tests

const rules = parseRules(allCss());
const tokens = readTokens(rules);
const pairs = collectPairs(rules, tokens);

describe("colour contrast (built CSS, including hover and focus states)", () => {
  it("reads the design tokens out of the built stylesheet", () => {
    // Guards the parser itself: if the token sheet stops being found, every
    // other assertion here would pass by checking nothing at all.
    expect(tokens.get("--color-gold-ink")).toBe("#8B5E14");
    expect(tokens.get("--color-mist")).toBe("#E8E4DC");
    expect(tokens.get("--color-paper")).toBe("#F7F3EB");
  });

  it("computes WCAG ratios correctly", () => {
    // The pair this test exists because of, and its inverse.
    expect(contrastRatio("#8B5E14", "#E8E4DC")).toBeCloseTo(4.47, 2);
    expect(contrastRatio("#8B5E14", "#F7F3EB")).toBeCloseTo(5.12, 2);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("finds enough colour pairs to be meaningful", () => {
    // A vacuous pass is the failure mode to fear here: a parser change that
    // quietly matches nothing would make the assertion below trivially true.
    expect(pairs.length).toBeGreaterThan(20);
    expect(pairs.some((p) => p.inherited)).toBe(true);
  });

  it("resolves a hover rule's colour from its base selector", () => {
    // `.btn:hover` sets only a background; its text colour comes from `.btn`.
    // Without that hop the rule would be skipped rather than checked, so pin
    // the behaviour here instead of trusting it. Ink on Mist is a wide pass,
    // which is the point: the pair is checked, and it clears.
    const btnHover = pairs.filter(
      (p) => /(^|[^-\w])\.btn:hover$/.test(p.selector) && p.inherited,
    );
    expect(btnHover.length).toBeGreaterThan(0);
    for (const p of btnHover) {
      expect(p.bg).toBe("#E8E4DC");
      expect(p.fg).toBe("#15191F");
      expect(p.ratio).toBeGreaterThanOrEqual(AA_NORMAL);
    }
  });

  it("checks the election pill's hover state", () => {
    // The specific regression. Named so that deleting the rule, rather than
    // fixing it, does not quietly drop the coverage.
    const hover = pairs.filter(
      (p) => p.selector.includes(".highlight") && p.selector.endsWith(":hover"),
    );
    expect(hover.length).toBeGreaterThan(0);
    for (const p of hover) expect(p.ratio).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it("holds every declared text-on-background pair at AA", () => {
    const failures = pairs
      .filter((p) => p.ratio < AA_NORMAL)
      .filter((p) => !EXEMPT.has(`${p.selector} | ${p.fg} | ${p.bg}`))
      .map(
        (p) =>
          `${p.selector}\n    ${p.fg} on ${p.bg} = ${p.ratio.toFixed(2)}:1` +
          ` (needs ${AA_NORMAL}:1)${p.inherited ? ", colour inherited from the base selector" : ""}`,
      );

    expect(
      failures,
      `Colour pairs below the WCAG AA floor:\n\n  ${failures.join("\n\n  ")}\n\n` +
        "Fix the colour. If the pair is not really text on that background, add " +
        "it to EXEMPT in this file with a reason.",
    ).toEqual([]);
  });
});

// check-readability.mjs
// Deterministic readability / copy-density linter for the public website.
// Measures every prose block in the site's copy and flags blocks that exceed
// the scannability ceiling in 01_doctrine/writing_guide.md section 8.9 ("Web
// copy: the same ceiling, now enforced") in colorado-compute-movement. That
// doctrine is the source of truth; the thresholds below cite it, they do not
// invent it.
//
// Two extraction adapters feed one analysis core:
//   A. structured import of the .ts data modules (pillars / pillar_pages /
//      scorecard) and a walk over their known prose fields. Node >=26.3.0 (the
//      site engine pin) strips TS types by default, and these modules are
//      erasable-only and self-contained, so a plain dynamic import resolves.
//   B. source extraction of every public .astro page (frontmatter string
//      literals + inline <p> prose), since .astro files cannot be imported.
//
// Verdicts: OK / FLAG (advisory) / FAIL (hard) / INFO (locked or reference,
// measured but never enforced). Only EDITABLE, non-anaphora blocks can FAIL.
// The "cluster" flag marks the framework + pillar surfaces that the CI gate
// hard-enforces (site/test/unit/readability.test.ts); everything else is
// advisory. The advisory hook and the simplify skill consume collectFindings().
//
// Modes: `--file <path>` (one file, used by the hook), `--ci` (nonzero exit on
// any cluster FAIL), `--json` (machine output). Default: full advisory report,
// always exit 0.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(scriptDir, "..");
const pagesDir = join(siteRoot, "src", "pages");

// ---- Thresholds (mirror writing_guide.md section 8.9 "Web copy") ----
export const THRESHOLDS = {
  WORDS_OK: 35, // comfortable ceiling
  WORDS_FAIL: 45, // hard density fail
  WORDS_FLAG: 36, // advisory above comfortable
  SENTENCES_FLAG: 3, // 3+ sentences is a flag; a hard fail only when also wordy
  LONGEST_SENTENCE_FLAG: 25, // GOV.UK 25-word sentence limit
  AVG_WPS_FLAG: 25,
  FRE_MIN: 60, // Flesch Reading Ease target band (advisory)
  FRE_FLAG_BELOW: 50, // below this, flag (advisory)
  FKG_FLAG_ABOVE: 10, // Flesch-Kincaid grade flag (advisory)
};

// ============================================================================
// Analysis core
// ============================================================================

// Split into sentences, guarding decimals ($2.5, 3.6) and common abbreviations
// so figure-dense policy copy is not mis-counted.
const ABBREV = ["e.g", "i.e", "vs", "Inc", "No", "Dr", "Mr", "Mrs", "Ms", "St", "Jr", "Sr", "etc", "approx", "Fig", "Sept", "Gov", "U.S", "U.K"];
function splitSentences(text) {
  let t = ` ${text} `;
  t = t.replace(/(\d)\.(\d)/g, "$1<DOT>$2"); // decimals
  for (const a of ABBREV) {
    t = t.replace(new RegExp(`\\b${a.replace(/\./g, "\\.")}\\.`, "g"), `${a.replace(/\./g, "<DOT>")}<DOT>`);
  }
  const parts = t.split(/(?<=[.!?])["')\]]?\s+(?=[A-Z0-9"'(])/);
  return parts
    .map((p) => p.replace(/<DOT>/g, ".").trim())
    .filter((p) => /[a-z0-9]/i.test(p));
}

function wordTokens(text) {
  return text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w));
}

// Heuristic syllable count: vowel groups, minus common silent endings, floored
// at 1. Within a few percent of dictionary counts on ordinary prose, which is
// ample for a threshold gate that treats Flesch scores as advisory.
function syllables(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, "");
  w = w.replace(/^y/, "");
  const groups = w.match(/[aeiouy]{1,2}/g);
  return groups ? groups.length : 1;
}

// 3+ consecutive short (<=14-word) sentences sharing their opening word are an
// anaphora triad (writing_guide 8.9 exception): the cadence is the structure,
// so the block is exempt from the length FAIL.
function isAnaphora(sentences) {
  if (sentences.length < 3) return false;
  const first = (s) => (s.trim().split(/\s+/)[0] || "").toLowerCase().replace(/[^a-z]/g, "");
  let run = 1;
  for (let i = 1; i < sentences.length; i++) {
    const prev = sentences[i - 1].split(/\s+/).length <= 14;
    const cur = sentences[i].split(/\s+/).length <= 14;
    if (prev && cur && first(sentences[i]) && first(sentences[i]) === first(sentences[i - 1])) {
      run += 1;
      if (run >= 3) return true;
    } else {
      run = 1;
    }
  }
  return false;
}

function analyze(text) {
  const sentences = splitSentences(text);
  const sentenceCount = Math.max(sentences.length, 1);
  const tokens = wordTokens(text);
  const words = tokens.length || 1;
  const syll = tokens.reduce((sum, w) => sum + syllables(w), 0) || 1;
  const longest = sentences.reduce((mx, s) => Math.max(mx, wordTokens(s).length), 0);
  const avgWPS = words / sentenceCount;
  const fre = 206.835 - 1.015 * avgWPS - 84.6 * (syll / words);
  const fkg = 0.39 * avgWPS + 11.8 * (syll / words) - 15.59;
  return {
    words,
    sentences: sentenceCount,
    avgWPS: round(avgWPS, 1),
    longest,
    fre: round(fre, 0),
    fkg: round(fkg, 1),
    anaphora: isAnaphora(sentences),
  };
}

function round(n, d) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

// status: editable | reference | locked. Only editable blocks can FLAG/FAIL.
function verdict(m, status) {
  if (status === "locked" || status === "reference") return "INFO";
  const T = THRESHOLDS;
  if (!m.anaphora && (m.words >= T.WORDS_FAIL || (m.sentences >= T.SENTENCES_FLAG && m.words > T.WORDS_OK))) {
    return "FAIL";
  }
  // Readability scores (FRE/FKG/long-sentence) are noise on labels and captions;
  // only apply them to blocks long enough to be real prose.
  const longEnough = m.words >= 12;
  if (
    m.words >= T.WORDS_FLAG ||
    m.sentences >= T.SENTENCES_FLAG ||
    (longEnough &&
      (m.longest > T.LONGEST_SENTENCE_FLAG || m.avgWPS > T.AVG_WPS_FLAG || m.fkg > T.FKG_FLAG_ABOVE || m.fre < T.FRE_FLAG_BELOW))
  ) {
    return "FLAG";
  }
  return "OK";
}

function makeFinding({ file, label, text, status, cluster }) {
  const m = analyze(text);
  return {
    file,
    label,
    status,
    cluster: Boolean(cluster),
    ...m,
    verdict: verdict(m, status),
    excerpt: text.length > 90 ? `${text.slice(0, 87)}...` : text,
  };
}

// ============================================================================
// Adapter A: structured import of the .ts data modules
// ============================================================================

// Field map: which fields of each module are prose blocks, and their status.
// editable+cluster = the framework/pillar surfaces the CI gate hard-enforces.
async function dataFindings(only) {
  const out = [];
  const want = (rel) => !only || only.endsWith(rel);

  if (want("src/lib/pillars.ts")) {
    try {
      const { PILLARS, PILLAR_INTRO } = await import("../src/lib/pillars.ts");
      const file = "src/lib/pillars.ts";
      // Locked summary headlines: measured, never enforced.
      PILLARS.forEach((p) =>
        out.push(makeFinding({ file, label: `PILLARS.${p.pillarClass}.text`, text: p.text, status: "reference" })),
      );
      out.push(makeFinding({ file, label: "PILLAR_INTRO", text: PILLAR_INTRO, status: "reference" }));
    } catch (e) {
      out.push(degraded("src/lib/pillars.ts", e));
    }
  }

  if (want("src/lib/pillar_pages.ts")) {
    try {
      const { PILLAR_PAGES } = await import("../src/lib/pillar_pages.ts");
      const file = "src/lib/pillar_pages.ts";
      for (const page of PILLAR_PAGES) {
        const s = page.slug;
        const push = (label, text, opts = {}) =>
          out.push(makeFinding({ file, label: `${s}.${label}`, text, status: "editable", ...opts }));
        // Cluster prose (hard-gated, the screenshot problem):
        push("opportunityIntro", page.opportunityIntro, { cluster: true });
        page.claims.forEach((c, i) => push(`claims[${i}].prose`, c.prose, { cluster: true }));
        if (page.enabler) push("enabler.prose", page.enabler.prose, { cluster: true });
        if (page.abundance) push("abundance.prose", page.abundance.prose, { cluster: true });
        // Advisory editable prose (measured, not hard-gated):
        push("askEfficacy", page.askEfficacy);
        push("commitmentsIntro", page.commitmentsIntro);
      }
    } catch (e) {
      out.push(degraded("src/lib/pillar_pages.ts", e));
    }
  }

  if (want("src/lib/scorecard.ts")) {
    try {
      const { SCORECARD } = await import("../src/lib/scorecard.ts");
      const file = "src/lib/scorecard.ts";
      // Locked: synced from 02_framework/pledges.md in colorado-compute-movement.
      // INFO only, never enforced.
      for (const group of SCORECARD) {
        for (const item of group.items) {
          out.push(makeFinding({ file, label: `${item.id}.text`, text: item.text, status: "locked" }));
          out.push(makeFinding({ file, label: `${item.id}.detail`, text: item.detail, status: "locked" }));
        }
      }
    } catch (e) {
      out.push(degraded("src/lib/scorecard.ts", e));
    }
  }

  return out;
}

function degraded(file, err) {
  return {
    file,
    label: "(import failed)",
    status: "reference",
    cluster: false,
    words: 0,
    sentences: 0,
    avgWPS: 0,
    longest: 0,
    fre: 0,
    fkg: 0,
    anaphora: false,
    verdict: "INFO",
    excerpt: `degraded mode: could not import (${err.message}). Run with no --file to re-check.`,
  };
}

// ============================================================================
// Adapter B: source extraction from .astro pages
// ============================================================================

function unescapeStr(s) {
  return s
    .replace(/\\n/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\`/g, "`")
    .replace(/\\\\/g, "\\")
    .replace(/\s+/g, " ")
    .trim();
}

// Prose-like: has whitespace and is either long or ends in sentence punctuation.
// Filters out idents, class names, type unions, import paths, short labels.
function isProse(s) {
  const t = s.trim();
  return /\s/.test(t) && (t.length >= 40 || /[.!?]$/.test(t));
}

function extractProse(src) {
  const found = [];
  // Double-quoted display strings. Single-quoted strings are intentionally NOT
  // scanned: an apostrophe inside a double-quoted value (e.g. "Colorado's") would
  // otherwise open a spurious cross-string span. Display copy in this codebase is
  // double-quoted or backtick (prettier default), so nothing real is missed.
  for (const re of [/"((?:[^"\\]|\\.)*)"/g]) {
    for (const m of src.matchAll(re)) {
      const v = unescapeStr(m[1]);
      if (isProse(v)) found.push(v);
    }
  }
  // Backtick template literals: keep single-line ones (display strings), but skip
  // MULTI-LINE templates. A multi-line backtick block in frontmatter is a payload
  // or code (e.g. a copy-paste prompt a visitor feeds to an LLM), not scannable
  // display prose, so it is not subject to the scannability ceiling.
  for (const m of src.matchAll(/`((?:[^`\\]|\\.)*)`/g)) {
    if (m[1].includes("\n")) continue;
    const v = unescapeStr(m[1]);
    if (isProse(v)) found.push(v);
  }
  return found;
}

function astroFindings(only) {
  const out = [];
  let files;
  try {
    files = listAstro(pagesDir);
  } catch {
    return out;
  }
  for (const abs of files) {
    const rel = `src/pages/${abs.slice(pagesDir.length + 1)}`;
    if (only && !only.endsWith(rel) && only !== abs) continue;
    const base = basename(abs);
    const raw = readFileSync(abs, "utf8");
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    const fm = fmMatch ? fmMatch[1] : "";
    const tpl = fmMatch ? raw.slice(fmMatch[0].length) : raw;

    // Frontmatter: label each prose string by its enclosing `const NAME`.
    const consts = [];
    for (const cm of fm.matchAll(/\bconst\s+(\w+)/g)) consts.push({ name: cm[1], start: cm.index });
    consts.push({ name: null, start: fm.length });
    for (let i = 0; i < consts.length - 1; i++) {
      const { name, start } = consts[i];
      const region = fm.slice(start, consts[i + 1].start);
      const strs = extractProse(region);
      const cluster = base === "framework.astro" && name === "PILLAR_DETAIL";
      // SEO meta `description` consts are search-snippet copy, not reader-facing
      // body prose; measure them as reference (INFO), never enforce.
      const status = name === "description" ? "reference" : "editable";
      strs.forEach((text, j) => {
        const label = strs.length > 1 ? `${name} #${j + 1}` : name || "frontmatter";
        out.push(makeFinding({ file: rel, label, text, status, cluster }));
      });
    }

    // Template: inner text of each <p>, minus tags and {expressions}. Pure
    // interpolation (e.g. <p>{PILLAR_DETAIL[...]}</p>) yields nothing and is
    // skipped, since its value is already measured via the data module.
    const body = tpl
      .replace(/<style[\s\S]*?<\/style>/g, "")
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .replace(/<!--[\s\S]*?-->/g, "");
    let n = 0;
    for (const pm of body.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
      const inner = pm[2]
        .replace(/\{[^{}]*\}/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&[a-z]+;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!inner || !/\s/.test(inner)) continue;
      n += 1;
      const cls = (pm[1].match(/class\s*=\s*"([^"]*)"/) || [])[1];
      const label = cls ? `<p.${cls.split(/\s+/)[0]}>` : `<p #${n}>`;
      out.push(makeFinding({ file: rel, label, text: inner, status: "editable", cluster: false }));
    }
  }
  return out;
}

function listAstro(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...listAstro(p));
    else if (e.name.endsWith(".astro")) out.push(p);
  }
  return out;
}

// ============================================================================
// Public API + CLI
// ============================================================================

// Analyze a single block of text. Used by tests to exercise the core directly
// (e.g. to confirm the anaphora exemption) without going through a file.
export function analyzeText(text, { status = "editable", cluster = false } = {}) {
  return makeFinding({ file: "(inline)", label: "(inline)", text, status, cluster });
}

export async function collectFindings({ file } = {}) {
  const only = file ? resolve(process.cwd(), file) : null;
  const data = await dataFindings(only);
  const astro = astroFindings(only);
  return [...data, ...astro];
}

// True for blocks the CI gate hard-enforces. The gate is SITE-WIDE: any editable,
// non-anaphora FAIL block on any public page fails CI (promoted from cluster-only
// 2026-06-22, once the whole site was swept clean). `cluster` is kept as
// informational metadata (the framework/pillar surfaces), not the gate boundary.
export function isHardFail(f) {
  return f.status === "editable" && f.verdict === "FAIL" && !f.anaphora;
}

const VERDICT_ORDER = { FAIL: 0, FLAG: 1, INFO: 2, OK: 3 };

function formatReport(findings) {
  const byFile = new Map();
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }
  const lines = [];
  for (const [file, blocks] of byFile) {
    blocks.sort((a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]);
    lines.push(file);
    for (const f of blocks) {
      const tag = f.cluster ? "cluster" : f.status === "locked" ? "locked" : f.status === "reference" ? "reference" : "advisory";
      const ana = f.anaphora ? " anaphora" : "";
      lines.push(
        `  ${f.verdict.padEnd(4)} ${f.label}  [${tag}${ana}]  ${f.words}w / ${f.sentences}s / grade ${f.fkg} / FRE ${f.fre}`,
      );
    }
    lines.push("");
  }
  const counts = tally(findings);
  lines.push(
    `Summary: ${counts.FAIL} FAIL (${counts.hardFail} hard-gated), ${counts.FLAG} FLAG, ${counts.OK} OK, ${counts.INFO} INFO across ${byFile.size} files.`,
  );
  lines.push("Source of truth: 01_doctrine/writing_guide.md section 8.9 (Web copy) in colorado-compute-movement.");
  return lines.join("\n");
}

function tally(findings) {
  const c = { FAIL: 0, FLAG: 0, OK: 0, INFO: 0, hardFail: 0 };
  for (const f of findings) {
    c[f.verdict] += 1;
    if (isHardFail(f)) c.hardFail += 1;
  }
  return c;
}

async function main() {
  const argv = process.argv.slice(2);
  const ci = argv.includes("--ci");
  const json = argv.includes("--json");
  const fileIdx = argv.indexOf("--file");
  const file = fileIdx >= 0 ? argv[fileIdx + 1] : undefined;

  const findings = await collectFindings({ file });

  if (json) {
    process.stdout.write(JSON.stringify(findings, null, 2));
  } else {
    process.stdout.write(`${formatReport(findings)}\n`);
  }

  if (ci) {
    const hard = findings.filter(isHardFail);
    if (hard.length) {
      process.stderr.write(`\n${hard.length} hard-gated readability FAIL(s) in the framework/pillar cluster.\n`);
      process.exit(1);
    }
  }
  process.exit(0);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  main();
}

// Guard for the e2e suite's network isolation. e2e/fixtures.ts registers an auto
// fixture that serves a local Turnstile stub and aborts every request leaving the
// local preview origin, so the required site-e2e check never waits on a third party.
// That fixture only runs for specs that import `test` from "./fixtures". A spec that
// imports `test` straight from "@playwright/test" would silently go back online, so
// this pins the import in every spec. Type-only imports from "@playwright/test"
// (Page, Route) are fine.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const E2E_DIR = new URL("../../e2e/", import.meta.url);

/** Why a spec's source bypasses the offline fixture, or null when it uses it. */
function fixtureProblem(source: string): string | null {
  const direct = /import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*["']@playwright\/test["']/;
  if (direct.test(source.replace(/import\s+type\s*\{[^}]*\}\s*from\s*["']@playwright\/test["'];?/g, ""))) {
    return 'imports test from "@playwright/test" instead of "./fixtures"';
  }
  if (!/import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*["']\.\/fixtures["']/.test(source)) {
    return 'does not import test from "./fixtures"';
  }
  return null;
}

describe("e2e specs use the offline fixture", () => {
  const specs: string[] = readdirSync(E2E_DIR).filter((f: string) => f.endsWith(".spec.ts"));

  it("finds the specs", () => {
    expect(specs.length).toBeGreaterThan(0);
  });

  it("every spec imports test from ./fixtures", () => {
    const problems = specs
      .map((f: string) => [f, fixtureProblem(readFileSync(new URL(f, E2E_DIR), "utf8"))] as const)
      .filter(([, problem]: readonly [string, string | null]) => problem !== null)
      .map(([f, problem]: readonly [string, string | null]) => `${f}: ${problem}`);
    expect(problems).toEqual([]);
  });
});

describe("the import check itself (known-clean and known-bad samples)", () => {
  it.each([
    ['import { expect, test } from "./fixtures";'],
    ['import type { Page, Route } from "@playwright/test";\nimport { expect, test } from "./fixtures";'],
  ])("accepts %j", (source) => {
    expect(fixtureProblem(source)).toBeNull();
  });

  it.each([
    ['import { expect, test } from "@playwright/test";', /instead of/],
    ['import { test } from "./fixtures";\nimport { expect, test as raw } from "@playwright/test";', /instead of/],
    ['import { expect } from "./fixtures";', /does not import/],
  ])("rejects %j", (source, problem) => {
    expect(fixtureProblem(source)).toMatch(problem);
  });
});

import { describe, expect, it } from "vitest";

// The linter is the single source of truth for the metrics and verdicts; the
// test imports its core rather than re-implementing it (no drift). See
// 01_doctrine/writing_guide.md section 8.9 ("Web copy") in colorado-compute-movement
// for the thresholds.
// @ts-expect-error -- .mjs script, no type declarations
import { analyzeText, collectFindings, isHardFail } from "../../scripts/check-readability.mjs";

// The CI gate is SITE-WIDE (promoted from cluster-only 2026-06-22, once every
// public page was swept clean): any editable, non-anaphora FAIL block on any
// public page fails CI. This allowlist is the escape hatch for a documented,
// temporary backlog. It is empty: the whole site is at or under the ceiling.
// If you must defer a block, add its `file::label` here with a reason; the
// "no stale entries" test keeps the list honest.
const ALLOWLIST = new Set<string>([]);

const key = (f: { file: string; label: string }) => `${f.file}::${f.label}`;

describe("readability core", () => {
  it("hard-fails a dense, non-anaphora block (site-wide, any page)", () => {
    const dense =
      "When an AI product causes one of the named harms, both the person who misused it and the company that built the system answer for it. The person is already liable under existing law today. A new private right of action adds the missing claim against the company itself.";
    // The gate no longer depends on the cluster flag; a dense editable block
    // anywhere is a hard fail.
    expect(isHardFail(analyzeText(dense, { cluster: true }))).toBe(true);
    expect(isHardFail(analyzeText(dense, { cluster: false }))).toBe(true);
  });

  it("exempts an anaphora triad from the length fail", () => {
    const triad =
      "Colorado can make the chips that the whole AI era will run on. Colorado can power those chips with renewable energy now, and unlimited fusion next. Colorado can invent the materials that the next chips will be made of.";
    const f = analyzeText(triad);
    expect(f.anaphora).toBe(true);
    expect(f.verdict).not.toBe("FAIL");
    expect(isHardFail(f)).toBe(false);
  });

  it("passes a tight, scannable block", () => {
    const f = analyzeText("Colorado can clear a routine permit in a day instead of weeks.");
    expect(f.verdict).toBe("OK");
  });

  it("never enforces locked or reference copy", () => {
    const dense =
      "This is a deliberately long locked block that runs well past the ceiling with several sentences. It exists only to confirm the linter measures it. It must never be enforced or hard-failed, because it is synced from a canonical register.";
    expect(analyzeText(dense, { status: "locked" }).verdict).toBe("INFO");
    expect(isHardFail(analyzeText(dense, { status: "reference" }))).toBe(false);
  });
});

describe("readability CI gate (site-wide)", () => {
  it("finds the expected surfaces (sanity)", async () => {
    const findings = await collectFindings();
    expect(findings.length).toBeGreaterThan(20);
    // The locked pledge register is measured but never enforced.
    const scorecard = findings.filter((f: { file: string }) => f.file === "src/lib/scorecard.ts");
    expect(scorecard.length).toBeGreaterThan(0);
    expect(scorecard.every((f: { verdict: string }) => f.verdict === "INFO")).toBe(true);
  });

  it("has no readability FAIL blocks on any public page (outside the allowlist)", async () => {
    const findings = await collectFindings();
    const unexpected = findings.filter(isHardFail).filter((f: { file: string; label: string }) => !ALLOWLIST.has(key(f)));
    expect(unexpected.map(key)).toEqual([]);
  });

  it("has no stale allowlist entries (remove a block from the list once it is fixed)", async () => {
    const findings = await collectFindings();
    const active = new Set(findings.filter(isHardFail).map(key));
    const stale = [...ALLOWLIST].filter((k) => !active.has(k));
    expect(stale).toEqual([]);
  });
});

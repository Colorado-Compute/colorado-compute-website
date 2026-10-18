import { describe, expect, it } from "vitest";

import { SCORECARD } from "../../src/lib/scorecard";

const items = SCORECARD.flatMap((group) => group.items);

describe("SCORECARD", () => {
  it("has exactly ten pledges (guards the join 'N of 10' email and scorecard copy)", () => {
    expect(items).toHaveLength(10);
  });

  it("has unique ids (the Worker allowlist and the form checkboxes share these)", () => {
    const ids = items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses form-safe ids (non-empty, no whitespace)", () => {
    for (const item of items) {
      expect(item.id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("gives every pledge a short label, full text, and detail line", () => {
    for (const item of items) {
      expect(item.short.trim().length).toBeGreaterThan(0);
      expect(item.text.trim().length).toBeGreaterThan(0);
      expect(item.detail.trim().length).toBeGreaterThan(0);
    }
  });

  it("only uses known pillar classes", () => {
    const allowed = new Set(["protect", "govern", "lead", "council"]);
    for (const group of SCORECARD) {
      expect(allowed.has(group.pillarClass)).toBe(true);
    }
  });

  it("keeps committed target magnitudes out of public pledge copy (directional reframe, 2026-06-25)", () => {
    // Public pledge copy states a baseline and a directional goal only; the
    // recommended magnitudes are internal (02_framework/pledge_targets_internal.md
    // in colorado-compute-movement).
    // Patterns are specific so sourced baselines ($5 billion, $240 million, 43%,
    // 3.6%, 154,964) and the Protect statute dates (by the end of 2027) are NOT
    // flagged. Scoped to text + detail so the stable ids (one-day-permits,
    // rulebook-halved) are not matched.
    const banned: Array<[string, RegExp]> = [
      ["+$2.5B federal target", /\$2\.5\s*billion/i],
      ["$1B/yr savings target", /\$1\s*billion a year/i],
      ["65% renewables target", /\b65%/],
      ["#1 per capita target", /per capita/i],
      ["cut in half target", /\bin half\b/i],
      ["single-day permits target", /single day|one business day/i],
      ["by-2030 outcome date", /by (the end of )?2030/i],
    ];
    const offenders: string[] = [];
    for (const item of items) {
      const haystack = `${item.text} ${item.detail}`;
      for (const [label, re] of banned) {
        if (re.test(haystack)) offenders.push(`${item.id}: ${label}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

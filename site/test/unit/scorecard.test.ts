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
});

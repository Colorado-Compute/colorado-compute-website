import { describe, expect, it } from "vitest";
import { COMPANIES, LADDER, RANKED, SCORES, aiForAll, total } from "../../src/lib/ai_scorecard";

// Guards the committed copy of the open scorecard data (src/data/ai_scorecard.json,
// synced from colorado-compute-ai-scorecard by scripts/sync-scorecard.mjs). The
// same rules run in that repo's own checker; they run here too so a hand edit or a
// bad sync cannot reach the page.
const SCORE_KEYS = ["open", "private", "shared_power"] as const;
const SENTENCES = ["mission", "open_why", "private_why", "shared_power_why"] as const;

describe("AI scorecard data", () => {
  it("has unique companies", () => {
    expect(COMPANIES.length).toBeGreaterThan(0);
    expect(new Set(COMPANIES.map((c) => c.id)).size).toBe(COMPANIES.length);
  });

  it("keeps every score a whole number inside a band of its key", () => {
    for (const c of COMPANIES) {
      for (const key of SCORE_KEYS) {
        const n = c[key];
        expect(Number.isInteger(n) && n >= 0 && n <= 100, `${c.id} ${key}`).toBe(true);
        expect(SCORES[key].bands.some(([low, high]) => n >= low && n <= high), `${c.id} ${key} ${n} is between bands`).toBe(true);
      }
    }
  });

  it("gives every score at least one named source with an https link", () => {
    for (const c of COMPANIES) {
      for (const key of SCORE_KEYS) {
        expect(c.sources[key].length, `${c.id} ${key}`).toBeGreaterThan(0);
        for (const s of c.sources[key]) {
          expect(s.publisher && s.title, `${c.id} ${key} source`).toBeTruthy();
          expect(s.url, `${c.id} ${key} source`).toMatch(/^https:\/\/\S+$/);
        }
      }
    }
  });

  it("keeps every sentence short, finished and free of dashes", () => {
    for (const c of COMPANIES) {
      for (const key of SENTENCES) {
        const text = c[key];
        expect(text.trim().split(/\s+/).length, `${c.id} ${key} word count`).toBeLessThanOrEqual(35);
        expect(text, `${c.id} ${key}`).toMatch(/\.$/);
        expect(text, `${c.id} ${key}`).not.toMatch(/[‒-―]|\s-\s/);
      }
    }
  });

  it("derives AI for all and the total the same way as the open repo", () => {
    for (const c of RANKED) {
      expect(c.ai_for_all).toBe(Math.floor((c.open + c.private) / 2 + 0.5));
      expect(c.total).toBe(c.shared_power + c.ai_for_all);
      expect(aiForAll(c)).toBe(c.ai_for_all);
      expect(total(c)).toBe(c.total);
    }
  });

  it("ranks by total, highest first, with ties sharing a rank", () => {
    for (let i = 1; i < RANKED.length; i++) {
      expect(RANKED[i - 1].total).toBeGreaterThanOrEqual(RANKED[i].total);
      if (RANKED[i - 1].total === RANKED[i].total) expect(RANKED[i].rank).toBe(RANKED[i - 1].rank);
    }
    expect(RANKED[0].rank).toBe(1);
  });

  it("puts every company on exactly one rung of the Who decides ladder", () => {
    const onLadder = LADDER.flatMap((rung) => rung.companies.map((c) => c.id));
    expect(onLadder.slice().sort()).toEqual(COMPANIES.map((c) => c.id).sort());
    expect(LADDER[0].level).toBe(SCORES.shared_power.bands.length);
  });
});

import { describe, expect, it } from "vitest";
import { AT_GOAL, COMPANIES, IN_YOURS, KINDS, POWER_RANKED, RANKED, SCORES, TICKS, TIES, decides, total } from "../../src/lib/ai_scorecard";

// Guards the committed copy of the open scorecard data (src/data/ai_scorecard.json,
// synced from colorado-compute-ai-scorecard by scripts/sync-scorecard.mjs). The
// same rules run in that repo's own checker; they run here too so a hand edit or a
// bad sync cannot reach the page.
const SCORE_KEYS = ["open", "private", "votes", "serves"] as const;
const SENTENCES = ["mission", "open_why", "private_why", "votes_why", "serves_why"] as const;
const SHAPES = ["circle", "square", "triangle", "diamond"];

const sentenceOk = (who: string, text: string) => {
  expect(text.trim().split(/\s+/).length, `${who} word count`).toBeLessThanOrEqual(35);
  expect(text, who).toMatch(/\.$/);
  expect(text, who).not.toMatch(/[‒-―]|\s-\s/);
};

describe("AI scorecard data", () => {
  it("has unique companies, each of a known kind with a shape", () => {
    expect(COMPANIES.length).toBeGreaterThan(0);
    expect(new Set(COMPANIES.map((c) => c.id)).size).toBe(COMPANIES.length);
    for (const k of Object.values(KINDS)) expect(SHAPES).toContain(k.shape);
    for (const c of COMPANIES) expect(KINDS[c.kind], `${c.id} kind`).toBeTruthy();
  });

  it("keeps every score a whole number inside a band of its key; only Votes may be unknown", () => {
    for (const c of COMPANIES) {
      for (const key of SCORE_KEYS) {
        const n = c[key];
        if (n === null && key === "votes") continue;
        const max = Math.max(...SCORES[key].bands.map((b) => b[1]));
        expect(Number.isInteger(n) && n! >= 0 && n! <= max, `${c.id} ${key}`).toBe(true);
        expect(SCORES[key].bands.some(([low, high]) => n! >= low && n! <= high), `${c.id} ${key} ${n} is between bands`).toBe(true);
      }
    }
  });

  it("gives every score, and every tick that is not blank, a named source with an https link", () => {
    for (const c of COMPANIES) {
      const keys = [...SCORE_KEYS, ...TICKS.filter((t) => c[t] !== null)];
      for (const key of keys) {
        const list = c.sources[key] ?? [];
        expect(list.length, `${c.id} ${key}`).toBeGreaterThan(0);
        for (const s of list) {
          expect(s.publisher && s.title, `${c.id} ${key} source`).toBeTruthy();
          expect(s.url, `${c.id} ${key} source`).toMatch(/^https:\/\/\S+$/);
        }
      }
      for (const t of TICKS) expect([null, "yes", "partly", "no"], `${c.id} ${t}`).toContain(c[t]);
    }
  });

  it("keeps every sentence short, finished and free of dashes", () => {
    for (const c of COMPANIES) for (const key of SENTENCES) sentenceOk(`${c.id} ${key}`, c[key]);
    for (const t of TIES) sentenceOk(`tie ${t.id}`, t.tie);
  });

  it("ties every tie to a scored company", () => {
    for (const t of TIES) expect(t.company, t.id).toBeTruthy();
  });

  it("ranks the freedom formula by Open plus Private, highest first, with ties sharing a rank", () => {
    for (const c of RANKED) expect(c.total).toBe(total(c));
    for (let i = 1; i < RANKED.length; i++) {
      expect(RANKED[i - 1].total).toBeGreaterThanOrEqual(RANKED[i].total);
      if (RANKED[i - 1].total === RANKED[i].total) expect(RANKED[i].rank).toBe(RANKED[i - 1].rank);
    }
    expect(RANKED[0].rank).toBe(1);
  });

  it("ranks Who decides on Votes plus Serves, never adding the freedom formula, with unknowns last and unranked", () => {
    expect(POWER_RANKED.length).toBe(COMPANIES.length);
    const known = POWER_RANKED.filter((c) => c.decides !== null);
    const unknown = POWER_RANKED.filter((c) => c.decides === null);
    expect(POWER_RANKED.slice(known.length)).toEqual(unknown);
    for (const c of POWER_RANKED) expect(c.decides).toBe(decides(c));
    for (const c of known) expect(c.decides).toBe(c.votes! + c.serves);
    for (const c of unknown) expect(c.rank).toBeNull();
    for (let i = 1; i < known.length; i++) expect(known[i - 1].decides!).toBeGreaterThanOrEqual(known[i].decides!);
    expect(known[0].rank).toBe(1);
  });

  it("counts Yours and the goal from the scores", () => {
    expect(IN_YOURS).toBe(COMPANIES.filter((c) => c.open >= 50 && c.private >= 50).length);
    expect(AT_GOAL).toBeLessThanOrEqual(IN_YOURS);
  });
});

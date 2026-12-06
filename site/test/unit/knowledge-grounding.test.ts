import { describe, expect, it } from "vitest";
import { KNOWLEDGE, SYSTEM_PROMPT } from "../../worker/lib/knowledge";
import { COMPANIES, KINDS, SCORECARD_REPO, SCORES, type ScoreKey } from "../../src/lib/ai_scorecard";

// Guards the assistant's grounding (worker/lib/knowledge.ts) against drift from
// the site. The assistant answers only from KNOWLEDGE, so a stale line there is a
// wrong answer to every visitor who asks. The facts checked here are derived from
// their owners, so a scorecard sync that changes them fails until KNOWLEDGE moves too.

const top = (k: ScoreKey) => Math.max(...SCORES[k].bands.map((b) => b[1]));
const topBandLow = (k: ScoreKey) => SCORES[k].bands[SCORES[k].bands.length - 1][0];

describe("assistant grounding: the general election is in the past", () => {
  it("states no future-tense or in-progress election line", () => {
    for (const stale of [/is asking the candidates/, /being collected now/, /starts on a clean slate/, /where the candidates stand at/]) {
      expect(KNOWLEDGE).not.toMatch(stale);
    }
  });

  it("says voters decided it and the scorecard stays published at /election/", () => {
    expect(KNOWLEDGE).toContain("Voters decided the general election on November 3, 2026");
    expect(KNOWLEDGE).toContain("the scorecard stays published at /election/ as the record");
  });
});

describe("assistant grounding: the AI Power Scorecard mirrors its data", () => {
  it("names the company count and every kind", () => {
    expect(KNOWLEDGE).toContain(`rates ${COMPANIES.length} AI companies`);
    for (const k of Object.values(KINDS)) expect(KNOWLEDGE).toContain(k.label.toLowerCase());
  });

  it("states each score's range and the two totals, which are never added together", () => {
    expect(KNOWLEDGE).toContain(`Open (0 to ${top("open")})`);
    expect(KNOWLEDGE).toContain(`Private (0 to ${top("private")})`);
    expect(KNOWLEDGE).toContain(`Votes (0 to ${top("votes")})`);
    expect(KNOWLEDGE).toContain(`Serves (0 to ${top("serves")})`);
    expect(KNOWLEDGE).toContain(`The freedom formula, out of ${top("open") + top("private")}, is Open plus Private`);
    expect(KNOWLEDGE).toContain(`Who decides, out of ${top("votes") + top("serves")}, is Votes plus Serves`);
    expect(KNOWLEDGE).toContain("the two are never added together");
  });

  it("explains the \"?\" while any company's votes are unknown", () => {
    if (COMPANIES.some((c) => c.votes === null)) expect(KNOWLEDGE).toContain('Votes and Who decides show "?"');
  });

  it("states the goal at the top band of Open and Private", () => {
    expect(KNOWLEDGE).toContain(`Open ${topBandLow("open")} or more and Private ${topBandLow("private")} or more`);
  });

  it("names the open repository where a change is proposed", () => {
    const repo = SCORECARD_REPO.split("/").pop()!;
    expect(KNOWLEDGE).toContain(`public ${repo} repository on GitHub`);
  });
});

describe("assistant grounding: every page path it names is one it may use", () => {
  const allowed = (SYSTEM_PROMPT.match(/never invent another: ([^.]+)\./)?.[1] ?? "").split(/,\s*/);

  it("finds the closed list of paths in the system prompt", () => {
    expect(allowed).toContain("/contact/");
    expect(allowed).toContain("/ai-for-all/");
  });

  it("allows each path that appears in KNOWLEDGE", () => {
    const named = new Set(KNOWLEDGE.match(/(?<![\w.])\/[a-z][a-z-]*\//g) ?? []);
    expect(named.size).toBeGreaterThan(0);
    for (const p of named) expect(allowed, p).toContain(p);
  });

  it("keeps the whole prompt free of em dashes", () => {
    expect(SYSTEM_PROMPT).not.toMatch(/—/);
  });
});

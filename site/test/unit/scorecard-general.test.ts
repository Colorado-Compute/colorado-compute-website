import { describe, expect, it } from "vitest";

import { SCORECARD } from "../../src/lib/scorecard";
import { CANDIDATES } from "../../src/lib/scorecard_results";
import {
  GENERAL_RACES,
  GENERAL_RECOMMENDATIONS,
  GENERAL_RESULTS,
  longDate,
  raceKey,
  raceResults,
  resultFor,
} from "../../src/lib/scorecard_results_general";

// The general-election transition date: no entry may be published from the
// primary-era dataset without a fresh verification on or after this day.
const TRANSITION = "2026-09-20";
const pledgeIds = SCORECARD.flatMap((g) => g.items.map((it) => it.id));

describe("GENERAL_RACES (the certified November 3, 2026 field)", () => {
  it("carries the eleven races: three statewide plus the eight U.S. House districts", () => {
    expect(GENERAL_RACES).toHaveLength(11);
    const statewide = GENERAL_RACES.filter((r) => r.office !== "U.S. House").map((r) => r.office);
    expect(statewide).toEqual(["Governor", "Attorney General", "U.S. Senate"]);
    const districts = GENERAL_RACES.filter((r) => r.office === "U.S. House").map((r) => r.district);
    expect(districts).toEqual(["CD1", "CD2", "CD3", "CD4", "CD5", "CD6", "CD7", "CD8"]);
  });

  it("lists both major-party nominees in every race, Democratic first, and no second nominee of either party (evenhandedness)", () => {
    for (const race of GENERAL_RACES) {
      expect(race.nominees.length).toBeGreaterThanOrEqual(2);
      expect(race.nominees[0].party).toBe("Democratic");
      expect(race.nominees[1].party).toBe("Republican");
      // Any additional candidate is one Paul added by name, never a second
      // Democrat or Republican.
      for (const extra of race.nominees.slice(2)) {
        expect(["Democratic", "Republican"]).not.toContain(extra.party);
      }
    }
  });

  it("carries the one named addition: Bob Chew (Forward) in the U.S. Senate race (Paul, 2026-09-20)", () => {
    const extras = GENERAL_RACES.flatMap((r) => r.nominees.slice(2).map((n) => ({ race: r.label, ...n })));
    expect(extras).toEqual([{ race: "U.S. Senate", name: "Bob Chew", party: "Forward" }]);
  });

  it("sets district only on U.S. House races and keeps race keys unique", () => {
    for (const race of GENERAL_RACES) {
      if (race.office === "U.S. House") expect(race.district).toMatch(/^CD[1-8]$/);
      else expect(race.district).toBeUndefined();
    }
    const keys = GENERAL_RACES.map(raceKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("names every nominee once and carries a running mate only for Governor", () => {
    const names = GENERAL_RACES.flatMap((r) => r.nominees.map((n) => n.name));
    expect(new Set(names).size).toBe(names.length);
    for (const race of GENERAL_RACES) {
      for (const n of race.nominees) {
        if (race.office === "Governor") expect(n.runningMate?.trim().length).toBeGreaterThan(0);
        else expect(n.runningMate).toBeUndefined();
      }
    }
  });
});

describe("GENERAL_RESULTS (verified positions, added race by race)", () => {
  it("only scores a nominee who is on the certified ballot", () => {
    for (const c of GENERAL_RESULTS) {
      const race = GENERAL_RACES.find(
        (r) => r.office === c.office && (r.district ? r.district === c.district : !c.district),
      );
      expect(race, `${c.name}: no certified race for ${c.office} ${c.district ?? ""}`).toBeTruthy();
      expect(race!.nominees.some((n) => n.name === c.name && n.party === c.party)).toBe(true);
    }
  });

  it("carries every pledge, a fresh verification date, a response state, and a note on every Yes* and No", () => {
    for (const c of GENERAL_RESULTS) {
      expect(Object.keys(c.pledges).sort()).toEqual([...pledgeIds].sort());
      expect(c.verifiedAt, `${c.name}: verifiedAt`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(c.verifiedAt! >= TRANSITION, `${c.name}: verified before the transition`).toBe(true);
      expect(c.directResponse, `${c.name}: directResponse`).toBeTruthy();
      for (const [id, p] of Object.entries(c.pledges)) {
        if (p.status === "yes_qualified" || p.status === "no") {
          expect(p.note?.trim().length, `${c.name} ${id}: note required`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("marks a candidate as a direct response only when the campaign's response was received", () => {
    for (const c of GENERAL_RESULTS) {
      if (c.responseType === "direct") expect(c.directResponse?.state).toBe("received");
      else expect(c.directResponse?.state).not.toBe("received");
    }
  });

  it("never publishes a primary-era entry as a general-election result (clean slate)", () => {
    // Every candidate starts the general with no carried-over position. A
    // fresh verification may legitimately land on the same statuses as the
    // primary read (an all-Unknown House nominee, say), so scores are not
    // compared. What a copied entry cannot avoid carrying is the primary
    // record's provenance: the same object, or the same `basis` line written
    // before the primary. Both are refused; verifiedAt >= TRANSITION above
    // is the third guard.
    for (const c of GENERAL_RESULTS) {
      expect(CANDIDATES.includes(c), `${c.name}: same object as the primary record`).toBe(false);
      const primary = CANDIDATES.find(
        (p) => p.name === c.name && p.office === c.office && (p.district ?? "") === (c.district ?? ""),
      );
      if (primary) {
        expect(c.basis, `${c.name}: basis copied from the primary record`).not.toBe(primary.basis);
      }
    }
  });

  it("renders a race matrix only when every listed candidate is verified", () => {
    for (const race of GENERAL_RACES) {
      const both = race.nominees.every((n) => resultFor(race, n));
      expect(raceResults(race) !== null).toBe(both);
    }
  });
});

describe("GENERAL_RECOMMENDATIONS (direct responders only)", () => {
  it("recommends only a nominee whose campaign responded directly", () => {
    for (const r of GENERAL_RECOMMENDATIONS) {
      const c = GENERAL_RESULTS.find((x) => x.name === r.name && x.office === r.office);
      expect(c, `${r.name}: recommended but not in GENERAL_RESULTS`).toBeTruthy();
      expect(c!.responseType).toBe("direct");
      expect(r.reason.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("longDate", () => {
  it("formats an ISO date without shifting the day", () => {
    expect(longDate("2026-09-20")).toBe("September 20, 2026");
    expect(longDate("2026-11-03")).toBe("November 3, 2026");
  });
});

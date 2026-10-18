// Candidate results layer for the November 3, 2026 GENERAL ELECTION scorecard
// at /election/ (Website #18, 2026-09-20). The ten pledges live in scorecard.ts
// (synced from 02_framework/pledges.md in colorado-compute-movement); the types
// come from
// scorecard_results.ts, which is now the frozen June 30 primary record.
//
// How the page reads this file:
//   - GENERAL_RACES is the certified field: eleven races, each with its
//     Democratic and Republican nominees plus any additional candidate Paul
//     added by name (2026-09-20: Bob Chew, U.S. Senate, on the Forward Party
//     line, the independent candidate gaining traction in that race), and the
//     other ballot-qualified candidates named for the record. Roster source of
//     truth is the Colorado Secretary of State's official general-election
//     candidate list (coloradosos.gov/pubs/elections/vote/generalCandidates.html,
//     ballot certified 2026-09-04). Every candidate listed in a race gets the
//     identical ask and is scored on the same bar; the other minor-party and
//     unaffiliated candidates are listed, not scored (the 2026-06-28 rule, with
//     Paul's named exception); write-in candidates are not listed.
//   - GENERAL_RESULTS holds a scored ten-pledge card per listed candidate,
//     added race by race as positions are verified. A race renders its
//     comparison matrix only when EVERY listed candidate has an entry here
//     (raceResults returns null otherwise), so the page never shows one
//     candidate in a race scored and another blank. Until then the race shows
//     its candidates and a "responses coming soon" state.
//   - Clean slate (Paul, 2026-09-20): every candidate starts the general with
//     no carried-over position. Nothing from the primary dataset, including a
//     campaign's direct response before the primary, is copied here; a cell is
//     filled only from a fresh response or a fresh read of the record.
//   - GENERAL_RECOMMENDATIONS is empty until Paul records the decision. The rule
//     (Paul, 2026-09-20): recommend only a nominee who sent a direct, authorized
//     response and took the most pledges in the race; a race with no direct
//     responder carries no recommendation.
//
// Scoring rubric and sourcing order, in colorado-compute-movement:
// 00_project_system/reference/scorecard_deep_research_task_plan.md
// (strict, never infer; Yes / Yes* / No / Unknown; the office-lane test folds to
// Unknown; the same bar for both parties). No entry is added here from the
// primary-era dataset without a fresh verification (`verifiedAt` on or after
// 2026-09-20), which the unit test enforces.

import type {
  Candidate,
  DirectResponse,
  DirectResponseState,
  Office,
  Party,
  Recommendation,
} from "./scorecard_results";

export interface Nominee {
  name: string;
  party: Party;
  /** Governor only: the lieutenant governor running mate on the same ticket. */
  runningMate?: string;
}

export interface GeneralRace {
  office: Office;
  /** U.S. House only: "CD1" to "CD8". Undefined for statewide offices. */
  district?: string;
  /** Display heading, e.g. "Governor" or "U.S. House, District 8". */
  label: string;
  /**
   * The candidates asked and scored in this race: the Democratic nominee first,
   * the Republican nominee second, then any additional candidate Paul added by
   * name. Every race carries at least the two major-party nominees.
   */
  nominees: Nominee[];
  /** Other ballot-qualified candidates, "Name (Party)", named for the record and not scored. */
  alsoOnBallot: string[];
}

export const GENERAL_RACES: GeneralRace[] = [
  {
    office: "Governor",
    label: "Governor",
    nominees: [
      { name: "Phil Weiser", party: "Democratic", runningMate: "Lesley Dahlkemper" },
      { name: "Victor Marx", party: "Republican", runningMate: "George Washington Markert" },
    ],
    alsoOnBallot: [
      "Eric Mulder (Libertarian)",
      "Stephen T. Hamilton (American Constitution)",
      "Jeff Peckman (Unity)",
      "Erik Underwood (Approval Voting)",
      "Greg Lopez (Unaffiliated)",
    ],
  },
  {
    office: "Attorney General",
    label: "Attorney General",
    nominees: [
      { name: "Jena Griswold", party: "Democratic" },
      { name: "Michael J. Allen", party: "Republican" },
    ],
    alsoOnBallot: [],
  },
  {
    office: "U.S. Senate",
    label: "U.S. Senate",
    nominees: [
      { name: "John Hickenlooper", party: "Democratic" },
      { name: "Mark Baisley", party: "Republican" },
      // Added at Paul's call 2026-09-20: the independent candidate in the race,
      // on the Forward Party ballot line (self-funded, statewide TV since August).
      { name: "Bob Chew", party: "Forward" },
    ],
    alsoOnBallot: [
      "Christopher Baum (Approval Voting)",
      "Blake Huber (Libertarian)",
      "Adam Withrow (Unity)",
    ],
  },
  {
    office: "U.S. House",
    district: "CD1",
    label: "U.S. House, District 1",
    nominees: [
      { name: "Melat Kiros", party: "Democratic" },
      { name: "Christy Peterson", party: "Republican" },
    ],
    alsoOnBallot: ["Critter Milton (Unity)", "Chad Humphrey (Libertarian)", "Shimon Blau (Unaffiliated)"],
  },
  {
    office: "U.S. House",
    district: "CD2",
    label: "U.S. House, District 2",
    nominees: [
      { name: "Joe Neguse", party: "Democratic" },
      { name: "Kelley Anne Dennison", party: "Republican" },
    ],
    alsoOnBallot: ["Gaylon Kent (Libertarian)"],
  },
  {
    office: "U.S. House",
    district: "CD3",
    label: "U.S. House, District 3",
    nominees: [
      { name: "Dwayne L. Romero", party: "Democratic" },
      { name: "Jeff Hurd", party: "Republican" },
    ],
    alsoOnBallot: ["Cory Robertson (Libertarian)", "Clifton Brown (Unaffiliated)"],
  },
  {
    office: "U.S. House",
    district: "CD4",
    label: "U.S. House, District 4",
    nominees: [
      { name: "Eileen Laubacher", party: "Democratic" },
      { name: "Lauren Boebert", party: "Republican" },
    ],
    alsoOnBallot: ["Douglas Mangeris (Libertarian)"],
  },
  {
    office: "U.S. House",
    district: "CD5",
    label: "U.S. House, District 5",
    nominees: [
      { name: "Jessica Killin", party: "Democratic" },
      { name: "Jeff Crank", party: "Republican" },
    ],
    alsoOnBallot: ["Christopher Mitchell (American Constitution)", 'Mark "Marky Jr" Elworth (Libertarian)'],
  },
  {
    office: "U.S. House",
    district: "CD6",
    label: "U.S. House, District 6",
    nominees: [
      { name: "Jason Crow", party: "Democratic" },
      { name: "Jason Clark", party: "Republican" },
    ],
    alsoOnBallot: ["Patty McMahon (Libertarian)", "Meredith Ryan (Unity)", "Samir Ezzeldin Witta (Unaffiliated)"],
  },
  {
    office: "U.S. House",
    district: "CD7",
    label: "U.S. House, District 7",
    nominees: [
      { name: "Brittany Pettersen", party: "Democratic" },
      { name: "Tim Bennett", party: "Republican" },
    ],
    alsoOnBallot: [
      "Susan Hall (Unity)",
      "Lawrence Kyle Clark (American Constitution)",
      'Dan "Kilo" Sallis (Libertarian)',
      "Joe Krzeczkowski (Unaffiliated)",
    ],
  },
  {
    office: "U.S. House",
    district: "CD8",
    label: "U.S. House, District 8",
    nominees: [
      { name: "Manny Rutinel", party: "Democratic" },
      { name: "Gabe Evans", party: "Republican" },
    ],
    alsoOnBallot: ["Dave Wood (Libertarian)"],
  },
];

// Scored ten-pledge cards for the general election, added race by race as each
// candidate's positions are verified (Deliverables #26 statewide, #27 House).
// Empty at launch (2026-09-20): no candidate has responded for the general yet,
// and every candidate starts on a clean slate.
export const GENERAL_RESULTS: Candidate[] = [];

// Filled only by Paul's written decision after the direct-response deadline
// (Website #19). Empty means the page shows the "recommendations publish once
// responses are in" note instead of a recommendation band.
export const GENERAL_RECOMMENDATIONS: Recommendation[] = [];

/**
 * The one shared response sentence per state, identical for every candidate
 * and both parties, so provenance wording can never favor a nominee.
 */
export const RESPONSE_SENTENCE: Record<DirectResponseState, (r: DirectResponse) => string> = {
  requested: (r) =>
    `Colorado Compute sent the ten pledges to the campaign on ${longDate(r.requestedOn)} and is awaiting a response. Positions are scored from the public record until one arrives.`,
  received: (r) =>
    `The campaign sent its positions to Colorado Compute on ${longDate(r.resolvedOn ?? r.requestedOn)} and authorized their publication.`,
  declined: (r) =>
    `Colorado Compute sent the ten pledges to the campaign on ${longDate(r.requestedOn)}. The campaign declined to respond on ${longDate(r.resolvedOn ?? r.requestedOn)}, so positions are scored from the public record.`,
  no_response: (r) =>
    `Colorado Compute sent the ten pledges to the campaign on ${longDate(r.requestedOn)} and had not received a response by ${longDate(r.resolvedOn ?? r.requestedOn)}. Positions are scored from the public record.`,
};

/** Stable key for a race, e.g. "governor" or "us-house-cd8". */
export function raceKey(race: GeneralRace): string {
  const base = race.office.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return race.district ? `${base}-${race.district.toLowerCase()}` : base;
}

/** The scored entry for one nominee in one race, or undefined until verified. */
export function resultFor(race: GeneralRace, nominee: Nominee): Candidate | undefined {
  return GENERAL_RESULTS.find(
    (c) =>
      c.name === nominee.name &&
      c.party === nominee.party &&
      c.office === race.office &&
      (race.district ? c.district === race.district : !c.district),
  );
}

/**
 * Every listed candidate's scored entry, in nominee order, or null while any
 * one of them is unverified. The page renders a matrix only on a non-null result.
 */
export function raceResults(race: GeneralRace): Candidate[] | null {
  const found = race.nominees.map((n) => resultFor(race, n));
  return found.every((c): c is Candidate => c !== undefined) ? (found as Candidate[]) : null;
}

/** "2026-09-20" to "September 20, 2026". Formats in UTC so an ISO date never shifts a day. */
export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
}

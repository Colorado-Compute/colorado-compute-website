// Candidate results layer for the /primary/ page. The ten pledges themselves
// live in scorecard.ts (single source, synced from 02_framework/pledges.md);
// this file only records where each candidate landed, keyed by the same pledge
// `id`s. Public, evenhanded, sourced from campaign responses and the public
// record.
//
// Scope (locked 2026-06-28): the three statewide 2026 primary races the
// movement engaged, both parties. Governor, Attorney General, and U.S. Senate,
// Democratic and Republican. U.S. House districts and the other statewide
// offices are out of this page and tracked as a separate future expansion.
// Candidate rosters are the certified Secretary of State list (the 2026
// Official Primary Election Candidate List, last updated 2026-06-25). Do not
// add a name that is not on that certified list. Write-in candidates, who do
// not appear on the printed ballot, are not listed.
//
// Three candidates returned positions to Colorado AI: Phil Weiser and Michael
// Bennet (Governor) and Michael Dougherty (Attorney General); these are the
// RATED set. Every other certified candidate is PENDING (no direct response to
// us). A Pending candidate is not blank: each carries a short, neutral,
// sourced note on what the candidate has publicly said about AI, drawn from
// public statements only. Never infer a position a candidate has not stated.
// Sources behind the three rated candidates: local/weiser_pledge_scorecard.md,
// local/bennet_pledge_scorecard.md, local/dougherty_pledge_scorecard.md.

export type Office = "Governor" | "Attorney General" | "U.S. Senate";
export type Party = "Democratic" | "Republican";

export type PledgeStatus = "committed" | "qualified" | "agreed" | "set_aside" | "declined";

export interface StatusMeta {
  /** Legend label. */
  label: string;
  /** Short text shown in the cell next to the glyph (color is never the only signal). */
  cell: string;
  /** CSS modifier class on the cell. */
  className: string;
}

// Status meaning, glyph, and the brand color each maps to (set in primary.astro
// CSS, palette only). Color is paired with a glyph and a label so the status is
// never carried by color alone (accessibility).
export const STATUS_META: Record<PledgeStatus, StatusMeta> = {
  committed: { label: "Committed", cell: "Yes", className: "is-committed" },
  qualified: { label: "Yes, with a caveat", cell: "Yes*", className: "is-qualified" },
  agreed: { label: "Agreed in principle", cell: "Agreed", className: "is-agreed" },
  set_aside: { label: "Set aside for now", cell: "Later", className: "is-set-aside" },
  declined: { label: "Declined", cell: "No", className: "is-declined" },
};

export interface RatedPledge {
  status: PledgeStatus;
  /** Optional one-line, public-safe caveat shown under the cell / in the card. */
  note?: string;
}

export interface RatedCandidate {
  name: string;
  office: Office;
  party: Party;
  /** Plain provenance line shown on the card. */
  basis: string;
  /** Headline tally, e.g. "Committed to 9 of 10". */
  summary: string;
  /** One short standout line for the summary card. */
  standout: string;
  /** Optional headline caveat shown prominently (Dougherty). */
  caveat?: string;
  /** Per-pledge status keyed by the pledge id from scorecard.ts. */
  pledges: Record<string, RatedPledge>;
}

export const RATED: RatedCandidate[] = [
  {
    name: "Phil Weiser",
    office: "Governor",
    party: "Democratic",
    basis: "Positions confirmed by the campaign for publication, June 26, 2026.",
    summary: "Committed to 9 of 10",
    standout: "Backed nine of the ten pledges, the most in the race.",
    pledges: {
      "federal-investment": { status: "committed" },
      "apprenticeship-workforce": { status: "committed" },
      "clean-energy-water": {
        status: "committed",
        note: "Yes on direction; would set the specific targets later.",
      },
      "ai-state-agencies": {
        status: "committed",
        note: "Would extend it to wildfire response and reducing recidivism.",
      },
      "one-day-permits": {
        status: "committed",
        note: "Commits to faster permitting; would set the timing target as the work develops.",
      },
      "rulebook-halved": {
        status: "committed",
        note: "For cutting unnecessary regulation, done carefully.",
      },
      "private-action-ag-enforcement": {
        status: "set_aside",
        note: "Prefers to implement the 2026 AI laws first before adding this.",
      },
      "safe-harbor-nist": {
        status: "committed",
        note: "Directionally supportive; the concept is in Colorado's cybersecurity law.",
      },
      "data-center-standards": { status: "committed" },
      "council-90-days": {
        status: "committed",
        note: "Via a Chief Innovation Officer and a day-one council.",
      },
    },
  },
  {
    name: "Michael Bennet",
    office: "Governor",
    party: "Democratic",
    basis: "Positions provided by the campaign, June 26, 2026.",
    summary: "Committed to 8 of 10",
    standout: "Backed eight pledges; prefers the federal government to lead on AI rules.",
    pledges: {
      "federal-investment": { status: "committed" },
      "apprenticeship-workforce": { status: "committed" },
      "clean-energy-water": { status: "committed" },
      "ai-state-agencies": {
        status: "committed",
        note: "Including using AI to catch fraud.",
      },
      "one-day-permits": { status: "committed" },
      "rulebook-halved": { status: "committed" },
      "private-action-ag-enforcement": {
        status: "declined",
        note: "Prefers federal, not state, regulation of AI.",
      },
      "safe-harbor-nist": {
        status: "qualified",
        note: "A qualified yes to some form of sandbox for good actors.",
      },
      "data-center-standards": {
        status: "committed",
        note: "Data-center guardrails tied to the net-zero-by-2050 goal.",
      },
      "council-90-days": {
        status: "declined",
        note: "Prefers federal, not state, regulation of AI.",
      },
    },
  },
  {
    name: "Michael Dougherty",
    office: "Attorney General",
    party: "Democratic",
    basis: "Positions from the candidate, June 25, 2026.",
    summary: "Agreed in principle on all 10",
    standout: "The only attorney general candidate to respond, and the office that would enforce Protect.",
    caveat: "Agreed in principle; specifics to be confirmed after the primary.",
    pledges: {
      "federal-investment": { status: "agreed" },
      "apprenticeship-workforce": { status: "agreed" },
      "clean-energy-water": { status: "agreed", note: "Wants to confirm the data and the plan." },
      "ai-state-agencies": { status: "agreed" },
      "one-day-permits": { status: "agreed" },
      "rulebook-halved": { status: "agreed", note: "Wants to talk through the process." },
      "private-action-ag-enforcement": {
        status: "agreed",
        note: "Supports the enforcement tools the attorney general would carry.",
      },
      "safe-harbor-nist": { status: "agreed" },
      "data-center-standards": {
        status: "agreed",
        note: "Wants to weigh local control and community input.",
      },
      "council-90-days": { status: "agreed", note: "Would include more groups." },
    },
  },
];

// Candidates we have not heard from yet, grouped by race. Names are the
// certified primary roster from the Secretary of State list; the rated
// candidates above are removed from their race. Both parties are listed and
// held to the same bar. Pending means we have not received this candidate's
// positions; the `note` summarizes, in neutral language, what the candidate
// has said publicly about AI, with a public `source`. Where a candidate has no
// findable public AI position, the note says so plainly rather than guessing.
export interface PendingSource {
  /** Publication or author and date, shown as the link text. */
  label: string;
  url: string;
}

export interface PendingCandidate {
  name: string;
  party: Party;
  /** Short, neutral, sourced summary of the candidate's public AI position. */
  note: string;
  /** Public source for the note. */
  source: PendingSource;
}

export interface PendingRace {
  office: Office;
  candidates: PendingCandidate[];
}

export const PENDING: PendingRace[] = [
  {
    office: "Governor",
    candidates: [
      {
        name: "Scott Bottoms",
        party: "Republican",
        note: "He has the most detailed AI plan among the Republican candidates for Governor. He would use AI to grow the economy, add AI literacy and career readiness in schools, and back AI startups that create higher-wage jobs in farming, energy, healthcare, and the trades.",
        source: {
          label: "The Sum and Substance, June 16, 2026",
          url: "https://tsscolorado.com/where-colorados-republican-gubernatorial-candidates-stand-on-business-issues/",
        },
      },
      {
        name: "Barb Kirkmeyer",
        party: "Republican",
        note: "A state senator and a primary sponsor of SB 26-189, the 2026 law that scaled Colorado's 2024 AI Act back to a lighter automated-decision framework. She runs on broad deregulation.",
        source: {
          label: "Colorado General Assembly, SB 26-189",
          url: "https://leg.colorado.gov/bills/sb26-189",
        },
      },
      {
        name: "Victor Marx",
        party: "Republican",
        note: "No public AI position found. His campaign platform sets out cybersecurity and advanced-manufacturing plans, but it does not state a position on AI.",
        source: {
          label: "Victor Marx campaign platform",
          url: "https://www.victor2026.com/my-policies",
        },
      },
    ],
  },
  {
    office: "Attorney General",
    candidates: [
      {
        name: "Jena Griswold",
        party: "Democratic",
        note: "As secretary of state she made AI election-deepfake disclosure a legislative priority. She says the state must keep AI from being used in unlawful ways.",
        source: {
          label: "The Colorado Sun, June 3, 2026",
          url: "https://coloradosun.com/2026/06/03/jena-griswold-michael-dougherty-hetal-doshi-david-seligman-colorado-primary-election/",
        },
      },
      {
        name: "David Seligman",
        party: "Democratic",
        note: "He says there is no AI exemption from consumer-protection, civil-rights, or competition laws, and that he would enforce them aggressively as attorney general. His legal nonprofit filed a first-in-the-nation class action over an AI tool that secretly scored job applicants.",
        source: {
          label: "David Seligman campaign",
          url: "https://www.seligmanforag.com/",
        },
      },
      {
        name: "Hetal Doshi",
        party: "Democratic",
        note: "A former federal antitrust prosecutor. She would prioritize white-collar enforcement and protections against AI-driven scams.",
        source: {
          label: "Colorado Politics, June 15, 2026",
          url: "https://www.coloradopolitics.com/2026/06/15/colorado-attorney-general-democratic-primary-meet-the-candidates/",
        },
      },
      {
        name: "Michael J. Allen",
        party: "Republican",
        note: "The El Paso County district attorney calls AI a major concern. He wants clear guardrails on AI and warns against Colorado jobs being lost to it.",
        source: {
          label: "KKTV 11 News, June 23, 2026",
          url: "https://www.kktv.com/2026/06/23/primary-profiles-interviews-with-attorney-general-candidates/",
        },
      },
      {
        name: "David Willson",
        party: "Republican",
        note: "A cybersecurity attorney. He wants Colorado to set clear boundaries on AI so people are protected and jobs are not lost, and he lists confronting cyber threats among his priorities.",
        source: {
          label: "KKTV 11 News, June 23, 2026",
          url: "https://www.kktv.com/2026/06/23/primary-profiles-interviews-with-attorney-general-candidates/",
        },
      },
    ],
  },
  {
    office: "U.S. Senate",
    candidates: [
      {
        name: "John Hickenlooper",
        party: "Democratic",
        note: "In the Senate he leads bipartisan AI bills to speed innovation and keep the United States ahead on AI, including federal support for AI research and NIST standards. He has also proposed AI auditing standards and stronger protection for consumer data.",
        source: {
          label: "Office of Sen. Hickenlooper",
          url: "https://www.hickenlooper.senate.gov/press_releases/hickenlooper-bipartisan-senators-introduce-ai-bill-to-accelerate-innovation-strengthen-u-s-leadership/",
        },
      },
      {
        name: "Julie Gonzales",
        party: "Democratic",
        note: "She says the federal government must regulate AI before companies use it to discriminate against consumers and workers or invade privacy. She backs strong data-privacy rules, transparency for automated decisions, accountability for discriminatory systems, and a moratorium on new data centers until strong AI rules are in place.",
        source: {
          label: "Colorado Newsline, June 9, 2026",
          url: "https://coloradonewsline.com/2026/06/09/candidate-qa-u-s-senate/",
        },
      },
      {
        name: "Mark Baisley",
        party: "Republican",
        note: "A leading deregulation voice in the legislature. He introduced a 2025 bill to repeal Colorado's 2024 AI Act and serves on the state's Artificial Intelligence Impact Task Force, favoring a light-touch approach so companies keep operating in Colorado.",
        source: {
          label: "Colorado Newsline, August 20, 2025",
          url: "https://coloradonewsline.com/2025/08/20/reform-sweeping-ai-law-colorado/",
        },
      },
    ],
  },
];

// The recommendation Colorado AI publishes. DRAFT wording, abundance-led and
// affirmative (never an attack on another candidate). Paul confirms or edits the
// exact text before this ships; the PR review is the sign-off gate.
export interface Recommendation {
  office: string;
  name: string;
  reason: string;
}

export const RECOMMENDATIONS: Recommendation[] = [
  {
    office: "Governor",
    name: "Phil Weiser",
    reason:
      "He committed to nine of the ten pledges, the most in the race, backing Colorado's path to lead the AI economy, run the state on AI, and protect Coloradans from real harm.",
  },
  {
    office: "Attorney General",
    name: "Michael Dougherty",
    reason:
      "He is the only attorney general candidate to respond, and he agreed in principle with all ten pledges, including the enforcement tools the next attorney general would carry.",
  },
];

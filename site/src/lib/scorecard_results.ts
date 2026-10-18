// Candidate results layer for the June 30, 2026 PRIMARY scorecard at /primary/.
// The ten pledges themselves live in scorecard.ts (single source, synced from
// 02_framework/pledges.md in colorado-compute-movement); this file only records
// where each candidate landed,
// keyed by the same pledge `id`s. Public, evenhanded, sourced.
//
// STATUS (2026-09-20): this dataset is the frozen primary record. The site
// transitioned to the November 3, 2026 general election; the live scorecard is
// /election/, backed by scorecard_results_general.ts, which reuses the types
// exported here. Do not re-score or reword entries in this file; scoring
// corrections land only in the general dataset.
//
// Scope: the three statewide 2026 primary races the movement engaged power the
// live /tracker/ page. Governor, Attorney General, and U.S. Senate, both parties.
// The eight U.S. House districts were added 2026-06-28 (task T-DR4) as research
// data scored on the same strict rubric; they are intentionally NOT in the
// OFFICES display array below, so the locked /tracker/ page does not render them.
// Whether or where to publish House is Paul's open call (see the deep-research
// plan). Rosters are the certified Secretary of State list (2026 Official Primary
// Election Candidate List, updated 2026-06-25). Write-in candidates, who do not
// appear on the printed ballot, are not listed.
//
// Two response types, both held to the same bar:
//   - "direct": the candidate sent positions to Colorado AI (Weiser, Bennet,
//     Dougherty), scored pledge by pledge.
//   - "platform": the candidate did not respond, so each pledge is scored from
//     the candidate's public record. Mark "yes" or "no" only where there is a
//     clear public position; "unknown" everywhere a pledge is unaddressed or is
//     an action outside the office the candidate seeks (per the 2026-06-28
//     design decision, office-mismatch folds into "unknown"). Never infer.
//
// Status taxonomy (2026-06-28): yes (clear position for), yes_qualified (a yes
// with a caveat, the "Yes*" yellow box), no (clear position against), unknown.
// A note appears only on a yes_qualified or a no; a clean yes stands alone.
// Sources behind the three direct candidates, in the gitignored local/ folder of
// the movement checkout (never in git): local/weiser_pledge_scorecard.md,
// local/bennet_pledge_scorecard.md, local/dougherty_pledge_scorecard.md.

export type Office =
  | "Governor"
  | "Attorney General"
  | "U.S. Senate"
  | "U.S. House"
  | "Secretary of State"
  | "Treasurer";
// "Forward" was added 2026-09-20 for the general election: Bob Chew runs for
// U.S. Senate on the Forward Party ballot line and was added to the scorecard
// at Paul's call as the independent candidate in that race.
export type Party = "Democratic" | "Republican" | "Forward";
export type ResponseType = "direct" | "platform";
export type PledgeStatus = "yes" | "yes_qualified" | "no" | "unknown";

export interface StatusMeta {
  /** Legend label. */
  label: string;
  /** Short text shown in the cell next to the glyph (color is never the only signal). */
  cell: string;
  /** Leading glyph, paired with the word so status never rides on color alone. */
  glyph: string;
  /** CSS modifier class on the cell pill. */
  className: string;
}

export const STATUS_META: Record<PledgeStatus, StatusMeta> = {
  yes: { label: "Clear position for", cell: "Yes", glyph: "✓", className: "is-yes" },
  yes_qualified: { label: "Qualified or partial", cell: "Yes*", glyph: "✓", className: "is-qualified" },
  no: { label: "Clear position against", cell: "No", glyph: "✗", className: "is-no" },
  unknown: { label: "Not stated or outside office", cell: "Unknown", glyph: "", className: "is-unknown" },
};

export interface ScoredPledge {
  status: PledgeStatus;
  /** One short, public-safe note. Only on a yes_qualified or a no. */
  note?: string;
}

export interface PledgeSource {
  label: string;
  url: string;
}

/**
 * Where a candidate's direct response stands (general election, 2026-09-20).
 * "requested": the ask was sent and no reply has arrived; "received": the
 * campaign sent positions AND authorized publication; "declined": the campaign
 * said it would not respond; "no_response": the deadline passed with no reply.
 * Rubric protection: `responseType` becomes "direct" only on "received" plus
 * written authorization recorded in `basis`. Every other state leaves
 * `responseType` at "platform" and moves no pledge cell.
 */
export type DirectResponseState = "requested" | "received" | "declined" | "no_response";

export interface DirectResponse {
  state: DirectResponseState;
  /** ISO date the ask was sent (the logged send date). */
  requestedOn: string;
  /** ISO date the state resolved (received, declined, or the deadline passed). */
  resolvedOn?: string;
}

export interface Candidate {
  name: string;
  office: Office;
  /** U.S. House only: district label, e.g. "CD8". Undefined for statewide offices. */
  district?: string;
  party: Party;
  responseType: ResponseType;
  /** Provenance line. Direct: how and when positions were given. Platform: a short basis. */
  basis: string;
  /** Public source for a platform-scored candidate. */
  source?: PledgeSource;
  /** Headline caveat shown once (e.g. a withdrawn candidate). */
  caveat?: string;
  /** Optional tally label override; else the page computes the tally. */
  tallyLabel?: string;
  recommended?: boolean;
  /** ISO date the scores were last verified against the public record (general election only). */
  verifiedAt?: string;
  /** Direct-response state for the general election; undefined on the primary record. */
  directResponse?: DirectResponse;
  /** Per-pledge score keyed by the pledge id from scorecard.ts. Every pledge is present. */
  pledges: Record<string, ScoredPledge>;
}

// Pledge ids (from scorecard.ts), in display order:
// federal-investment, apprenticeship-workforce, clean-energy-water,
// ai-state-agencies, one-day-permits, rulebook-halved,
// private-action-ag-enforcement, safe-harbor-nist, data-center-standards,
// council-90-days.

export const CANDIDATES: Candidate[] = [
  // ---------------- Governor, Democratic (direct responses) ----------------
  {
    name: "Phil Weiser",
    office: "Governor",
    party: "Democratic",
    responseType: "direct",
    basis: "Positions confirmed by the campaign for publication, June 26, 2026.",
    recommended: true,
    pledges: {
      "federal-investment": { status: "yes" },
      "apprenticeship-workforce": { status: "yes" },
      "clean-energy-water": { status: "yes" },
      "ai-state-agencies": { status: "yes" },
      "one-day-permits": { status: "yes" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "no", note: "Prefers to implement the 2026 AI laws first." },
      "safe-harbor-nist": { status: "yes" },
      "data-center-standards": { status: "yes" },
      "council-90-days": { status: "yes" },
    },
  },
  {
    name: "Michael Bennet",
    office: "Governor",
    party: "Democratic",
    responseType: "direct",
    basis: "Positions provided by the campaign, June 26, 2026.",
    pledges: {
      "federal-investment": { status: "yes" },
      "apprenticeship-workforce": { status: "yes" },
      "clean-energy-water": { status: "yes" },
      "ai-state-agencies": { status: "yes" },
      "one-day-permits": { status: "yes" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "no", note: "Prefers federal, not state, regulation of AI." },
      "safe-harbor-nist": { status: "yes_qualified", note: "A qualified yes to some form of sandbox for good actors." },
      "data-center-standards": { status: "yes_qualified", note: "Open to data-center guardrails tied to the net-zero-by-2050 goal." },
      "council-90-days": { status: "no", note: "Prefers federal, not state, regulation of AI." },
    },
  },

  // ---------------- Governor, Republican (scored from platform) ----------------
  {
    name: "Scott Bottoms",
    office: "Governor",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: lead in AI through innovation and economic growth, AI literacy and career readiness in schools, cut licenses and permits, broad deregulation; supports light, local data-center rules.",
    source: {
      label: "The Sum and Substance, June 16, 2026",
      url: "https://tsscolorado.com/where-colorados-republican-gubernatorial-candidates-stand-on-business-issues/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "yes" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "yes" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "no", note: "Wants data centers only lightly regulated and left to local control, not clear statewide standards." },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Barb Kirkmeyer",
    office: "Governor",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: sponsored the 2026 AI-law rewrite (SB 26-189); broad deregulation and a Regulatory Bill of Rights.",
    source: {
      label: "Colorado General Assembly, SB 26-189",
      url: "https://leg.colorado.gov/bills/sb26-189",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Victor Marx",
    office: "Governor",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: expedited one-stop permitting, advanced manufacturing, apprenticeships, all-of-the-above energy, cybersecurity, and data centers held to water, energy, and grid standards. No specific AI policy.",
    source: {
      label: "Victor Marx campaign platform",
      url: "https://www.victor2026.com/my-policies",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "yes_qualified", note: "Supports apprenticeships and workforce pipelines in technology and the trades; AI training not specified." },
      "clean-energy-water": { status: "yes_qualified", note: "Supports renewables (wind, solar, geothermal) within an all-of-the-above energy strategy, plus clean-water stewardship." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "yes" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Says data centers must meet water-use, energy-sourcing, and grid-impact standards, but warns against over-regulation." },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- Attorney General, Democratic ----------------
  {
    name: "Michael Dougherty",
    office: "Attorney General",
    party: "Democratic",
    responseType: "direct",
    basis: "Positions from the candidate, June 25, 2026.",
    recommended: true,
    pledges: {
      "federal-investment": { status: "yes" },
      "apprenticeship-workforce": { status: "yes" },
      "clean-energy-water": { status: "yes" },
      "ai-state-agencies": { status: "yes" },
      "one-day-permits": { status: "yes" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports it, pending a review of current law." },
      "safe-harbor-nist": { status: "yes" },
      "data-center-standards": { status: "yes" },
      "council-90-days": { status: "yes" },
    },
  },
  {
    name: "Jena Griswold",
    office: "Attorney General",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: says AI must not be used unlawfully and would pursue algorithmic price-fixing, and would make data centers protect water and pay their own way.",
    source: {
      label: "The Colorado Sun, June 3, 2026",
      url: "https://coloradosun.com/2026/06/03/jena-griswold-michael-dougherty-hetal-doshi-david-seligman-colorado-primary-election/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports enforcement against unlawful AI use and algorithmic price-fixing. Has not endorsed a new private right of action." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Would make data centers protect water and pay their own way. Has not named a renewable or recycling standard." },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "David Seligman",
    office: "Attorney General",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: no AI exemption from consumer, civil-rights, worker, or competition laws, helped lead reforms to hold AI systems accountable, and would hold AI data centers accountable for water and pollution.",
    source: {
      label: "Colorado Newsline candidate Q&A, June 8, 2026",
      url: "https://coloradonewsline.com/2026/06/08/candidate-qa-colorado-attorney-general/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Supports holding AI data centers accountable for water use and pollution, framed as confronting the biggest AI companies rather than setting build rules." },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Hetal Doshi",
    office: "Attorney General",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: former federal antitrust litigator who sued RealPage over its rent-setting algorithm, and says it is too early to judge the state AI law.",
    source: {
      label: "The Colorado Sun, June 3, 2026",
      url: "https://coloradosun.com/2026/06/03/jena-griswold-michael-dougherty-hetal-doshi-david-seligman-colorado-primary-election/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Sued RealPage over its rent-setting algorithm and would keep prioritizing such cases." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- Attorney General, Republican ----------------
  {
    name: "Michael J. Allen",
    office: "Attorney General",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: El Paso County district attorney whose campaign centers on crime, fentanyl, and water rights, and who frames AI data centers as a competitive challenge with global stakes rather than stating an enforcement or standards position.",
    source: {
      label: "KKTV 11 News, June 23, 2026",
      url: "https://www.kktv.com/2026/06/23/primary-profiles-interviews-with-attorney-general-candidates/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "David Willson",
    office: "Attorney General",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: cybersecurity attorney wary of AI who wants smart boundaries so people are protected, and would address data centers' strain on Colorado water.",
    source: {
      label: "KKTV 11 News, June 23, 2026",
      url: "https://www.kktv.com/2026/06/23/primary-profiles-interviews-with-attorney-general-candidates/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Wants smart AI boundaries so people are protected and jobs are not lost." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Says data centers will strain Colorado's water and that must be addressed. Has not named a renewable or recycling standard." },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- U.S. Senate, Democratic ----------------
  {
    name: "John Hickenlooper",
    office: "U.S. Senate",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: U.S. senator who helped write the CHIPS and Science Act that funded Colorado's quantum hub, leads bipartisan NIST-based AI standards bills, and supports holding AI companies liable when their products harm children.",
    source: {
      label: "The Colorado Sun, June 1, 2026",
      url: "https://coloradosun.com/2026/06/01/john-hickenlooper-julie-gonzales-us-senate-colorado-primary-issue-guide/",
    },
    pledges: {
      "federal-investment": { status: "yes" },
      "apprenticeship-workforce": { status: "yes" },
      "clean-energy-water": { status: "yes" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports federal AI regulation and making companies liable when their products harm children." },
      "safe-harbor-nist": { status: "yes_qualified", note: "Leads NIST-based AI standards and third-party evaluation bills, the foundation of a good-actor safe harbor." },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Julie Gonzales",
    office: "U.S. Senate",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: state senator who supports strong federal AI regulation, worker protections, accountability for discriminatory and price-fixing systems, and a data-center moratorium until strong rules exist.",
    source: {
      label: "Colorado Newsline, June 9, 2026",
      url: "https://coloradonewsline.com/2026/06/09/candidate-qa-u-s-senate/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "yes_qualified", note: "Supports retraining for workers displaced by AI and apprenticeships in renewable energy." },
      "clean-energy-water": { status: "yes" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports AI accountability and fought algorithmic price-fixing that raised rents." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "no", note: "Supports a moratorium on data centers until strong AI rules exist, rather than standards that let builders proceed." },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- U.S. Senate, Republican ----------------
  {
    name: "Mark Baisley",
    office: "U.S. Senate",
    party: "Republican",
    responseType: "platform",
    basis: "Record: state senator and self-described tech innovator who sponsored a 2025 bill to repeal Colorado's 2024 AI Act, serves on the legislature's AI Impact Task Force, and favors light-touch regulation.",
    source: {
      label: "Colorado Newsline, August 20, 2025",
      url: "https://coloradonewsline.com/2025/08/20/reform-sweeping-ai-law-colorado/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "yes" },
      "private-action-ag-enforcement": { status: "no", note: "Opposes AI-specific liability and favors light-touch regulation, having sought to repeal Colorado's AI Act." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ======================= U.S. HOUSE (T-DR4 expansion, research data) =======================
  // Added 2026-06-28, task T-DR4. Same strict rubric. Office-lane test: U.S. House is federal, so the
  // Govern pledges (ai-state-agencies, one-day-permits, rulebook-halved) and council-90-days resolve to
  // "unknown" for House candidates unless addressed directly. Heavy "unknown" is correct, not a gap.
  // MODEL NOTE for the Claude Code build step: this task already added "U.S. House" to the Office union
  // and the optional `district` field to Candidate above. The parallel SOS and Treasurer tasks still
  // need "Secretary of State" and "Treasurer" added to the union (see their notes). Consolidate all
  // three in the build PR, type-check, and keep OFFICES at the three statewide offices so the locked
  // /tracker/ page does not render House, SOS, or Treasurer (publication is Paul's separate call).

  // ---------------- CD1 (Denver), Democratic ----------------
  {
    name: "Melat Kiros",
    office: "U.S. House",
    district: "CD1",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: affordability, public and social housing, Medicare for All, a higher minimum wage, and curbing corporate money in politics. No stated AI positions.",
    source: { label: "Colorado Newsline candidate Q&A, June 9, 2026", url: "https://coloradonewsline.com/2026/06/09/candidate-qa-colorado-1st-congressional-district-6/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Diana DeGette",
    office: "U.S. House",
    district: "CD1",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: co-signed an October 2025 letter opposing the cancellation of Colorado renewable-energy projects tied to AI data-center demand and energy costs. 2026 focus on health costs, reproductive rights, and affordable housing.",
    source: { label: "FedScoop, on the Colorado delegation's DOE energy-projects letter, Oct. 15, 2025", url: "https://fedscoop.com/ai-data-centers-canceled-energy-projects-colorado-democrats/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "yes_qualified", note: "Co-signed an October 2025 letter opposing the cancellation of Colorado energy projects, with renewables hit hardest, needed to meet AI data-center demand and lower energy costs." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Wanda James",
    office: "U.S. House",
    district: "CD1",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: accelerate renewable energy, storage, and grid investment with clean-water and public-land protection. Apprenticeships, STEM, and workforce training for the next economy.",
    source: { label: "Wanda James campaign, Issues", url: "https://wanda4congress.com/issues" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "yes_qualified", note: "Supports apprenticeships, STEM, and workforce training for the next economy." },
      "clean-energy-water": { status: "yes_qualified", note: "Would accelerate renewable energy and storage investment and protect clean water and public lands." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD1 (Denver), Republican ----------------
  {
    name: "Christy Peterson",
    office: "U.S. House",
    district: "CD1",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: public safety, inflation, rebuilding manufacturing, low taxes and limited government, and border security. No stated AI positions.",
    source: { label: "Christy Peterson campaign", url: "https://christyforamerica.us/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD2 (Boulder/Fort Collins), Democratic ----------------
  {
    name: "Joe Neguse",
    office: "U.S. House",
    district: "CD2",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: helped enact the CHIPS and Science Act and championed Colorado's Elevate Quantum Tech Hub and federal quantum research awards. Co-signed an October 2025 letter opposing the cancellation of Colorado renewable-energy projects.",
    source: { label: "Office of Rep. Neguse, quantum investment release", url: "https://neguse.house.gov/media/press-releases/assistant-minority-leader-neguse-cheers-quantum-investment-cu-boulder-0" },
    pledges: {
      "federal-investment": { status: "yes" },
      "apprenticeship-workforce": { status: "unknown" },
      // Secondary cite for clean-energy-water: FedScoop on the Oct. 2025 DOE energy-projects letter,
      // https://fedscoop.com/ai-data-centers-canceled-energy-projects-colorado-democrats/
      "clean-energy-water": { status: "yes_qualified", note: "Co-signed an October 2025 letter opposing the cancellation of Colorado energy projects, with renewables hit hardest, needed to meet AI data-center demand and lower energy costs." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD2 (Boulder/Fort Collins), Republican ----------------
  {
    name: "Kelley Anne Dennison",
    office: "U.S. House",
    district: "CD2",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: environmental conservation and immigration. No stated AI positions.",
    source: { label: "CPR News 2026 voter guide, CD2", url: "https://www.cpr.org/2026/05/29/vg-2026-colorado-primary-election-2nd-congressional-district-candidates/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Christina Blunt (Ducommun)",
    office: "U.S. House",
    district: "CD2",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: DOGE-style government cost-cutting and small-business support. No stated AI positions.",
    source: { label: "CPR News 2026 voter guide, CD2", url: "https://www.cpr.org/2026/05/29/vg-2026-colorado-primary-election-2nd-congressional-district-candidates/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD3 (Western Slope/Pueblo), Democratic ----------------
  {
    name: "Alex Kelloff",
    office: "U.S. House",
    district: "CD3",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: affordability and rule of law. Supports data centers only where renewable power, water, and local approval exist. Thoughtful but unspecified on AI regulation.",
    source: { label: "The Colorado Sun, CD3 Democratic issue guide, June 8, 2026", url: "https://coloradosun.com/2026/06/08/alex-kelloff-dwayne-romero-cd3-colorado-primary-election-issue-guide/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Supports data centers only where renewable power, adequate water, and local approval exist." },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Dwayne L. Romero",
    office: "U.S. House",
    district: "CD3",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: data centers allowed only after water and energy analysis and local review. Supports light federal AI guardrails to limit harm.",
    source: { label: "The Colorado Sun, CD3 Democratic issue guide, June 8, 2026", url: "https://coloradosun.com/2026/06/08/alex-kelloff-dwayne-romero-cd3-colorado-primary-election-issue-guide/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports light federal AI guardrails to limit harm, short of heavy regulation." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Supports data centers only after water and energy analysis and local land-use review." },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD3 (Western Slope/Pueblo), Republican ----------------
  {
    name: "Ron Hanks",
    office: "U.S. House",
    district: "CD3",
    party: "Republican",
    responseType: "platform",
    basis: "Record: anti-regulation and fossil-forward. Opposes regulating AI 'at this point' and calls AI privacy concerns a straw man.",
    source: { label: "The Colorado Sun, CD3 Republican issue guide, June 4, 2026", url: "https://coloradosun.com/2026/06/04/jeff-hurd-ron-hanks-colorado-primary-election-cd3-issue-guide/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "no", note: "Opposes regulating AI for now and calls AI privacy concerns a straw man." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Jeff Hurd",
    office: "U.S. House",
    district: "CD3",
    party: "Republican",
    responseType: "platform",
    basis: "Record: all-of-the-above energy including renewables and a planned geothermal bill. Former electric-utility lawyer. No stated AI-specific positions.",
    source: { label: "The Grand Junction Daily Sentinel, Hurd CD3 town hall", url: "https://www.gjsentinel.com/news/colorado/rep-jeff-hurd-hosts-cd3-town-hall/article_c1743042-bc0e-48b1-9339-0aae33f951a9.html" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "yes_qualified", note: "Supports an all-of-the-above energy mix including renewables and geothermal, and would introduce a geothermal bill." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD4 (Eastern Plains/exurbs), Democratic ----------------
  {
    name: "Eileen Laubacher",
    office: "U.S. House",
    district: "CD4",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: cost-of-living relief, national security, and defending democracy and the Constitution. No stated AI positions.",
    source: { label: "Eileen Laubacher campaign", url: "https://www.eileenforcolorado.com/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD4 (Eastern Plains/exurbs), Republican ----------------
  {
    name: "Lauren Boebert",
    office: "U.S. House",
    district: "CD4",
    party: "Republican",
    responseType: "platform",
    basis: "Record: fossil-forward energy and deregulation. Told a 2025 House hearing it is imperative to power AI with reliable energy and to stop 'demonizing fossil fuels.'",
    source: { label: "TechPolicy.Press transcript, House Oversight 'America's AI Moonshot' hearing, April 1, 2025", url: "https://www.techpolicy.press/transcript-americas-ai-moonshot-the-economics-of-ai-data-centers-and-power-consumption/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "no", note: "Says reliable fossil-fuel power, not 'demonizing fossil fuels,' is imperative to run AI, rather than a renewable-energy buildout." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD5 (Colorado Springs/El Paso), Democratic ----------------
  {
    name: "Jessica Killin",
    office: "U.S. House",
    district: "CD5",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: clear AI rules and oversight to protect consumers and workers while letting industry grow. Lower costs, utility accountability, and protecting the space industry.",
    source: { label: "Jessica Killin campaign, Priorities", url: "https://www.killinforcolorado.com/priorities" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports clear AI rules and oversight to protect consumers and workers while letting industry grow." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Joe Reagan",
    office: "U.S. House",
    district: "CD5",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: data-center water and energy-sourcing assessments before incentives. Apprenticeships and AI workforce training. Grow wind, solar, and hydro. Federal law against non-consensual AI imagery and harm to children.",
    source: { label: "Joe Reagan campaign, Issues", url: "https://www.reaganforcolorado.com/issues" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "yes" },
      "clean-energy-water": { status: "yes" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Would push federal law criminalizing non-consensual AI-generated imagery and holding platforms accountable for harm to children." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Would require water, energy-sourcing, and local-benefit assessments before federal data-center incentives." },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD5 (Colorado Springs/El Paso), Republican ----------------
  {
    name: "Jeff Crank",
    office: "U.S. House",
    district: "CD5",
    party: "Republican",
    responseType: "platform",
    basis: "Record: conservative limited-government, tax, energy, and national-security priorities. No stated AI-specific positions.",
    source: { label: "Ballotpedia, Jeff Crank", url: "https://ballotpedia.org/Jeff_Crank" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD6 (Aurora/southeast metro), Democratic ----------------
  {
    name: "Jason Crow",
    office: "U.S. House",
    district: "CD6",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: Intelligence and Armed Services member on AI in national security. Co-signed an October 2025 letter opposing the cancellation of Colorado renewable-energy projects tied to AI data-center demand and energy costs.",
    source: { label: "FedScoop, on the Colorado delegation's DOE energy-projects letter, Oct. 15, 2025", url: "https://fedscoop.com/ai-data-centers-canceled-energy-projects-colorado-democrats/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "yes_qualified", note: "Co-signed an October 2025 letter opposing the cancellation of Colorado energy projects, with renewables hit hardest, needed to meet AI data-center demand and lower energy costs." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD6 (Aurora/southeast metro), Republican ----------------
  {
    name: "Mel Tewahade",
    office: "U.S. House",
    district: "CD6",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: economic dynamism, freedom, and public safety. No stated AI positions.",
    source: { label: "BallotReady, Mel Tewahade", url: "https://www.ballotready.org/people/mel-tewahade" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD7 (Jefferson County/foothills), Democratic ----------------
  {
    name: "Brittany Pettersen",
    office: "U.S. House",
    district: "CD7",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: House AI Task Force member. Co-signed an October 2025 letter opposing the cancellation of Colorado renewable-energy projects tied to AI data-center demand and energy costs.",
    source: { label: "FedScoop, on the Colorado delegation's DOE energy-projects letter, Oct. 15, 2025", url: "https://fedscoop.com/ai-data-centers-canceled-energy-projects-colorado-democrats/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "yes_qualified", note: "Co-signed an October 2025 letter opposing the cancellation of Colorado energy projects, with renewables hit hardest, needed to meet AI data-center demand and lower energy costs." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD7 (Jefferson County/foothills), Republican ----------------
  {
    name: "Tim Bennett",
    office: "U.S. House",
    district: "CD7",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: lower costs, public safety, parental rights, 'unleash American energy' and lower utility costs, and government accountability. No stated AI positions.",
    source: { label: "Tim Bennett campaign", url: "https://timbennettforcongress.com/meet-tim" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    // ROSTER ADDITION (T-DR4): certified CD7 GOP candidate the deep-research plan's roster omitted;
    // confirmed via Ballotpedia and the SoS list. Update the plan's CD7 roster to add her.
    name: "Amanda Capobianco",
    office: "U.S. House",
    district: "CD7",
    party: "Republican",
    responseType: "platform",
    basis: "Limited public record. No stated positions on AI, energy, or the other pledge areas found.",
    source: { label: "Ballotpedia, Amanda Capobianco", url: "https://ballotpedia.org/Amanda_Capobianco" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD8 (Adams/Weld swing district), Democratic ----------------
  {
    name: "Manny Rutinel",
    office: "U.S. House",
    district: "CD8",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: lead sponsor of Colorado's 2024 first-in-the-nation AI consumer-protection law. Supports data-center safeguards for water, public lands, and ratepayers.",
    source: { label: "The Colorado Sun, CD8 Democratic issue guide, May 28, 2026", url: "https://coloradosun.com/2026/05/28/manny-rutinel-shannon-bird-colorado-primary-issue-guide/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Supports data-center safeguards to protect water and public lands and keep ratepayer prices down." },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Shannon Bird",
    office: "U.S. House",
    district: "CD8",
    party: "Democratic",
    responseType: "platform",
    basis: "Record: supports AI rules so it cannot hurt kids, violate privacy, or jeopardize jobs. Data centers must build their own energy and use closed-loop water recycling without raising costs.",
    source: { label: "The Colorado Sun, CD8 Democratic issue guide, May 28, 2026", url: "https://coloradosun.com/2026/05/28/manny-rutinel-shannon-bird-colorado-primary-issue-guide/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "yes_qualified", note: "Supports AI rules so it cannot hurt kids, violate privacy, or jeopardize jobs." },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Says data centers must build their own energy and use closed-loop water recycling, and not raise energy costs." },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    // WITHDREW May 27, 2026. On the plan's roster, kept for completeness with all Unknown.
    // Recommend excluding from any published view (Paul/build to decide).
    name: "Evan Munsing",
    office: "U.S. House",
    district: "CD8",
    party: "Democratic",
    responseType: "platform",
    basis: "Withdrew from the race on May 27, 2026. Former U.S. Marine, national-security focus. No stated AI positions.",
    caveat: "Withdrew from the race May 27, 2026.",
    source: { label: "The Colorado Sun, on Munsing's withdrawal, May 27, 2026", url: "https://coloradosun.com/2026/05/27/marine-veteran-evan-munsing-drops-out-of-eighth-congressional-district-race/" },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- CD8 (Adams/Weld swing district), Republican ----------------
  {
    name: "Gabe Evans",
    office: "U.S. House",
    district: "CD8",
    party: "Republican",
    responseType: "platform",
    basis: "Record: sponsors the Ratepayer Protection Act making data centers pay for grid upgrades. Spotlighted CO-08 AI workforce training with the Labor Department.",
    source: { label: "CNBC, on the Ratepayer Protection Act, June 24, 2026", url: "https://www.cnbc.com/2026/06/24/ai-data-centers-tech-companies-congress-energy-costs.html" },
    pledges: {
      "federal-investment": { status: "unknown" },
      // Secondary cite for apprenticeship-workforce: Office of Rep. Evans, AI workforce release,
      // https://gabeevans.house.gov/media/press-releases/rep-evans-and-deputy-secretary-labor-highlight-co-08s-ai-workforce-innovation
      "apprenticeship-workforce": { status: "yes_qualified", note: "Spotlighted CO-08 AI workforce training and tech-driven job creation with the Labor Department." },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "yes_qualified", note: "Sponsors the Ratepayer Protection Act requiring data centers to pay for the grid upgrades they need." },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- Secretary of State (T-DR5 expansion, research data) ----------------
  // Scored from the public record on the strict office-lane rule. The secretary
  // of state's AI lane is election integrity and AI deepfakes in elections, which
  // are not among the ten pledges, so nearly every cell is Unknown. The one pledge
  // that touches the office's own service lane is faster registrations: the office
  // runs business filings, and all three candidates campaigned on improving that
  // function, so each earns a Yes* there and Unknown elsewhere. Major parties only
  // (Libertarians Sean Vadney and Alex Astley are not scored). The Republican
  // primary is uncontested, so James Wiley is the de facto nominee.
  //
  // NOTE for the Claude Code build step: the `Office` union does not yet include
  // "Secretary of State" (parallel tasks are extending it under concurrent edits).
  // Add "Secretary of State" to the union, the shared expansion change across the
  // six office tasks, so this file type-checks. Page publication is decided separately.
  {
    name: "Amanda Gonzalez",
    office: "Secretary of State",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: Jefferson County clerk and recorder focused on election security, voter access, and transparency. Would streamline business filings and modernize the office's systems.",
    source: {
      label: "Amanda Gonzalez campaign",
      url: "https://www.amandaforcolorado.com/priorities",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "yes_qualified", note: "Would streamline the business filings the office handles and modernize its systems." },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Jessie Danielson",
    office: "Secretary of State",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: state senator and election-law author focused on voter access and election security. Would make business filings more user-friendly and curb fraudulent filings.",
    source: {
      label: "The Colorado Sun, June 1, 2026",
      url: "https://coloradosun.com/2026/06/01/amanda-gonzalez-jessie-danielson-secretary-of-state-colorado-primary-issue-guide/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "yes_qualified", note: "Would make the business-filing process the office handles more user-friendly." },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "James Wiley",
    office: "Secretary of State",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: opposes AI-run voting machines and favors hand-counted paper ballots. Would slash red tape and put business filings on blockchain to make starting a business faster and cheaper.",
    source: {
      label: "James Wiley campaign",
      url: "https://wileyforcolorado.com/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "yes_qualified", note: "Would slash red tape and digitize business filings to make starting a business faster and cheaper." },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },

  // ---------------- Treasurer (research data; office-lane test applied) ----------------
  // NOTE for Claude Code: these objects use office: "Treasurer", which the
  // `Office` union does not yet include. Extend the union (shared with the other
  // expansion tasks) so the file type-checks. The treasurer's AI lane is mainly
  // fraud and waste detection in state financial systems, so ai-state-agencies
  // is the closest in-lane pledge; nearly everything else resolves to Unknown.
  {
    name: "Jeff Bridges",
    office: "Treasurer",
    party: "Democratic",
    responseType: "platform",
    basis: "Platform: Joint Budget Committee chair running to invest state dollars in housing, infrastructure, and renewable energy; campaign highlights apprenticeship pipelines and the state quantum tax credit.",
    source: {
      label: "Jeff Bridges campaign",
      url: "https://bridgesforcolorado.com/home",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "yes_qualified", note: "Sponsored apprenticeship and workforce-pipeline bills, including SB21-119. AI training not addressed." },
      "clean-energy-water": { status: "yes_qualified", note: "Pledges to invest state funds in renewable energy to lower utility bills, not framed around the AI economy or water." },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
  {
    name: "Kevin Grantham",
    office: "Treasurer",
    party: "Republican",
    responseType: "platform",
    basis: "Platform: Fremont County commissioner and former Senate president running as a fiscal watchdog to cut wasteful spending and steward tax dollars; no stated AI positions.",
    source: {
      label: "The Colorado Sun, September 16, 2025",
      url: "https://coloradosun.com/2025/09/16/kevin-grantham-colorado-treasurer-2026/",
    },
    pledges: {
      "federal-investment": { status: "unknown" },
      "apprenticeship-workforce": { status: "unknown" },
      "clean-energy-water": { status: "unknown" },
      "ai-state-agencies": { status: "unknown" },
      "one-day-permits": { status: "unknown" },
      "rulebook-halved": { status: "unknown" },
      "private-action-ag-enforcement": { status: "unknown" },
      "safe-harbor-nist": { status: "unknown" },
      "data-center-standards": { status: "unknown" },
      "council-90-days": { status: "unknown" },
    },
  },
];

// Office and party display order for the page. "U.S. House" is intentionally
// excluded so the locked /tracker/ page renders only the three statewide offices;
// House entries live in CANDIDATES as research data until Paul's publish decision.
export const OFFICES: Office[] = ["Governor", "Attorney General", "U.S. Senate"];
export const PARTIES: Party[] = ["Democratic", "Republican"];

/** Candidates in one race (office + party), in array order. */
export function candidatesFor(office: Office, party: Party): Candidate[] {
  return CANDIDATES.filter((c) => c.office === office && c.party === party);
}

/** A compact tally string, e.g. "6 Yes · 2 Yes* · 2 No". Uses tallyLabel when set. */
export function tallyOf(c: Candidate): string {
  if (c.tallyLabel) return c.tallyLabel;
  const counts: Record<PledgeStatus, number> = { yes: 0, yes_qualified: 0, no: 0, unknown: 0 };
  for (const p of Object.values(c.pledges)) counts[p.status] += 1;
  const parts: string[] = [];
  if (counts.yes) parts.push(`${counts.yes} Yes`);
  if (counts.yes_qualified) parts.push(`${counts.yes_qualified} Yes*`);
  if (counts.no) parts.push(`${counts.no} No`);
  if (counts.unknown) parts.push(`${counts.unknown} Unknown`);
  return parts.join(" · ");
}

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
      "He aligned with nine of the ten pledges, the most in the race, supporting Colorado's path to lead the AI economy, run the state on AI, and protect Coloradans from real harm.",
  },
  {
    office: "Attorney General",
    name: "Michael Dougherty",
    reason:
      "He is the only attorney general candidate to respond, and he aligned with all ten pledges, asking only for a review of current law before the private-enforcement tool the next attorney general would carry.",
  },
];

// The ten-pledge scorecard. Source of truth is the canonical register at
// 02_framework/pledges.md in colorado-compute-movement; sync `text` from there,
// do not reword it here. The `detail` line (the supporting "where Colorado is
// today, where we can go" sentence) is synced verbatim from the public
// scorecard preview, 04_deliverables/pledge_scorecard_preview.html there.
// `id` is the stable join-form checkbox value and `short` is the label used in
// the join-notification email; neither is public copy.
//
// Order is Lead, Govern, Protect, Council (matching the site's Lead-first
// display order in lib/pillars.ts). Public pledge copy reframed to directional
// language 2026-06-25: each pledge states a baseline and a directional goal only,
// and the recommended numeric magnitudes moved to the internal yardstick at
// 02_framework/pledge_targets_internal.md in the movement repo (never
// candidate-facing). Protect
// pledges 7 and 8 carry the dual-liability Option 1 and affirmative-defense
// safe-harbor register language.

export interface ScorecardItem {
  id: string;
  short: string;
  text: string;
  detail: string;
}

export interface ScorecardGroup {
  label: string;
  pillarClass: "protect" | "govern" | "lead" | "council";
  items: ScorecardItem[];
}

export const SCORECARD: ScorecardGroup[] = [
  {
    label: "Lead",
    pillarClass: "lead",
    items: [
      {
        id: "federal-investment",
        short: "Federal investment in photonic chips, quantum, fusion",
        text: "Secure federal investment across photonic chips, quantum computers, and fusion reactors",
        detail:
          "Colorado already draws about $5 billion a year in federal research funding, and the goal is to grow federal and state research funding for the AI economy (photonic chips, quantum computing, and renewable energy).",
      },
      {
        id: "apprenticeship-workforce",
        short: "Apprenticeship-led workforce and AI training",
        text: "Build an apprenticeship-led workforce and broad AI training",
        detail:
          "Colorado sits in the middle of the pack today, and the goal is to rise toward the top nationally for registered apprentices, with AI and advanced-tech tracks.",
      },
      {
        id: "clean-energy-water",
        short: "Renewable energy and clean water buildout",
        text: "Build the renewable energy and clean water the AI economy depends on",
        detail:
          "Colorado is at 43% renewable electricity and 3.6% water reuse today, and the goal is to massively raise both percentages.",
      },
    ],
  },
  {
    label: "Govern",
    pillarClass: "govern",
    items: [
      {
        id: "ai-state-agencies",
        short: "AI across state agencies, fraud caught early",
        text: "Deploy AI across state agencies to raise service, cut costs, and catch fraud before it happens",
        detail:
          "Colorado recovers about $240 million a year in fraud and waste today, and the goal is to multiply that with AI-driven savings to cut spending, balance the budget, and stop fraudulent payments.",
      },
      {
        id: "one-day-permits",
        short: "Faster licenses, permits, and registrations",
        text: "Process routine licenses, permits, and registrations much faster",
        detail:
          "Routine licenses and permits can take up to about 90 days today, and the goal is to cut that wait dramatically.",
      },
      {
        id: "rulebook-halved",
        short: "AI rule review to cut over-regulation",
        text: "Use AI to review every outdated rule and reduce unnecessary and over-regulation",
        detail:
          "Colorado has about 154,964 regulatory restrictions today, and the goal is to clear out the unnecessary, conflicting, and outdated ones.",
      },
    ],
  },
  {
    label: "Protect",
    pillarClass: "protect",
    items: [
      {
        id: "private-action-ag-enforcement",
        short: "Private right of action and AG enforcement on the named harms",
        text: "For named and known harms only caused by AI companies, establish a private right of action against the AI companies as well as allow attorney general enforcement, specifically limited to the named harms, with penalties matched to the harm",
        detail:
          "This simply extends what is already illegal to AI companies that have caused harm.",
      },
      {
        id: "safe-harbor-nist",
        short: "NIST safe harbor with right to cure",
        text: "Create a safe harbor for good actors who adopt the NIST AI Risk Management Framework and publish their safety practices, with a right to cure and protection from the named-harm lawsuits when they followed best practices",
        detail:
          "No such safe harbor exists today, so create and sign it into law by the end of 2027.",
      },
      {
        id: "data-center-standards",
        short: "Renewable-energy and water standards for AI data centers",
        text: "Set renewable-energy and water-recycling standards for AI data centers, so builders know the rules and can build",
        detail: "No such standards exist today, so create them by the end of 2027.",
      },
    ],
  },
  {
    label: "Council",
    pillarClass: "council",
    items: [
      {
        id: "council-90-days",
        short: "AI council within 90 days",
        text: "Convene the Council for the Advancement of AI within 90 days of taking office",
        detail:
          "Bring together state leaders, lawmakers, AI entrepreneurs, and research leads to guide Colorado's AI direction in the open.",
      },
    ],
  },
];

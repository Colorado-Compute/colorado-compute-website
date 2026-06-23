// The ten-pledge scorecard. Source of truth is the canonical register at
// 02_framework/pledges.md; sync `text` from there, do not reword it here.
// The `detail` line (the "now to goal by date" supporting sentence) is synced
// verbatim from the public scorecard preview,
// 04_deliverables/pledge_scorecard_preview.html.
// `id` is the stable join-form checkbox value and `short` is the label used in
// the join-notification email; neither is public copy.
//
// Order is Lead, Govern, Protect, Council (matching the site's Lead-first
// display order in lib/pillars.ts). Sentences synced to the register 2026-06-18
// (permits and rulebook "by the end of 2030"). Protect pledges 7 and 8 re-synced
// 2026-06-21 to the dual-liability Option 1 and affirmative-defense safe-harbor
// register language. Per-pledge detail lines added from the preview.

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
          "Colorado already draws about $5 billion a year in federal research funding, and the goal is $2.5 billion a year more in new AI-economy investment by the end of 2030.",
      },
      {
        id: "apprenticeship-workforce",
        short: "Apprenticeship-led workforce and AI training",
        text: "Build an apprenticeship-led workforce and broad AI training",
        detail:
          "Colorado sits in the middle of the pack today, and the goal is to make Colorado #1 in the nation per capita for registered apprentices, with AI and advanced-tech tracks, by the end of 2030.",
      },
      {
        id: "clean-energy-water",
        short: "Renewable energy and clean water buildout",
        text: "Build the renewable energy and clean water the AI economy depends on",
        detail:
          "Colorado moves from 43% renewable electricity and 3.6% water reuse today to 65% renewable and 10% reuse by the end of 2030.",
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
          "Colorado turns today's roughly $240 million a year in recovered fraud and waste into $1 billion a year in documented savings and stopped improper payments by the end of 2030.",
      },
      {
        id: "one-day-permits",
        short: "One-day licenses, permits, registrations by 2030",
        text: "Process routine licenses, permits, and registrations in a single day by the end of 2030",
        detail: "That cuts the wait from up to 90 days today to one business day.",
      },
      {
        id: "rulebook-halved",
        short: "AI rule review, rulebook halved by 2030",
        text: "Use AI to review every outdated rule and cut the rulebook in half by the end of 2030",
        detail:
          "That takes Colorado's regulatory restrictions from about 154,964 today to about 77,000.",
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
        text: "Establish a private right of action against the AI company and attorney general enforcement, limited to the named harms, with penalties matched to the harm",
        detail:
          "No such protection exists today, create and sign into law in the 2027 legislative session.",
      },
      {
        id: "safe-harbor-nist",
        short: "NIST safe harbor with right to cure",
        text: "Create a safe harbor for good actors who adopt the NIST AI Risk Management Framework and publish their safety practices, with a right to cure and protection from the named-harm lawsuits when they followed best practices",
        detail:
          "No such safe harbor exists today, create and sign into law in the 2027 legislative session.",
      },
      {
        id: "data-center-standards",
        short: "Renewable-energy and water standards for AI data centers",
        text: "Set renewable-energy and water-recycling standards for AI data centers, so builders know the rules and can build",
        detail: "No such standards exist today, so create them by the end of 2028.",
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
          "Bring together 5 heads of governor's office departments, 2 state senators, 2 state representatives, 3 AI entrepreneurs, 3 AI research leads, and the attorney general's office.",
      },
    ],
  },
];

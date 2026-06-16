// The ten-commitment scorecard, verbatim from the candidate Brief
// (04_deliverables/candidate_pack/colorado_ai_brief.jsx, SCORECARD constant).
// Do not reword `text` here; the Brief is the source of truth for the
// commitments. `id` is the stable join-form checkbox value and `short` is the
// label used in the join-notification email; neither is public copy.
//
// Order is Lead, Govern, Protect, Council (synced to the Brief 2026-06-15,
// matching the site's Lead-first display order in lib/pillars.ts).

export interface ScorecardItem {
  id: string;
  short: string;
  text: string;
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
        text: "Win federal investment across photonic chips, quantum computers, and fusion reactors",
      },
      {
        id: "apprenticeship-workforce",
        short: "Apprenticeship-led workforce and AI training",
        text: "Build an apprenticeship-led workforce and broad AI training",
      },
      {
        id: "clean-energy-water",
        short: "Renewable energy and clean water buildout",
        text: "Build out the renewable energy and clean water the economy depends on",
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
        text: "Deploy AI across state agencies to increase service to citizens, massively decrease costs, cut unnecessary spending, and catch fraud before it happens",
      },
      {
        id: "one-day-permits",
        short: "One-day licenses, permits, registrations by 2030",
        text: "Process routine licenses, permits, and registrations in a single day by 2030",
      },
      {
        id: "rulebook-halved",
        short: "AI rule review, rulebook halved by 2030",
        text: "Use AI to review every outdated rule and cut the rulebook in half by 2030",
      },
    ],
  },
  {
    label: "Protect",
    pillarClass: "protect",
    items: [
      {
        id: "private-action-ag-enforcement",
        short: "Private right of action and AG enforcement on six harms",
        text: "Establish a private right of action and attorney general enforcement, limited to the six named harms, against the providers that cause them, with penalties matched to the harm",
      },
      {
        id: "safe-harbor-nist",
        short: "NIST safe harbor with right to cure",
        text: "Create a safe harbor for good actors who adopt the NIST AI Risk Management Framework, with a right to cure before lawsuits",
      },
      {
        id: "data-center-standards",
        short: "Renewable-energy and water standards for AI data centers",
        text: "Set renewable-energy and water-recycling standards for AI data centers, so builders know the rules and can build",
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
        text: "Convene the Council for the Advancement of AI within 90 days",
      },
    ],
  },
];

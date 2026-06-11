// The ten-commitment scorecard, verbatim from the candidate Brief
// (04_deliverables/candidate_pack/colorado_ai_brief.jsx, SCORECARD constant).
// Do not reword `text` here; the Brief is the source of truth for the
// commitments. `id` is the stable join-form checkbox value and `short` is the
// label used in the join-notification email; neither is public copy.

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
    label: "Protect",
    pillarClass: "protect",
    items: [
      {
        id: "private-right-of-action",
        short: "Private right of action",
        text: "Establish a private right of action for Coloradans harmed by an AI product",
      },
      {
        id: "ag-accountability",
        short: "AG accountability, revenue-scaled penalties",
        text: "Empower the attorney general to hold the providers that cause harm accountable, with penalties scaled to global revenue",
      },
      {
        id: "safe-harbor",
        short: "Safe harbor with right to cure",
        text: "Create a safe harbor for responsible builders, with a right to cure before lawsuits",
      },
    ],
  },
  {
    label: "Govern",
    pillarClass: "govern",
    items: [
      {
        id: "fraud-detection",
        short: "AI fraud and waste detection",
        text: "Deploy AI to catch fraud and waste across state spending",
      },
      {
        id: "one-day-permits",
        short: "One-day licenses and permits by 2030",
        text: "Process routine state licenses and permits in a single day by 2030",
      },
      {
        id: "rule-repeal",
        short: "AI flags outdated rules for repeal",
        text: "Use AI to flag every outdated rule for repeal",
      },
    ],
  },
  {
    label: "Lead",
    pillarClass: "lead",
    items: [
      {
        id: "federal-investment",
        short: "Federal investment in chips, quantum, photonics, fusion",
        text: "Win federal investment across chips, quantum, photonics, and fusion",
      },
      {
        id: "apprenticeship-workforce",
        short: "Apprenticeship-led workforce and AI training",
        text: "Build an apprenticeship-led workforce and broad AI training",
      },
      {
        id: "clean-energy-water",
        short: "Clean energy and water buildout",
        text: "Build out the clean energy and water the economy depends on",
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

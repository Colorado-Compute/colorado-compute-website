// The ten-commitment scorecard, verbatim from the candidate Brief
// (04_deliverables/candidate_pack/colorado_ai_brief.jsx, SCORECARD constant).
// Do not reword here; the Brief is the source of truth for the commitments.

export interface ScorecardGroup {
  label: string;
  pillarClass: "protect" | "govern" | "lead" | "council";
  items: string[];
}

export const SCORECARD: ScorecardGroup[] = [
  {
    label: "Protect",
    pillarClass: "protect",
    items: [
      "Establish a private right of action for Coloradans harmed by an AI product",
      "Empower the attorney general to hold the providers that cause harm accountable, with penalties scaled to global revenue",
      "Create a safe harbor for responsible builders, with a right to cure before lawsuits",
    ],
  },
  {
    label: "Govern",
    pillarClass: "govern",
    items: [
      "Deploy AI to catch fraud and waste across state spending",
      "Process routine state licenses and permits in a single day by 2030",
      "Use AI to flag every outdated rule for repeal",
    ],
  },
  {
    label: "Lead",
    pillarClass: "lead",
    items: [
      "Win federal investment across chips, quantum, photonics, and fusion",
      "Build an apprenticeship-led workforce and broad AI training",
      "Build out the clean energy and water the economy depends on",
    ],
  },
  {
    label: "Council",
    pillarClass: "council",
    items: ["Convene the Council for the Advancement of AI within 90 days"],
  },
];

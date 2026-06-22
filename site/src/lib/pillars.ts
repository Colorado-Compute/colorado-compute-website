// The three pillars of the framework, descriptive voice, adapted from the
// candidate Brief (04_deliverables/candidate_pack/colorado_ai_brief.jsx,
// PILLARS constant, 2026-06-07 revision). Public-site display order is Lead,
// Govern, Protect (Paul, 2026-06-15), leading with the economic opportunity.
// Wording per area still tracks the Brief; reword there first.

export interface Pillar {
  icon: string;
  eyebrow: string;
  pillarClass: "protect" | "govern" | "lead";
  text: string;
}

export const PILLARS: Pillar[] = [
  {
    icon: "cpu",
    eyebrow: "Lead",
    pillarClass: "lead",
    text: "Colorado builds the AI economy at home, the chips AI runs on, the clean power behind them, and the quantum cluster that invents what comes next, with the jobs and prosperity that follow.",
  },
  {
    icon: "file-check",
    eyebrow: "Govern",
    pillarClass: "govern",
    text: "The state runs on AI, with faster licenses and permits, less waste, and real savings for taxpayers.",
  },
  {
    icon: "shield-check",
    eyebrow: "Protect",
    pillarClass: "protect",
    text: "Coloradans get real recourse when an AI product causes one of the named harms, and both the person who misused it and the company that built it answer for it.",
  },
];

// The reconciliation line that introduces the three pillars. Order leads with
// Lead to match the site's economic-opportunity-first framing.
export const PILLAR_INTRO =
  "The AI framework we are proposing is Lead, Govern, and Protect. Colorado massively benefits from the build-out of AI hardware, runs the state on AI, and increases the safety of Coloradans everywhere.";

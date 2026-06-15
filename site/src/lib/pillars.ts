// The three areas of the framework, descriptive voice, adapted from the
// candidate Brief (04_deliverables/candidate_pack/colorado_ai_brief.jsx,
// PILLARS constant, 2026-06-07 revision). Public-site display order is Lead,
// Govern, Protect (Paul, 2026-06-15), leading with the economic opportunity.
// Wording per area still tracks the Brief; reword there first.

export interface Pillar {
  icon: string;
  eyebrow: string;
  pillarClass: "protect" | "govern" | "lead";
  colorVar: string;
  text: string;
}

export const PILLARS: Pillar[] = [
  {
    icon: "cpu",
    eyebrow: "Lead",
    pillarClass: "lead",
    colorVar: "--color-spruce",
    text: "Colorado builds the AI economy at home, the chips, quantum, and clean power, with the jobs and prosperity that follow.",
  },
  {
    icon: "file-check",
    eyebrow: "Govern",
    pillarClass: "govern",
    colorVar: "--color-granite",
    text: "The state runs on AI, with faster licenses and permits, less waste, and real savings for taxpayers.",
  },
  {
    icon: "shield-check",
    eyebrow: "Protect",
    pillarClass: "protect",
    colorVar: "--color-sandstone",
    text: "Coloradans get real recourse when an AI product causes one of six named harms, and the companies behind those harms answer for it.",
  },
];

// The reconciliation line that introduces the three areas. Order leads with
// Lead to match the site's economic-opportunity-first framing.
export const PILLAR_INTRO =
  "Lead, Govern, and Protect are one plan. Colorado builds the AI economy at home, runs the state on AI, and earns the public's trust by guarding against the harm AI can cause.";

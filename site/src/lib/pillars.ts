// The three areas of the framework, descriptive voice, verbatim from the
// candidate Brief (04_deliverables/candidate_pack/colorado_ai_brief.jsx,
// PILLARS constant, 2026-06-07 revision). Order is locked: Protect, Govern,
// Lead. The Brief is the source of truth; reword there first.

export interface Pillar {
  icon: string;
  eyebrow: string;
  pillarClass: "protect" | "govern" | "lead";
  colorVar: string;
  text: string;
}

export const PILLARS: Pillar[] = [
  {
    icon: "shield-check",
    eyebrow: "Protect",
    pillarClass: "protect",
    colorVar: "--color-sandstone",
    text: "Coloradans get real recourse when an AI product causes one of six named harms, and the companies behind those harms answer for it.",
  },
  {
    icon: "file-check",
    eyebrow: "Govern",
    pillarClass: "govern",
    colorVar: "--color-granite",
    text: "The state runs on AI, with faster licenses and permits, less waste, and real savings for taxpayers.",
  },
  {
    icon: "cpu",
    eyebrow: "Lead",
    pillarClass: "lead",
    colorVar: "--color-spruce",
    text: "Colorado builds the AI economy at home, the chips, quantum, and clean power, with the jobs and prosperity that follow.",
  },
];

// The reconciliation line that introduces the three areas (Brief, verbatim).
export const PILLAR_INTRO =
  "Protect, Govern, and Lead are one plan. Colorado earns the public's trust in AI only when AI benefits everyone and the state guards against the harm it can cause.";

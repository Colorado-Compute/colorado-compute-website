// The three pillars of the framework, as one-line summary cards. Public-site
// display order is Lead, Govern, Protect (Paul, 2026-06-15). Each headline leads
// with abundance and follows the locked two-part arc, "Colorado [present
// strength], and can [the leap]" (01_doctrine/writing_guide.md 8.2 in
// colorado-compute-movement): jobs and investment are evidence, the lower cost of
// living and the ownership stake are the point (01_doctrine/mission_locked.md
// there). The website is the live surface for
// this copy; the candidate Brief and Movement re-sync from here as a separate pass.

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
    text: "Colorado already builds what AI runs on, the chips, the renewable power behind them, and the quantum cluster that invents what comes next, and can turn that build into lasting jobs, a real ownership stake, and a lower cost of living for Coloradans.",
  },
  {
    icon: "file-check",
    eyebrow: "Govern",
    pillarClass: "govern",
    text: "Colorado already serves hundreds of thousands of Coloradans, and can run the state on AI so permits clear in days, waste gets caught before it leaves, and people get their time and money back.",
  },
  {
    icon: "shield-check",
    eyebrow: "Protect",
    pillarClass: "protect",
    text: "Colorado already holds people accountable for causing serious harm, and can hold AI to the same standard, not a new compliance regime. Both the person who misused an AI product and the company that built it answer, and Coloradans have real recourse.",
  },
];

// The line that introduces the three pillars. Leads with the abundance end the
// pillars serve, then names them in the site's Lead-first order.
export const PILLAR_INTRO =
  "The framework has three pillars, Lead, Govern, and Protect. They aim at one thing, an AI era that leaves every Coloradan better off, with a lower cost of living, a real stake in what gets built, and the security of strong protection. Colorado builds the AI economy at home, runs the state on AI, and holds AI to the same standard we hold ourselves.";

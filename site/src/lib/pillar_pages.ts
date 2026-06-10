// Per-pillar page content, following the Movement's pillar-page architecture:
// takeaway stat, claim cards (outcome-led title + prose ending on a concrete
// fact), the pillar's commitments from the scorecard, and the opportunity
// closer. Every figure traces to 01_doctrine/policy_gotchas.md.

export interface ClaimCard {
  icon: string;
  title: string;
  body: string;
}

export interface PillarPageContent {
  slug: string;
  pillarClass: "protect" | "govern" | "lead";
  colorVar: string;
  icon: string;
  eyebrow: string;
  title: string;
  promise: string;
  takeawayNumber: string;
  takeawayLabel: string;
  claims: ClaimCard[];
  asksHeading: string;
  closer: string;
  description: string;
}

export const PILLAR_PAGES: PillarPageContent[] = [
  {
    slug: "protect",
    pillarClass: "protect",
    colorVar: "--color-sandstone",
    icon: "shield-check",
    eyebrow: "Protect",
    title: "Colorado acts when AI hurts real people",
    promise:
      "Coloradans get real recourse when an AI product harms them, and the companies that cause harm answer for it.",
    takeawayNumber: "5",
    takeawayLabel:
      "named AI harms Colorado can lead the country on, with real accountability for the companies that cause them",
    claims: [
      {
        icon: "shield-check",
        title: "Coloradans get real recourse",
        body: "The framework gives the attorney general injunctive relief to suspend a harmful AI system while an investigation proceeds, and gives Coloradans a private right of action to sue directly, which adds enforcement the state gets for free. Colorado's current law gives the attorney general no tool like this today.",
      },
      {
        icon: "users",
        title: "Five named harms, real accountability",
        body: "AI-generated child sexual abuse material, non-consensual sexual deepfakes, chatbot manipulation preceding self-harm or suicide, AI companions exploiting emotional dependency for commercial gain, and algorithmic amplification endangering public safety. The standard is age-neutral, covers healthcare AI, and scales penalties to global revenue. Among teens nationally, 72% have used an AI companion (Common Sense Media, 2025).",
      },
      {
        icon: "file-check",
        title: "Responsible builders get a safe harbor",
        body: "Companies that adopt the NIST AI Risk Management Framework and publish their safety commitments earn a rebuttable presumption of compliance, a right to cure before lawsuits, and the Colorado Responsible AI designation, usable in investor materials, marketing, and state procurement. The threshold of 100,000 Colorado users or $10 million in Colorado revenue means scope arrives only with scale.",
      },
    ],
    asksHeading: "What Protect asks of Colorado's next leaders",
    closer:
      "Colorado can be the first state where Coloradans have real recourse when an AI product hurts them, and that standard can set the national template for AI protection.",
    description:
      "The Protect pillar: real recourse for Coloradans, five named harms, and a safe harbor for responsible builders.",
  },
  {
    slug: "govern",
    pillarClass: "govern",
    colorVar: "--color-granite",
    icon: "file-check",
    eyebrow: "Govern",
    title: "Colorado becomes the first state to govern with AI",
    promise:
      "The state runs on AI, with faster licenses and permits, less waste, and real savings for taxpayers.",
    takeawayNumber: "8 hours",
    takeawayLabel:
      "per employee per week freed by Pennsylvania's GenAI pilot, since expanded to 3,000 or more employees (Commonwealth of Pennsylvania)",
    claims: [
      {
        icon: "file-check",
        title: "Colorado processes permits and licenses in days",
        body: "Pennsylvania cut license processing from 8 weeks to 2 days using AI document review. Colorado serves about 886,000 licensees and about 65,000 businesses through DORA alone. AI handles intake and screening, humans approve, and Coloradans get answers in days.",
      },
      {
        icon: "users",
        title: "State workers spend more time helping Coloradans",
        body: "Pennsylvania's GenAI pilot freed about 8 hours per employee per week on writing, research, summaries, and analysis before expanding to 3,000 or more employees. The same headcount delivers more services to more Coloradans, with the paperwork compressed and the human work amplified.",
      },
      {
        icon: "globe",
        title: "Colorado cuts what no longer serves Coloradans",
        body: "AI can read all of Colorado statute and regulation in days, flagging conflicts, redundancies, and outdated rules for repeal. The same approach finds fraud and waste: AI-driven detection prevented and recovered more than $4 billion for the US Treasury in fiscal year 2024.",
      },
    ],
    asksHeading: "What Govern asks of Colorado's next leaders",
    closer:
      "Governing with AI is the most open ground in the field, and the first state to put down a real plan owns it.",
    description:
      "The Govern pillar: permits in days, state workers freed for real service, and waste cut before the dollar leaves the treasury.",
  },
  {
    slug: "lead",
    pillarClass: "lead",
    colorVar: "--color-spruce",
    icon: "cpu",
    eyebrow: "Lead",
    title: "Colorado builds the AI compute economy",
    promise:
      "Colorado builds the AI economy at home, the chips, quantum, and clean power, with the jobs and prosperity that follow.",
    takeawayNumber: "Up to $1B",
    takeawayLabel:
      "in federal investment eligibility for Colorado's Elevate Quantum Tech Hub over a decade",
    claims: [
      {
        icon: "atom",
        title: "Colorado makes what AI is made of",
        body: "The chips, photonics, and quantum AI runs on can be made here. The Denver and Boulder region holds a federal Elevate Quantum Tech Hub designation, runs the nation's largest quantum cluster, and is on a path from about 3,000 Coloradans building quantum today to about 30,000 over the next decade (OEDIT and Elevate Quantum projection).",
      },
      {
        icon: "wind",
        title: "Colorado hosts and powers the build",
        body: "The gigawatt-scale data centers and the fiber that connects them can be built here, on the cleanest grid in the country. Xcel projects peak electricity demand more than 40% higher by 2035, and clean-energy and water rules turn that demand into renewable investment in Colorado.",
      },
      {
        icon: "lightbulb",
        title: "A startup-first innovation environment",
        body: "An apprenticeship-led workforce, university research, and fast-track permitting make Colorado the obvious place to build. Each Colorado tech job supports about 2.67 additional jobs in the state economy (Colorado Technology Association, 2024 Tech Industry Report).",
      },
    ],
    asksHeading: "What Lead asks of Colorado's next leaders",
    closer:
      "The full AI stack, made, hosted, and powered in one state, is Colorado's to build.",
    description:
      "The Lead pillar: Colorado makes, hosts, and powers the AI compute economy, end to end.",
  },
];

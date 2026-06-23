// Per-pillar page content, VERBATIM from the Movement
// (04_deliverables/candidate_pack/colorado_ai_movement.jsx, the cleared
// 2026-06-07 revision): proof header, opportunity block, claim cards with
// matched visuals, the ask header and intro, the opportunity closer, and the
// per-pillar sources block. The Movement is the source of truth; change it
// first, then port here.
//
// DIVERGENCE NOTE: the claim-card titles have since diverged from the Movement
// (the 2026-06 Protect rebuild, then the 2026-06-19 title standardization). All
// nine now follow the two-part "where Colorado is, and where it can go" pattern,
// `Colorado [present strength], and can [the leap]`, codified in
// 01_doctrine/writing_guide.md section 8.2. The website is the live surface for
// these titles; re-syncing the held-back Movement PDF is a separate task.
//
// EXCEPTION: the three asks themselves are NOT stored here. They are the
// pillar's three scorecard pledges, rendered directly from SCORECARD
// (lib/scorecard.ts, synced from 02_framework/pledges.md) by PillarPage.astro,
// so the asks can never drift from the canonical pledge register.

export type Visual =
  | { kind: "stat"; stat: string; caption: string }
  | { kind: "bars"; rows: { label: string; valueLabel: string; value: number; emphasis?: boolean }[] }
  | { kind: "enum"; items: string[] }
  | { kind: "list"; items: string[] }
  | { kind: "roster"; items: { label: string; type: "corp" | "research" | "org" }[] }
  | { kind: "safeguards"; items: { icon: string; text: string }[] };

export interface ClaimCard {
  icon: string;
  claim: string;
  prose: string;
  visuals: Visual[];
}

export interface PillarPageContent {
  slug: string;
  pillarClass: "protect" | "govern" | "lead";
  icon: string;
  eyebrow: string;
  title: string;
  opportunityStat: string;
  opportunityLabel: string;
  opportunityIntro: string;
  claims: ClaimCard[];
  askStat: string;
  askStatLabel: string;
  askHeadline: string;
  askEfficacy: string;
  commitmentsIntro: string;
  closerPre: string;
  closerWord: string;
  closerPost: string;
  sources: string[];
  description: string;
}

export const PILLAR_PAGES: PillarPageContent[] = [
  {
    slug: "protect",
    pillarClass: "protect",
    icon: "shield-check",
    eyebrow: "Protect",
    title: "Protect Coloradans and the Environment",
    opportunityStat: "77%",
    opportunityLabel:
      "of voters, Republican and Democrat alike, prefer a candidate who protects consumers and kids from AI harms (Transparency Coalition, 2026).",
    opportunityIntro:
      "Coloradans want the confidence that AI is on their side, and protection is how they get it. A leader who holds companies accountable when their AI harms people earns Coloradans' trust, and their vote.",
    claims: [
      {
        icon: "scale",
        claim: "Colorado already holds people accountable for these harms, and can hold AI to the same standard",
        prose:
          "Each harm below is already a wrong the law addresses when a person causes it. When AI causes one, both the person who misused it and the company that built it answer.",
        visuals: [
          {
            kind: "enum",
            items: [
              "AI-generated child sexual abuse material",
              "Non-consensual sexual deepfakes",
              "Chatbot manipulation preceding self-harm",
              "AI companions exploiting emotional dependency for commercial gain",
              "Automated denial of essential care or benefits",
              "Algorithmic price-fixing that raises what people pay",
            ],
          },
          {
            kind: "list",
            items: [
              "A new private right of action adds the missing claim against the company that built the system.",
              "The attorney general can enforce too, both powers limited to these named harms and no further.",
              "Naming the harms keeps the law specific and prosecutable.",
              "The legislature can add a new harm later if one is documented.",
            ],
          },
          {
            kind: "stat",
            stat: "90%",
            caption:
              "of Americans say families should be able to sue an AI company that harms their child (YouGov, 2025)",
          },
        ],
      },
      {
        icon: "file-check",
        claim: "Colorado already gives good businesses clear rules, and can give AI builders the same",
        prose:
          "Good actors get clear protection. A builder who adopts the NIST AI Risk Management Framework, publishes its safety practices, and reports harms earns an affirmative defense against the named-harm lawsuits.",
        visuals: [
          {
            kind: "list",
            items: [
              "The NIST framework is the closest thing to a recognized national AI safety standard.",
              "This is not a compliance regime: no licensing, no pre-approval, no upfront paperwork.",
              "A right to cure fixes a first-time, fixable problem before any penalty.",
              "The affirmative defense covers every named harm, CSAM and non-consensual deepfakes included.",
              "The defense is earned, not automatic: a builder has to plead and prove it followed the framework in good faith.",
              "A builder that ignored the framework gets no shield: it can be sued, and a court decides liability.",
            ],
          },
          {
            kind: "stat",
            stat: "80%",
            caption:
              "of voters, across both parties, want enforceable AI safety standards over letting companies regulate themselves (AI Policy Institute, 2024)",
          },
        ],
      },
      {
        icon: "droplets",
        claim: "Colorado already protects its water and renewable energy, and can hold AI data centers to the same standard",
        prose:
          "There is no statewide rule today, so cities are banning data centers one at a time. One clear standard gives builders certainty: where they can build and what they must meet.",
        visuals: [
          {
            kind: "safeguards",
            items: [
              { icon: "wind", text: "Bring your own new renewable power" },
              { icon: "droplets", text: "No potable water for cooling" },
              { icon: "eye", text: "Public reporting of energy and water use" },
            ],
          },
          {
            kind: "list",
            items: [
              "As electricity demand climbs more than 40% by 2035 (Xcel), builders that bring their own new power add supply to the grid instead of straining it.",
            ],
          },
          {
            kind: "stat",
            stat: "78%",
            caption:
              "of Americans worry new data centers will raise their energy bills (Consumer Reports, 2025)",
          },
        ],
      },
    ],
    askStat: "87%",
    askStatLabel:
      "of Americans say AI companies should answer for the harms they cause (Fathom, 2026).",
    askHeadline: "Be the first state to make AI answer to the people it affects",
    askEfficacy:
      "Built to fit the child-safety, fraud, and consumer-protection powers the March 20, 2026 federal framework leaves to the states, so the protections hold when a Coloradan is hurt.",
    commitmentsIntro:
      "We ask Colorado's next governor, attorney general, and senator to endorse the movement and champion these protections.",
    closerPre: "When Colorado",
    closerWord: "protects",
    closerPost: "Coloradans from AI's harms, it earns the trust to govern and lead with it.",
    sources: [
      "Voter preference for protecting people from AI (77%, Republicans and Democrats alike): Transparency Coalition, 2026. Republican crossover (71% prefer a candidate who supports regulating AI): AI Policy Institute, 2024. Corroborated by Fox News (nearly 80% call government action on AI urgent, 2026) and Gallup (97% say AI should be subject to rules, 2025).",
      "Support for a family's right to sue over AI harm to a child (90%): YouGov for the Institute for Family Studies, 2025.",
      "Support for holding AI companies accountable for harms (87%): Fathom national survey, fielded by Forbes Tate Partners, 2026.",
      "Voter preference for enforceable AI safety standards over industry self-regulation (80%): AI Policy Institute national poll, June 2024 (76% of Republicans, 84% of Democrats; only 24% prefer industry self-regulation).",
      "Projected peak electricity demand, 2021 to 2035: Xcel Energy. Concern that new data centers will raise energy bills (78%): Consumer Reports, 2025.",
      "Legal basis for the named harms: federal PROTECT Act (CSAM), TAKE IT DOWN Act (deepfakes), tort and consumer-protection law (chatbot and companion harms), insurance bad-faith law (claim denial), and the Sherman Act (price-fixing). The named harms are Colorado AI framework proposals. Colorado's SB 25-288 (2025) added AI-generated CSAM to state law for an identifiable child, and the framework recommends aligning Colorado's definition to the federal PROTECT Act standard so it also reaches fully synthetic CSAM, a clean child-safety fix.",
      "Federal framework: EO 14365 (Dec 11, 2025) and the March 20, 2026 National AI Policy Framework, which preserves state police powers over child safety, fraud, and consumer protection.",
    ],
    description:
      "The Protect pillar: named harms with a private right of action and attorney general enforcement, a NIST safe harbor for responsible builders, and renewable-energy and water-recycling standards for AI data centers.",
  },
  {
    slug: "govern",
    pillarClass: "govern",
    icon: "file-check",
    eyebrow: "Govern",
    title: "Govern with AI",
    opportunityStat: "$1B+",
    opportunityLabel: "a year in operational cost savings Colorado can capture by the end of 2030, a state goal.",
    opportunityIntro:
      "The chance is to give Coloradans their time and money back, and make government work the way people deserve. Other states have proven the pieces, and Colorado can be the first to do all three.",
    claims: [
      {
        icon: "banknote",
        claim: "Colorado finds millions in fraud today, and can stop $100M+ before it leaves",
        prose:
          "AI fraud detection catches improper payments before they leave the treasury. The US Treasury stopped over $4 billion this way in a single year, and Colorado's own audits keep finding tens of millions in improper Medicaid payments.",
        visuals: [
          {
            kind: "stat",
            stat: "$100M+",
            caption: "in fraud and improper payments Colorado can stop by the end of 2030, a state goal",
          },
        ],
      },
      {
        icon: "file-check",
        claim: "Colorado takes weeks to issue permits today, and can do it in a day",
        prose:
          "Pennsylvania cut LLC license processing from 8 weeks to 2 days with AI document review. AI handles the intake, humans approve, and Coloradans get their routine licenses and permits in a day.",
        visuals: [
          {
            kind: "bars",
            rows: [
              { label: "Colorado today", valueLabel: "weeks", value: 42 },
              { label: "Colorado by the end of 2030, a state goal", valueLabel: "1 day", value: 1, emphasis: true },
            ],
          },
          {
            kind: "stat",
            stat: "~8 hrs/wk",
            caption:
              "freed per state employee in Pennsylvania's GenAI pilot, before it scaled to 3,000 or more employees",
          },
        ],
      },
      {
        icon: "book-open",
        claim: "Colorado carries 166,000 rules today, and can clear what no longer serves",
        prose:
          "AI can read all of Colorado statute and regulation in days, flagging conflicts, redundancies, and outdated rules for repeal. The next administration can finally keep the rulebook current.",
        visuals: [
          {
            kind: "stat",
            stat: "166,000",
            caption: "Colorado rules and requirements AI can review for repeal by the end of 2030, a state goal",
          },
        ],
      },
    ],
    askStat: "950,000+",
    askStatLabel: "Coloradans and businesses who get faster state service, through DORA alone.",
    askHeadline: "Put AI to work across Colorado government",
    askEfficacy:
      "With the state budget under strain, governing with AI is how Colorado does more without spending more.",
    commitmentsIntro:
      "We ask Colorado's next leaders to endorse the movement and deliver these on a public timeline.",
    closerPre: "When Colorado",
    closerWord: "governs",
    closerPost:
      "with AI, the result is faster service, lower cost, and time given back to the people who serve Coloradans.",
    sources: [
      "Government productivity opportunity (~15% of budget; $233-521B fraud and waste): McKinsey and US GAO, applied to Colorado's ~$38-44B budget. The $1B+ taxpayer-savings figure is a state goal.",
      "License processing, 8 weeks to 2 days with AI document review: Commonwealth of Pennsylvania. Colorado licensees (about 886,000) and businesses (about 65,000): Colorado DORA.",
      "Colorado regulatory requirements, about 166,000: Mercatus Center State RegData. Statute review by the end of 2030 is a state goal.",
      "Improper-payment and waste figures: US Treasury ($4B+, FY2024), HHS OIG, and Colorado Dept. of Health Care Policy & Financing. Waste-reduction figures are state goals.",
    ],
    description:
      "The Govern pillar: fraud stopped before the money goes out, routine licenses in a day, and the rulebook kept current with AI.",
  },
  {
    slug: "lead",
    pillarClass: "lead",
    icon: "cpu",
    eyebrow: "Lead",
    title: "Build the AI Compute Economy",
    opportunityStat: "50,000+",
    opportunityLabel:
      "new good-paying jobs Colorado can add across these industries by 2035, a state goal.",
    opportunityIntro:
      "Building the AI economy here means durable jobs, a share of the wealth, and a lower cost of living. The opportunity runs in three parts: make the chips, power them, and invent what comes next.",
    claims: [
      {
        icon: "factory",
        claim: "Colorado already makes the chips AI runs on, and can double the jobs by 2035",
        prose:
          "The next leap in chips is photonic: computing and moving data with light at a fraction of the energy, heat, and cooling water. That cooler compute is the direct answer to Denver's data-center moratorium.",
        visuals: [
          {
            kind: "list",
            items: [
              "Colorado can make these chips on the mature manufacturing nodes it already runs, no bleeding-edge fab required.",
              "The full value chain is here, from materials to design to the only flexible-substrate foundry outside Asia.",
            ],
          },
          {
            kind: "roster",
            items: [
              { label: "Microchip · microcontrollers and chip fabrication", type: "corp" },
              { label: "Broadcom · networking and custom AI chips", type: "corp" },
              { label: "Entegris · semiconductor materials", type: "corp" },
              { label: "NVIDIA · AI GPU design", type: "corp" },
              { label: "AMD · AI processor design", type: "corp" },
              { label: "Micron · memory chips for AI", type: "corp" },
              { label: "InnovaFlex · flexible-substrate chip foundry", type: "corp" },
              { label: "NIST Boulder · CHIPS metrology research", type: "research" },
              { label: "Colorado School of Mines · semiconductor research and engineering", type: "research" },
              { label: "UCCS · microelectronics research lab", type: "research" },
              { label: "Colorado OEDIT · CHIPS and semiconductor ecosystem program", type: "org" },
            ],
          },
          {
            kind: "stat",
            stat: "6,000+",
            caption: "chip jobs by 2035, up from ~2,900 today, a state goal",
          },
        ],
      },
      {
        icon: "wind",
        claim: "Colorado already builds renewable energy, and can power the AI era with it now, and unlimited fusion next",
        prose:
          "AI's real limit is power, and Colorado can make that its advantage. Pairing new data centers with new wind, sun, geothermal, and storage adds renewable supply to the grid instead of draining it.",
        visuals: [
          {
            kind: "list",
            items: [
              "This turns AI's appetite for power into the largest renewable-energy build the state has ever done, and in time into unlimited fusion.",
              "Geothermal, the renewable that runs around the clock, is the always-on power a data center needs.",
              "Colorado already manufactures wind, solar, and batteries, runs a nation-leading geothermal program, and anchors the nation's renewable-energy lab.",
              "It is building the ATLAS laser-fusion research facility at CSU.",
            ],
          },
          {
            kind: "roster",
            items: [
              { label: "Marvel Fusion · laser fusion facility in Fort Collins", type: "corp" },
              { label: "Xcimer Energy · laser fusion energy", type: "corp" },
              { label: "Peak Energy · sodium-ion grid storage for data centers", type: "corp" },
              { label: "Vestas · wind turbine manufacturing", type: "corp" },
              { label: "VSK Energy · solar module manufacturing", type: "corp" },
              { label: "ZGEO Energy · Colorado utility-scale geothermal", type: "corp" },
              { label: "Solid Power · solid-state battery manufacturing", type: "corp" },
              { label: "In-Situ · water monitoring instruments", type: "corp" },
              { label: "National Laboratory of the Rockies (formerly NREL) · federal energy research", type: "research" },
              { label: "CSU ATLAS Fusion Hub · laser fusion research", type: "research" },
              { label: "Colorado School of Mines WE2ST · water and energy research", type: "research" },
              { label: "Colorado Energy Office · state renewable-energy programs", type: "org" },
            ],
          },
          {
            kind: "stat",
            stat: "13,000+",
            caption: "renewable-energy jobs Colorado can add by 2035, a state goal (Colorado Energy Office)",
          },
        ],
      },
      {
        icon: "atom",
        claim: "Colorado runs the nation's largest quantum cluster, and can invent what comes next",
        prose:
          "Quantum computing is the discovery engine. Designing the cheaper chips, better batteries, and fusion magnets the first two cards depend on is a quantum problem ordinary computers cannot solve.",
        visuals: [
          {
            kind: "list",
            items: [
              "Colorado holds the strongest hand in the country: the nation's largest quantum cluster and the deep science behind it.",
              "Quantinuum measured the electron-pairing behind superconductivity on its Helios machine in 2025.",
              "No material designed by a quantum computer is in use yet, and that is exactly the race Colorado intends to win.",
            ],
          },
          {
            kind: "roster",
            items: [
              { label: "Quantinuum · trapped-ion quantum computers", type: "corp" },
              { label: "Infleqtion · neutral-atom quantum computing and sensing", type: "corp" },
              { label: "IonQ · trapped-ion quantum R&D", type: "corp" },
              { label: "Atom Computing · neutral-atom quantum computers", type: "corp" },
              { label: "Maybell Quantum · quantum cryogenics systems", type: "corp" },
              { label: "Vescent · photonics and laser systems", type: "corp" },
              { label: "KMLabs · ultrafast lasers and photonics", type: "corp" },
              { label: "JILA · NIST and CU Boulder quantum institute", type: "research" },
              { label: "CU Boulder · CUbit Quantum Initiative", type: "research" },
              { label: "CSU · atomic and quantum optics research", type: "research" },
              { label: "Elevate Quantum · federal quantum tech hub consortium", type: "org" },
            ],
          },
          {
            kind: "stat",
            stat: "30,000+",
            caption: "Coloradans building quantum by 2035, up from ~3,000 today (Elevate Quantum)",
          },
        ],
      },
    ],
    askStat: "2.67x",
    askStatLabel: "jobs created across Colorado for every AI and tech job (Colorado Technology Association).",
    askHeadline: "Built in Colorado, these industries create jobs and a stronger economy for every Coloradan",
    askEfficacy:
      "Every chip fab, renewable-energy plant, and quantum lab built here multiplies into work across the state. The next leaders can keep that growth in Colorado by backing the industries building it.",
    commitmentsIntro:
      "We ask Colorado's next leaders to back these industries as they grow here, and to endorse the movement.",
    closerPre: "Colorado can be the manufacturing",
    closerWord: "leader",
    closerPost:
      "for chips, energy, and quantum, made and invented in one state, the capital of AI in the country.",
    sources: [
      "Colorado chip jobs, about 2,900 today: SIA. Semiconductor expansion (Microchip, Entegris): CHIPS Program Office / OEDIT.",
      "Quantum workforce about 3,000 today to 30,000 by 2035: OEDIT / Elevate Quantum.",
      "Renewable-energy workforce need, about 13,000 by 2030: Colorado Energy Office. Tech job multiplier: Colorado Technology Association, 2024.",
    ],
    description:
      "The Lead pillar: Colorado makes the chips AI runs on, powers them with renewable energy now and unlimited fusion on the horizon, and invents what comes next with the nation's largest quantum cluster.",
  },
];

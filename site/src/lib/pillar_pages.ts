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
  // Optional supporting-enabler + abundance sections, rendered between the claim
  // cards and the ask. Lead populates both (the startup-first environment under
  // all three cards, and the abundance "why"); Govern/Protect omit them.
  enabler?: { eyebrow: string; heading: string; prose: string };
  abundance?: { eyebrow: string; heading: string; prose: string };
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
      "Coloradans want the confidence that AI is on their side, and protection is how they get it. Certain AI providers are already hurting people, from chatbots and deepfakes that target kids to systems that deny care and rig the rent, and a leader who holds the companies behind those harms accountable earns Coloradans' trust, and their vote.",
    claims: [
      {
        icon: "scale",
        claim: "Colorado already holds people accountable for these harms, and can hold AI to the same standard",
        prose:
          "Each of the harms below is documented in AI products today, and each is already a wrong the law addresses when a person causes it. When AI causes one of these harms, both the person and the company answer: the person who misused the AI is already liable under existing law, and a new private right of action adds the missing claim against the company that built the system. The framework names the harms so the protection is specific: the private right of action and the attorney general's enforcement power both attach to these named harms, and only these. Naming them is what limits the consequences. The law reaches these harms and no further, which keeps it specific and prosecutable, and the legislature can add a new harm to the list if one is identified and documented later.",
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
          "A builder that adopts the NIST AI Risk Management Framework, the closest thing to a recognized national AI safety standard, publishes its safety practices, and reports harms is protected from the named-harm lawsuits when it did it right, an affirmative defense earned by showing good-faith compliance, plus a right to cure a first-time, fixable problem before any penalty. The two intentional harms, child sexual abuse material and non-consensual sexual deepfakes, sit outside this shield, but a builder whose state-of-the-art safeguards are defeated by someone breaking the rules has still met the standard of care.",
        visuals: [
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
          "There is no statewide rule today, so cities are banning data centers one at a time, and a builder cannot plan a multibillion-dollar project against a moving patchwork of local bans. One clear standard answers both questions at once, where you can build and what you must meet, which is the certainty the build actually needs. Colorado should set three plain rules: bring your own new renewable power, no potable water for cooling, and report energy and water use publicly every year. As electricity demand climbs more than 40% by 2035 (Xcel), bringing new power online means AI growth eases the load on the grid families rely on instead of straining it.",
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
      "Legal basis for the named harms: federal PROTECT Act (CSAM), TAKE IT DOWN Act (deepfakes), tort and consumer-protection law (chatbot and companion harms), insurance bad-faith law (claim denial), and the Sherman Act (price-fixing). The named harms are Colorado AI framework proposals. Colorado is one of only a few states that has not yet updated its own child-exploitation statute to include AI-generated images, and the framework recommends adding AI-generated CSAM to the state definition, a clean child-safety fix that aligns Colorado law with federal law.",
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
      "The chance is to give Coloradans their time and money back, and make government work the way people deserve. Colorado can stop waste and fraud, process routine licenses and permits in a day instead of weeks, and use AI to clear outdated rules. Other states have proven the pieces. Colorado can be the first to do all three.",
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
      "The point of building the AI economy here is what it does for Coloradans, durable jobs, a share of the wealth it creates, and a lower cost of living as AI makes essentials cheaper. The AI economy will be one of the largest in history, and Colorado can make itself the capital of it in the country. Colorado already draws about $5 billion a year in federal research funding, part of a broader federal footprint of about $38 billion a year, and the next administration can grow that research base by $2.5 billion a year in new AI-economy investment by the end of 2030. The opportunity runs in three parts. Colorado can make the photonic chips AI runs on, power them with renewable energy now and unlimited fusion on the horizon, and invent what comes next, because the nation's largest quantum cluster is here to design the materials the next chips and the next grid will be made of.",
    claims: [
      {
        icon: "factory",
        claim: "Colorado already makes the chips AI runs on, and can double the jobs by 2035",
        prose:
          "The next leap in chips is photonic, computing and moving data with light at a fraction of the energy, heat, and cooling water of the electronics they replace. That cooler compute is the direct answer to the fear behind Denver's data-center moratorium. Colorado can make these chips on the mature manufacturing nodes it already runs, no bleeding-edge fab required, and the full value chain is here, from materials to design to the only flexible-substrate foundry outside Asia.",
        visuals: [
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
          "AI's real limit is power, and Colorado can make that its advantage. Pairing new data centers with new wind, sun, geothermal, and storage turns AI's appetite for power into the largest renewable-energy build the state has ever done, adding renewable supply to the grid rather than draining it, and in time into unlimited fusion. Geothermal, the renewable that runs around the clock, is the always-on power a data center needs. Colorado already manufactures wind, solar, and batteries, runs a nation-leading geothermal program, anchors the nation's renewable-energy lab, and is building the ATLAS laser-fusion research facility at CSU.",
        visuals: [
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
          "Quantum computing is the discovery engine. Designing better materials, the cheaper chips, the better batteries and superconductors, the next generation of fusion magnets the first two cards depend on, is a quantum problem ordinary computers cannot solve. Colorado holds the strongest hand in the country, the nation's largest quantum cluster and the deep science behind it, and Quantinuum, which in 2025 measured the electron-pairing behind superconductivity on its Helios machine. No material designed by a quantum computer is in use yet, and that is exactly the race Colorado intends to win.",
        visuals: [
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
    enabler: {
      eyebrow: "The foundation",
      heading: "The environment that lets builders build",
      prose:
        "None of this happens without builders, so the environment underneath all three is part of the pillar. Colorado ranks third in the nation by tech-economy concentration, about 10% of employment and 20% of GDP, and the framework's thresholds never touch a Colorado startup. The universities and the Boulder national labs are the research engine, and the workforce build runs on apprenticeships, the model the top innovation economies use. Fast-track permitting, university commercialization support, and a startup-accessible Colorado Responsible AI designation keep the chips, the energy, and the quantum work being done here.",
    },
    abundance: {
      eyebrow: "What it is all for",
      heading: "Abundance is the point",
      prose:
        "Chips, energy, and quantum are what Colorado builds. Abundance is what they are for. The build creates durable, hard-to-automate jobs. Coloradans share in the wealth it creates as owners. And as AI drives down the cost of essentials, a Coloradan's dollar buys more. The pillar is judged by one thing, whether the AI era leaves a normal Coloradan better off.",
    },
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

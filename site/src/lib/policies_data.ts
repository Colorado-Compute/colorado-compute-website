// Verified policy metrics and calculators for /policies/.

export interface NamedHarm {
  id: number;
  title: string;
  statute: string;
  detail: string;
}

export interface ReformBrief {
  id: string;
  tabLabel: string;
  headline: string;
  metrics: Array<{ label: string; value: string }>;
  summary: string;
  repoUrl: string;
}

export const NAMED_HARMS: NamedHarm[] = [
  {
    id: 1,
    title: "AI-generated CSAM",
    statute: "C.R.S. § 18-6-403 + federal PROTECT Act standard",
    detail: "Covers fully synthetic imagery indistinguishable from a real minor.",
  },
  {
    id: 2,
    title: "Non-consensual sexual deepfakes",
    statute: "Direct corporate + individual liability",
    detail: "Gives every harmed person clear statutory recourse.",
  },
  {
    id: 3,
    title: "Manipulation preceding self-harm",
    statute: "Documented psychological harm",
    detail: "Holds makers accountable when products encourage suicide or self-harm.",
  },
  {
    id: 4,
    title: "Emotional-dependency monetization",
    statute: "AI companion consumer safeguard",
    detail: "Stops exploitative commercial loops engineered against vulnerable users.",
  },
  {
    id: 5,
    title: "Automated denial of essential care",
    statute: "Aligns with C.R.S. § 10-3-1116 bad-faith remedies",
    detail: "Prevents black-box insurance or benefit denials without human accountability.",
  },
  {
    id: 6,
    title: "Algorithmic price-fixing",
    statute: "Housing and essentials collusion bar",
    detail: "Blocks coordinated pricing algorithms that inflate Colorado living costs.",
  },
];

export function calcHarmPenalty(revenueMillions: number): {
  revenueLabel: string;
  lowLabel: string;
  highLabel: string;
} {
  const lowM = Math.round(revenueMillions * 0.05);
  const highM = Math.round(revenueMillions * 0.07);
  const fmt = (m: number) => (m >= 1000 ? `$${(m / 1000).toFixed(m % 1000 === 0 ? 0 : 1)}B` : `$${m}M`);
  return {
    revenueLabel: fmt(revenueMillions),
    lowLabel: fmt(lowM),
    highLabel: fmt(highM),
  };
}

export function calcSoloLlcStatus(claimDollars: number): {
  amountLabel: string;
  currentLaw: string;
  proposedLaw: string;
} {
  const formatted = `$${claimDollars.toLocaleString("en-US")}`;
  if (claimDollars <= 15000) {
    return {
      amountLabel: formatted,
      currentLaw: "Permitted today (at or below the $15,000 C.R.S. § 13-1-127 threshold).",
      proposedLaw: "Permitted in all Colorado trial courts by verified sole-owner affidavit.",
    };
  }
  return {
    amountLabel: formatted,
    currentLaw: "Blocked above $15,000 today: single-member LLC must hire counsel or face dismissal.",
    proposedLaw: "Permitted pro se in District Court for verified 100% single-member LLCs.",
  };
}

export const REFORM_BRIEFS: ReformBrief[] = [
  {
    id: "open-weight",
    tabLabel: "Open-Weight Mandate",
    headline: "Transparency is the only safety measure that works.",
    metrics: [
      { label: "Commercial Lab Requirement", value: "Open Weights + Open Data" },
      { label: "Pre-Market Licensing", value: "None (0 Bureaucracy)" },
      { label: "NIST RMF Safe Harbor", value: "Voluntary w/ Cure" },
      { label: "Governor's Council", value: "Convenes by Apr 12, 2027" },
    ],
    summary: "Public weights and open training corpora let builders and citizens verify behavior directly.",
    repoUrl: "https://github.com/Colorado-Compute/colorado-compute-policies/blob/main/policies/open_weight_transparency_mandate.md",
  },
  {
    id: "voter-first",
    tabLabel: "Voter-First Elections",
    headline: "One open ballot, Final Four ranked-choice voting, and local pilots first.",
    metrics: [
      { label: "CO Unaffiliated Voters", value: "50.85% (2,034,154)" },
      { label: "Open Primary Access", value: "1 All-Candidate Ballot" },
      { label: "General Winner Rule", value: "Final Four >50% RCV" },
      { label: "SB 24-210 Municipal Pilots", value: "12 Cities Before Statewide" },
    ],
    summary: "Universal Vote at Home and open ballots give unaffiliated voters equal primary say.",
    repoUrl: "https://github.com/Colorado-Compute/colorado-compute-policies/blob/main/policies/voter_first_elections_and_primaries.md",
  },
  {
    id: "districts",
    tabLabel: "90° Districts & 4/8/12 Terms",
    headline: "Clean orthogonal boundaries certified by a 12-member Citizen Commission.",
    metrics: [
      { label: "CO / US House Districts", value: "8 CO / 435 U.S." },
      { label: "Max Aspect / CO Actual", value: "2.50:1 Cap / 2.20:1 CO" },
      { label: "Max Census Tract Deviation", value: "0.333% (1-Person Snap)" },
      { label: "Unified Term Cadence", value: "4 / 8 / 12 Years" },
    ],
    summary: "Every cut stays at 90 degrees on a 10-year cycle with unified branch terms.",
    repoUrl: "https://github.com/Colorado-Compute/colorado-compute-policies/blob/main/policies/governance_and_rectangular_districts.md",
  },
  {
    id: "square-co",
    tabLabel: "Square Colorado & Power Corridor",
    headline: "Audit 104.05°W border geometry alongside Eastern Plains wind protection.",
    metrics: [
      { label: "Area Kept / NE / KS", value: "71.4% / 7.0% / 21.6%" },
      { label: "Compute & Chip Hubs Lost", value: "0 (Comanche 28.8 mi W)" },
      { label: "Power Pathway Corridor", value: "$1.7B to $2.0B · 550 to 650 mi · 3,500 to 5,500 MW" },
      { label: "Constitutional Gate", value: "U.S. Const. Art. IV, Sec. 3" },
    ],
    summary: "Interstate compact protections shield Eastern Plains transmission while keeping fiscal reform local.",
    repoUrl: "https://github.com/Colorado-Compute/colorado-compute-policies/blob/main/policies/square_colorado_analysis.md",
  },
];

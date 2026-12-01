// Shared typed data and deterministic solar-calendar math for /compute/.
// Works at build time (SSR) and client time without any runtime dependencies.

export interface LadderRung {
  level: number;
  name: string;
  place: string;
  gnome: string;
  icon: string;
  pillar: "lead" | "protect" | "govern";
  horizon: string;
  powerPct: number;
  waterPct: number;
  powerText: string;
  waterText: string;
  summary: string;
}

export interface StackScenario {
  id: "low" | "base" | "high";
  label: string;
  totalLabel: string;
  stateGeneralFund: string;
  privateAndTaxCreditPct: number;
  grantsAndMatchPct: number;
  vendorDiscountPct: number;
  caption: string;
}

export interface SolarConversion {
  isoDate: string;
  year: number;
  isBreak: boolean;
  dayOfYear: number;
  blockCode: string;
  blockName: string;
  dayInBlock: number;
  weekInMonth: number | null;
  dayOfWeekLabel: string;
  workStatus: string;
  note: string;
}

export const COMPUTE_LADDER: LadderRung[] = [
  {
    level: 1,
    name: "Personal computer",
    place: "The Home Workbench",
    gnome: "The Maker",
    icon: "cpu",
    pillar: "lead",
    horizon: "Today",
    powerPct: 22,
    waterPct: 100,
    powerText: "Takes a little wall power",
    waterText: "Zero cooling water",
    summary: "Run transparent open-weight intelligence right on your desk.",
  },
  {
    level: 2,
    name: "Data center",
    place: "The Gatehouse",
    gnome: "The Warden",
    icon: "shield-check",
    pillar: "protect",
    horizon: "Today (Rules)",
    powerPct: 45,
    waterPct: 80,
    powerText: "New renewable supply matched",
    waterText: "Zero municipal drinking water",
    summary: "Colorado rules protect ratepayers with new renewable power and public annual telemetry.",
  },
  {
    level: 3,
    name: "Solar computer",
    place: "The Sunlit Campus Workshop",
    gnome: "The Miner + Maker",
    icon: "sun",
    pillar: "lead",
    horizon: "Vision: 2027 to 2028",
    powerPct: 68,
    waterPct: 100,
    powerText: "Neutral: sunlight + BESS storage",
    waterText: "Neutral: closed-loop dry cooling",
    summary: "University and builder clusters can run on sunlight plus batteries, keeping utility bills flat.",
  },
  {
    level: 4,
    name: "Planetary computer",
    place: "The Geothermal Hall",
    gnome: "The Miner",
    icon: "globe",
    pillar: "lead",
    horizon: "Vision: 2029+",
    powerPct: 90,
    waterPct: 92,
    powerText: "Gives back 24/7 baseload electricity",
    waterText: "Returns district heat + treated water",
    summary: "Geothermal compute can return surplus baseload power, district heat, and treated water to towns.",
  },
  {
    level: 5,
    name: "Star computer",
    place: "The Star Works",
    gnome: "All Guild Crews",
    icon: "atom",
    pillar: "lead",
    horizon: "Horizon: 2030s+",
    powerPct: 100,
    waterPct: 100,
    powerText: "Future horizon: abundant energy",
    waterText: "Future horizon: net water positive",
    summary: "No fusion plant sells electricity today. CSU ATLAS builds research capacity toward 2030s sites.",
  },
];

export const QUANTUM_BESIDE = {
  name: "Quantum",
  place: "Stargazer's Observatory",
  gnome: "The Stargazer",
  icon: "lightbulb",
  horizon: "Discovery Layer",
  summary: "NIST, CU Boulder, JILA, and Elevate Quantum invent next-generation photonic and quantum hardware.",
};

export const SOLAR_SCENARIOS: StackScenario[] = [
  {
    id: "low",
    label: "Low ($38.25M)",
    totalLabel: "$38.25M",
    stateGeneralFund: "$0",
    privateAndTaxCreditPct: 58,
    grantsAndMatchPct: 18,
    vendorDiscountPct: 24,
    caption: "Starter modular BTM solar + sodium-ion BESS cluster with zero new state general fund spend.",
  },
  {
    id: "base",
    label: "Base ($56M)",
    totalLabel: "$56.00M",
    stateGeneralFund: "$0",
    privateAndTaxCreditPct: 52,
    grantsAndMatchPct: 13,
    vendorDiscountPct: 35,
    caption: "Flagship university + builder cluster toward $64.8M total with $1M local match and ~$20M vendor bid discount.",
  },
  {
    id: "high",
    label: "High ($93M)",
    totalLabel: "$93.00M",
    stateGeneralFund: "$0",
    privateAndTaxCreditPct: 60,
    grantsAndMatchPct: 15,
    vendorDiscountPct: 25,
    caption: "Multi-site Front Range optical-interconnect expansion pairing VNEM solar with BTM storage.",
  },
];

// 2026 Colorado Solar Calendar blocks (common 365-day year anchored to 2026-03-20 Vernal Equinox MST).
interface SolarBlock {
  code: string;
  name: string;
  days: number;
  isBreak: boolean;
  startDoy: number;
  note: string;
}

const RAW_2026_BLOCKS: Array<[string, string, number, boolean, string]> = [
  ["M01", "M01 Spring 1 (Sp1)", 28, false, "Vernal Equinox begins the solar year cleanly on Monday."],
  ["M02", "M02 Spring 2 (Sp2)", 35, false, "Five-week mid-spring expansion matches orbital geometry."],
  ["M03", "M03 Spring 3 (Sp3)", 28, false, "Completes 13 intact Spring workweeks."],
  ["BRK-SUM", "Summer Solstice Break", 2, true, "Two-day solstice transition linking a 5-day break with Friday to Sunday."],
  ["M04", "M04 Summer 1 (Su1)", 28, false, "Summer Solstice lands directly on M04 Day 1, Monday."],
  ["M05", "M05 Summer 2 (Su2)", 35, false, "Five-week mid-summer expansion near Earth's aphelion."],
  ["M06", "M06 Summer 3 (Su3)", 28, false, "Completes 13 intact Summer workweeks."],
  ["BRK-AUT", "Autumn Equinox Break", 2, true, "Two-day equinox pause before Autumn begins Monday."],
  ["M07", "M07 Autumn 1 (Au1)", 28, false, "Autumn Equinox lands directly on M07 Day 1, Monday."],
  ["M08", "M08 Autumn 2 (Au2)", 28, false, "Uniform four-week perihelion cadence."],
  ["M09", "M09 Autumn 3 (Au3)", 28, false, "Completes 12 Autumn workweeks before Winter Holiday."],
  ["BRK-WIN", "Winter Solstice Holiday", 6, true, "Six holiday days pair with the prior 3-day weekend for 9 consecutive days off."],
  ["M10", "M10 Winter 1 (Wi1)", 28, false, "Winter Solstice lands directly on M10 Day 1, Monday."],
  ["M11", "M11 Winter 2 (Wi2)", 28, false, "Fastest orbital motion near January perihelion."],
  ["M12", "M12 Winter 3 (Wi3)", 28, false, "Completes 50 unbroken workweeks (200 workdays total)."],
  ["BRK-SPR", "Spring Equinox Renewal", 5, true, "Five renewal days pair with the weekend for 8 consecutive days off before New Year."],
];

const BLOCKS_2026: SolarBlock[] = [];
let acc = 1;
for (const [code, name, days, isBreak, note] of RAW_2026_BLOCKS) {
  BLOCKS_2026.push({ code, name, days, isBreak, startDoy: acc, note });
  acc += days;
}

const WEEKDAYS = [
  "Monday (Work 1 of 4)",
  "Tuesday (Work 2 of 4)",
  "Wednesday (Work 3 of 4)",
  "Thursday (Work 4 of 4)",
  "Friday (Rest 1 of 3)",
  "Saturday (Rest 2 of 3)",
  "Sunday (Rest 3 of 3)",
];

function parseUtcDate(isoDate: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) throw new Error(`Invalid ISO date: ${isoDate}`);
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) {
    throw new Error(`Calendar date out of range: ${isoDate}`);
  }
  return dt;
}

/** Converts any 2026 solar-year Gregorian date (2026-03-20 to 2027-03-19) deterministically. */
export function toColoradoSolar(isoDate: string): SolarConversion {
  const anchor = Date.UTC(2026, 2, 20);
  const target = parseUtcDate(isoDate).getTime();
  const rawOffset = Math.round((target - anchor) / 86_400_000);

  if (rawOffset < 0 || rawOffset >= 365) {
    const doy = ((rawOffset % 365) + 365) % 365 + 1;
    const solarYear = 2026 + Math.floor(rawOffset / 365);
    const blk = BLOCKS_2026.find((b) => doy >= b.startDoy && doy < b.startDoy + b.days)!;
    const dayInBlock = doy - blk.startDoy + 1;
    const dow = blk.isBreak ? -1 : (dayInBlock - 1) % 7;
    return {
      isoDate,
      year: solarYear,
      isBreak: blk.isBreak,
      dayOfYear: doy,
      blockCode: blk.code,
      blockName: blk.name,
      dayInBlock,
      weekInMonth: blk.isBreak ? null : Math.floor((dayInBlock - 1) / 7) + 1,
      dayOfWeekLabel: blk.isBreak ? "Cardinal Holiday Day" : WEEKDAYS[dow],
      workStatus: blk.isBreak ? "Cardinal Seasonal Break" : dow < 4 ? "Workday (4-On)" : "Weekend Rest (3-Off)",
      note: `${blk.note} Anchor shown using 365-day Solar Year pattern.`,
    };
  }

  const doy = rawOffset + 1;
  const blk = BLOCKS_2026.find((b) => doy >= b.startDoy && doy < b.startDoy + b.days)!;
  const dayInBlock = doy - blk.startDoy + 1;
  const dow = blk.isBreak ? -1 : (dayInBlock - 1) % 7;
  return {
    isoDate,
    year: 2026,
    isBreak: blk.isBreak,
    dayOfYear: doy,
    blockCode: blk.code,
    blockName: blk.name,
    dayInBlock,
    weekInMonth: blk.isBreak ? null : Math.floor((dayInBlock - 1) / 7) + 1,
    dayOfWeekLabel: blk.isBreak ? "Cardinal Holiday Day" : WEEKDAYS[dow],
    workStatus: blk.isBreak ? "Cardinal Seasonal Break" : dow < 4 ? "Workday (4-On)" : "Weekend Rest (3-Off)",
    note: blk.note,
  };
}

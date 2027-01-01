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

export type CalendarSystem = "holocene" | "roman";
export type LunarPhaseKind = "New" | "First" | "Full" | "Last";

export interface HoloceneEarthDate {
  isoDate: string;
  holoceneYear: number;
  dayOfYear: number;
  yearLength: number;
  quarter: number;
  quarterName: string;
  monthIndex: number;
  monthName: string;
  monthLength: number;
  dayInMonth: number;
  solarArcDeg: number;
  lunarDayLabel: string;
  lunarPhaseKind: LunarPhaseKind;
  lunarGlyph: string;
  lunarOffsetDays: number;
  formattedFull: string;
  formattedCompact: string;
  romanLabel: string;
  isCardinal: boolean;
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

// Holocene Earth Calendar (HEC) canonical math (Jean Meeus Ch. 27 equinox + Ch. 49 lunar phases, 105W MST).
const MST_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

const HEC_MONTHS: ReadonlyArray<{
  readonly name: string;
  readonly quarter: number;
  readonly quarterName: string;
  readonly baseDays: number;
  readonly arcDeg: number;
  readonly note: string;
}> = [
  { name: "Monena", quarter: 1, quarterName: "Q1 Spring", baseDays: 31, arcDeg: 0, note: "Vernal Equinox locks Monena 1 at 0 deg solar longitude." },
  { name: "Dimena", quarter: 1, quarterName: "Q1 Spring", baseDays: 31, arcDeg: 30, note: "Rapid daylight climb across 30 to 60 deg." },
  { name: "Trimena", quarter: 1, quarterName: "Q1 Spring", baseDays: 31, arcDeg: 60, note: "Peak spring photoperiod expansion." },
  { name: "Tetrena", quarter: 2, quarterName: "Q2 Summer", baseDays: 31, arcDeg: 90, note: "Summer Solstice opens Tetrena (2026-06-21 = Tetrena 1; +/- 1d across 33yr cycle)." },
  { name: "Pentena", quarter: 2, quarterName: "Q2 Summer", baseDays: 31, arcDeg: 120, note: "Peak continental thermal lag (~+35d after solstice)." },
  { name: "Hexena", quarter: 2, quarterName: "Q2 Summer", baseDays: 31, arcDeg: 150, note: "Late summer warmth as daylight declines." },
  { name: "Heptena", quarter: 3, quarterName: "Q3 Autumn", baseDays: 30, arcDeg: 180, note: "Autumn Equinox opens Heptena (2026-09-22 = Heptena 1; +/- 1d across 33yr cycle)." },
  { name: "Octena", quarter: 3, quarterName: "Q3 Autumn", baseDays: 30, arcDeg: 210, note: "Rapid cooling and geomagnetic equinox tail." },
  { name: "Ennena", quarter: 3, quarterName: "Q3 Autumn", baseDays: 30, arcDeg: 240, note: "Deepening evening darkness approaching winter solstice." },
  { name: "Decena", quarter: 4, quarterName: "Q4 Winter", baseDays: 30, arcDeg: 270, note: "Winter Solstice opens Decena (2026-12-21 = Decena 1, Sgr A* axis; +/- 1d across 33yr cycle)." },
  { name: "Hendena", quarter: 4, quarterName: "Q4 Winter", baseDays: 30, arcDeg: 300, note: "Peak continental winter cold (~+33d after solstice)." },
  { name: "Dodena", quarter: 4, quarterName: "Q4 Winter", baseDays: 29, arcDeg: 330, note: "Final arc before the next Vernal Equinox (30d in leap years)." },
];

const ROMAN_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

const EQUINOX_TERMS: ReadonlyArray<readonly [number, number, number]> = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
  [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
  [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
  [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
  [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
  [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
  [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
];

function vernalEquinoxMstMidnight(gregYear: number): number {
  const y = (gregYear - 2000) / 1000;
  const jde0 = 2451623.80984 + 365242.37404 * y + 0.05169 * y * y - 0.00411 * y * y * y - 0.00057 * y * y * y * y;
  const T = (jde0 - 2451545.0) / 36525.0;
  const W = 35999.373 * T - 2.47;
  const dL = 1 + 0.0334 * Math.cos((W * Math.PI) / 180) + 0.0007 * Math.cos((2 * W * Math.PI) / 180);
  let S = 0;
  for (const [A, B, C] of EQUINOX_TERMS) S += A * Math.cos(((B + C * T) * Math.PI) / 180);
  const jdUtc = jde0 + (0.00001 * S) / dL - 69 / 86400;
  const utcMs = (jdUtc - 2440587.5) * DAY_MS;
  return Math.floor((utcMs - MST_OFFSET_MS) / DAY_MS) * DAY_MS;
}

function lunarPhaseMstDayMs(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const rad = Math.PI / 180;
  const jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * rad;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * rad;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * rad;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * rad;
  const q = Math.round(((((k % 1) + 1) % 1) * 4)) % 4;
  let corr = 0;
  if (q === 0 || q === 2) {
    const c1 = q === 0 ? -0.40720 : -0.40614;
    const c2 = q === 0 ? 0.17241 : 0.17302;
    const c3 = q === 0 ? 0.01608 : 0.01614;
    const c4 = q === 0 ? 0.01039 : 0.01043;
    const c5 = q === 0 ? 0.00739 : 0.00734;
    const c6 = q === 0 ? -0.00514 : -0.00515;
    const c7 = q === 0 ? 0.00208 : 0.00209;
    corr = c1 * Math.sin(Mp) + c2 * E * Math.sin(M) + c3 * Math.sin(2 * Mp) + c4 * Math.sin(2 * F)
      + c5 * E * Math.sin(Mp - M) + c6 * E * Math.sin(Mp + M) + c7 * E * E * Math.sin(2 * M)
      - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) + 0.00056 * E * Math.sin(2 * Mp + M)
      - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F)
      - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(O);
  } else {
    corr = -0.62801 * Math.sin(Mp) + 0.17172 * E * Math.sin(M) - 0.01183 * E * Math.sin(Mp + M) + 0.00862 * Math.sin(2 * Mp)
      + 0.00804 * Math.sin(2 * F) + 0.00454 * E * Math.sin(Mp - M) + 0.00204 * E * E * Math.sin(2 * M)
      - 0.00180 * Math.sin(Mp - 2 * F) - 0.00070 * Math.sin(Mp + 2 * F) - 0.00040 * Math.sin(3 * Mp)
      - 0.00034 * E * Math.sin(2 * Mp - M) + 0.00032 * E * Math.sin(M + 2 * F) + 0.00032 * E * Math.sin(M - 2 * F)
      - 0.00028 * E * E * Math.sin(Mp + 2 * M) + 0.00027 * E * Math.sin(2 * Mp + M) - 0.00017 * Math.sin(O);
    const W = 0.00306 - 0.00038 * E * Math.cos(M) + 0.00026 * Math.cos(Mp) - 0.00002 * Math.cos(Mp - M)
      + 0.00002 * Math.cos(Mp + M) + 0.00002 * Math.cos(2 * F);
    corr += q === 1 ? W : -W;
  }
  const utcMs = (jde + corr - 69 / 86400 - 2440587.5) * DAY_MS;
  return Math.floor((utcMs - MST_OFFSET_MS) / DAY_MS) * DAY_MS;
}

const PHASE_META: ReadonlyArray<{ readonly kind: LunarPhaseKind; readonly glyph: string; readonly prefix: string }> = [
  { kind: "New", glyph: "○", prefix: "Seed" },
  { kind: "First", glyph: "◐", prefix: "Glow" },
  { kind: "Full", glyph: "●", prefix: "Wane" },
  { kind: "Last", glyph: "◑", prefix: "Still" },
];

/** Converts any Gregorian YYYY-MM-DD date to the locked Holocene Earth Calendar (105W MST). */
export function toHoloceneEarth(isoDate: string): HoloceneEarthDate {
  const target = parseUtcDate(isoDate);
  const targetMs = target.getTime();
  const gYear = target.getUTCFullYear();
  let eqYear = gYear;
  let eqStart = vernalEquinoxMstMidnight(eqYear);
  if (targetMs < eqStart) {
    eqYear = gYear - 1;
    eqStart = vernalEquinoxMstMidnight(eqYear);
  }
  const nextEqStart = vernalEquinoxMstMidnight(eqYear + 1);
  const yearLength = Math.round((nextEqStart - eqStart) / DAY_MS);
  const doy = Math.round((targetMs - eqStart) / DAY_MS) + 1;
  const holoceneYear = eqYear + 9700;

  let rem = doy;
  let mIdx = 0;
  let mLen = 31;
  for (let i = 0; i < HEC_MONTHS.length; i++) {
    const len = i === 11 ? (yearLength >= 366 ? 30 : 29) : HEC_MONTHS[i].baseDays;
    if (rem <= len) {
      mIdx = i;
      mLen = len;
      break;
    }
    rem -= len;
  }
  const meta = HEC_MONTHS[mIdx];
  const dayInMonth = rem;
  const solarArcDeg = Number((meta.arcDeg + ((dayInMonth - 1) / mLen) * 30).toFixed(1)); // Linear arc estimate within 30 deg month

  // Find latest exact lunar phase at or before targetMs (MST civil date).
  const approxK = (targetMs / DAY_MS + 2440587.5 - 2451550.09766) / 29.530588861;
  const startStep = Math.floor(approxK * 4) - 2;
  let bestStep = startStep;
  let bestMs = lunarPhaseMstDayMs(startStep / 4);
  for (let step = startStep + 1; step <= startStep + 6; step++) {
    const pMs = lunarPhaseMstDayMs(step / 4);
    if (pMs <= targetMs && pMs >= bestMs) {
      bestMs = pMs;
      bestStep = step;
    }
  }
  const qIdx = ((bestStep % 4) + 4) % 4;
  const phase = PHASE_META[qIdx];
  const offset = Math.round((targetMs - bestMs) / DAY_MS);
  const lunarDayLabel = offset === 0 ? phase.kind : `${phase.prefix} ${offset}`;
  const romanLabel = `${ROMAN_SHORT[target.getUTCMonth()]} ${target.getUTCDate()}, ${gYear}`;

  return {
    isoDate,
    holoceneYear,
    dayOfYear: doy,
    yearLength,
    quarter: meta.quarter,
    quarterName: meta.quarterName,
    monthIndex: mIdx + 1,
    monthName: meta.name,
    monthLength: mLen,
    dayInMonth,
    solarArcDeg,
    lunarDayLabel,
    lunarPhaseKind: phase.kind,
    lunarGlyph: phase.glyph,
    lunarOffsetDays: offset,
    formattedFull: `${lunarDayLabel}, ${meta.name} ${dayInMonth}, ${holoceneYear}`,
    formattedCompact: `${meta.name} ${dayInMonth}, ${holoceneYear}`,
    romanLabel,
    isCardinal: (mIdx === 0 || mIdx === 3 || mIdx === 6 || mIdx === 9) && dayInMonth === 1,
    note: `${meta.note} Roman Empire compatibility: ${romanLabel}.`,
  };
}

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

// Holocene Earth Calendar (HEC v2) canonical math: Pure Kepler Wave, global UTC (0 deg), hemisphere-neutral labels.
// Jean Meeus Ch. 27 Northward Equinox + Ch. 49 lunar phases.
const DAY_MS = 86_400_000;

const HEC_MONTHS: ReadonlyArray<{
  readonly name: string;
  readonly quarter: number;
  readonly quarterName: string;
  readonly baseDays: number;
  readonly arcDeg: number;
  readonly note: string;
}> = [
  { name: "Monena", quarter: 1, quarterName: "Q1 Northward", baseDays: 30, arcDeg: 0, note: "Northward Equinox locks Monena 1 at 0 deg (31d in UTC leap years)." },
  { name: "Dimena", quarter: 1, quarterName: "Q1 Northward", baseDays: 31, arcDeg: 30, note: "Slowing toward Aphelion across 30 to 60 deg." },
  { name: "Trimena", quarter: 1, quarterName: "Q1 Northward", baseDays: 31, arcDeg: 60, note: "Approaching North Solstice." },
  { name: "Tetrena", quarter: 2, quarterName: "Q2 North", baseDays: 32, arcDeg: 90, note: "North Solstice opens Tetrena (32d slowest Aphelion arc; +/- 1d across cycle)." },
  { name: "Pentena", quarter: 2, quarterName: "Q2 North", baseDays: 31, arcDeg: 120, note: "Peak continental thermal lag (~+35d after solstice)." },
  { name: "Hexena", quarter: 2, quarterName: "Q2 North", baseDays: 31, arcDeg: 150, note: "Accelerating toward Southward Equinox." },
  { name: "Heptena", quarter: 3, quarterName: "Q3 Southward", baseDays: 30, arcDeg: 180, note: "Southward Equinox opens Heptena (+/- 1d across cycle)." },
  { name: "Octena", quarter: 3, quarterName: "Q3 Southward", baseDays: 30, arcDeg: 210, note: "Peak geomagnetic equinox coupling tail." },
  { name: "Ennena", quarter: 3, quarterName: "Q3 Southward", baseDays: 30, arcDeg: 240, note: "Approaching South Solstice." },
  { name: "Decena", quarter: 4, quarterName: "Q4 South", baseDays: 29, arcDeg: 270, note: "South Solstice opens Decena (29d fastest Perihelion arc, Sgr A* axis; +/- 1d)." },
  { name: "Hendena", quarter: 4, quarterName: "Q4 South", baseDays: 30, arcDeg: 300, note: "Peak continental thermal lag (~+33d after solstice)." },
  { name: "Dodena", quarter: 4, quarterName: "Q4 South", baseDays: 30, arcDeg: 330, note: "Final 30d arc before the next Northward Equinox." },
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

function northwardEquinoxUtcMidnight(gregYear: number): number {
  const y = (gregYear - 2000) / 1000;
  const jde0 = 2451623.80984 + 365242.37404 * y + 0.05169 * y * y - 0.00411 * y * y * y - 0.00057 * y * y * y * y;
  const T = (jde0 - 2451545.0) / 36525.0;
  const W = 35999.373 * T - 2.47;
  const dL = 1 + 0.0334 * Math.cos((W * Math.PI) / 180) + 0.0007 * Math.cos((2 * W * Math.PI) / 180);
  let S = 0;
  for (const [A, B, C] of EQUINOX_TERMS) S += A * Math.cos(((B + C * T) * Math.PI) / 180);
  const jdUtc = jde0 + (0.00001 * S) / dL - 69 / 86400;
  const utcMs = (jdUtc - 2440587.5) * DAY_MS;
  return Math.floor(utcMs / DAY_MS) * DAY_MS;
}

function lunarPhaseUtcDayMs(k: number): number {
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
  return Math.floor(utcMs / DAY_MS) * DAY_MS;
}

const PHASE_META: ReadonlyArray<{ readonly kind: LunarPhaseKind; readonly glyph: string; readonly prefix: string }> = [
  { kind: "New", glyph: "○", prefix: "Seed" },
  { kind: "First", glyph: "◐", prefix: "Glow" },
  { kind: "Full", glyph: "●", prefix: "Wane" },
  { kind: "Last", glyph: "◑", prefix: "Still" },
];

/** Converts any Gregorian YYYY-MM-DD date to the locked Holocene Earth Calendar v2 (Global UTC). */
export function toHoloceneEarth(isoDate: string): HoloceneEarthDate {
  const target = parseUtcDate(isoDate);
  const targetMs = target.getTime();
  const gYear = target.getUTCFullYear();
  let eqYear = gYear;
  let eqStart = northwardEquinoxUtcMidnight(eqYear);
  if (targetMs < eqStart) {
    eqYear = gYear - 1;
    eqStart = northwardEquinoxUtcMidnight(eqYear);
  }
  const nextEqStart = northwardEquinoxUtcMidnight(eqYear + 1);
  const yearLength = Math.round((nextEqStart - eqStart) / DAY_MS);
  const doy = Math.round((targetMs - eqStart) / DAY_MS) + 1;
  const holoceneYear = eqYear + 9700;

  let rem = doy;
  let mIdx = 0;
  let mLen = 30;
  for (let i = 0; i < HEC_MONTHS.length; i++) {
    const len = i === 0 ? (yearLength >= 366 ? 31 : 30) : HEC_MONTHS[i].baseDays;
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

  // Find latest exact lunar phase at or before targetMs (global UTC civil date).
  const approxK = (targetMs / DAY_MS + 2440587.5 - 2451550.09766) / 29.530588861;
  const startStep = Math.floor(approxK * 4) - 2;
  let bestStep = startStep;
  let bestMs = lunarPhaseUtcDayMs(startStep / 4);
  for (let step = startStep + 1; step <= startStep + 6; step++) {
    const pMs = lunarPhaseUtcDayMs(step / 4);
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

export type MatrixLocation = "boulder" | "null";

export interface MatrixDayCell {
  iso: string;
  dayNum: number;
  hecCompact: string;
  lunarLabel: string;
  glyph: string;
  dayLenHours: number;
  tempC: number;
  tide: number;
  geoPct: number;
  brightEve: boolean;
  isGeoPeak: boolean;
  isPeakKing: boolean;
  milestone: string;
}

export interface MatrixRow {
  label: string;
  days: number;
  color: string;
  card: boolean;
  cells: MatrixDayCell[];
}

export interface MatrixDataset {
  mode: CalendarSystem;
  loc: MatrixLocation;
  title: string;
  subtitle: string;
  rows: MatrixRow[];
  brightEveCount: number;
  geoPeakCount: number;
}

const MATRIX_DEG = Math.PI / 180;
const MATRIX_PERI_SOL_MS = Date.UTC(2026, 0, 3, 17, 15, 0);
const MATRIX_PERIGEE_MS = Date.UTC(2026, 11, 24, 8, 31, 0);
const MATRIX_ANCHOR_MS = Date.UTC(2026, 2, 20, 0, 0, 0);
const MATRIX_ANOM_YR = 365.2596364;
const MATRIX_ANOM_MO = 27.55455;
const MATRIX_ECC_S = 0.0167086;
const MATRIX_ECC_M = 0.0549;
const MATRIX_OMEGA_BAR_DEG = 283.3386;
const MATRIX_OBLIQ_RAD = 23.4393 * MATRIX_DEG;
const MATRIX_CARRINGTON = 27.275;

const MATRIX_BASE_MILESTONES = new Map<string, string>([
  ["2026-01-03", "Solar Perihelion (0.9833 AU)"],
  ["2026-02-17", "Annular Solar Eclipse (96%)"],
  ["2026-03-03", "Total Lunar Eclipse"],
  ["2026-03-20", "Northward Equinox (0 deg) · Peak Geo"],
  ["2026-06-21", "North Solstice (90 deg)"],
  ["2026-07-06", "Solar Aphelion (1.0167 AU)"],
  ["2026-08-12", "Total Solar Eclipse"],
  ["2026-08-28", "Partial Lunar Eclipse (93%)"],
  ["2026-09-23", "Southward Equinox (180 deg) · Peak Geo"],
  ["2026-12-21", "South Solstice (270 deg) · Sgr A* Axis"],
  ["2027-01-03", "Solar Perihelion (0.9833 AU)"],
  ["2027-02-06", "Annular Solar Eclipse (93%)"],
  ["2027-02-20", "Penumbral Lunar Eclipse"],
  ["2027-03-20", "Northward Equinox (0 deg) · Peak Geo"],
  ["2027-06-21", "North Solstice (90 deg)"],
  ["2027-07-05", "Solar Aphelion (1.0167 AU)"],
  ["2027-07-18", "Penumbral Lunar Eclipse (Graze)"],
  ["2027-08-02", "Total Solar Eclipse (6m 23s)"],
  ["2027-08-17", "Penumbral Lunar Eclipse"],
  ["2027-09-23", "Southward Equinox (180 deg) · Peak Geo"],
  ["2027-12-22", "South Solstice (270 deg) · Sgr A* Axis"],
]);

const ROMAN_2027_MONTHS: ReadonlyArray<{ readonly name: string; readonly days: number; readonly m: number }> = [
  { name: "Jan", days: 31, m: 0 },
  { name: "Feb", days: 28, m: 1 },
  { name: "Mar", days: 31, m: 2 },
  { name: "Apr", days: 30, m: 3 },
  { name: "May", days: 31, m: 4 },
  { name: "Jun", days: 30, m: 5 },
  { name: "Jul", days: 31, m: 6 },
  { name: "Aug", days: 31, m: 7 },
  { name: "Sep", days: 30, m: 8 },
  { name: "Oct", days: 31, m: 9 },
  { name: "Nov", days: 30, m: 10 },
  { name: "Dec", days: 31, m: 11 },
];

const HEC_COLORS = [
  "#0568A4", "#0568A4", "#0568A4",
  "#9E8107", "#9E8107", "#9E8107",
  "#C86A1B", "#C86A1B", "#C86A1B",
  "#001970", "#001970", "#001970",
] as const;

function lunarPhaseExactUtcMs(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * MATRIX_DEG;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * MATRIX_DEG;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * MATRIX_DEG;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * MATRIX_DEG;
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
  return (jde + corr - 69 / 86400 - 2440587.5) * DAY_MS;
}

function isoFromIdx(idx: number): string {
  return new Date(idx * DAY_MS).toISOString().slice(0, 10);
}

function idxFromIso(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

let cachedPhaseNodes: Array<[number, number]> | null = null;
let cachedPhaseGlyphs: Map<string, string> | null = null;
let cachedBrightEve: Set<string> | null = null;

function ensureMatrixLunarCache() {
  if (cachedPhaseNodes && cachedPhaseGlyphs && cachedBrightEve) return;
  const nodes: Array<[number, number]> = [];
  const glyphs = new Map<string, string>();
  const bright = new Set<string>();
  const glyphOrder = ["○", "◐", "●", "◑"];
  for (let k = 318; k <= 350; k++) {
    for (let q = 0; q < 4; q++) {
      const utcMs = lunarPhaseExactUtcMs(k + q * 0.25);
      const iso = new Date(utcMs).toISOString().slice(0, 10);
      nodes.push([utcMs, k + q * 0.25]);
      glyphs.set(iso, glyphOrder[q]);
      if (q === 2) {
        const idx = idxFromIso(iso);
        for (let off = -4; off <= 0; off++) bright.add(isoFromIdx(idx + off));
      }
    }
  }
  cachedPhaseNodes = nodes;
  cachedPhaseGlyphs = glyphs;
  cachedBrightEve = bright;
}

function rawPhysicalAt(iso: string, loc: MatrixLocation) {
  ensureMatrixLunarCache();
  const isNull = loc === "null";
  const latRad = (isNull ? 0.0 : 40.0) * MATRIX_DEG;
  const utcMs = Date.parse(`${iso}T12:00:00Z`);
  const dt = (utcMs - MATRIX_PERI_SOL_MS) / DAY_MS;
  let Mn = ((2 * Math.PI) / MATRIX_ANOM_YR) * dt % (2 * Math.PI);
  if (Mn < 0) Mn += 2 * Math.PI;
  let E = Mn;
  for (let i = 0; i < 6; i++) E -= (E - MATRIX_ECC_S * Math.sin(E) - Mn) / (1 - MATRIX_ECC_S * Math.cos(E));
  const nu = Math.atan2(
    Math.sqrt(1 - MATRIX_ECC_S * MATRIX_ECC_S) * Math.sin(E) / (1 - MATRIX_ECC_S * Math.cos(E)),
    (Math.cos(E) - MATRIX_ECC_S) / (1 - MATRIX_ECC_S * Math.cos(E)),
  );
  const lambda = ((MATRIX_OMEGA_BAR_DEG + (nu * 180) / Math.PI) % 360 + 360) % 360;
  const lamRad = lambda * MATRIX_DEG;
  const r = 1.000001018 * (1 - MATRIX_ECC_S * Math.cos(E));
  const decl = Math.asin(Math.sin(MATRIX_OBLIQ_RAD) * Math.sin(lamRad));
  const cosW = (Math.sin(-0.833 * MATRIX_DEG) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
  const dayLenHours = (2 * ((Math.acos(Math.max(-1, Math.min(1, cosW))) * 180) / Math.PI)) / 15;
  const tempC = isNull
    ? 27.2 + 1.6 * Math.cos(2 * (lambda - 20) * MATRIX_DEG)
    : 10.5 + 12.5 * Math.sin((lambda - 34) * MATRIX_DEG);

  let p = 0;
  const nodes = cachedPhaseNodes!;
  for (let i = 0; i < nodes.length - 1; i++) {
    const [t0, p0] = nodes[i];
    const [t1, p1] = nodes[i + 1];
    if (utcMs >= t0 && utcMs < t1) {
      p = p0 + ((utcMs - t0) / (t1 - t0)) * (p1 - p0);
      break;
    }
  }
  const frac = p - Math.floor(p);
  const mm = (2 * Math.PI * (utcMs - MATRIX_PERIGEE_MS)) / (MATRIX_ANOM_MO * DAY_MS);
  const tM = Math.pow(1 + MATRIX_ECC_M * Math.cos(mm), 3);
  const tS = 0.460 / Math.pow(r, 3);
  const tide = Math.sqrt(tM * tM + tS * tS + 2 * tM * tS * Math.cos(4 * Math.PI * frac));
  const geoEq = Math.pow(Math.cos(lamRad), 2);
  const dayFromAnchor = (utcMs - MATRIX_ANCHOR_MS) / DAY_MS;
  const geoPct = Math.round((0.55 * geoEq + 0.25 * (0.5 + 0.5 * Math.cos((2 * Math.PI * dayFromAnchor) / MATRIX_CARRINGTON)) + 0.20) * 100);
  return {
    dayLenHours,
    tempC,
    tide,
    geoPct,
    isGeoPeak: geoEq >= 0.80,
    brightEve: cachedBrightEve!.has(iso),
    glyph: cachedPhaseGlyphs!.get(iso) ?? "",
  };
}

/** Builds verified 12-month physical matrix data for Holocene Earth 11,726 or Roman Empire 2027. */
export function computeMatrixData(mode: CalendarSystem, loc: MatrixLocation = "boulder"): MatrixDataset {
  const isHec = mode === "holocene";
  const startIso = isHec ? "2026-03-20" : "2027-01-01";
  const startIdx = idxFromIso(startIso);
  const cellMap = new Map<string, MatrixDayCell>();
  let thMaxIso = startIso;
  let thMinIso = startIso;
  let thMax = -Infinity;
  let thMin = Infinity;
  let brightEveCount = 0;
  let geoPeakCount = 0;

  for (let i = 0; i < 365; i++) {
    const iso = isoFromIdx(startIdx + i);
    const cur = rawPhysicalAt(iso, loc);
    const prev = rawPhysicalAt(isoFromIdx(startIdx + i - 1), loc);
    const next = rawPhysicalAt(isoFromIdx(startIdx + i + 1), loc);
    const isPeakKing = cur.tide >= 1.56 && cur.tide >= prev.tide && cur.tide >= next.tide;
    const hec = toHoloceneEarth(iso);
    let milestone = MATRIX_BASE_MILESTONES.get(iso) ?? "";
    if (!milestone && isPeakKing) milestone = `Peak King Tide ${cur.tide.toFixed(2)}x`;
    if (cur.tempC > thMax) { thMax = cur.tempC; thMaxIso = iso; }
    if (cur.tempC < thMin) { thMin = cur.tempC; thMinIso = iso; }
    if (cur.brightEve) brightEveCount++;
    if (cur.isGeoPeak) geoPeakCount++;
    cellMap.set(iso, {
      iso,
      dayNum: 0,
      hecCompact: hec.formattedCompact,
      lunarLabel: hec.lunarDayLabel,
      glyph: cur.glyph,
      dayLenHours: cur.dayLenHours,
      tempC: cur.tempC,
      tide: cur.tide,
      geoPct: cur.geoPct,
      brightEve: cur.brightEve,
      isGeoPeak: cur.isGeoPeak,
      isPeakKing,
      milestone,
    });
  }
  const maxCell = cellMap.get(thMaxIso);
  if (maxCell) maxCell.milestone = maxCell.milestone ? `${maxCell.milestone} · Thermal Max` : "Thermal Max (+35d lag)";
  const minCell = cellMap.get(thMinIso);
  if (minCell) minCell.milestone = minCell.milestone ? `${minCell.milestone} · Thermal Min` : "Thermal Min (+33d lag)";

  const rows: MatrixRow[] = [];
  if (isHec) {
    let cursor = startIdx;
    for (let i = 0; i < HEC_MONTHS.length; i++) {
      const m = HEC_MONTHS[i];
      const cells: MatrixDayCell[] = [];
      for (let d = 1; d <= m.baseDays; d++) {
        const iso = isoFromIdx(cursor + d - 1);
        const c = cellMap.get(iso)!;
        cells.push({ ...c, dayNum: d });
      }
      rows.push({
        label: m.name,
        days: m.baseDays,
        color: HEC_COLORS[i],
        card: i === 0 || i === 3 || i === 6 || i === 9,
        cells,
      });
      cursor += m.baseDays;
    }
  } else {
    for (const rm of ROMAN_2027_MONTHS) {
      const cells: MatrixDayCell[] = [];
      for (let d = 1; d <= rm.days; d++) {
        const iso = `2027-${String(rm.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const c = cellMap.get(iso)!;
        cells.push({ ...c, dayNum: d });
      }
      rows.push({
        label: rm.name,
        days: rm.days,
        color: "#C3002F",
        card: false,
        cells,
      });
    }
  }

  return {
    mode,
    loc,
    title: isHec ? "Holocene Earth 11,726 (Pure Kepler Wave)" : "Roman Empire 2027 (Compatibility Context)",
    subtitle: loc === "null" ? "Null Island (0.0 deg N, 0.0 deg E · NOAA Station 13010 Soul)" : "Boulder (40.0 deg N, 105.3 deg W)",
    rows,
    brightEveCount,
    geoPeakCount,
  };
}

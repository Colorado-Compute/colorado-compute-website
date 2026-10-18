// One tax on land: the formula, the map ramp, and the helpers every surface
// shares. The source of truth for each number and rule is
// 02_framework/one_tax_on_land.md; the page spec is
// 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md. Both live in
// colorado-compute-movement.
//
// The page (src/pages/one-tax.astro), its client script
// (src/scripts/one-tax.ts), the build-time statewide figures and the unit tests
// all read this one module, so changing the constant or the exponent moves every
// bill on every surface together. The PDF builder
// (04_deliverables/one_tax/one_tax_build.py in colorado-compute-movement)
// carries the same two numbers; the unit test pins both so the two cannot
// drift apart unnoticed.

import { bisectRight } from "d3-array";
import { geoArea } from "d3-geo";

/** The constant. Set so the fee raises about $40.9 billion a year (register, decision 1). */
export const K = 0.0000107;
/** The exponent on density, unchanged from the first draft (register). */
export const EXPONENT = 1.4;

export const SQFT_PER_ACRE = 43560;
export const M2_PER_SQMI = 2589988.11;
export const SQFT_PER_M2 = 10.7639104;

/** The opening example: a 6,250 sq ft lot at the Denver place point. */
export const EXAMPLE_SQFT = 6250;
export const EXAMPLE_PLACE = "Denver";

/**
 * One census tract as shipped in public/data/one-tax/co.topo.json (built by
 * 04_deliverables/one_tax/one_tax_data_build.py in colorado-compute-movement).
 */
export interface TractProps {
  GEOID: string;
  /** 2020 residents (PL 94-171). */
  p: number;
  /** Land area in square meters, water excluded. */
  a: number;
  /** County FIPS, three digits. */
  c: string;
  /** Tract name, e.g. "9731". */
  t: string;
  /** Borrowed density (people per sq mi) for a tract with no residents, else null. */
  f: number | null;
}

/** public/data/one-tax/lookup.json: county names, places of 500+, ZIP centers. */
export interface PlaceLookup {
  cty: Record<string, string>;
  /** [name, population, lat, lon] */
  places: [string, number, number, number][];
  /** [zcta, lat, lon] */
  zips: [string, number, number][];
}

/** People per square mile. A tract with no residents uses its neighbors' density. */
export function tractDensity(t: Pick<TractProps, "p" | "a" | "f">): number {
  return t.f ?? t.p / (t.a / M2_PER_SQMI);
}

export function tractSqMi(t: Pick<TractProps, "a">): number {
  return t.a / M2_PER_SQMI;
}

/** The yearly fee on one acre at a given density. */
export function feePerAcre(density: number): number {
  return SQFT_PER_ACRE * K * density ** EXPONENT;
}

/** The yearly bill on a piece of land, in acres, at a given density. */
export function billFor(acres: number, density: number): number {
  return acres * feePerAcre(density);
}

/** The yearly total a whole tract pays. */
export function tractBill(t: Pick<TractProps, "p" | "a" | "f">): number {
  return billFor((t.a * SQFT_PER_M2) / SQFT_PER_ACRE, tractDensity(t));
}

// ---- The map ramp ---------------------------------------------------------

/** Class breaks on the fee per acre, per year. Eight classes, light to dark. */
export const RAMP_THRESHOLDS = [0.1, 1, 10, 100, 1000, 10000, 100000] as const;
/** Brand token names (tokens.css `--color-<name>`), light to dark. */
export const RAMP_TOKENS = [
  "paper",
  "mist",
  "paper-dim",
  "spruce-light",
  "alpine-teal",
  "teal-ink",
  "spruce",
  "evergreen",
] as const;
/** Legend tick labels. The first class has no lower bound, so its tick is blank. */
export const RAMP_TICKS = ["", "$0.10", "$1", "$10", "$100", "$1k", "$10k", "$100k"] as const;

/** Index into RAMP_TOKENS for a fee per acre. */
export function rampClass(perAcre: number): number {
  return bisectRight(RAMP_THRESHOLDS, perAcre);
}

/** The CSS color for a fee per acre, as a token variable. */
export function rampColor(perAcre: number): string {
  return `var(--color-${RAMP_TOKENS[rampClass(perAcre)]})`;
}

// ---- Compare chips and the counties that share parcel maps ----------------

export type LandUnit = "sqft" | "acre";

export interface CompareChip {
  label: string;
  size: number;
  unit: LandUnit;
  homes: number;
}

export const COMPARE_CHIPS: readonly CompareChip[] = [
  { label: "Quarter acre", size: 0.25, unit: "acre", homes: 1 },
  { label: "1.2 acres, 350 apartments", size: 1.2, unit: "acre", homes: 350 },
  { label: "5,000-acre ranch", size: 5000, unit: "acre", homes: 1 },
];

/**
 * The 44 counties that share parcel maps with the state (Colorado OIT), per the
 * reference implementation, 2026-10-05. Land size fills in automatically only
 * here; in the other 20 the page asks the owner to type it.
 */
export const PARCEL_COUNTIES: ReadonlySet<string> = new Set([
  "Adams", "Arapahoe", "Archuleta", "Boulder", "Broomfield", "Clear Creek", "Custer", "Denver",
  "Dolores", "Douglas", "Eagle", "El Paso", "Elbert", "Garfield", "Gilpin", "Grand", "Gunnison",
  "Hinsdale", "Huerfano", "Jefferson", "La Plata", "Lake", "Larimer", "Logan", "Mesa", "Moffat",
  "Montezuma", "Morgan", "Ouray", "Park", "Pitkin", "Pueblo", "Rio Blanco", "Rio Grande", "Routt",
  "Saguache", "San Juan", "San Miguel", "Sedgwick", "Summit", "Teller", "Washington", "Weld", "Yuma",
]);

// ---- Formatting -----------------------------------------------------------

/** Dollars: cents under $100, whole dollars with thousands separators above. */
export function money(v: number): string {
  if (!Number.isFinite(v)) return "";
  if (v === 0) return "$0";
  if (v < 1) return `$${v.toFixed(2)}`;
  if (v < 100) return `$${v.toFixed(2).replace(/\.00$/, "")}`;
  return `$${Math.round(v).toLocaleString("en-US")}`;
}

/** Large dollar totals in words, e.g. "$40.9 billion". */
export function bigMoney(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)} billion`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(0)} million`;
  return money(v);
}

/** Compact dollar totals for bar labels, e.g. "$7.8B". */
export function shortMoney(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
  return money(v);
}

/** Counts and measures: whole numbers from 100 up, one or two decimals below. */
export function num(v: number): string {
  if (v >= 100) return Math.round(v).toLocaleString("en-US");
  if (v >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

/** Fee per square foot: three decimals, five when it is under a cent. */
export function feePerSqftText(perAcre: number): string {
  const s = perAcre / SQFT_PER_ACRE;
  return `$${s.toFixed(s < 0.01 ? 5 : 3)}`;
}

/** Land size as "6,250 sq ft (0.14 acres)". */
export function landText(sqft: number): string {
  return `${Math.round(sqft).toLocaleString("en-US")} sq ft (${(sqft / SQFT_PER_ACRE).toFixed(2)} acres)`;
}

// ---- Statewide figures ----------------------------------------------------

export interface CountyTotal {
  county: string;
  total: number;
}

export interface Statewide {
  /** Dollars a year, every tract. */
  total: number;
  /** Share of the total carried by the densest 1% of land, 0 to 1. */
  densest1pctShare: number;
  /** Share of the total carried by the densest 10% of land, 0 to 1. */
  densest10pctShare: number;
  /** Every county, largest total first. */
  counties: CountyTotal[];
}

/** Share of the total carried by the densest `landShare` of the land. */
function densestShare(tracts: TractProps[], total: number, landShare: number): number {
  const land = tracts.reduce((s, t) => s + t.a, 0);
  let area = 0;
  let paid = 0;
  for (const t of [...tracts].sort((x, y) => tractDensity(y) - tractDensity(x))) {
    area += t.a;
    paid += tractBill(t);
    if (area >= landShare * land) break;
  }
  return paid / total;
}

/** The statewide total, the densest-land shares, and the county totals. */
export function statewide(tracts: TractProps[], countyNames: Record<string, string>): Statewide {
  const total = tracts.reduce((s, t) => s + tractBill(t), 0);
  const byCounty = new Map<string, number>();
  for (const t of tracts) {
    const name = countyNames[t.c] ?? t.c;
    byCounty.set(name, (byCounty.get(name) ?? 0) + tractBill(t));
  }
  const counties = [...byCounty]
    .map(([county, sum]) => ({ county, total: sum }))
    .sort((x, y) => y.total - x.total);
  return {
    total,
    densest1pctShare: densestShare(tracts, total, 0.01),
    densest10pctShare: densestShare(tracts, total, 0.1),
    counties,
  };
}

// ---- Parcel geometry ------------------------------------------------------

type Position = [number, number];
type Ring = Position[];
export type ParcelGeometry =
  | { type: "Polygon"; coordinates: Ring[] }
  | { type: "MultiPolygon"; coordinates: Ring[][] };

/**
 * GeoJSON (RFC 7946) winds an outer ring counterclockwise, and d3-geo reads a
 * counterclockwise ring as everything outside it. Drawn as is, a parcel fills
 * the whole map. A shape d3 measures as more than a hemisphere (2π steradians)
 * is wound the other way, so reverse every ring. Returns a new object.
 */
export function rewindForD3(g: ParcelGeometry): ParcelGeometry {
  if (geoArea(g) <= 2 * Math.PI) return g;
  const flip = (poly: Ring[]): Ring[] => poly.map((ring) => ring.slice().reverse());
  return g.type === "Polygon"
    ? { type: "Polygon", coordinates: flip(g.coordinates) }
    : { type: "MultiPolygon", coordinates: g.coordinates.map(flip) };
}

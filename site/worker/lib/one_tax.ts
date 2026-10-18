// One tax on land: the address and parcel lookup behind GET /api/one-tax/lookup
// and GET /api/one-tax/point (routed in worker/index.ts). Ported to TypeScript
// from the prototype's core.js (reference implementation, 2026-10-05). Spec:
// 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md. Rules and numbers:
// 02_framework/one_tax_on_land.md. Both live in colorado-compute-movement.
//
// Privacy: the parcel service is asked only for PARCEL_FIELDS, and every
// response is rebuilt field by field from named values. Owner names, owner
// addresses, sale prices and values are never requested, and nothing an
// upstream sends can pass through to the visitor (test/worker/one-tax.test.ts
// injects owner fields upstream and asserts none come back).
//
// Pure apart from fetch: returns { status, body, cacheable } and leaves the
// Response, its security headers and its Cache-Control to worker/index.ts.

export const ADDRESS_POINTS_URL =
  "https://gis.colorado.gov/public/rest/services/Address_and_Parcel/Colorado_Public_Addresses/FeatureServer/0/query";
export const PARCELS_URL =
  "https://gis.colorado.gov/public/rest/services/Address_and_Parcel/Colorado_Public_Parcels/FeatureServer/0/query";
export const CENSUS_URL = "https://geocoding.geo.census.gov/geocoder/geographies";

/** The only parcel attributes ever requested. No owner, sale or value fields. */
export const PARCEL_FIELDS =
  "OBJECTID,countyName,parcel_id,situsAdd,landSqft,landAcres,landUseDsc,Shape__Area";
export const ADDRESS_FIELDS = "AddrFull,PlaceName,Zipcode,Latitude,Longitude,ParcelID,County,Unit";

export const Q_MAX = 160;
const UPSTREAM_TIMEOUT_MS = 12_000;
const NEARBY_METERS = 250;
/** Colorado's bounding box, padded slightly; a map click outside it is refused. */
export const COLORADO_BOUNDS = { minLat: 36.9, maxLat: 41.1, minLon: -109.1, maxLon: -102 };

const EARTH_RADIUS_M = 6378137;
const SQFT_PER_M2 = 10.7639104;
const SQFT_PER_ACRE = 43560;

// ---- Response types (the client imports these as types only) -------------

type Position = [number, number];
type Ring = Position[];
export type ParcelGeometry =
  | { type: "Polygon"; coordinates: Ring[] }
  | { type: "MultiPolygon"; coordinates: Ring[][] };

export type SqftSource = "county record" | "measured from the parcel boundary";

export interface Parcel {
  county: string | null;
  parcelId: string | null;
  situs: string | null;
  landUse: string | null;
  sqft: number;
  sqftSource: SqftSource;
  homesOnParcel: number;
  geometry: ParcelGeometry;
}

export type ResultSource = "Colorado address points" | "U.S. Census address lookup" | "map";

export interface OneTaxResult {
  label: string | null;
  lat: number;
  lon: number;
  source: ResultSource;
  tract: string | null;
  parcel: Parcel | null;
  /** True when the parcel service failed or no tract came back: not cached. */
  partial: boolean;
}

export interface Choice {
  label: string;
  lat: number;
  lon: number;
}

export type OneTaxError = "not_found" | "upstream" | "outside_colorado";

export type OneTaxBody =
  | { ok: true; result: OneTaxResult }
  | { ok: true; choices: Choice[] }
  | { ok: false; error: OneTaxError };

export interface OneTaxReply {
  status: number;
  body: OneTaxBody;
  /** Complete answers cache for an hour; partial answers and errors never do. */
  cacheable: boolean;
}

// ---- Upstream access ------------------------------------------------------

async function getJSON(url: string, params: Record<string, string>): Promise<unknown> {
  const res = await fetch(`${url}?${new URLSearchParams(params).toString()}`, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    cf: { cacheTtl: 86400, cacheEverything: true },
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  const body: unknown = await res.json();
  // ArcGIS reports a failed query as HTTP 200 with an "error" object. Treat it
  // as a failure, so a parcel-service outage reads as partial, not "no parcel".
  // Known limit: cacheEverything has already cached that 200 for this URL, so a
  // repeat of the same query reads partial until the day-long TTL runs out. The
  // fix is the Cache API with a body check before put (a follow-up in the PR).
  if (body && typeof body === "object" && "error" in body) throw new Error("upstream error body");
  return body;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const numOr = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** The attributes of each feature in an ArcGIS JSON query response. */
function attributesOf(body: unknown): Record<string, unknown>[] {
  if (!isObj(body) || !Array.isArray(body.features)) return [];
  return body.features.filter(isObj).map((f) => (isObj(f.attributes) ? f.attributes : {}));
}

// ---- Address parsing ------------------------------------------------------

// The state's address points spell street names in full ("MOUNTAIN VIEW") and
// abbreviate only the directions and the street type ("N", "BLVD"). So only a
// leading or trailing direction and the final type word are abbreviated here.
const DIR_ABBR: Record<string, string> = {
  NORTH: "N", SOUTH: "S", EAST: "E", WEST: "W", NORTHEAST: "NE", NORTHWEST: "NW", SOUTHEAST: "SE", SOUTHWEST: "SW",
};
const TYPE_ABBR: Record<string, string> = {
  AVENUE: "AVE", AV: "AVE", STREET: "ST", STR: "ST", ROAD: "RD", DRIVE: "DR", BOULEVARD: "BLVD", LANE: "LN",
  COURT: "CT", PLACE: "PL", CIRCLE: "CIR", PARKWAY: "PKWY", PKY: "PKWY", HIGHWAY: "HWY", TRAIL: "TRL",
  TERRACE: "TER", POINT: "PT", SQUARE: "SQ", PLAZA: "PLZ", CROSSING: "XING",
};
const STREET_TYPES = new Set([...Object.values(TYPE_ABBR), "WAY", "LOOP"]);
const DIRECTIONS = new Set(Object.values(DIR_ABBR));
const UNIT_WORDS = new Set(["APT", "UNIT", "STE", "SUITE", "BLDG", "BUILDING", "#"]);
/** Trailing words that name the state or country, not the town. */
const STATE_WORDS = new Set(["CO", "COLORADO", "USA", "US"]);

export interface ParsedAddress {
  /** House number, digits only (the address points' AddrNum). */
  num: string;
  /** A letter after the number ("12B" gives "B"; the address points' NumSuf), or "". */
  suffix: string;
  /** Street with USPS direction and type abbreviations, e.g. "BANNOCK ST" or "46 6/10 RD". */
  street: string;
  /** Street name alone, no leading direction or trailing type, e.g. "BANNOCK". */
  core: string;
  zip: string | null;
  city: string | null;
}

/** Abbreviate a leading direction, a trailing direction, and the type before it. */
function normalizeStreet(words: string[]): string[] {
  const w = [...words];
  if (w.length > 1 && DIR_ABBR[w[0]]) w[0] = DIR_ABBR[w[0]];
  let end = w.length - 1;
  if (end > 0 && DIR_ABBR[w[end]]) {
    w[end] = DIR_ABBR[w[end]];
    end -= 1;
  }
  if (end > 0 && TYPE_ABBR[w[end]]) w[end] = TYPE_ABBR[w[end]];
  return w;
}

/** The street name without a leading direction, a trailing direction or the type. */
function coreName(w: string[]): string[] {
  let a = 0;
  let b = w.length;
  if (b - a > 1 && DIRECTIONS.has(w[a])) a++;
  if (b - a > 1 && DIRECTIONS.has(w[b - 1])) b--;
  if (b - a > 1 && STREET_TYPES.has(w[b - 1])) b--;
  return w.slice(a, b);
}

/**
 * Split a typed address into house number, street, ZIP and town. Upper-cases,
 * keeps only letters, digits, space and , # - / (so "46 6/10 Rd" survives),
 * abbreviates the directions and the street type, and strips unit designators.
 * Only trailing state words leave the town, so "Colorado Springs" stays whole.
 * Returns null when the first token is not a house number.
 */
export function parseAddress(q: string): ParsedAddress | null {
  const raw = q
    .toUpperCase()
    .replace(/[^A-Z0-9 ,#\-./]/g, " ")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const [streetPart = "", ...rest] = raw.split(",").map((s) => s.trim());
  const tail = rest.join(" ");
  const zip = (tail.match(/\b(8[01]\d{3})\b/) ?? raw.match(/\b(8[01]\d{3})\b/))?.[1] ?? null;
  const townWords = tail.replace(/\b\d{5}(-\d{4})?\b/g, " ").split(" ").filter(Boolean);
  while (townWords.length && STATE_WORDS.has(townWords[townWords.length - 1])) townWords.pop();
  const city = townWords.join(" ") || null;
  const toks = streetPart.replace(/#.*$/, "").split(" ").filter(Boolean);
  const m = toks[0]?.match(/^(\d+)([A-Z]?)$/);
  if (!m) return null;
  let words = toks.slice(1);
  const cut = words.findIndex((w) => UNIT_WORDS.has(w));
  if (cut >= 0) words = words.slice(0, cut);
  words = normalizeStreet(words);
  return { num: m[1], suffix: m[2], street: words.join(" "), core: coreName(words).join(" "), zip, city };
}

// ---- Step 2 and 3: Colorado address points --------------------------------

interface Point {
  label: string | null;
  lat: number;
  lon: number;
  source: ResultSource;
  tract?: string | null;
  /** House number with any letter ("12I"), for the nearby-parcel search (Census-interpolated points only). */
  num?: string;
}

type AddressAnswer = { point: Point } | { choices: Choice[] };

/** Escape a value for an ArcGIS SQL string literal. */
const sq = (s: string) => s.replace(/'/g, "''");
const UNIT_TAIL = /\s+(APT|UNIT|STE|BLDG|BUILDING|#).*$/i;

/**
 * Find the typed address in Colorado's statewide address points. Tries the
 * address without a unit, then any unit, then the bare street name. Narrows by
 * ZIP, then by town. When a town or ZIP was typed but no record matched it, the
 * answer comes back as a fallback so the Census lookup can try first.
 */
async function findAddressPoint(p: ParsedAddress): Promise<{ answer: AddressAnswer; fallback: boolean } | null> {
  // AddrNum holds the digits; a letter lives in NumSuf and is attached in AddrFull ("12I ELM ST").
  const full = `AddrNum='${sq(p.num)}' AND UPPER(AddrFull) LIKE '${sq(`${p.num}${p.suffix} ${p.street}`)}%'`;
  const suffix = p.suffix ? ` AND UPPER(NumSuf) = '${sq(p.suffix)}'` : "";
  const noUnit = " AND (Unit IS NULL OR Unit = '')";
  const tries = [
    full + noUnit,
    full,
    p.core ? `AddrNum='${sq(p.num)}'${suffix} AND UPPER(StreetName) = '${sq(p.core)}'${noUnit}` : null,
    p.core ? `AddrNum='${sq(p.num)}'${suffix} AND UPPER(StreetName) LIKE '${sq(p.core)}%'` : null,
  ].filter((w): w is string => w !== null);

  for (const where of tries) {
    const body = await getJSON(ADDRESS_POINTS_URL, {
      where,
      outFields: ADDRESS_FIELDS,
      returnGeometry: "false",
      resultRecordCount: "60",
      f: "json",
    });
    let rows = attributesOf(body).filter((a) => numOr(a.Latitude) && numOr(a.Longitude));
    if (!rows.length) continue;

    // Records often carry the postal town (Greeley) where a person writes their
    // own (Evans), so a town that does not match falls through to the Census.
    let narrowed = false;
    if (p.zip) {
      const z = rows.filter((a) => (str(a.Zipcode) ?? "").startsWith(p.zip as string));
      if (z.length) {
        rows = z;
        narrowed = true;
      }
    }
    if (p.city && !narrowed) {
      const city = p.city;
      // A record with no town is labelled "<County> County", so match that too.
      const c = rows.filter((a) => {
        const place = (str(a.PlaceName) ?? "").toUpperCase();
        const county = (str(a.County) ?? "").toUpperCase();
        return (place && (place.includes(city) || city.includes(place))) || (county && city === `${county} COUNTY`);
      });
      if (c.length) {
        rows = c;
        narrowed = true;
      }
    }

    // One row per distinct place; prefer the record without a unit.
    const byPlace = new Map<string, Record<string, unknown>>();
    for (const a of rows) {
      const key = `${str(a.PlaceName) ?? str(a.County) ?? ""}|${(str(a.AddrFull) ?? "").replace(UNIT_TAIL, "").toUpperCase()}`;
      const cur = byPlace.get(key);
      if (!cur || (str(cur.Unit) && !str(a.Unit))) byPlace.set(key, a);
    }
    const uniq = [...byPlace.values()];
    const street = (a: Record<string, unknown>) => {
      const s = (str(a.AddrFull) ?? "").replace(UNIT_TAIL, "");
      return /[A-Z]/i.test(s) ? s : `${p.num}${p.suffix} ${p.street}`;
    };
    const label = (a: Record<string, unknown>) =>
      `${street(a)}, ${str(a.PlaceName) ?? `${str(a.County) ?? "Colorado"} County`}`;
    const answer: AddressAnswer =
      uniq.length > 1
        ? { choices: uniq.slice(0, 8).map((a) => ({ label: label(a), lat: numOr(a.Latitude), lon: numOr(a.Longitude) })) }
        : {
            point: {
              label: label(uniq[0]),
              lat: numOr(uniq[0].Latitude),
              lon: numOr(uniq[0].Longitude),
              source: "Colorado address points",
            },
          };
    return { answer, fallback: Boolean((p.city || p.zip) && !narrowed) };
  }
  return null;
}

// ---- Step 4 and 5: the U.S. Census Bureau geocoder ------------------------

const CENSUS_PARAMS = {
  benchmark: "Public_AR_Current",
  vintage: "Census2020_Current",
  layers: "Census Tracts",
  format: "json",
};

function tractFrom(geographies: unknown): string | null {
  if (!isObj(geographies)) return null;
  const tracts = geographies["Census Tracts"];
  if (!Array.isArray(tracts) || !isObj(tracts[0])) return null;
  return str(tracts[0].GEOID);
}

/** One-line address lookup. Accepts only a match in Colorado. */
async function censusGeocode(q: string): Promise<Point | null> {
  const body = await getJSON(`${CENSUS_URL}/onelineaddress`, { address: q, ...CENSUS_PARAMS });
  const matches = isObj(body) && isObj(body.result) ? body.result.addressMatches : null;
  const m = Array.isArray(matches) && isObj(matches[0]) ? matches[0] : null;
  if (!m) return null;
  const matched = str(m.matchedAddress);
  if (!matched || !matched.includes(", CO,")) return null;
  const coords = isObj(m.coordinates) ? m.coordinates : {};
  const lat = numOr(coords.y, NaN);
  const lon = numOr(coords.x, NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { label: matched, lat, lon, tract: tractFrom(m.geographies), source: "U.S. Census address lookup" };
}

/** The 2020 census tract at a point. */
async function tractAt(lat: number, lon: number): Promise<string | null> {
  const body = await getJSON(`${CENSUS_URL}/coordinates`, { x: String(lon), y: String(lat), ...CENSUS_PARAMS });
  return isObj(body) && isObj(body.result) ? tractFrom(body.result.geographies) : null;
}

// ---- Step 6 and 7: the parcel and its land area ---------------------------

/** Spherical area of one ring in square meters (the formula d3 and Turf use). */
function ringArea(ring: Ring): number {
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [l1, p1] = ring[i];
    const [l2, p2] = ring[i + 1];
    s += (((l2 - l1) * Math.PI) / 180) * (2 + Math.sin((p1 * Math.PI) / 180) + Math.sin((p2 * Math.PI) / 180));
  }
  return Math.abs((s * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

/** Geodesic area of a polygon in square feet: outer rings minus holes. */
export function geodesicAreaSqft(g: ParcelGeometry): number {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  let m2 = 0;
  for (const poly of polys) poly.forEach((ring, i) => (m2 += (i === 0 ? 1 : -1) * ringArea(ring)));
  return m2 * SQFT_PER_M2;
}

/**
 * Rebuild a parcel shape from upstream GeoJSON, keeping only numeric
 * coordinates. `round` sets the decimals: the area is measured at full
 * precision, and the copy sent to the browser is cut to six decimals (about
 * 10 cm), which keeps the response small.
 */
function cleanGeometry(raw: unknown, round = (v: number) => v): ParcelGeometry | null {
  if (!isObj(raw) || !Array.isArray(raw.coordinates)) return null;
  const ring = (r: unknown): Ring =>
    Array.isArray(r)
      ? r
          .filter((pt) => Array.isArray(pt) && pt.length >= 2)
          .map((pt) => [round(Number(pt[0])), round(Number(pt[1]))] as Position)
      : [];
  const poly = (p: unknown): Ring[] => (Array.isArray(p) ? p.map(ring) : []);
  if (raw.type === "Polygon") return { type: "Polygon", coordinates: poly(raw.coordinates) };
  if (raw.type === "MultiPolygon") return { type: "MultiPolygon", coordinates: raw.coordinates.map(poly) };
  return null;
}
const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

/**
 * The parcel under a point. Asks for attributes only first, because a condo
 * tower can stack hundreds of unit parcels on one footprint, then fetches the
 * shape of the one parcel it keeps.
 */
async function parcelAt(lat: number, lon: number, houseNum?: string): Promise<Parcel | null> {
  const q: Record<string, string> = {
    geometry: `${lon},${lat}`,
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: PARCEL_FIELDS,
    returnGeometry: "false",
    resultRecordCount: "2000",
    f: "json",
  };
  let rows = attributesOf(await getJSON(PARCELS_URL, q)).filter((a) => numOr(a.Shape__Area) > 0);
  if (!rows.length && houseNum) {
    // A Census-interpolated point often lands in the street. Look nearby for the
    // parcel whose recorded address carries this house number.
    const near = await getJSON(PARCELS_URL, { ...q, distance: String(NEARBY_METERS), units: "esriSRUnit_Meter" });
    const starts = new RegExp(`^0*${houseNum}\\b`);
    rows = attributesOf(near).filter((a) => numOr(a.Shape__Area) > 0 && starts.test((str(a.situsAdd) ?? "").trim()));
  }
  if (!rows.length) return null;

  rows.sort((x, y) => numOr(y.Shape__Area) - numOr(x.Shape__Area));
  const main = rows[0];
  const mainArea = numOr(main.Shape__Area);
  // Parcels drawn with the same footprint (within 1%) are condo units on shared land.
  const stacked = rows.filter((a) => Math.abs(numOr(a.Shape__Area) - mainArea) / mainArea < 0.01);
  const homes = stacked.length > 1 ? stacked.length : 1;
  const pick = stacked.find((a) => !/UNIT|APT|#|STE|BLDG/i.test(str(a.situsAdd) ?? "")) ?? main;

  const shape = await getJSON(PARCELS_URL, {
    objectIds: String(numOr(main.OBJECTID)),
    outFields: "OBJECTID",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
  });
  const feature = isObj(shape) && Array.isArray(shape.features) && isObj(shape.features[0]) ? shape.features[0] : null;
  const exact = cleanGeometry(feature?.geometry);
  const geometry = cleanGeometry(feature?.geometry, round6);
  if (!exact || !geometry) return null;

  const landSqft = numOr(main.landSqft);
  const landAcres = numOr(main.landAcres);
  const recorded = homes === 1 ? (landSqft > 0 ? landSqft : landAcres > 0 ? landAcres * SQFT_PER_ACRE : null) : null;
  const sqft = Math.round(recorded ?? geodesicAreaSqft(exact));
  return {
    county: str(pick.countyName),
    parcelId: str(pick.parcel_id),
    situs: (str(pick.situsAdd) ?? "").replace(/\s+(UNIT|APT|STE|#)\s*\S+$/i, "") || null,
    landUse: str(pick.landUseDsc),
    sqft,
    sqftSource: recorded ? "county record" : "measured from the parcel boundary",
    homesOnParcel: homes,
    geometry,
  };
}

/** Add the tract and the parcel to a point, in parallel. Never throws. */
async function resolvePoint(point: Point): Promise<OneTaxResult> {
  const [tract, parcel] = await Promise.all([
    point.tract ? Promise.resolve(point.tract) : tractAt(point.lat, point.lon).catch(() => null),
    parcelAt(point.lat, point.lon, point.num).catch(() => "error" as const),
  ]);
  return {
    label: point.label,
    lat: point.lat,
    lon: point.lon,
    source: point.source,
    tract,
    parcel: parcel === "error" ? null : parcel,
    partial: parcel === "error" || !tract,
  };
}

const done = (result: OneTaxResult): OneTaxReply => ({
  status: 200,
  body: { ok: true, result },
  cacheable: !result.partial,
});
const fail = (status: number, error: OneTaxError): OneTaxReply => ({
  status,
  body: { ok: false, error },
  cacheable: false,
});

// ---- The two endpoints ----------------------------------------------------

/**
 * GET /api/one-tax/lookup?q=. Address points first, then the Census geocoder.
 * Answers not_found only when every search answered and none matched; when a
 * search failed and nothing matched, answers 502 upstream instead.
 */
export async function lookup(rawQ: string): Promise<OneTaxReply> {
  try {
    const q = rawQ.slice(0, Q_MAX).trim();
    if (!q) return fail(200, "not_found");
    const p = parseAddress(q);
    let failed = false;

    let found: { answer: AddressAnswer; fallback: boolean } | null = null;
    if (p) {
      found = await findAddressPoint(p).catch(() => {
        failed = true;
        return null;
      });
      if (found && !found.fallback) {
        return "choices" in found.answer
          ? { status: 200, body: { ok: true, choices: found.answer.choices }, cacheable: true }
          : done(await resolvePoint(found.answer.point));
      }
    }

    const census = await censusGeocode(q.includes(",") ? q : `${q}, CO`).catch(() => {
      failed = true;
      return null;
    });
    if (census) return done(await resolvePoint({ ...census, num: p ? p.num + p.suffix : undefined }));

    if (found) {
      return "choices" in found.answer
        ? { status: 200, body: { ok: true, choices: found.answer.choices }, cacheable: true }
        : done(await resolvePoint(found.answer.point));
    }
    return failed ? fail(502, "upstream") : fail(200, "not_found");
  } catch {
    return fail(502, "upstream");
  }
}

/** GET /api/one-tax/point?lat=&lon=. A spot clicked on the map. */
export async function pointLookup(latRaw: string | null, lonRaw: string | null): Promise<OneTaxReply> {
  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  const b = COLORADO_BOUNDS;
  if (!(latRaw && lonRaw && lat > b.minLat && lat < b.maxLat && lon > b.minLon && lon < b.maxLon)) {
    return fail(400, "outside_colorado");
  }
  try {
    return done(await resolvePoint({ label: null, lat, lon, source: "map" }));
  } catch {
    return fail(502, "upstream");
  }
}

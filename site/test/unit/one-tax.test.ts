import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { geoArea } from "d3-geo";
import { describe, expect, it } from "vitest";

import {
  EXPONENT,
  K,
  PARCEL_COUNTIES,
  RAMP_TICKS,
  RAMP_TOKENS,
  bigMoney,
  billFor,
  feePerAcre,
  money,
  rampClass,
  rewindForD3,
  statewide,
  tractDensity,
  type ParcelGeometry,
  type PlaceLookup,
  type TractProps,
} from "../../src/lib/one_tax";
import { geodesicAreaSqft, parseAddress } from "../../worker/lib/one_tax";

// The One Tax formula, the address parser, the parcel geometry helpers, and the
// statewide total over the data the site actually ships. Spec:
// 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md ("Tests"). Numbers:
// 02_framework/one_tax_on_land.md. Both live in colorado-compute-movement.

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
// The Python builders live in colorado-compute-movement (04_deliverables/one_tax/);
// the movement export copies them to site/vendor/movement/one_tax/ (VENDORED.json).
const VENDOR_ONE_TAX = path.join(SITE_DIR, "vendor", "movement", "one_tax");
const DATA_DIR = path.join(SITE_DIR, "public", "data", "one-tax");

const topo = JSON.parse(readFileSync(path.join(DATA_DIR, "co.topo.json"), "utf8")) as {
  objects: { tracts: { geometries: { properties: TractProps }[] } };
};
const places = JSON.parse(readFileSync(path.join(DATA_DIR, "lookup.json"), "utf8")) as PlaceLookup;
const tracts = topo.objects.tracts.geometries.map((g) => g.properties);

describe("address parsing", () => {
  it("normalizes USPS abbreviations and reads the town", () => {
    expect(parseAddress("1437 Bannock Street, Denver")).toEqual({
      num: "1437",
      suffix: "",
      street: "BANNOCK ST",
      core: "BANNOCK",
      zip: null,
      city: "DENVER",
    });
    expect(parseAddress("100 North Main Street")).toMatchObject({ street: "N MAIN ST", core: "MAIN" });
    expect(parseAddress("100 Main Street North")).toMatchObject({ street: "MAIN ST N", core: "MAIN" });
  });

  it("keeps the words of a street name whole, as the state's address points do", () => {
    // The address points store "MOUNTAIN VIEW", never "MTN VW": only directions
    // and the final type word are abbreviated.
    expect(parseAddress("55 Mountain View Boulevard")).toMatchObject({
      street: "MOUNTAIN VIEW BLVD",
      core: "MOUNTAIN VIEW",
    });
    expect(parseAddress("8 Ridge Point Road")).toMatchObject({ street: "RIDGE POINT RD", core: "RIDGE POINT" });
    expect(parseAddress("4000 CR 5, Elizabeth")).toMatchObject({ street: "CR 5" });
  });

  it("strips only trailing state words from the town", () => {
    expect(parseAddress("10 Pikes Peak Ave, Colorado Springs, CO 80903")).toMatchObject({
      city: "COLORADO SPRINGS",
      zip: "80903",
    });
    expect(parseAddress("10 Main St, Colorado Springs")).toMatchObject({ city: "COLORADO SPRINGS" });
    expect(parseAddress("10 Main St, Colorado City, CO")).toMatchObject({ city: "COLORADO CITY" });
    expect(parseAddress("10 Main St, Denver, Colorado, USA")).toMatchObject({ city: "DENVER" });
  });

  it("reads the ZIP and the town, dropping CO and USA", () => {
    expect(parseAddress("15942 Abbeylara Lane, Parker, CO 80134")).toMatchObject({
      num: "15942",
      street: "ABBEYLARA LN",
      zip: "80134",
      city: "PARKER",
    });
    expect(parseAddress("701 Main St, Alamosa, CO 81101, USA")).toMatchObject({ zip: "81101", city: "ALAMOSA" });
  });

  it.each([
    ["1700 Bassett St Apt 1203, Denver"],
    ["1700 Bassett St Unit 1203, Denver"],
    ["1700 Bassett St Ste 4, Denver"],
    ["1700 Bassett St Suite 4, Denver"],
    ["1700 Bassett St Bldg C, Denver"],
    ["1700 Bassett St Building C, Denver"],
    ["1700 Bassett St #1203, Denver"],
    ["1700 Bassett St # 1203, Denver"],
  ])("strips the unit from %s", (q) => {
    expect(parseAddress(q)).toMatchObject({ num: "1700", street: "BASSETT ST", core: "BASSETT" });
  });

  it("keeps fraction road numbers like 46 6/10 Rd", () => {
    expect(parseAddress("10877 46 6/10 Rd, Mesa, CO")).toEqual({
      num: "10877",
      suffix: "",
      street: "46 6/10 RD",
      core: "46 6/10",
      zip: null,
      city: "MESA",
    });
  });

  it("keeps a house-number letter apart from the digits", () => {
    // The address points hold "12" in AddrNum and "I" in NumSuf, and "12I ELM ST" in AddrFull.
    expect(parseAddress("12I Elm St")).toMatchObject({ num: "12", suffix: "I", street: "ELM ST" });
    expect(parseAddress("12 Elm St")).toMatchObject({ num: "12", suffix: "" });
  });

  it("returns null without a house number", () => {
    expect(parseAddress("Denver")).toBeNull();
    expect(parseAddress("")).toBeNull();
    expect(parseAddress("Bannock St 1437")).toBeNull();
  });

  it("keeps quotes and SQL wildcards out of the street", () => {
    const p = parseAddress("1 O'Brien St%_; DROP TABLE x, Denver");
    expect(p?.street).not.toMatch(/['%_;]/);
  });
});

describe("geodesic land area", () => {
  // On a sphere, a cell between two meridians and two parallels has area
  // R^2 * dLon * (sin(lat2) - sin(lat1)), exactly. The ring formula must match.
  const R = 6378137;
  const rad = (d: number) => (d * Math.PI) / 180;
  const [lon0, lon1, lat0, lat1] = [-105, -104.99, 39.7, 39.71];
  const exactSqft = R * R * rad(lon1 - lon0) * (Math.sin(rad(lat1)) - Math.sin(rad(lat0))) * 10.7639104;
  const square: ParcelGeometry = {
    type: "Polygon",
    coordinates: [
      [
        [lon0, lat0],
        [lon1, lat0],
        [lon1, lat1],
        [lon0, lat1],
        [lon0, lat0],
      ],
    ],
  };

  it("matches the exact area of a known square", () => {
    expect(geodesicAreaSqft(square) / exactSqft).toBeCloseTo(1, 9);
    // About 0.95 sq km at this latitude: a sanity check on units.
    expect(exactSqft / 10.7639104).toBeGreaterThan(9.4e5);
    expect(exactSqft / 10.7639104).toBeLessThan(9.6e5);
  });

  it("subtracts holes and sums the parts of a multipolygon", () => {
    const hole: [number, number][] = [
      [-104.998, 39.702],
      [-104.996, 39.702],
      [-104.996, 39.704],
      [-104.998, 39.704],
      [-104.998, 39.702],
    ];
    const withHole: ParcelGeometry = { type: "Polygon", coordinates: [square.coordinates[0], hole] };
    expect(geodesicAreaSqft(withHole)).toBeLessThan(geodesicAreaSqft(square));
    const two: ParcelGeometry = { type: "MultiPolygon", coordinates: [square.coordinates, square.coordinates] };
    expect(geodesicAreaSqft(two) / geodesicAreaSqft(square)).toBeCloseTo(2, 9);
  });
});

describe("parcel ring winding", () => {
  // RFC 7946 GeoJSON: outer ring counterclockwise (east, north, west, south).
  const ccw: ParcelGeometry = {
    type: "Polygon",
    coordinates: [
      [
        [-105, 39.7],
        [-104.99, 39.7],
        [-104.99, 39.71],
        [-105, 39.71],
        [-105, 39.7],
      ],
    ],
  };

  it("reverses a GeoJSON-wound polygon that d3 reads as the whole globe", () => {
    expect(geoArea(ccw)).toBeGreaterThan(2 * Math.PI);
    const fixed = rewindForD3(ccw);
    expect(geoArea(fixed)).toBeLessThan(1e-6);
    expect(fixed.coordinates[0]).toEqual([...ccw.coordinates[0]].reverse());
    // Pure: the input is untouched.
    expect(ccw.coordinates[0][1]).toEqual([-104.99, 39.7]);
  });

  it("leaves a d3-wound polygon alone", () => {
    const cw = rewindForD3(ccw);
    expect(rewindForD3(cw)).toBe(cw);
  });

  it("reverses every ring of a multipolygon", () => {
    const multi: ParcelGeometry = { type: "MultiPolygon", coordinates: [ccw.coordinates, ccw.coordinates] };
    expect(geoArea(rewindForD3(multi))).toBeLessThan(1e-6);
  });
});

describe("the formula", () => {
  it("charges $2.17 an acre at 3 people per square mile", () => {
    expect(feePerAcre(3).toFixed(2)).toBe("2.17");
  });

  it("charges $489,681 an acre at 20,000 people per square mile", () => {
    expect(Math.round(feePerAcre(20000))).toBe(489681);
  });

  it("reproduces every published example in the register", () => {
    expect(money(billFor(1.2, 20000))).toBe("$587,618");
    expect(money(billFor(1.2, 20000) / 350)).toBe("$1,679");
    expect(money(feePerAcre(2996))).toBe("$34,327");
    expect(money(billFor(0.25, 2996))).toBe("$8,582");
    expect(money(billFor(5000, 3))).toBe("$10,850");
  });

  it("matches the constants in the PDF builder and the data builder", () => {
    // One source of truth in the site; the Python builders carry the same two
    // numbers, so pin them here and a change to one fails until both move.
    for (const file of ["one_tax_build.py", "one_tax_data_build.py"]) {
      const py = readFileSync(path.join(VENDOR_ONE_TAX, file), "utf8");
      const m = py.match(/^K, E = ([\d.]+), ([\d.]+)$/m);
      expect(m, `${file} should set "K, E = ..."`).not.toBeNull();
      expect([Number(m![1]), Number(m![2])], file).toEqual([K, EXPONENT]);
    }
  });
});

describe("statewide total over the shipped data", () => {
  const sw = statewide(tracts, places.cty);

  it("covers all 1,447 Colorado census tracts, eight with borrowed density", () => {
    expect(tracts.length).toBe(1447);
    expect(tracts.filter((t) => t.f != null).length).toBe(8);
    expect(tracts.every((t) => tractDensity(t) > 0)).toBe(true);
  });

  it("raises between $40.5B and $41.5B a year", () => {
    expect(sw.total).toBeGreaterThan(40.5e9);
    expect(sw.total).toBeLessThan(41.5e9);
    expect(bigMoney(sw.total)).toBe("$40.9 billion");
  });

  it("puts about 89% on the densest 1% of land and about 99% on the densest 10%", () => {
    expect(Math.round(sw.densest1pctShare * 100)).toBe(89);
    expect(Math.round(sw.densest10pctShare * 1000) / 10).toBe(99.4);
  });

  it("charges Denver International Airport about $332 an acre", () => {
    const dia = tracts.find((t) => t.GEOID === "08031980001");
    expect(dia?.p).toBe(0);
    expect(Math.round(feePerAcre(tractDensity(dia!)))).toBe(332);
  });

  it("names a county for every tract and ranks Denver first", () => {
    expect(tracts.every((t) => places.cty[t.c])).toBe(true);
    expect(sw.counties[0].county).toBe("Denver");
  });
});

describe("map ramp and county list", () => {
  it("classes fees per acre on the spec's thresholds", () => {
    expect(rampClass(0.05)).toBe(0);
    expect(rampClass(0.1)).toBe(1);
    expect(rampClass(2.17)).toBe(2);
    expect(rampClass(99999)).toBe(6);
    expect(rampClass(489681)).toBe(7);
    expect(RAMP_TOKENS).toHaveLength(8);
    expect(RAMP_TICKS).toEqual(["", "$0.10", "$1", "$10", "$100", "$1k", "$10k", "$100k"]);
  });

  it("uses only brand tokens that tokens.css defines", () => {
    const css = readFileSync(path.join(SITE_DIR, "src", "styles", "tokens.css"), "utf8");
    for (const t of RAMP_TOKENS) expect(css, t).toContain(`--color-${t}:`);
  });

  it("lists 44 parcel-sharing counties, each a real Colorado county", () => {
    const names = new Set(Object.values(places.cty));
    expect(PARCEL_COUNTIES.size).toBe(44);
    expect(names.size).toBe(64);
    for (const c of PARCEL_COUNTIES) expect(names.has(c), c).toBe(true);
  });

  it("formats money for each range", () => {
    expect(money(0)).toBe("$0");
    expect(money(0.5)).toBe("$0.50");
    expect(money(2.1699)).toBe("$2.17");
    expect(money(10)).toBe("$10");
    expect(money(1234.5)).toBe("$1,235");
    expect(money(Number.NaN)).toBe("");
  });
});

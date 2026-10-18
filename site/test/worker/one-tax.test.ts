import { exports } from "cloudflare:workers";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import {
  ADDRESS_FIELDS,
  ADDRESS_POINTS_URL,
  CENSUS_URL,
  PARCEL_FIELDS,
  PARCELS_URL,
  geodesicAreaSqft,
  type ParcelGeometry,
} from "../../worker/lib/one_tax";
import { server } from "./server";

// GET /api/one-tax/lookup and /api/one-tax/point, with every upstream mocked:
// the Colorado address points and parcels (gis.colorado.gov) and the U.S.
// Census geocoder. msw.ts fails any test that reaches one of those hosts
// without a stub. Spec:
// 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md in
// colorado-compute-movement.

const ORIGIN = "https://coloradoai.us";
const TRACT = "08031002701";

async function get(path: string, init: RequestInit = {}): Promise<Response> {
  return exports.default.fetch(new Request(`${ORIGIN}${path}`, init));
}

// Owner data the parcel and address services must never pass through. Every
// fixture below carries these, so every response is a leak test.
const OWNER_FIELDS = {
  OWNER_NAME: "JANE Q OWNER",
  owner: "JANE Q OWNER",
  ownerAddr: "999 SECRET MAIL RD",
  mailingAddress: "999 SECRET MAIL RD",
  salePrice: 987654,
  saleDate: "2024-01-01",
  actualValue: 1234567,
  assessedValue: 7654321,
};
const SENTINELS = ["JANE Q OWNER", "SECRET MAIL", "987654", "1234567", "7654321", "2024-01-01"];

function keysDeep(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => keysDeep(x, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      out.push(k);
      keysDeep(x, out);
    }
  }
  return out;
}

/** Fails if any owner, sale or value field or value reached the response. */
async function expectNoOwnerData(res: Response): Promise<unknown> {
  const text = await res.text();
  for (const s of SENTINELS) expect(text, `response leaked "${s}"`).not.toContain(s);
  const body = JSON.parse(text) as unknown;
  const leaked = keysDeep(body).filter((k) => /owner|sale|value|mail|price/i.test(k));
  expect(leaked).toEqual([]);
  return body;
}

// ---- Fixtures --------------------------------------------------------------

/** A small square near downtown Denver, wound as GeoJSON winds it. */
function square(lon: number, lat: number, d = 0.001): ParcelGeometry {
  return {
    type: "Polygon",
    coordinates: [
      [
        [lon, lat],
        [lon + d, lat],
        [lon + d, lat + d],
        [lon, lat + d],
        [lon, lat],
      ],
    ],
  };
}
const SHAPE = square(-104.9903, 39.7392);

function addressRow(over: Record<string, unknown> = {}) {
  return {
    attributes: {
      AddrFull: "1437 Bannock St",
      PlaceName: "Denver",
      Zipcode: "80204",
      Latitude: 39.7392,
      Longitude: -104.9903,
      ParcelID: "0503100001000",
      County: "Denver",
      Unit: null,
      ...OWNER_FIELDS,
      ...over,
    },
  };
}

function parcelRow(over: Record<string, unknown> = {}) {
  return {
    attributes: {
      OBJECTID: 101,
      countyName: "Denver",
      parcel_id: "0503100001000",
      situsAdd: "1437 BANNOCK ST",
      landSqft: 160573,
      landAcres: 3.686,
      landUseDsc: "Government",
      Shape__Area: 14917.6,
      ...OWNER_FIELDS,
      ...over,
    },
  };
}

interface Calls {
  address: string[];
  addressFields: string[];
  census: string[];
  parcels: URL[];
}
let calls: Calls;
beforeEach(() => {
  calls = { address: [], addressFields: [], census: [], parcels: [] };
});

/** Address points answer by where clause; default: no match for any try. */
function mockAddressPoints(rowsFor: (where: string) => object[] = () => []) {
  server.use(
    http.get(ADDRESS_POINTS_URL, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const where = params.get("where") ?? "";
      calls.address.push(where);
      calls.addressFields.push(params.get("outFields") ?? "");
      return HttpResponse.json({ features: rowsFor(where) });
    }),
  );
}

/** The Census one-line geocoder; null means no match. */
function mockCensusOneLine(match: { address: string; lat: number; lon: number; tract?: string } | null) {
  server.use(
    http.get(`${CENSUS_URL}/onelineaddress`, ({ request }) => {
      calls.census.push(`oneline:${new URL(request.url).searchParams.get("address")}`);
      const addressMatches = match
        ? [
            {
              matchedAddress: match.address,
              coordinates: { x: match.lon, y: match.lat },
              geographies: { "Census Tracts": [{ GEOID: match.tract ?? TRACT, ...OWNER_FIELDS }] },
            },
          ]
        : [];
      return HttpResponse.json({ result: { addressMatches } });
    }),
  );
}

/** The Census coordinates endpoint (the tract at a point). */
function mockCensusTract(tract: string | null = TRACT) {
  server.use(
    http.get(`${CENSUS_URL}/coordinates`, () => {
      calls.census.push("coordinates");
      return HttpResponse.json({
        result: { geographies: { "Census Tracts": tract ? [{ GEOID: tract, ...OWNER_FIELDS }] : [] } },
      });
    }),
  );
}

/**
 * The parcel service. `at` answers the point query, `near` the 250 m search,
 * and any objectIds query returns `shape`. `down` fails the attribute query.
 */
function mockParcels(opts: {
  at?: object[];
  near?: object[];
  shape?: ParcelGeometry;
  down?: "http" | "error-body";
}) {
  server.use(
    http.get(PARCELS_URL, ({ request }) => {
      const url = new URL(request.url);
      calls.parcels.push(url);
      if (url.searchParams.get("objectIds")) {
        return HttpResponse.json({
          type: "FeatureCollection",
          features: [{ type: "Feature", properties: { OBJECTID: 101, ...OWNER_FIELDS }, geometry: opts.shape ?? SHAPE }],
        });
      }
      if (opts.down === "http") return new HttpResponse("unavailable", { status: 503 });
      if (opts.down === "error-body") return HttpResponse.json({ error: { code: 500, message: "Unable to complete operation." } });
      return HttpResponse.json({ features: url.searchParams.get("distance") ? (opts.near ?? []) : (opts.at ?? []) });
    }),
  );
}

// ---- Lookup ----------------------------------------------------------------

describe("GET /api/one-tax/lookup", () => {
  it("finds an address point, its tract and its parcel, and caches the answer", async () => {
    mockAddressPoints(() => [addressRow()]);
    mockCensusTract();
    mockParcels({ at: [parcelRow()] });

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1437 Bannock St, Denver")}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
    const body = (await expectNoOwnerData(res)) as { ok: boolean; result: Record<string, unknown> };
    expect(body.ok).toBe(true);
    expect(body.result).toMatchObject({
      label: "1437 Bannock St, Denver",
      lat: 39.7392,
      lon: -104.9903,
      source: "Colorado address points",
      tract: TRACT,
      partial: false,
      parcel: {
        county: "Denver",
        parcelId: "0503100001000",
        situs: "1437 BANNOCK ST",
        landUse: "Government",
        sqft: 160573,
        sqftSource: "county record",
        homesOnParcel: 1,
      },
    });
    expect(Object.keys(body.result).sort()).toEqual(["label", "lat", "lon", "parcel", "partial", "source", "tract"]);
    // The first try is the exact address without a unit.
    expect(calls.address[0]).toContain("AddrNum='1437'");
    expect(calls.address[0]).toContain("LIKE '1437 BANNOCK ST%'");
    expect(calls.address[0]).toContain("Unit IS NULL");
    // The address points are asked for the allowlisted fields only.
    expect(calls.addressFields).toEqual([ADDRESS_FIELDS]);
    expect(ADDRESS_FIELDS).not.toMatch(/owner|sale|value|mail/i);
  });

  it("asks the parcel service for the allowlisted fields only", async () => {
    mockAddressPoints(() => [addressRow()]);
    mockCensusTract();
    mockParcels({ at: [parcelRow()] });
    await get(`/api/one-tax/lookup?q=${encodeURIComponent("1437 Bannock St, Denver")}`);

    const attrQuery = calls.parcels.find((u) => !u.searchParams.get("objectIds"));
    expect(attrQuery?.searchParams.get("outFields")).toBe(PARCEL_FIELDS);
    expect(attrQuery?.searchParams.get("returnGeometry")).toBe("false");
    const shapeQuery = calls.parcels.find((u) => u.searchParams.get("objectIds"));
    expect(shapeQuery?.searchParams.get("objectIds")).toBe("101");
    expect(shapeQuery?.searchParams.get("outFields")).toBe("OBJECTID");
    for (const u of calls.parcels) expect(u.searchParams.get("outFields") ?? "").not.toMatch(/owner|sale|value|mail/i);
  });

  it("returns choices when the address is in several towns", async () => {
    mockAddressPoints(() => [
      addressRow({ AddrFull: "100 Main St", PlaceName: "Alamosa", Zipcode: "81101", Latitude: 37.47, Longitude: -105.87 }),
      addressRow({ AddrFull: "100 Main St", PlaceName: "Longmont", Zipcode: "80501", Latitude: 40.17, Longitude: -105.1 }),
      addressRow({ AddrFull: "100 Main St Unit 2", PlaceName: "Longmont", Zipcode: "80501", Unit: "2", Latitude: 40.17, Longitude: -105.1 }),
      addressRow({ AddrFull: "100 Main St", PlaceName: "Pueblo", Zipcode: "81003", Latitude: 38.27, Longitude: -104.61 }),
    ]);

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("100 Main St")}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
    const body = (await expectNoOwnerData(res)) as { ok: boolean; choices: { label: string }[] };
    expect(body.ok).toBe(true);
    expect(body.choices.map((c) => c.label)).toEqual([
      "100 Main St, Alamosa",
      "100 Main St, Longmont",
      "100 Main St, Pueblo",
    ]);
    expect(body.choices[0]).toEqual({ label: "100 Main St, Alamosa", lat: 37.47, lon: -105.87 });
    expect(calls.census).toEqual([]);
  });

  it("keeps a house-number letter in the address query", async () => {
    mockAddressPoints(() => []);
    mockCensusOneLine(null);
    await get(`/api/one-tax/lookup?q=${encodeURIComponent("12I Elm St, Trinidad")}`);
    // AddrNum holds the digits; the letter is in AddrFull and NumSuf.
    expect(calls.address[0]).toContain("AddrNum='12'");
    expect(calls.address[0]).toContain("LIKE '12I ELM ST%'");
    expect(calls.address[2]).toContain("UPPER(NumSuf) = 'I'");
    expect(calls.address[2]).toContain("UPPER(StreetName) = 'ELM'");
  });

  it("narrows to a record with no town by its county, so a county label resolves", async () => {
    // A record with no PlaceName is labelled "<County> County" in the choices.
    // Typing that label back must find the one record, not the same choices.
    mockAddressPoints(() => [
      addressRow({ AddrFull: "100 CR 5", PlaceName: null, County: "Weld", Zipcode: "80651", Latitude: 40.3, Longitude: -104.8 }),
      addressRow({ AddrFull: "100 CR 5", PlaceName: null, County: "Larimer", Zipcode: "80537", Latitude: 40.4, Longitude: -105.1 }),
    ]);
    mockCensusTract();
    mockParcels({ at: [] });
    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("100 CR 5, Weld County")}`);
    const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
    expect(body.result).toMatchObject({ label: "100 CR 5, Weld County", lat: 40.3, lon: -104.8 });
    expect(calls.census).not.toContain("oneline:100 CR 5, Weld County");
  });

  describe("when the typed town does not match the records", () => {
    const greeley = () => [addressRow({ AddrFull: "123 Elm St", PlaceName: "Greeley", Zipcode: "80631", Latitude: 40.39, Longitude: -104.69 })];

    it("tries the Census lookup first", async () => {
      mockAddressPoints(greeley);
      mockCensusOneLine({ address: "123 ELM ST, EVANS, CO, 80620", lat: 40.38, lon: -104.69 });
      mockParcels({ at: [parcelRow({ situsAdd: "123 ELM ST", countyName: "Weld" })] });

      const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("123 Elm St, Evans")}`);
      const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
      expect(body.result).toMatchObject({
        label: "123 ELM ST, EVANS, CO, 80620",
        source: "U.S. Census address lookup",
        tract: TRACT,
        partial: false,
      });
      expect(calls.census[0]).toBe("oneline:123 Elm St, Evans");
      // The Census answer carried its tract, so the coordinates endpoint was not needed.
      expect(calls.census).not.toContain("coordinates");
    });

    it("falls back to the address point when the Census finds nothing", async () => {
      mockAddressPoints(greeley);
      mockCensusOneLine(null);
      mockCensusTract();
      mockParcels({ at: [parcelRow({ situsAdd: "123 ELM ST", countyName: "Weld" })] });

      const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("123 Elm St, Evans")}`);
      const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
      expect(body.result).toMatchObject({ label: "123 Elm St, Greeley", source: "Colorado address points" });
      expect(calls.census[0]).toBe("oneline:123 Elm St, Evans");
    });

    it("offers the address-point choices when the Census finds nothing", async () => {
      mockAddressPoints(() => [
        ...greeley(),
        addressRow({ AddrFull: "123 Elm St", PlaceName: "Garden City", Zipcode: "80631", Latitude: 40.4, Longitude: -104.69 }),
      ]);
      mockCensusOneLine(null);

      const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("123 Elm St, Evans")}`);
      const body = (await expectNoOwnerData(res)) as { choices: { label: string }[] };
      expect(body.choices.map((c) => c.label)).toEqual(["123 Elm St, Greeley", "123 Elm St, Garden City"]);
    });
  });

  it("falls back to the Census geocoder and finds the parcel nearby by house number", async () => {
    mockAddressPoints(() => []);
    mockCensusOneLine({ address: "15942 ABBEYLARA LN, PARKER, CO, 80134", lat: 39.48, lon: -104.75 });
    // The interpolated point lands in the street: nothing under it, two parcels nearby.
    mockParcels({
      at: [],
      near: [
        parcelRow({ OBJECTID: 7, situsAdd: "15950 ABBEYLARA LN", landSqft: 9000, Shape__Area: 836 }),
        parcelRow({ OBJECTID: 8, situsAdd: "15942 ABBEYLARA LN", landSqft: 5227, Shape__Area: 485.6, countyName: "Douglas" }),
      ],
    });

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("15942 Abbeylara Ln, Parker")}`);
    const body = (await expectNoOwnerData(res)) as { result: { source: string; parcel: Record<string, unknown> } };
    expect(calls.address.length).toBe(4); // every address-point try came back empty
    expect(body.result.source).toBe("U.S. Census address lookup");
    expect(body.result.parcel).toMatchObject({ situs: "15942 ABBEYLARA LN", sqft: 5227, county: "Douglas" });
    expect(calls.parcels.find((u) => u.searchParams.get("objectIds"))?.searchParams.get("objectIds")).toBe("8");
    const near = calls.parcels.find((u) => u.searchParams.get("distance"));
    expect(near?.searchParams.get("distance")).toBe("250");
    expect(near?.searchParams.get("units")).toBe("esriSRUnit_Meter");
  });

  it("counts 388 equal footprints as 388 homes on shared land, measured from the boundary", async () => {
    const condo = square(-104.9988, 39.7553, 0.0007);
    mockAddressPoints(() => [addressRow({ AddrFull: "1700 Bassett St", Latitude: 39.7553, Longitude: -104.9988 })]);
    mockCensusTract();
    mockParcels({
      shape: condo,
      at: Array.from({ length: 388 }, (_, i) =>
        parcelRow({
          OBJECTID: 5000 + i,
          parcel_id: `02341-${i}`,
          situsAdd: `1700 BASSETT ST UNIT ${100 + i}`,
          landSqft: 0,
          landAcres: 0,
          Shape__Area: 5763.8 + (i % 7) * 0.5, // equal within 1%
        }),
      ),
    });

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1700 Bassett St, Denver")}`);
    const body = (await expectNoOwnerData(res)) as { result: { parcel: Record<string, unknown> } };
    expect(body.result.parcel).toMatchObject({
      homesOnParcel: 388,
      sqftSource: "measured from the parcel boundary",
      sqft: Math.round(geodesicAreaSqft(condo)),
      situs: "1700 BASSETT ST",
    });
  });

  it("measures the boundary at full precision and sends six decimals", async () => {
    // Rounding first would shift a measured area by tens of square feet (live
    // check: 1437 Bannock St read 160,622 rounded first, 160,573 measured exact).
    const fine: ParcelGeometry = {
      type: "Polygon",
      coordinates: [
        [
          [-104.990123456789, 39.739123456789],
          [-104.988987654321, 39.739123456789],
          [-104.988987654321, 39.740234567891],
          [-104.990123456789, 39.740234567891],
          [-104.990123456789, 39.739123456789],
        ],
      ],
    };
    mockAddressPoints(() => [addressRow()]);
    mockCensusTract();
    mockParcels({ shape: fine, at: [parcelRow({ landSqft: 0, landAcres: 0 })] });

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1437 Bannock St, Denver")}`);
    const body = (await expectNoOwnerData(res)) as {
      result: { parcel: { sqft: number; sqftSource: string; geometry: ParcelGeometry } };
    };
    expect(body.result.parcel.sqftSource).toBe("measured from the parcel boundary");
    expect(body.result.parcel.sqft).toBe(Math.round(geodesicAreaSqft(fine)));
    const sent = body.result.parcel.geometry.coordinates.flat(2) as number[];
    for (const v of sent) expect(Math.abs(v * 1e6 - Math.round(v * 1e6))).toBeLessThan(1e-6);
  });

  it("returns parcel null when no parcel is under the point", async () => {
    mockAddressPoints(() => [addressRow({ AddrFull: "701 Main St", PlaceName: "Alamosa", Zipcode: "81101", County: "Alamosa", Latitude: 37.47, Longitude: -105.87 })]);
    mockCensusTract("08003960100");
    mockParcels({ at: [] });

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("701 Main St, Alamosa, CO 81101")}`);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
    const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
    expect(body.result).toMatchObject({ label: "701 Main St, Alamosa", parcel: null, partial: false, tract: "08003960100" });
  });

  it.each(["http", "error-body"] as const)(
    "marks the answer partial and uncached when the parcel service is down (%s)",
    async (down) => {
      mockAddressPoints(() => [addressRow()]);
      mockCensusTract();
      mockParcels({ down });

      const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1437 Bannock St, Denver")}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
      expect(body.result).toMatchObject({ parcel: null, partial: true, tract: TRACT });
    },
  );

  it("marks the answer partial when the tract is missing", async () => {
    mockAddressPoints(() => [addressRow()]);
    mockCensusTract(null);
    mockParcels({ at: [parcelRow()] });

    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1437 Bannock St, Denver")}`);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
    expect(body.result).toMatchObject({ tract: null, partial: true });
  });

  it("answers not_found, uncached, when every search answers with no match", async () => {
    mockAddressPoints(() => []);
    mockCensusOneLine(null);
    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1 Nowhere Ln, Atlantis")}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: false, error: "not_found" });
  });

  it("answers 502 upstream, uncached, when the address services are down", async () => {
    server.use(
      http.get(ADDRESS_POINTS_URL, () => new HttpResponse("down", { status: 500 })),
      http.get(`${CENSUS_URL}/onelineaddress`, () => new HttpResponse("down", { status: 500 })),
    );
    const res = await get(`/api/one-tax/lookup?q=${encodeURIComponent("1437 Bannock St, Denver")}`);
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: false, error: "upstream" });
  });

  it("caps q at 160 characters and treats an empty q as not_found", async () => {
    mockCensusOneLine(null);
    await get(`/api/one-tax/lookup?q=${encodeURIComponent(`Main ${"x".repeat(400)}`)}`);
    const sent = calls.census[0].replace(/^oneline:/, "");
    expect(sent.length).toBeLessThanOrEqual(160 + ", CO".length);

    const empty = await get("/api/one-tax/lookup?q=");
    expect(await empty.json()).toEqual({ ok: false, error: "not_found" });
  });
});

// ---- Point -----------------------------------------------------------------

describe("GET /api/one-tax/point", () => {
  it("resolves a spot on the map", async () => {
    mockCensusTract();
    mockParcels({ at: [parcelRow()] });
    const res = await get("/api/one-tax/point?lat=39.739200&lon=-104.990300");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
    const body = (await expectNoOwnerData(res)) as { result: Record<string, unknown> };
    expect(body.result).toMatchObject({ label: null, source: "map", lat: 39.7392, lon: -104.9903, tract: TRACT });
  });

  it.each([
    ["north of Colorado", "lat=45&lon=-105"],
    ["east of Colorado", "lat=39&lon=-95"],
    ["no coordinates", ""],
    ["not numbers", "lat=abc&lon=def"],
  ])("refuses a point outside Colorado (%s)", async (_label, query) => {
    const res = await get(`/api/one-tax/point?${query}`);
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: false, error: "outside_colorado" });
    expect(calls.parcels).toEqual([]);
  });
});

// ---- Methods ---------------------------------------------------------------

describe("methods", () => {
  it.each(["/api/one-tax/lookup?q=x", "/api/one-tax/point?lat=39.7&lon=-105"])(
    "%s answers 405 with Allow: GET to a POST",
    async (path) => {
      const res = await get(path, { method: "POST", body: "q=x" });
      expect(res.status).toBe(405);
      expect(res.headers.get("Allow")).toBe("GET");
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    },
  );
});

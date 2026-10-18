import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { expect, test } from "./fixtures";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

import { SQFT_PER_ACRE, billFor, money, tractDensity, type TractProps } from "../src/lib/one_tax";

// /one-tax/ in a real browser, with both /api/one-tax/* routes stubbed by
// page.route so no test reaches the county or Census services. The expected
// bills are computed from the shipped map data and src/lib/one_tax.ts, the
// same way the page computes them. Spec:
// 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md ("Tests", E2E) in
// colorado-compute-movement.

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const topo = JSON.parse(
  readFileSync(path.join(SITE_DIR, "public", "data", "one-tax", "co.topo.json"), "utf8"),
) as Topology<{ tracts: GeometryCollection<TractProps> }>;
const tracts = feature(topo, topo.objects.tracts).features;
// Built from its code point so this file never carries the banned character.
const EM_DASH = String.fromCharCode(0x2014);

/** The yearly bill the page should show for land at a point. */
function expectedBill(lat: number, lon: number, sqft: number, homes = 1) {
  const t = tracts.find((f) => geoContains(f, [lon, lat]));
  if (!t) throw new Error(`no tract at ${lat},${lon}`);
  const year = billFor(sqft / SQFT_PER_ACRE, tractDensity(t.properties));
  return { year: money(year), perHome: money(year / homes) };
}

function square(lon: number, lat: number, d = 0.0004) {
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

const PARKER = { lat: 39.5186, lon: -104.7614 };
const DENVER_LODO = { lat: 39.7553, lon: -104.9988 };
const ALAMOSA = { lat: 37.4695, lon: -105.8701 };

const CONDO = {
  label: "1700 Bassett St, Denver",
  ...DENVER_LODO,
  parcel: {
    county: "Denver",
    parcelId: "0234112001001",
    situs: "1700 BASSETT ST",
    landUse: "Condominium",
    sqft: 62042,
    sqftSource: "measured from the parcel boundary",
    homesOnParcel: 388,
    geometry: square(DENVER_LODO.lon, DENVER_LODO.lat, 0.0015),
  },
};

function result(over: Record<string, unknown>) {
  return { ok: true, result: { label: null, source: "Colorado address points", tract: null, partial: false, ...over } };
}

/** Stub /api/one-tax/lookup with a function of q; records every q asked. */
async function stubLookup(page: Page, answer: (q: string) => unknown) {
  const asked: string[] = [];
  await page.route("**/api/one-tax/lookup**", (route: Route) => {
    const q = new URL(route.request().url()).searchParams.get("q") ?? "";
    asked.push(q);
    return route.fulfill({ json: answer(q) });
  });
  return asked;
}

async function lookUp(page: Page, q: string) {
  await page.getByLabel("Your Colorado address").fill(q);
  await page.getByRole("button", { name: "See my bill" }).click();
}

test.beforeEach(async ({ page }) => {
  // No test here clicks the map; a stray call to the point API answers as an outage.
  await page.route("**/api/one-tax/point**", (route) =>
    route.fulfill({ status: 502, json: { ok: false, error: "upstream" } }),
  );
  await page.goto("/one-tax/");
  // The map is drawn once the data has loaded.
  await expect(page.locator("#ot-map path.ot-tract")).toHaveCount(1447);
});

test("opens on the Denver example, with no placeholder dashes", async ({ page }) => {
  await expect(page.locator("#ot-land-label")).toHaveText("Example");
  await expect(page.locator("#ot-place")).toHaveText("A 6,250 sq ft lot in Denver");
  await expect(page.locator("#ot-bill-year")).toHaveText(/^\$[\d,]+$/);
  await expect(page.locator("#ot-total")).toHaveText("$40.9 billion");
  expect(await page.locator("main").innerText()).not.toContain(EM_DASH);
});

test("type an address and see the bill", async ({ page }) => {
  const asked = await stubLookup(page, () =>
    result({
      label: "15942 Abbeylara Ln, Parker",
      ...PARKER,
      parcel: {
        county: "Douglas",
        parcelId: "2235-074-01-012",
        situs: "15942 ABBEYLARA LN",
        landUse: "Single Family Residential",
        sqft: 5227,
        sqftSource: "county record",
        homesOnParcel: 1,
        geometry: square(PARKER.lon, PARKER.lat),
      },
    }),
  );
  await lookUp(page, "15942 Abbeylara Ln, Parker");

  expect(asked).toEqual(["15942 Abbeylara Ln, Parker"]);
  const want = expectedBill(PARKER.lat, PARKER.lon, 5227);
  await expect(page.locator("#ot-status")).toHaveText("Found it. Your land is outlined in gold.");
  await expect(page.locator("#ot-land-label")).toHaveText("Your address");
  await expect(page.locator("#ot-place")).toHaveText("15942 Abbeylara Ln, Parker");
  await expect(page.locator("#ot-parcel")).toHaveText("2235-074-01-012");
  await expect(page.locator("#ot-land")).toHaveText("5,227 sq ft (0.12 acres)");
  await expect(page.locator("#ot-land-source")).toContainText("Land size from the county record.");
  await expect(page.locator("#ot-bill-year")).toHaveText(want.year);
  await expect(page.locator("#ot-bill-home")).toBeHidden();
  await expect(page.locator("#ot-map path.ot-parcel")).toHaveAttribute("d", /^M/);

  // The land size stays editable and the bill follows it.
  await page.locator("#ot-size").fill("10454");
  await expect(page.locator("#ot-bill-year")).toHaveText(expectedBill(PARKER.lat, PARKER.lon, 10454).year);
  expect(await page.locator("main").innerText()).not.toContain(EM_DASH);
});

test("shows the per-home line when condo units share the land", async ({ page }) => {
  await stubLookup(page, () => result(CONDO));
  await lookUp(page, "1700 Bassett St, Denver");

  const want = expectedBill(DENVER_LODO.lat, DENVER_LODO.lon, 62042, 388);
  await expect(page.locator("#ot-bill-year")).toHaveText(want.year);
  await expect(page.locator("#ot-bill-home")).toBeVisible();
  await expect(page.locator("#ot-bill-home")).toHaveText(`${want.perHome} a year per home, 388 homes`);
  await expect(page.locator("#ot-homes")).toHaveValue("388");
  await expect(page.locator("#ot-land-source")).toContainText("388 condo units share this land.");
});

test("offers a row of choices for an address in several towns", async ({ page }) => {
  const asked = await stubLookup(page, (q) =>
    q === "100 Main St"
      ? {
          ok: true,
          choices: [
            { label: "100 Main St, Alamosa", ...ALAMOSA },
            { label: "100 Main St, Longmont", lat: 40.17, lon: -105.1 },
          ],
        }
      : result({ label: q, ...ALAMOSA, parcel: null }),
  );
  await lookUp(page, "100 Main St");

  const choices = page.getByRole("group", { name: "Pick your town" });
  await expect(choices).toBeVisible();
  await expect(choices.getByRole("button")).toHaveText(["100 Main St, Alamosa", "100 Main St, Longmont"]);
  await expect(page.locator("#ot-status")).toHaveText("That address is in more than one town. Pick yours.");

  // A chip resolves by its own coordinates through the point API, never by
  // re-parsing its label (which can loop back to the same choices).
  const points: string[] = [];
  await page.route("**/api/one-tax/point**", (route) => {
    const u = new URL(route.request().url());
    points.push(`${u.searchParams.get("lat")},${u.searchParams.get("lon")}`);
    return route.fulfill({ json: result({ label: null, source: "map", ...ALAMOSA, parcel: null }) });
  });
  await choices.getByRole("button", { name: "100 Main St, Alamosa" }).click();
  await expect(page.locator("#ot-place")).toHaveText("100 Main St, Alamosa");
  await expect(page.locator("#ot-land-label")).toHaveText("Your address");
  await expect(page.locator("#ot-land-source")).toContainText("Found through Colorado address points.");
  await expect(choices).toBeHidden();
  expect(points).toEqual(["37.469500,-105.870100"]);
  expect(asked).toEqual(["100 Main St"]);
});

test("a slow lookup never overwrites a newer map click", async ({ page }) => {
  let releaseSlow: () => void = () => {};
  const slow = new Promise<void>((r) => (releaseSlow = r));
  await page.route("**/api/one-tax/lookup**", async (route) => {
    await slow;
    await route.fulfill({ json: result({ ...CONDO }) });
  });
  await page.route("**/api/one-tax/point**", (route) =>
    route.fulfill({ json: result({ label: null, source: "map", ...ALAMOSA, parcel: null }) }),
  );
  await lookUp(page, "1700 Bassett St, Denver"); // held open
  await page.locator("#ot-map").click(); // a newer lookup, answered at once
  await expect(page.locator("#ot-land-label")).toHaveText("Spot you clicked");
  releaseSlow(); // the stale answer arrives last
  await expect(page.locator("#ot-status")).toHaveText(/Found the location|Found it/);
  await page.waitForTimeout(300);
  await expect(page.locator("#ot-land-label")).toHaveText("Spot you clicked");
  await expect(page.locator("#ot-place")).not.toHaveText("1700 Bassett St, Denver");
  await expect(page.getByRole("button", { name: "See my bill" })).toBeEnabled();
});

test("asks for the land size where the county shares no parcel maps", async ({ page }) => {
  await stubLookup(page, () => result({ label: "701 Main St, Alamosa", ...ALAMOSA, parcel: null }));
  await lookUp(page, "701 Main St, Alamosa, CO 81101");

  await expect(page.locator("#ot-bill-year")).toHaveText("Enter your land size");
  await expect(page.locator("#ot-size")).toHaveValue("");
  await expect(page.locator("#ot-land-source")).toContainText(
    "Alamosa County doesn't share parcel maps with the state yet.",
  );
  await expect(page.locator("#ot-status")).toHaveText("Found the location. Enter your land size to see your bill.");

  await page.locator("#ot-size").fill("1");
  await page.locator("#ot-unit").selectOption("acre");
  await expect(page.locator("#ot-bill-year")).toHaveText(
    expectedBill(ALAMOSA.lat, ALAMOSA.lon, SQFT_PER_ACRE).year,
  );
});

test("answers a town or a ZIP on the page, with no API call", async ({ page }) => {
  const asked = await stubLookup(page, () => ({ ok: false, error: "not_found" }));
  await lookUp(page, "Alamosa");
  await expect(page.locator("#ot-status")).toHaveText(
    "Showing the middle of Alamosa. Type your street address for your own lot.",
  );
  await expect(page.locator("#ot-land-label")).toHaveText("Town or ZIP");
  await lookUp(page, "80202");
  await expect(page.locator("#ot-place")).toHaveText("ZIP 80202");
  expect(asked).toEqual([]);
});

test("a town after a parcel prices the example lot, never the old parcel", async ({ page }) => {
  await stubLookup(page, () => result({ ...CONDO, source: "U.S. Census address lookup" }));
  await lookUp(page, "1700 Bassett St, Denver");
  await expect(page.locator("#ot-land-source")).toContainText("Found through the U.S. Census address lookup.");
  await expect(page.locator("#ot-homes")).toHaveValue("388");

  await lookUp(page, "80202");
  await expect(page.locator("#ot-place")).toHaveText("ZIP 80202");
  await expect(page.locator("#ot-size")).toHaveValue("6250");
  await expect(page.locator("#ot-unit")).toHaveValue("sqft");
  await expect(page.locator("#ot-homes")).toHaveValue("1");
  await expect(page.locator("#ot-bill-home")).toBeHidden();
  await expect(page.locator("#ot-land-note")).toHaveText(
    "An example 6,250 sq ft lot. Type your street address to fill in your own land.",
  );
  await expect(page.locator("#ot-row-land")).toBeHidden();
});

test("pressing Enter before the map loads keeps the address out of the URL", async ({ page }) => {
  // Hold the map data back, so the lookup is not ready yet.
  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/data/one-tax/co.topo.json", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/one-tax/");
  await page.getByLabel("Your Colorado address").fill("1437 Bannock St, Denver");
  await page.getByLabel("Your Colorado address").press("Enter");
  await expect(page.locator("#ot-status")).toHaveText("The map is still loading. Try again in a moment.");
  // A plain form submit would leave "/one-tax/?" (or "?q=..."), so match the exact path.
  expect(page.url()).toMatch(/\/one-tax\/$/);
  release();
  await expect(page.locator("#ot-map path.ot-tract")).toHaveCount(1447);
});

test("the compare chips set the land and press", async ({ page }) => {
  const ranch = page.getByRole("button", { name: "5,000-acre ranch" });
  await ranch.click();
  await expect(ranch).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#ot-unit")).toHaveValue("acre");
  await expect(page.locator("#ot-size")).toHaveValue("5000");
});

test("says so when an address is not found", async ({ page }) => {
  await stubLookup(page, () => ({ ok: false, error: "not_found" }));
  await lookUp(page, "1 Nowhere Ln, Atlantis");
  await expect(page.locator("#ot-status")).toHaveText(
    "We couldn't find that Colorado address. Add the town or ZIP code, or click your spot on the map.",
  );
});

test("fits a 375px phone with no horizontal scroll, before and after a result", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  await stubLookup(page, () => result(CONDO));
  await lookUp(page, "1700 Bassett St, Denver");
  await expect(page.locator("#ot-bill-home")).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test("passes axe, color contrast included, with the choices row showing", async ({ page }) => {
  // global.css animates button colors only without a reduced-motion preference.
  // Turning motion off means axe always samples a settled color, never a frame
  // partway through the hover fade (which once measured 4.47:1 against 4.5:1).
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stubLookup(page, () => ({
    ok: true,
    choices: [
      { label: "100 Main St, Alamosa", ...ALAMOSA },
      { label: "100 Main St, Longmont", lat: 40.17, lon: -105.1 },
    ],
  }));
  await lookUp(page, "100 Main St");
  await expect(page.getByRole("group", { name: "Pick your town" })).toBeVisible();
  await page.mouse.move(0, 0); // check the resting colors, not the hover state
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(
    results.violations.map((v) => `${v.id} x${v.nodes.length}`),
    JSON.stringify(results.violations, null, 2),
  ).toEqual([]);
});

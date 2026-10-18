// The map, the address lookup and the live bill on /one-tax/. Behavior is
// ported from the prototype page (reference index.html, 2026-10-05); spec
// 00_project_system/reference/superpowers/specs/2026-10-05-one-tax-page.md in
// colorado-compute-movement. Every number comes from src/lib/one_tax.ts.
//
// Progressive enhancement: the page already renders the opening example, the
// statewide total and the legend at build time. This script draws the map,
// answers lookups through /api/one-tax/*, and keeps the bill live as the land
// size and homes change. Text only ever goes in through textContent.

import { geoConicConformal, geoContains, geoPath } from "d3-geo";
import { pointer, select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type D3ZoomEvent } from "d3-zoom";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { OneTaxBody, OneTaxResult, Parcel } from "../../worker/lib/one_tax";
import {
  EXAMPLE_PLACE,
  EXAMPLE_SQFT,
  PARCEL_COUNTIES,
  SQFT_PER_ACRE,
  feePerAcre,
  feePerSqftText,
  landText,
  money,
  num,
  rampColor,
  rewindForD3,
  tractDensity,
  tractSqMi,
  type LandUnit,
  type PlaceLookup,
  type TractProps,
} from "../lib/one_tax";

type Tracts = Topology<{ tracts: GeometryCollection<TractProps> }>;
type LonLat = [number, number];

const W = 1000;
const H = 740;
const MAX_ZOOM = 6000;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ms = (n: number) => (reducedMotion ? 0 : n);

function el<T = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`one-tax: #${id} is missing`);
  return node as unknown as T;
}

const ui = {
  form: el<HTMLFormElement>("ot-form"),
  q: el<HTMLInputElement>("ot-q"),
  go: el<HTMLButtonElement>("ot-go"),
  status: el("ot-status"),
  choices: el("ot-choices"),
  landLabel: el("ot-land-label"),
  place: el("ot-place"),
  county: el("ot-county"),
  rowParcel: el("ot-row-parcel"),
  parcel: el("ot-parcel"),
  rowSitus: el("ot-row-situs"),
  situs: el("ot-situs"),
  rowLand: el("ot-row-land"),
  land: el("ot-land"),
  landSource: el("ot-land-source"),
  billYear: el("ot-bill-year"),
  billMonth: el("ot-bill-month"),
  billHome: el("ot-bill-home"),
  size: el<HTMLInputElement>("ot-size"),
  unit: el<HTMLSelectElement>("ot-unit"),
  homes: el<HTMLInputElement>("ot-homes"),
  landNote: el("ot-land-note"),
  acre: el("ot-acre"),
  tract: el("ot-tract"),
  pop: el("ot-pop"),
  area: el("ot-area"),
  density: el("ot-density"),
  sqft: el("ot-sqft"),
  frame: el("ot-map-frame"),
  tip: el("ot-tip"),
  svg: el<SVGSVGElement>("ot-map"),
  zoomIn: el<HTMLButtonElement>("ot-zoom-in"),
  zoomOut: el<HTMLButtonElement>("ot-zoom-out"),
  zoomReset: el<HTMLButtonElement>("ot-zoom-reset"),
  chips: Array.from(document.querySelectorAll<HTMLButtonElement>(".ot-chips .ot-chip")),
};

const setStatus = (text: string) => (ui.status.textContent = text);

async function fetchJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return (await res.json()) as T;
}

// The submit guard goes on before anything is awaited. Someone who presses Enter
// while the map data is still loading would otherwise trigger a plain form
// submit, which reloads the page and loses the lookup. (The address input also
// carries no name attribute, so even that submit could never put the address in
// the URL.) init() installs the real lookup once the data is in.
let lookup: ((q: string) => Promise<void>) | null = null;
let loadFailed = false;
ui.form.addEventListener("submit", (ev) => {
  ev.preventDefault();
  ui.choices.hidden = true;
  const q = ui.q.value.trim();
  if (!q) setStatus("Type a Colorado address, town or ZIP code.");
  else if (lookup) void lookup(q);
  else if (loadFailed) setStatus("The map didn't load. Refresh the page to try again.");
  else setStatus("The map is still loading. Try again in a moment.");
});

async function init(): Promise<void> {
  let topo: Tracts;
  let places: PlaceLookup;
  try {
    [topo, places] = await Promise.all([
      fetchJSON<Tracts>("/data/one-tax/co.topo.json"),
      fetchJSON<PlaceLookup>("/data/one-tax/lookup.json"),
    ]);
  } catch {
    loadFailed = true;
    setStatus("The map didn't load. Refresh the page to try again.");
    return;
  }

  // ---- Tracts and their rates ----
  const feats = feature(topo, topo.objects.tracts).features;
  type TractFeature = (typeof feats)[number];
  interface Rate {
    props: TractProps;
    county: string;
    density: number;
    acre: number;
  }
  const rateOf = new Map<TractFeature, Rate>();
  const byGeoid = new Map<string, TractFeature>();
  for (const f of feats) {
    const props = f.properties;
    const density = tractDensity(props);
    rateOf.set(f, { props, county: places.cty[props.c] ?? "", density, acre: feePerAcre(density) });
    byGeoid.set(props.GEOID, f);
  }
  const rate = (f: TractFeature) => rateOf.get(f) as Rate;
  const tractAt = (pt: LonLat) => feats.find((f) => geoContains(f, pt));

  // ---- The map ----
  const projection = geoConicConformal()
    .parallels([37.5, 40.2])
    .rotate([105.55, 0])
    .fitExtent(
      [
        [14, 14],
        [W - 14, H - 14],
      ],
      { type: "FeatureCollection", features: feats },
    );
  const path = geoPath(projection);
  const svg = select(ui.svg);
  const g = svg.append("g");

  g.selectAll("path.ot-tract")
    .data(feats)
    .join("path")
    .attr("class", "ot-tract")
    .attr("d", path)
    .style("fill", (f) => rampColor(rate(f).acre))
    .on("mousemove", (ev: MouseEvent, f) => {
      const r = rate(f);
      const box = ui.frame.getBoundingClientRect();
      const head = document.createElement("strong");
      head.textContent = `${r.county} County`;
      ui.tip.replaceChildren(head, ` · tract ${r.props.t}`, document.createElement("br"), `${money(r.acre)} per acre`);
      ui.tip.style.left = `${ev.clientX - box.left}px`;
      ui.tip.style.top = `${ev.clientY - box.top}px`;
      ui.tip.hidden = false;
    })
    .on("mouseleave", () => (ui.tip.hidden = true))
    .on("click", (ev: MouseEvent) => {
      if (ev.defaultPrevented) return; // the end of a drag, not a click
      const lonLat = projection.invert?.(pointer(ev, g.node()));
      if (lonLat) void lookupPoint(lonLat as LonLat);
    });
  // County lines are the tract edges whose two sides sit in different counties.
  const countyOf = (o: { properties?: unknown }) => (o.properties as TractProps | undefined)?.c;
  g.append("path")
    .attr("class", "ot-county")
    .attr("d", path(mesh(topo, topo.objects.tracts, (a, b) => a !== b && countyOf(a) !== countyOf(b))));
  g.append("path").attr("class", "ot-border").attr("d", path(mesh(topo, topo.objects.tracts, (a, b) => a === b)));
  const selectedTract = g.append("path").attr("class", "ot-selected-tract");
  const parcelShape = g.append("path").attr("class", "ot-parcel");
  const pin = g.append("circle").attr("class", "ot-pin").attr("r", 5).attr("visibility", "hidden");

  const zoomer = zoom<SVGSVGElement, unknown>()
    .scaleExtent([1, MAX_ZOOM])
    .translateExtent([
      [0, 0],
      [W, H],
    ])
    .on("zoom", (ev: D3ZoomEvent<SVGSVGElement, unknown>) => {
      g.attr("transform", ev.transform.toString());
      pin.attr("r", 5 / ev.transform.k);
    });
  svg.call(zoomer);
  ui.zoomIn.addEventListener("click", () => svg.transition().duration(ms(300)).call(zoomer.scaleBy, 2));
  ui.zoomOut.addEventListener("click", () => svg.transition().duration(ms(300)).call(zoomer.scaleBy, 0.5));
  ui.zoomReset.addEventListener("click", () =>
    svg.transition().duration(ms(400)).call(zoomer.transform, zoomIdentity),
  );

  /** Zoom so a shape fills `fill` of the map, capped at `maxK`. */
  function zoomTo([[x0, y0], [x1, y1]]: [[number, number], [number, number]], fill: number, maxK: number) {
    const k = Math.max(1, Math.min(maxK, fill / Math.max((x1 - x0) / W, (y1 - y0) / H, 1e-9)));
    const t = zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    svg.transition().duration(ms(750)).call(zoomer.transform, t);
  }

  function setPin(pt: LonLat | null) {
    const xy = pt && projection(pt);
    if (!xy) {
      pin.attr("visibility", "hidden");
      return;
    }
    pin.attr("cx", xy[0]).attr("cy", xy[1]).attr("visibility", "visible");
  }

  // ---- The cards ----
  let current: Rate | null = null;

  function showTract(f: TractFeature) {
    const r = rate(f);
    current = r;
    selectedTract.attr("d", path(f));
    ui.acre.textContent = money(r.acre);
    ui.tract.textContent = `${r.props.t}, ${r.county} County`;
    ui.pop.textContent = r.props.p.toLocaleString("en-US");
    ui.area.textContent = `${num(tractSqMi(r.props))} sq mi`;
    ui.density.textContent = `${num(r.density)}${r.props.f != null ? " (from nearby tracts)" : ""}`;
    ui.sqft.textContent = feePerSqftText(r.acre);
    calc();
  }

  function syncChips(size: number, unit: LandUnit, homes: number) {
    for (const chip of ui.chips) {
      const on =
        Number(chip.dataset.size) === size && chip.dataset.unit === unit && Number(chip.dataset.homes) === homes;
      chip.setAttribute("aria-pressed", String(on));
    }
  }

  function calc() {
    if (!current) return;
    const unit = ui.unit.value as LandUnit;
    const homes = Math.max(1, Math.round(parseFloat(ui.homes.value) || 1));
    if (!ui.size.value.trim()) {
      ui.billYear.textContent = "Enter your land size";
      ui.billYear.classList.add("is-prompt");
      ui.billMonth.hidden = true;
      ui.billHome.hidden = true;
      syncChips(NaN, unit, homes);
      return;
    }
    const size = Math.max(0, parseFloat(ui.size.value) || 0);
    const acres = unit === "acre" ? size : size / SQFT_PER_ACRE;
    const year = acres * current.acre;
    if (!Number.isFinite(year)) {
      ui.billYear.textContent = "Enter a smaller land size";
      ui.billYear.classList.add("is-prompt");
      ui.billMonth.hidden = true;
      ui.billHome.hidden = true;
      return;
    }
    ui.billYear.textContent = money(year);
    ui.billYear.classList.remove("is-prompt");
    ui.billMonth.textContent = `${money(year / 12)} a month`;
    ui.billMonth.hidden = false;
    ui.billHome.hidden = homes <= 1;
    ui.billHome.textContent =
      homes > 1 ? `${money(year / homes)} a year per home, ${homes.toLocaleString("en-US")} homes` : "";
    syncChips(size, unit, homes);
  }

  function setLand(sqft: number, homes: number) {
    if (sqft >= SQFT_PER_ACRE * 2) {
      ui.unit.value = "acre";
      ui.size.value = String(+(sqft / SQFT_PER_ACRE).toFixed(2));
    } else {
      ui.unit.value = "sqft";
      ui.size.value = String(Math.round(sqft));
    }
    ui.homes.value = String(homes || 1);
    calc();
  }

  function showRows(parcel: Parcel | null) {
    ui.rowParcel.hidden = !parcel?.parcelId;
    ui.parcel.textContent = parcel?.parcelId ?? "";
    ui.rowSitus.hidden = !parcel?.situs;
    ui.situs.textContent = parcel?.situs ?? "";
    ui.rowLand.hidden = !parcel;
    ui.land.textContent = parcel ? landText(parcel.sqft) : "";
  }

  function clearParcel() {
    parcelShape.attr("d", null);
    showRows(null);
    ui.landSource.textContent = "";
  }

  const SOURCE_TEXT: Record<OneTaxResult["source"], string> = {
    "Colorado address points": "Colorado address points",
    "U.S. Census address lookup": "the U.S. Census address lookup",
    map: "the map",
  };
  const foundThrough = (r: OneTaxResult) => `Found through ${SOURCE_TEXT[r.source] ?? "the map"}.`;

  /** No parcel to fill in: clear the land so no earlier parcel's size carries over. */
  function askForLand(note: string) {
    ui.size.value = "";
    ui.homes.value = "1";
    ui.landNote.textContent = note;
    calc();
  }

  function applyResult(r: OneTaxResult) {
    const pt: LonLat = [r.lon, r.lat];
    const f = (r.tract && byGeoid.get(r.tract)) || tractAt(pt);
    if (!f) {
      setStatus("That spot is outside Colorado's census tracts. Try another address.");
      return;
    }
    const county = r.parcel?.county ?? rate(f).county;
    ui.landLabel.textContent = r.source === "map" ? "Spot you clicked" : "Your address";
    ui.place.textContent = r.label ?? r.parcel?.situs ?? `${county} County`;
    ui.county.textContent = county;
    setPin(pt);
    showTract(f);

    const P = r.parcel;
    if (P) {
      const shape = rewindForD3(P.geometry);
      parcelShape.attr("d", path(shape));
      showRows(P);
      const size = P.sqftSource === "county record" ? "Land size from the county record." : "Land size measured from the parcel boundary.";
      const units = P.homesOnParcel > 1 ? ` ${P.homesOnParcel.toLocaleString("en-US")} condo units share this land.` : "";
      ui.landSource.textContent = `${size}${units} ${foundThrough(r)}`;
      ui.landNote.textContent = "Filled in from the county parcel record. If you own a different amount, change it here.";
      setLand(P.sqft, P.homesOnParcel);
      zoomTo(path.bounds(shape), 0.25, MAX_ZOOM);
      const houseNumber = (P.situs ?? "").split(" ")[0];
      const elsewhere = P.situs && r.label && !r.label.toUpperCase().startsWith(houseNumber.toUpperCase());
      setStatus(
        elsewhere
          ? "The parcel at this spot is recorded under a different address. Check that it is yours."
          : "Found it. Your land is outlined in gold.",
      );
      return;
    }

    clearParcel();
    const shares = PARCEL_COUNTIES.has(county);
    const why = !shares
      ? `${county} County doesn't share parcel maps with the state yet.`
      : r.partial
        ? "The county parcel records didn't answer just now."
        : "No parcel record at this exact spot. It may be a street, a park or land the county maps differently.";
    ui.landSource.textContent = `${why} ${foundThrough(r)}`;
    askForLand(
      r.partial
        ? "Try again in a moment, or enter the land you own from your deed."
        : "Enter the land you own from your deed or county assessor record.",
    );
    zoomTo(path.bounds(f), 0.35, 400);
    setStatus("Found the location. Enter your land size to see your bill.");
  }

  // ---- Lookups ----
  // Only the newest lookup may change the page. Each one takes a number; an
  // answer that comes back after a newer lookup started is dropped, so a slow
  // address lookup can never overwrite a map click made after it.
  let latest = 0;
  let inFlight = 0;
  const isStale = (mine: number) => mine !== latest;

  async function api(url: string): Promise<OneTaxBody | { ok: false; error: "network" }> {
    inFlight += 1;
    ui.go.disabled = true;
    setStatus("Looking it up…");
    try {
      return (await fetchJSONLoose(url)) as OneTaxBody;
    } catch {
      return { ok: false, error: "network" };
    } finally {
      inFlight -= 1;
      ui.go.disabled = inFlight > 0;
    }
  }

  /**
   * Look up a spot by its coordinates: a map click, or a town choice, which
   * carries its own coordinates and label so it never re-parses the label text.
   */
  async function lookupPoint(pt: LonLat, chosen?: { label: string }) {
    const mine = ++latest;
    ui.choices.hidden = true;
    const d = await api(`/api/one-tax/point?lat=${pt[1].toFixed(6)}&lon=${pt[0].toFixed(6)}`);
    if (isStale(mine)) return;
    if (d.ok && "result" in d) {
      applyResult(chosen ? { ...d.result, label: chosen.label, source: "Colorado address points" } : d.result);
      return;
    }
    const f = tractAt(pt);
    if (f) {
      clearParcel();
      setPin(pt);
      ui.landLabel.textContent = chosen ? "Your address" : "Spot you clicked";
      ui.place.textContent = chosen?.label ?? `${rate(f).county} County`;
      ui.county.textContent = rate(f).county;
      showTract(f);
      askForLand("Enter the land you own from your deed or county assessor record.");
    }
    setStatus("We couldn't reach the parcel records just now. The neighborhood rate is shown. Enter your land size.");
  }

  /** A town name or a five-digit ZIP, answered from lookup.json with no API call. */
  function localPlace(q: string): { name: string; pt: LonLat } | null {
    if (/^\d{5}$/.test(q)) {
      const z = places.zips.find((zip) => zip[0] === q);
      return z ? { name: `ZIP ${z[0]}`, pt: [z[2], z[1]] } : null;
    }
    if (/\d/.test(q)) return null;
    const name = q.toLowerCase().replace(/,?\s*(co|colorado)$/, "").trim();
    const p = places.places.find((place) => place[0].toLowerCase() === name);
    return p ? { name: p[0], pt: [p[3], p[2]] } : null;
  }

  function showChoices(choices: { label: string; lat: number; lon: number }[]) {
    const buttons = choices.map((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ot-chip";
      b.textContent = c.label;
      b.addEventListener("click", () => {
        ui.q.value = c.label;
        void lookupPoint([c.lon, c.lat], { label: c.label });
      });
      return b;
    });
    ui.choices.replaceChildren(...buttons);
    ui.choices.hidden = false;
    setStatus("That address is in more than one town. Pick yours.");
  }

  lookup = async (q: string) => {
    const mine = ++latest;
    const local = localPlace(q);
    const localTract = local && tractAt(local.pt);
    if (local && localTract) {
      clearParcel();
      setPin(local.pt);
      ui.landLabel.textContent = "Town or ZIP";
      ui.place.textContent = local.name;
      ui.county.textContent = rate(localTract).county;
      ui.landSource.textContent = `The rate at the middle of ${local.name}.`;
      // A town has no parcel: price the example lot, never a parcel looked up before.
      ui.landNote.textContent = "An example 6,250 sq ft lot. Type your street address to fill in your own land.";
      setLand(EXAMPLE_SQFT, 1);
      showTract(localTract);
      zoomTo(path.bounds(localTract), 0.35, 400);
      setStatus(`Showing the middle of ${local.name}. Type your street address for your own lot.`);
      return;
    }
    const d = await api(`/api/one-tax/lookup?q=${encodeURIComponent(q)}`);
    if (isStale(mine)) return;
    if (d.ok && "choices" in d) {
      showChoices(d.choices);
      return;
    }
    if (d.ok && "result" in d) {
      applyResult(d.result);
      return;
    }
    setStatus(
      !d.ok && d.error === "not_found"
        ? "We couldn't find that Colorado address. Add the town or ZIP code, or click your spot on the map."
        : "The address service didn't answer. Try again in a moment, or click your spot on the map.",
    );
  };

  for (const input of [ui.size, ui.unit, ui.homes]) input.addEventListener("input", calc);
  for (const chip of ui.chips) {
    chip.addEventListener("click", () => {
      ui.size.value = chip.dataset.size ?? "";
      ui.unit.value = chip.dataset.unit ?? "acre";
      ui.homes.value = chip.dataset.homes ?? "1";
      calc();
    });
  }

  // ---- The opening example: a 6,250 sq ft lot at the Denver place point ----
  const denver = places.places.find((p) => p[0] === EXAMPLE_PLACE);
  const start: LonLat | null = denver ? [denver[3], denver[2]] : null;
  const startTract = start && tractAt(start);
  if (start && startTract) {
    setPin(start);
    showTract(startTract);
    if (!ui.size.value) setLand(EXAMPLE_SQFT, 1);
  }
}

/** fetch + JSON for the API: a 4xx or 5xx still carries a JSON body to read. */
async function fetchJSONLoose(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  return res.json();
}

void init();

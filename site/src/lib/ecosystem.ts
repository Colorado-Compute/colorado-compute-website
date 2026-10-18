// Colorado's AI compute-economy ecosystem: the companies, research institutions,
// and government organizations already building each layer of the stack. This is
// the SINGLE SOURCE OF TRUTH for both website surfaces that show these players:
//   - the Lead pillar page (proof welded to each claim; tight grouped treatment)
//     via PillarPage.astro, keyed by `layer`.
//   - the /opportunity/ showcase (the scale-of-Colorado story) via
//     EcosystemShowcase.astro.
// Both import from here so the two surfaces can never drift.
//
// Provenance: the entry list was ported from the Movement PDF roster
// (04_deliverables/candidate_pack/colorado_compute_movement.jsx in
// colorado-compute-movement). The PDF keeps its
// own dot-coded print format; this module is the website's structured store and
// has since diverged in membership (e.g. ZGEO Energy is website-only).
//
// CONSTRAINTS: keep this module type-erasable and self-contained (types, const,
// and plain functions only) and do NOT import it from pillar_pages.ts, which the
// readability linter dynamically imports under Node's type-stripping loader.

export type EcoType = "corp" | "research" | "org";

export interface EcoEntry {
  name: string;
  descriptor: string;
  type: EcoType;
}

export interface EcoLayer {
  /** Stable key the Lead pillar roster references. */
  key: "chips" | "energy" | "quantum";
  /** Layer icon for the /opportunity/ showcase (an Icon.astro name). */
  icon: string;
  /** Showcase layer title, mirroring "make the chips, power them, invent what comes next". */
  title: string;
  /** One short line for the showcase. Hand-checked to the writing_guide §8.9 ceiling. */
  blurb: string;
  entries: EcoEntry[];
}

// Category metadata: the visible label and the brand icon for each type. Shared
// by both surfaces so the grouping reads identically on each.
export const ECO_CATEGORIES: { type: EcoType; label: string; icon: string }[] = [
  { type: "corp", label: "Companies", icon: "factory" },
  { type: "research", label: "Research", icon: "graduation-cap" },
  { type: "org", label: "Organizations", icon: "landmark" },
];

export const ECOSYSTEM: EcoLayer[] = [
  {
    key: "chips",
    icon: "cpu",
    title: "Make the chips",
    blurb:
      "Colorado already runs the full chip value chain, from materials to design to the only flexible-substrate foundry outside Asia.",
    entries: [
      { name: "Microchip", descriptor: "microcontrollers and chip fabrication", type: "corp" },
      { name: "Broadcom", descriptor: "networking and custom AI chips", type: "corp" },
      { name: "Entegris", descriptor: "semiconductor materials", type: "corp" },
      { name: "NVIDIA", descriptor: "AI GPU design", type: "corp" },
      { name: "AMD", descriptor: "AI processor design", type: "corp" },
      { name: "Micron", descriptor: "memory chips for AI", type: "corp" },
      { name: "InnovaFlex", descriptor: "flexible-substrate chip foundry", type: "corp" },
      { name: "NIST Boulder", descriptor: "CHIPS metrology research", type: "research" },
      {
        name: "Colorado School of Mines",
        descriptor: "semiconductor research and engineering",
        type: "research",
      },
      { name: "UCCS", descriptor: "microelectronics research lab", type: "research" },
      {
        name: "Colorado OEDIT",
        descriptor: "CHIPS and semiconductor ecosystem program",
        type: "org",
      },
    ],
  },
  {
    key: "energy",
    icon: "wind",
    title: "Power the chips",
    blurb:
      "Colorado builds the wind, solar, geothermal, and storage to power the AI era now, and is building laser fusion for what comes next.",
    entries: [
      { name: "Marvel Fusion", descriptor: "laser fusion facility in Fort Collins", type: "corp" },
      { name: "Xcimer Energy", descriptor: "laser fusion energy", type: "corp" },
      { name: "Peak Energy", descriptor: "sodium-ion grid storage for data centers", type: "corp" },
      { name: "Vestas", descriptor: "wind turbine manufacturing", type: "corp" },
      { name: "VSK Energy", descriptor: "solar module manufacturing", type: "corp" },
      { name: "ZGEO Energy", descriptor: "Colorado utility-scale geothermal", type: "corp" },
      { name: "Solid Power", descriptor: "solid-state battery manufacturing", type: "corp" },
      { name: "In-Situ", descriptor: "water monitoring instruments", type: "corp" },
      {
        name: "National Laboratory of the Rockies (formerly NREL)",
        descriptor: "federal energy research",
        type: "research",
      },
      { name: "CSU ATLAS Fusion Hub", descriptor: "laser fusion research", type: "research" },
      {
        name: "Colorado School of Mines WE2ST",
        descriptor: "water and energy research",
        type: "research",
      },
      {
        name: "Colorado Energy Office",
        descriptor: "state renewable-energy programs",
        type: "org",
      },
    ],
  },
  {
    key: "quantum",
    icon: "atom",
    title: "Invent what comes next",
    blurb:
      "Colorado runs the nation's largest quantum cluster, the discovery engine for the materials the next chips and the next grid will be made of.",
    entries: [
      { name: "Quantinuum", descriptor: "trapped-ion quantum computers", type: "corp" },
      { name: "Infleqtion", descriptor: "neutral-atom quantum computing and sensing", type: "corp" },
      { name: "IonQ", descriptor: "trapped-ion quantum R&D", type: "corp" },
      { name: "Atom Computing", descriptor: "neutral-atom quantum computers", type: "corp" },
      { name: "Maybell Quantum", descriptor: "quantum cryogenics systems", type: "corp" },
      { name: "Vescent", descriptor: "photonics and laser systems", type: "corp" },
      { name: "KMLabs", descriptor: "ultrafast lasers and photonics", type: "corp" },
      { name: "JILA", descriptor: "NIST and CU Boulder quantum institute", type: "research" },
      { name: "CU Boulder", descriptor: "CUbit Quantum Initiative", type: "research" },
      { name: "CSU", descriptor: "atomic and quantum optics research", type: "research" },
      {
        name: "Elevate Quantum",
        descriptor: "federal quantum tech hub consortium",
        type: "org",
      },
    ],
  },
];

/** A layer's entries bucketed into the category order, dropping empty buckets. */
export function groupByCategory(entries: EcoEntry[]) {
  return ECO_CATEGORIES.map((c) => ({
    ...c,
    entries: entries.filter((e) => e.type === c.type),
  })).filter((g) => g.entries.length > 0);
}

/** Look up one layer by key (used by the Lead pillar roster). */
export function ecoLayer(key: EcoLayer["key"]): EcoLayer | undefined {
  return ECOSYSTEM.find((l) => l.key === key);
}

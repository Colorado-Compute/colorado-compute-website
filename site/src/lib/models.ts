// The five open-weight models Colorado Compute demoed at Colorado Startup Week 2026,
// rendered by src/pages/build/models.astro (Website #17). Every figure here is
// verified and dated in
// 00_project_system/reference/superpowers/specs/2026-09-15-open-weight-models-page.md
// in colorado-compute-movement; change a value there first, then copy it here.
// Never re-derive a number. The one-liners (`line`) are ours, written for a
// reader, not lifted from model cards.

export type DemoModel = {
  /** "krea-2": the card id and the logo filename. */
  slug: string;
  /** "Krea 2" */
  name: string;
  /** Monogram for the tile: "K", "H3", "LTX", "F2", "A". */
  mono: string;
  /** A palette token for the tile and the card rail. */
  tile: string;
  /** "/models/krea-2.svg" only where the maker permits (see the spec's logo register). */
  logo?: string;
  /** The maker's kit ships this mark in white, so it sits on an Ink tile, unaltered. */
  logoOnInk?: boolean;
  kind: "image" | "video";
  /** The one-liner, ours, under 20 words. */
  line: string;
  /** Short name for labels ("Krea"). */
  maker: string;
  /** "Krea.ai, Inc." */
  makerFull: string;
  city: string;
  country: string;
  lon: number;
  /** Set when the city comes from a third-party directory, not the company. */
  cityUnconfirmed?: boolean;
  /** "12B" */
  params: string;
  /** The files the demo loads, decimal GB. */
  engineGb: number;
  encGb: number;
  restGb: number;
  /** Memory in use, measured on the demo card. */
  measuredGb: number | null;
  /** The maker's stated need, when we have not measured. */
  makerGb: number | null;
  licenceKind: "commercial" | "noncommercial" | "territory";
  licence: string;
  licenceUrl: string;
  licenceNote: string;
  /** The Hugging Face model page. */
  url: string;
  packaged: boolean;
  packageFile: string;
  /** The fine-print file list. */
  files: string;
};

/** NVIDIA RTX PRO 6000 Blackwell at RunPod, the demo card (Paul, 2026-09-15). */
export const DEMO_GPU_GB = 96;

/** Where the demo runs; the gold dot on the longitude line. */
export const HOME = { city: "Denver", lon: -104.99 };

export const DEMO_MODELS: DemoModel[] = [
  {
    slug: "krea-2",
    name: "Krea 2",
    mono: "K",
    tile: "var(--color-pine-green)",
    logo: "/models/krea-2.svg", // krea.ai/press, the Krea icon mark, unaltered
    logoOnInk: true,
    kind: "image",
    line: "Name a look, from grainy film to a risograph poster, and it hands you the picture in seconds.",
    maker: "Krea",
    makerFull: "Krea.ai, Inc.",
    city: "San Francisco",
    country: "USA",
    lon: -122.42,
    params: "12B",
    engineGb: 26.3,
    encGb: 8.9,
    restGb: 0,
    measuredGb: 35.7,
    makerGb: null,
    licenceKind: "commercial",
    licence: "Krea 2 Community License",
    licenceUrl: "https://www.krea.ai/krea-2-licensing",
    licenceNote: "Free commercial use under $1M revenue; content filters required.",
    url: "https://huggingface.co/krea/Krea-2-Turbo",
    packaged: true,
    packageFile: "image-creator-krea-2-crusoe.zip",
    files: "Turbo bf16 26.3; Raw bf16 26.3; Turbo INT8 13.5; Qwen3-VL 4B encoder 8.9; package about 125 GB",
  },
  {
    slug: "minimax-h3",
    name: "MiniMax H3",
    mono: "H3",
    tile: "var(--color-teal-ink)",
    kind: "video",
    line: "Give it a sentence or a few photos and it writes fifteen seconds of video with the sound already in it.",
    maker: "MiniMax",
    makerFull: "MiniMax Group",
    city: "Shanghai",
    country: "China",
    lon: 121.47,
    params: "33B",
    engineGb: 21.0,
    encGb: 27.1,
    restGb: 10.8,
    measuredGb: 48,
    makerGb: null,
    licenceKind: "territory",
    licence: "MiniMax H3 Community License",
    licenceUrl: "https://huggingface.co/MiniMaxAI/MiniMax-H3/blob/main/LICENSE",
    licenceNote: "Names the United States among its excluded territories.",
    url: "https://huggingface.co/MiniMaxAI/MiniMax-H3",
    packaged: true,
    packageFile: "video-creator-minimax-h3-crusoe.zip",
    files: "Engine INT8 21.0; Qwen3-VL-32B encoder INT8 27.1; generation tail 7.6; video VAE 3.2; package about 69 GB",
  },
  {
    slug: "ltx-2-5",
    name: "LTX-2.5",
    mono: "LTX",
    tile: "var(--color-granite)",
    kind: "video",
    line: "It cuts a scene into shots and keeps the same faces, light, and voices across every cut.",
    maker: "Lightricks",
    makerFull: "Lightricks Ltd.",
    city: "Jerusalem",
    country: "Israel",
    lon: 35.21,
    params: "22B",
    engineGb: 21.5,
    encGb: 15.4,
    restGb: 2.8,
    measuredGb: null,
    makerGb: null,
    licenceKind: "commercial",
    licence: "LTX-2.x Community License",
    licenceUrl: "https://github.com/Lightricks/LTX-2/blob/main/LICENSE.md",
    licenceNote: "Free commercial use under $10M revenue, counted across the whole company.",
    url: "https://huggingface.co/Lightricks/LTX-2.5",
    packaged: false,
    packageFile: "",
    files: "Distilled INT8 transformer 21.5 (bf16 42.0); Gemma 4 12B encoder INT8 15.4; video and audio VAEs 1.8; x2 upscaler 1.0",
  },
  {
    slug: "flux-2-klein-9b",
    name: "FLUX.2 Klein 9B",
    mono: "F2",
    tile: "var(--color-gold-ink)",
    logo: "/models/flux-2-klein-9b.svg", // bfl.ai/brand, the black symbol, unaltered
    kind: "image",
    line: "Four steps, under a second on a fast card. It draws and edits in the same breath.",
    maker: "Black Forest Labs",
    makerFull: "Black Forest Labs",
    city: "Freiburg",
    country: "Germany",
    lon: 7.85,
    params: "9B",
    engineGb: 18.2,
    encGb: 8.7,
    restGb: 0.3,
    measuredGb: null,
    makerGb: 29,
    licenceKind: "noncommercial",
    licence: "FLUX Non-Commercial License",
    licenceUrl: "https://huggingface.co/black-forest-labs/FLUX.2-klein-9B/blob/main/LICENSE.md",
    licenceNote: "Model is non-commercial; the 4B sibling is Apache-2.0.",
    url: "https://huggingface.co/black-forest-labs/FLUX.2-klein-9B",
    packaged: false,
    packageFile: "",
    files: "Single-file bf16 18.2; Qwen3 8B encoder fp8 8.7; FLUX.2 VAE 0.3",
  },
  {
    slug: "anima",
    name: "Anima",
    mono: "A",
    tile: "var(--color-sandstone)",
    kind: "image",
    line: "Anime and illustration, and it speaks the tag language artists already use.",
    maker: "CircleStone Labs",
    makerFull: "CircleStone Labs, with Comfy Org",
    city: "Austin",
    country: "USA",
    lon: -97.74,
    params: "2B",
    engineGb: 4.2,
    encGb: 1.2,
    restGb: 0.25,
    measuredGb: null,
    makerGb: null,
    licenceKind: "noncommercial",
    licence: "CircleStone Labs Non-Commercial License",
    licenceUrl: "https://huggingface.co/circlestone-labs/Anima/blob/main/LICENSE.md",
    licenceNote: "Model is non-commercial; generated images may be sold.",
    url: "https://huggingface.co/circlestone-labs/Anima",
    packaged: false,
    packageFile: "",
    files: "Engine 4.2; Qwen3 0.6B encoder 1.2; Qwen-Image VAE 0.25",
  },
];

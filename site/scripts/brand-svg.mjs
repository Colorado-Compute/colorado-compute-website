// brand-svg.mjs
// Shared building blocks for the locally-run PNG generators (make-og.mjs and
// make-share.mjs): the locked palette, the flag-C logo as a parameterized SVG
// group, and a sharp-backed renderer that points fontconfig at the vendored
// brand TTFs so IBM Plex Serif / Work Sans render in the rasterized output.
//
// These scripts run on a developer's machine and the PNGs are committed; the
// Cloudflare Linux build never runs them and needs no rasterizer.
import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(scriptsDir, "..");
// The brand fonts are vendored into src/assets/fonts/ by the movement export
// (VENDORED.json), so the rasterizer reads them from there.
const fontsDir = join(siteRoot, "src", "assets", "fonts");

// Point fontconfig at the vendored brand fonts before sharp loads libvips, so
// the rasterizer resolves "IBM Plex Serif" and "Work Sans" to the real faces.
const fcCache = join(tmpdir(), "ca-fc-cache");
mkdirSync(fcCache, { recursive: true });
const fcFile = join(tmpdir(), "ca-fonts.conf");
writeFileSync(
  fcFile,
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${fontsDir}</dir>
  <cachedir>${fcCache}</cachedir>
  <include ignore_missing="yes">/usr/local/etc/fonts/fonts.conf</include>
  <include ignore_missing="yes">/opt/homebrew/etc/fonts/fonts.conf</include>
</fontconfig>
`,
);
process.env.FONTCONFIG_FILE = fcFile;

const sharp = (await import("sharp")).default;

export const SITE_ROOT = siteRoot;

// The brand assets these manual scripts read or write (01_doctrine/brand_assets/)
// live in colorado-compute-movement. Point MOVEMENT_DIR at that checkout, or keep
// it in the usual sibling folder "Colorado Compute" next to this repo.
export function movementRoot() {
  const dir = process.env.MOVEMENT_DIR
    ? resolve(process.env.MOVEMENT_DIR)
    : resolve(siteRoot, "..", "..", "Colorado Compute");
  if (!existsSync(join(dir, "01_doctrine", "brand_assets"))) {
    throw new Error(
      `no movement checkout at ${dir}; set MOVEMENT_DIR to your colorado-compute-movement checkout`,
    );
  }
  return dir;
}

// The fontconfig-primed sharp, for scripts that composite onto existing images.
export const SHARP = sharp;

// Locked palette (01_doctrine/brand_identity_locked.md in colorado-compute-movement).
// Turquoise and Flag Gold are graphic-only; the *-ink colors are the
// text-safe variants.
export const PALETTE = {
  paper: "#F7F3EB",
  paperDim: "#D5D0C5",
  ink: "#15191F",
  stone: "#5A6068",
  mist: "#E8E4DC",
  turquoise: "#22B2C2",
  pine: "#20543C",
  evergreen: "#143D2B",
  alpineTeal: "#1C8A7C",
  tealInk: "#0F5E55",
  flagGold: "#FFC72C",
  goldInk: "#8B5E14",
  sandstone: "#8C4A2A",
  white: "#FFFFFF",
};

export const SERIF = "IBM Plex Serif, Georgia, serif";
export const SANS = "Work Sans, Helvetica, Arial, sans-serif";

// The flag-C logo drawn from the 0..64 master (brand_identity_locked.md
// construction). Renders at 64*scale px with its top-left corner at (x, y).
// `id` namespaces the clip path so several logos can coexist in one document.
export function flagCLogo({ x = 0, y = 0, scale = 1, id = "flagCClip" } = {}) {
  const C = PALETTE;
  return `
  <g transform="translate(${x},${y}) scale(${scale})">
    <defs><clipPath id="${id}"><rect width="64" height="64" rx="8"/></clipPath></defs>
    <g clip-path="url(#${id})">
      <rect width="64" height="64" fill="${C.turquoise}"/>
      <rect y="21.33" width="64" height="21.34" fill="${C.white}"/>
      <path d="M48.45 44.22 A21.3 21.3 0 1 1 48.45 19.78 L40.42 25.40 A11.5 11.5 0 1 0 40.42 38.60 Z" fill="${C.pine}"/>
      <line x1="44.76" y1="41.64" x2="25.95" y2="48.02" stroke="${C.white}" stroke-width="1.1" stroke-linecap="round"/>
      <line x1="25.95" y1="48.02" x2="14.20" y2="32.00" stroke="${C.white}" stroke-width="1.1" stroke-linecap="round"/>
      <line x1="14.20" y1="32.00" x2="25.95" y2="15.98" stroke="${C.white}" stroke-width="1.1" stroke-linecap="round"/>
      <line x1="25.95" y1="15.98" x2="44.76" y2="22.36" stroke="${C.white}" stroke-width="1.1" stroke-linecap="round"/>
      <line x1="40.34" y1="38.54" x2="44.76" y2="41.64" stroke="${C.white}" stroke-width="1.0" stroke-linecap="round"/>
      <line x1="27.57" y1="42.87" x2="25.95" y2="48.02" stroke="${C.white}" stroke-width="1.0" stroke-linecap="round"/>
      <line x1="19.60" y1="32.00" x2="14.20" y2="32.00" stroke="${C.white}" stroke-width="1.0" stroke-linecap="round"/>
      <line x1="27.57" y1="21.13" x2="25.95" y2="15.98" stroke="${C.white}" stroke-width="1.0" stroke-linecap="round"/>
      <line x1="40.34" y1="25.46" x2="44.76" y2="22.36" stroke="${C.white}" stroke-width="1.0" stroke-linecap="round"/>
      <circle cx="31" cy="32" r="11.4" fill="${C.flagGold}" stroke="${C.evergreen}" stroke-width="0.9"/>
      <circle cx="44.76" cy="41.64" r="2.9" fill="${C.white}" stroke="${C.evergreen}" stroke-width="0.7"/>
      <circle cx="25.95" cy="48.02" r="2.9" fill="${C.white}" stroke="${C.evergreen}" stroke-width="0.7"/>
      <circle cx="14.20" cy="32.00" r="2.9" fill="${C.white}" stroke="${C.evergreen}" stroke-width="0.7"/>
      <circle cx="25.95" cy="15.98" r="2.9" fill="${C.white}" stroke="${C.evergreen}" stroke-width="0.7"/>
      <circle cx="44.76" cy="22.36" r="2.9" fill="${C.white}" stroke="${C.evergreen}" stroke-width="0.7"/>
    </g>
  </g>`;
}

// Rasterize an SVG string to a PNG file and return its metadata.
export async function renderPng(svg, outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  await sharp(Buffer.from(svg)).png().toFile(outFile);
  return sharp(outFile).metadata();
}

// make-og.mjs
// Generates the 1200x630 OpenGraph/social card at public/og/default.png from
// the new visual identity (flag-C logo + wordmark + motto). Run locally and
// commit the PNG; it is NOT part of the Cloudflare build (that runs on Linux
// and needs no rasterizer). Fonts come from the vendored brand TTFs via a
// throwaway fontconfig file, so the wordmark renders in IBM Plex Serif.
//
//   node scripts/make-og.mjs
//
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(siteRoot, "..");
const fontsDir = join(repoRoot, "01_doctrine", "brand_assets", "fonts");

// Point fontconfig at the vendored brand fonts before sharp loads libvips.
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

// Palette (brand_identity_locked.md). Turquoise + Flag Gold are graphic only.
const C = {
  paper: "#F7F3EB",
  ink: "#15191F",
  turquoise: "#22B2C2",
  pine: "#20543C",
  evergreen: "#143D2B",
  flagGold: "#FFC72C",
  goldInk: "#8B5E14",
  white: "#FFFFFF",
};

// The flag-C logo, drawn from the 0..64 master (brand_identity_locked.md
// construction), placed at 150,175 scaled to 280px.
const logo = `
  <g transform="translate(150,175) scale(4.375)">
    <defs><clipPath id="ogLogoClip"><rect width="64" height="64" rx="8"/></clipPath></defs>
    <g clip-path="url(#ogLogoClip)">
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

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.paper}"/>
  <rect x="0" y="0" width="1200" height="14" fill="${C.pine}"/>
  <rect x="0" y="616" width="1200" height="14" fill="${C.flagGold}"/>
  ${logo}
  <text x="486" y="298" font-family="IBM Plex Serif, Georgia, serif" font-weight="700" font-size="92" fill="${C.ink}">Colorado AI</text>
  <rect x="490" y="332" width="130" height="6" fill="${C.flagGold}"/>
  <text x="488" y="402" font-family="Work Sans, Helvetica, Arial, sans-serif" font-weight="600" font-size="38" fill="${C.goldInk}">AI to serve all Coloradans.</text>
</svg>`;

const outDir = join(siteRoot, "public", "og");
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, "default.png");
await sharp(Buffer.from(svg)).png().toFile(outFile);
const meta = await sharp(outFile).metadata();
console.log(`wrote ${outFile} (${meta.width}x${meta.height})`);

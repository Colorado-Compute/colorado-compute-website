// make-share.mjs
// Generates the downloadable share graphics for the /invite/ kit into
// public/share/, plus copies the already-made LinkedIn banner from
// colorado-compute-movement. Run locally and commit the PNGs; like make-og.mjs this
// is NOT part of the Cloudflare build.
//
//   node scripts/make-share.mjs
//
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { PALETTE as C, SERIF, SANS, SITE_ROOT, flagCLogo, renderPng, movementRoot } from "./brand-svg.mjs";

const repoRoot = movementRoot(); // the LinkedIn banner lives in colorado-compute-movement
const outDir = join(SITE_ROOT, "public", "share");
mkdirSync(outDir, { recursive: true });

// ---- Announcement card (1200x1200) ----
const announcement = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <rect width="1200" height="1200" fill="${C.paper}"/>
  <rect x="0" y="0" width="1200" height="16" fill="${C.pine}"/>
  <rect x="0" y="1184" width="1200" height="16" fill="${C.flagGold}"/>
  ${flagCLogo({ x: 440, y: 170, scale: 5, id: "annClip" })}
  <text x="600" y="640" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="84" fill="${C.ink}">Join Colorado Compute</text>
  <rect x="540" y="678" width="120" height="6" fill="${C.flagGold}"/>
  <text x="600" y="752" text-anchor="middle" font-family="${SANS}" font-weight="600" font-size="38" fill="${C.goldInk}">Build the next computers here,</text>
  <text x="600" y="800" text-anchor="middle" font-family="${SANS}" font-weight="600" font-size="38" fill="${C.goldInk}">for every Coloradan.</text>
  <text x="300" y="930" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="46" fill="${C.goldInk}">Lead.</text>
  <text x="600" y="930" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="46" fill="${C.tealInk}">Govern.</text>
  <text x="900" y="930" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="46" fill="${C.sandstone}">Protect.</text>
  <text x="600" y="1092" text-anchor="middle" font-family="${SANS}" font-weight="400" font-size="30" fill="${C.stone}">coloradoai.us/join</text>
</svg>`;

// ---- Motto card (1200x1200, on Ink) ----
const quote = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <rect width="1200" height="1200" fill="${C.ink}"/>
  <rect x="0" y="0" width="1200" height="16" fill="${C.flagGold}"/>
  <rect x="0" y="1184" width="1200" height="16" fill="${C.pine}"/>
  ${flagCLogo({ x: 472, y: 200, scale: 4, id: "quoteClip" })}
  <text x="600" y="600" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="84" fill="${C.paper}">Build the next</text>
  <text x="600" y="700" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="84" fill="${C.paper}">computers here, for</text>
  <text x="600" y="800" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="84" fill="${C.paper}">every Coloradan.</text>
  <rect x="540" y="848" width="120" height="6" fill="${C.flagGold}"/>
  <text x="600" y="954" text-anchor="middle" font-family="${SANS}" font-weight="600" font-size="34" fill="${C.paperDim}">Join the movement at coloradoai.us</text>
</svg>`;

for (const [name, svg] of [
  ["announcement.png", announcement],
  ["quote.png", quote],
]) {
  const outFile = join(outDir, name);
  const meta = await renderPng(svg, outFile);
  console.log(`wrote ${outFile} (${meta.width}x${meta.height})`);
}

// ---- LinkedIn banner: copy the already-made asset, no re-render ----
const bannerSrc = join(
  repoRoot,
  "01_doctrine",
  "brand_assets",
  "linkedin",
  "FINAL",
  "colorado-compute-banner.png",
);
const bannerOut = join(outDir, "linkedin-banner.png");
copyFileSync(bannerSrc, bannerOut);
console.log(`copied ${bannerOut} (from colorado-compute-movement 01_doctrine/brand_assets/linkedin/FINAL/)`);

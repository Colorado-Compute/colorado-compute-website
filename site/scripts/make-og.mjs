// make-og.mjs
// Generates the 1200x630 OpenGraph/social card at public/og/default.png from
// the locked visual identity (flag-C logo + wordmark + motto). Run locally and
// commit the PNG; it is NOT part of the Cloudflare build (that runs on Linux
// and needs no rasterizer). Shared palette, logo, and renderer live in
// brand-svg.mjs.
//
//   node scripts/make-og.mjs
//
import { join } from "node:path";

import { PALETTE as C, SERIF, SANS, SITE_ROOT, flagCLogo, renderPng } from "./brand-svg.mjs";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.paper}"/>
  <rect x="0" y="0" width="1200" height="14" fill="${C.pine}"/>
  <rect x="0" y="616" width="1200" height="14" fill="${C.flagGold}"/>
  ${flagCLogo({ x: 150, y: 175, scale: 4.375, id: "ogLogoClip" })}
  <text x="486" y="298" font-family="${SERIF}" font-weight="700" font-size="84" fill="${C.ink}">Colorado</text>
  <text x="486" y="378" font-family="${SERIF}" font-weight="700" font-size="84" fill="${C.ink}">Compute</text>
  <rect x="490" y="410" width="130" height="6" fill="${C.flagGold}"/>
  <text x="488" y="470" font-family="${SANS}" font-weight="600" font-size="30" fill="${C.goldInk}">Build the next computers here,</text>
  <text x="488" y="510" font-family="${SANS}" font-weight="600" font-size="30" fill="${C.goldInk}">for every Coloradan.</text>
</svg>`;

const outFile = join(SITE_ROOT, "public", "og", "default.png");
const meta = await renderPng(svg, outFile);
console.log(`wrote ${outFile} (${meta.width}x${meta.height})`);

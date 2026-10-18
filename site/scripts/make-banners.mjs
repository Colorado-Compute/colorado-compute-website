// make-banners.mjs
// Re-letters the LinkedIn cover banners in colorado-compute-movement
// (01_doctrine/brand_assets/banners/ there, plus the LinkedIn FINAL copy) with
// the current name and motto, keeping each banner's artwork: the mountain
// ridge (v1) and the network glyph (v2) stay pixel-for-pixel; only the
// lettering is erased and redrawn in the brand fonts. Idempotent, so it re-runs
// cleanly after any future name or motto change. Run it locally from site/,
// with the movement checkout found by movementRoot() in brand-svg.mjs
// (MOVEMENT_DIR, or the usual sibling folder), then commit the images in the
// movement repo. Like make-og.mjs this is NOT part of the Cloudflare build.
//
//   node scripts/make-banners.mjs
//
// Then run make-share.mjs to copy the canonical banner into public/share/.
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

import { PALETTE as C, SERIF, SANS, SITE_ROOT, SHARP as sharp, movementRoot } from "./brand-svg.mjs";

const NAME = "Colorado Compute";
const MOTTO = "Build the next computers here, for every Coloradan.";

const repoRoot = movementRoot(); // writes into colorado-compute-movement 01_doctrine/brand_assets/
const assets = join(repoRoot, "01_doctrine", "brand_assets");
const bannerDir = join(assets, "banners");

const PINE = [0x20, 0x54, 0x3c];
const isPine = (d, i) =>
  Math.abs(d[i] - PINE[0]) + Math.abs(d[i + 1] - PINE[1]) + Math.abs(d[i + 2] - PINE[2]) <= 6;

// Mountain design (v1): the ridge rises from the bottom edge and a band of
// plain Pine always separates it from the lettering. Per column, keep the
// contiguous non-Pine run that touches the bottom edge (the ridge, the sun, the
// snowcaps) and paint everything above it Pine. The ridge ends at the first
// run of GAP Pine rows, so a stray Pine-colored pixel inside the artwork (the
// antialiased tip of a snowcap) never cuts the ridge short.
const GAP = 4;
function eraseAboveRidge(d, W, H) {
  for (let x = 0; x < W; x++) {
    let y = H - 1;
    let run = 0;
    for (; y >= 0 && run < GAP; y--) run = isPine(d, (y * W + x) * 3) ? run + 1 : 0;
    for (y += GAP; y >= 0; y--) {
      const i = (y * W + x) * 3;
      d[i] = PINE[0];
      d[i + 1] = PINE[1];
      d[i + 2] = PINE[2];
    }
  }
}

// Network design (v2): the lettering sits on plain Pine in the left 78%; the
// network glyph lives to the right of that and is left untouched.
function eraseLeft(d, W, H) {
  const xMax = Math.round(W * 0.78);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < xMax; x++) {
      const i = (y * W + x) * 3;
      d[i] = PINE[0];
      d[i + 1] = PINE[1];
      d[i + 2] = PINE[2];
    }
}

// Lettering, in units of the banner height so every size matches.
function mountainText(W, H) {
  const cx = W / 2;
  return `
  <text x="${cx}" y="${0.375 * H}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${0.245 * H}" letter-spacing="${-0.006 * H}" fill="${C.white}">${NAME}</text>
  <text x="${cx}" y="${0.511 * H}" text-anchor="middle" font-family="${SANS}" font-weight="400" font-size="${0.08 * H}" letter-spacing="${0.008 * H}" fill="${C.white}">${MOTTO}</text>`;
}

function networkText(W, H) {
  const cx = 0.46 * W;
  const rule = 0.88 * H;
  return `
  <text x="${cx}" y="${0.56 * H}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${0.3 * H}" letter-spacing="${-0.004 * H}" fill="${C.white}">${NAME}</text>
  <rect x="${cx - rule / 2}" y="${0.665 * H}" width="${rule}" height="${0.013 * H}" fill="${C.flagGold}"/>
  <text x="${cx}" y="${0.855 * H}" text-anchor="middle" font-family="${SANS}" font-weight="400" font-size="${0.1 * H}" letter-spacing="${0.006 * H}" fill="${C.white}" fill-opacity="0.9">${MOTTO}</text>`;
}

async function reletter(file, design) {
  const src = join(bannerDir, file);
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  if (design === "mountain") eraseAboveRidge(data, W, H);
  else eraseLeft(data, W, H);
  const text = design === "mountain" ? mountainText(W, H) : networkText(W, H);
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${text}</svg>`,
  );
  const out = sharp(data, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: overlay }]);
  const png = await out.png().toBuffer();
  await sharp(png).toFile(src);
  // Refresh the .jpg twin only where one already ships.
  const jpg = src.replace(/\.png$/, ".jpg");
  const hasJpg = existsSync(jpg);
  if (hasJpg) await sharp(png).flatten().jpeg({ quality: 92 }).toFile(jpg);
  console.log(`wrote ${src} (${W}x${H})${hasJpg ? " + .jpg" : ""}`);
}

await reletter("colorado-compute-banner.png", "mountain");
await reletter("colorado-compute-banner-1128x191.png", "mountain");
await reletter("colorado-compute-banner-v1-4200x700.png", "mountain");
await reletter("colorado-compute-banner-v2-1128x191.png", "network");
await reletter("colorado-compute-banner-v2-2256x382.png", "network");
await reletter("colorado-compute-banner-v2-4200x700.png", "network");

const finalCopy = join(assets, "linkedin", "FINAL", "colorado-compute-banner.png");
copyFileSync(join(bannerDir, "colorado-compute-banner.png"), finalCopy);
console.log(`copied ${finalCopy}`);

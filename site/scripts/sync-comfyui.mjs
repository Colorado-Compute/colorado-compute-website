// sync-comfyui.mjs
// One-way copy from comfyui/ (the demo kit, the source of truth) into site/public/,
// so the site serves the same files the stage laptop opens. Runs as predev and
// prebuild after sync-brand.mjs. Everything it writes is committed, for the same
// reason as sync-brand: Workers Builds and site-tests.yml watch site/ only, so a
// poster edit must land as a site/ diff to deploy and be tested.
// test/unit/comfyui-sync.test.ts fails on a stale commit.
//
// Today: the "Rent it or buy it" GPU poster and its self-hosted OFL fonts, served
// at /build/gpus/. The giveaway page (Website Task #16) grows COPIES with the
// zips and handbooks instead of adding a second script.

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const comfyRoot = resolve(siteRoot, "..", "comfyui");
const publicDir = join(siteRoot, "public");

// [source under comfyui/, destination under site/public/]. A directory source
// copies its .ttf and .txt files flat (the fonts and their OFL licenses).
const COPIES = [
  ["crusoe/rent_it_or_buy_it.html", "build/gpus/index.html"],
  ["crusoe/fonts", "build/gpus/fonts"],
];

// The page is served under the site CSP (font-src 'self'; script-src 'self' with
// no inline scripts), so refuse anything that policy would block.
const BANNED = ["fonts.googleapis.com", "fonts.gstatic.com", "<script"];

function copyOne(src, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  chmodSync(dest, 0o644);
}

for (const [from, to] of COPIES) {
  const src = join(comfyRoot, from);
  const dest = join(publicDir, to);
  if (!existsSync(src)) throw new Error(`sync-comfyui: missing source comfyui/${from}`);
  if (statSync(src).isDirectory()) {
    rmSync(dest, { recursive: true, force: true });
    let n = 0;
    for (const f of readdirSync(src)) {
      if (!/\.(ttf|txt)$/i.test(f)) continue;
      copyOne(join(src, f), join(dest, f));
      n += 1;
    }
    console.log(`copied ${n} files comfyui/${from}/ -> public/${to}/`);
  } else {
    const text = readFileSync(src, "utf8");
    for (const b of BANNED) {
      if (text.includes(b)) {
        throw new Error(`sync-comfyui: comfyui/${from} contains "${b}", which the site CSP blocks`);
      }
    }
    copyOne(src, dest);
    console.log(`copied comfyui/${from} -> public/${to}`);
  }
}

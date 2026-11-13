// sync-comfyui.mjs
// One-way copy from the Generators repo (colorado-compute-generators, the former
// comfyui/ folder and the source of truth for the demo kit) into site/public/, so
// the site serves the same files the stage laptop opens. Run it by hand when the
// generators change, with that repo's checkout as the argument:
//
//   npm run sync:generators -- "/path/to/Colorado Compute/Generators"
//
// (or set GENERATORS_DIR). It no longer runs on predev/prebuild, because Workers
// Builds clones only this repo. Everything it writes is committed, so a poster
// edit lands as a site/ diff to deploy and be tested.
// test/unit/comfyui-sync.test.ts fails on a stale commit when the checkout is present.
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
const generatorsArg = process.argv[2] ?? process.env.GENERATORS_DIR;
if (!generatorsArg) {
  console.error(
    "sync-comfyui: pass the colorado-compute-generators checkout, e.g.\n" +
      '  npm run sync:generators -- "/path/to/Colorado Compute/Generators"\n' +
      "or set GENERATORS_DIR.",
  );
  process.exit(1);
}
const comfyRoot = resolve(generatorsArg);
const publicDir = join(siteRoot, "public");

// [source under the generators repo, destination under site/public/]. A directory source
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
  if (!existsSync(src)) throw new Error(`sync-comfyui: missing source generators/${from}`);
  if (statSync(src).isDirectory()) {
    rmSync(dest, { recursive: true, force: true });
    let n = 0;
    for (const f of readdirSync(src)) {
      if (!/\.(ttf|txt)$/i.test(f)) continue;
      copyOne(join(src, f), join(dest, f));
      n += 1;
    }
    console.log(`copied ${n} files generators/${from}/ -> public/${to}/`);
  } else {
    const text = readFileSync(src, "utf8");
    for (const b of BANNED) {
      if (text.includes(b)) {
        throw new Error(`sync-comfyui: generators/${from} contains "${b}", which the site CSP blocks`);
      }
    }
    copyOne(src, dest);
    console.log(`copied generators/${from} -> public/${to}`);
  }
}

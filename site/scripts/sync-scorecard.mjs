// sync-scorecard.mjs
// One-way copy of the AI Power Scorecard data from the open repo
// (colorado-compute-ai-scorecard, the source of truth for every score, sentence
// and source) into src/data/ai_scorecard.json, which /ai-for-all/ renders. Run it
// by hand after a score change merges there, with that repo's checkout as the
// argument:
//
//   npm run sync:scorecard -- "/path/to/colorado-compute-ai-scorecard"
//
// (or set SCORECARD_DIR). It does not run on predev/prebuild, because Workers
// Builds clones only this repo. The copy is committed, so a score change lands
// as a site/ diff to review and test. test/unit/ai-scorecard.test.ts checks the
// copy on every run.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = process.argv[2] ?? process.env.SCORECARD_DIR;
if (!arg) {
  console.error(
    "sync-scorecard: pass the colorado-compute-ai-scorecard checkout, e.g.\n" +
      '  npm run sync:scorecard -- "/path/to/colorado-compute-ai-scorecard"\n' +
      "or set SCORECARD_DIR.",
  );
  process.exit(1);
}
const src = join(resolve(arg), "data", "scorecard.json");
const dest = join(siteRoot, "src", "data", "ai_scorecard.json");
if (!existsSync(src)) throw new Error(`sync-scorecard: missing ${src}`);

const text = readFileSync(src, "utf8");
const data = JSON.parse(text);
if (!Array.isArray(data.companies) || !data.companies.length || !data.kinds || !["open", "private", "votes", "serves"].every((k) => data.scores?.[k])) {
  throw new Error("sync-scorecard: data/scorecard.json does not look like the scorecard (companies, kinds and four scores expected)");
}
// The site's blocking hook refuses em dashes, so refuse them here first.
if (new RegExp("[" + String.fromCharCode(0x2013, 0x2014) + "]").test(text)) throw new Error("sync-scorecard: the data has an en or em dash, which the site voice rules forbid");

writeFileSync(dest, text.endsWith("\n") ? text : text + "\n");
console.log(`copied ${data.companies.length} companies (updated ${data.updated}) -> src/data/ai_scorecard.json`);

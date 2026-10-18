#!/usr/bin/env node
// check_vendored.mjs: fail when a vendored copy was edited by hand.
//
// The single definition of every file listed in VENDORED.json lives in
// Colorado-Compute/colorado-compute-movement. scripts/export_to_sibling.mjs
// there copies the files here and records each one's sha256. This check
// recomputes the hashes.
//
// Exit codes follow the house gate rules:
//   0  every listed file matches (or there is nothing to check)
//   1  a listed file is missing or its hash differs (certain: a hand edit or a
//      partial export). The fix is to re-export from the movement repo.
//   0  with a "could not verify" warning when VENDORED.json is unreadable or
//      malformed (an infrastructure problem, never reported as a violation).
//
// Usage: node scripts/check_vendored.mjs [repo-root]   (default: parent of scripts/)

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const manifestFile = path.join(root, "VENDORED.json");
const inCI = process.env.GITHUB_ACTIONS === "true";

function warn(msg) {
  console.log(inCI ? `::warning title=vendored copies::${msg}` : `WARNING: ${msg}`);
}

if (!existsSync(manifestFile)) {
  console.log("check_vendored: no VENDORED.json here, nothing to check.");
  process.exit(0);
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
  if (!Array.isArray(manifest.files) || manifest.files.some((f) => typeof f?.path !== "string" || typeof f?.sha256 !== "string")) {
    throw new Error("files is not a list of {path, sha256}");
  }
} catch (e) {
  warn(`could not verify vendored copies: VENDORED.json is unreadable (${e.message}).`);
  process.exit(0);
}

const problems = [];
for (const { path: rel, sha256: expected } of manifest.files) {
  const file = path.join(root, rel);
  if (!existsSync(file)) {
    problems.push(`missing: ${rel}`);
    continue;
  }
  const actual = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (actual !== expected) problems.push(`edited by hand: ${rel}`);
}

const n = manifest.files.length;
if (problems.length) {
  console.error(`check_vendored: ${problems.length} of ${n} vendored copies do not match VENDORED.json:`);
  for (const p of problems) console.error(`  - ${p}`);
  console.error(`Fix: change the file in ${manifest.source_repo ?? "the movement repo"}, then re-run scripts/export_to_sibling.mjs there. Never edit a copy.`);
  process.exit(1);
}
console.log(`check_vendored: all ${n} vendored copies match (source ${String(manifest.source_commit ?? "unknown").slice(0, 7)}).`);

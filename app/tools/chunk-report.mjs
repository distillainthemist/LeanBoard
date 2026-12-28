// Chunk-size report. It MEASURES and never refuses a size (Ben,
// 2026-12-29: "we shouldn't impose arbitrary limits on KB, though we
// should look for all potential to optimise"). Until then eight chunks
// had a ceiling of their size of the day x 1.25 + 10 kB, and a build one
// kilobyte over failed whatever the kilobyte was for.
//
// What it prints: every chunk against the recorded baseline, then what
// has GROWN most, which is where to look for something to save. What
// loads WHEN is a rule, not a size, and still fails: help must be chunks
// of its own (below), and tools/import-gate.mjs keeps the documents area
// out of the board path.
//
// Run from app/ AFTER `npm run build`: node tools/chunk-report.mjs
//   --write-baseline   measure the next growth from today's sizes

import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const APP = process.cwd();
const ASSETS = resolve(APP, "dist", "assets");
const BASELINE = resolve(APP, "tools", "chunk-baseline.json");

if (!existsSync(ASSETS)) {
  console.error("chunk-report: dist/assets missing — run `npm run build` first");
  process.exit(1);
}

// vite emits name-<hash>.js where the hash is exactly 8 chars of
// [A-Za-z0-9_-] — which can itself contain hyphens, so fold by slicing
// the fixed-length tail, never by splitting on the last hyphen
const sizes = {};
for (const file of readdirSync(ASSETS)) {
  if (!file.endsWith(".js")) continue;
  const stem = file.slice(0, -3);
  if (stem.length < 10 || stem[stem.length - 9] !== "-") continue;
  if (!/^[A-Za-z0-9_-]{8}$/.test(stem.slice(-8))) continue;
  const name = stem.slice(0, -9);
  sizes[name] = (sizes[name] ?? 0) + statSync(resolve(ASSETS, file)).size;
}

if (process.argv.includes("--write-baseline")) {
  writeFileSync(
    BASELINE,
    JSON.stringify({ updated: new Date().toISOString().slice(0, 10), sizes }, null, 2) + "\n"
  );
  console.log(`chunk-report: baseline written (${Object.keys(sizes).length} chunks)`);
  process.exit(0);
}

if (!existsSync(BASELINE)) {
  console.error("chunk-report: no baseline — run with --write-baseline once");
  process.exit(1);
}
const base = JSON.parse(readFileSync(BASELINE, "utf8"));

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
const names = [...new Set([...Object.keys(sizes), ...Object.keys(base.sizes)])].sort(
  (a, b) => (sizes[b] ?? 0) - (sizes[a] ?? 0)
);

let failed = false;
console.log(`chunk-report (baseline ${base.updated}):`);
for (const name of names) {
  const now = sizes[name];
  const was = base.sizes[name];
  let note = "";
  if (now === undefined) note = "(gone)";
  else if (was === undefined) note = "(new)";
  else {
    const d = now - was;
    note = d === 0 ? "±0" : `${d > 0 ? "+" : ""}${kb(d)}`;
  }
  console.log(`    ${name.padEnd(22)} ${kb(now ?? 0).padStart(10)}  ${note}`);
}

const grown = Object.keys(sizes)
  .filter((n) => base.sizes[n] !== undefined && sizes[n] - base.sizes[n] > 1024)
  .sort((a, b) => sizes[b] - base.sizes[b] - (sizes[a] - base.sizes[a]))
  .slice(0, 8);
console.log(`  grown most since ${base.updated}, the first places to look for a saving:`);
for (const n of grown) console.log(`    ${n.padEnd(22)} +${kb(sizes[n] - base.sizes[n])} (${Math.round((100 * (sizes[n] - base.sizes[n])) / base.sizes[n])}%), now ${kb(sizes[n])}`);

// Help callouts load on the first press of "?": the engine and each
// tab's words are chunks of their OWN. If one is missing it has been
// folded into another chunk, and everyone is paying for it at load.
const helpWords = resolve(APP, "src", "help", "words");
const helpChunks = ["helpEngine", ...(existsSync(helpWords) ? readdirSync(helpWords).filter((f) => f.endsWith(".generated.json")).map((f) => f.slice(0, -5)) : [])];
for (const name of helpChunks) {
  if (sizes[name] === undefined) {
    console.error(`  ✗ ${name}: not a chunk of its own — help is being loaded before "?" is pressed`);
    failed = true;
  }
}
console.log(`  help, loaded on "?": ${helpChunks.map((n) => `${n} ${kb(sizes[n] ?? 0)}`).join(", ")}`);

if (failed) {
  console.error("\nchunk-report: FAILED: help is folded into another chunk, so everyone loads it at the start.");
  process.exit(1);
}
console.log("chunk-report: OK");

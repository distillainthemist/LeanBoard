// Help gate (docs/help-callouts-plan-2026-12-17.md): what keeps the
// help callouts from falling behind the screens they describe.
//
//   1. NAMES, BOTH WAYS. Every name in docs/help/*.md is set in the
//      source (helpName; helpSurface for a screen, helpButton for a
//      popup), and every name set in the source
//      has words. A control that is removed takes its helpName with it,
//      and the build then fails on the callout left pointing at nothing
//      — a person never sees it.
//   2. A name is written as a plain string, first in the call, so this
//      gate can read it. A name worked out at run time is refused.
//   3. THE COMPILED WORDS ARE CURRENT: app/src/help/words/*.generated.json
//      is what docs/help/*.md compiles to (run `npm run help`).
//   5. THE DOT KNOWS EVERY SURFACE (stage 4): a file that opens a
//      surface (helpSurface / helpButton) also tells help that tab's
//      shapes (helpShapes), or its screens would never carry the dot.
//   4. THE WRITING STANDARD (decision 1a; stage 0 walk, item 5): every
//      callout that breaks a rule is listed with the rule, and the build
//      fails when fewer than 80% of callouts pass. Two rules are firm,
//      outside the 80%: the word list, and two sentences at most.
//
// Run from app/: node tools/help-gate.mjs
// Exit 1 on any failure, with the callout or the file and line printed.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { styleReport, LIMITS, SHARED } from "../../tools/help-parse.mjs";
import { readAll, compiled, compiledShapes } from "../../tools/help-compile.mjs";

const ROOT = resolve(process.cwd(), "..");
const SRC = join(ROOT, "app", "src");
// a piece written once may live in a control or under shared/
const DIRS = [SRC, join(ROOT, "controls"), join(ROOT, "shared")];
const SKIP = new Set(["node_modules", "generated", "__tests__", "dist", "out", "vendor", "words"]);
/** Where the naming functions are defined, not called. */
const HOMES = new Set([join(SRC, "help", "help.ts"), join(ROOT, "shared", "ui", "helpName.ts")]);

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.ts$/.test(name) && !/\.(test|d)\.ts$/.test(name)) out.push(p);
  }
  return out;
}

const errors = [];
const rel = (p) => p.slice(ROOT.length + 1);

/** The tabs whose shapes some file of the app hands to the dot. */
const shapesTold = new Set();
for (const f of files(SRC)) {
  const text = readFileSync(f, "utf8");
  if (!/\bhelpShapes\(/.test(text)) continue;
  for (const m of text.matchAll(/shapes\/([a-z0-9]+)\.generated\.json/g)) shapesTold.add(m[1]);
}

// ---- the names set in the source
const CALL = /\b(helpName|helpId|helpButton|helpPopup|helpSurface)\(\s*([^,)]*)/g;
const LITERAL = /^"([a-z0-9.]+)"$/;
const inSource = new Map(); // name -> { kind, where }
for (const f of DIRS.flatMap((d) => (existsSync(d) ? files(d) : []))) {
  if (HOMES.has(f)) continue;
  const text = readFileSync(f, "utf8");
  for (const m of text.matchAll(CALL)) {
    const line = text.slice(0, m.index).split("\n").length;
    // not a call: the import line, a comment that names the function
    const before = text.slice(text.lastIndexOf("\n", m.index) + 1, m.index);
    if (/^\s*(\/\/|\*|\/\*)/.test(before)) continue;
    const lit = LITERAL.exec(m[2].trim());
    if (!lit) {
      errors.push(`${rel(f)}:${line}  ${m[1]}: the name must be a plain string, first in the call — the gate cannot read “${m[2].trim().slice(0, 40)}”`);
      continue;
    }
    const kind = m[1] === "helpName" || m[1] === "helpId" ? "callout" : "surface";
    const was = inSource.get(lit[1]);
    if (was && was.kind !== kind) errors.push(`${rel(f)}:${line}  ${lit[1]} is both a surface and a callout`);
    if (was && kind === "surface") errors.push(`${rel(f)}:${line}  the surface ${lit[1]} is opened from two places (the other: ${was.where})`);
    if (!was) inSource.set(lit[1], { kind, where: `${rel(f)}:${line}`, popup: m[1] === "helpPopup" });
  }
}

// ---- the dot: who opens a surface tells help its tab's shapes
for (const [name, src] of inSource) {
  if (src.kind !== "surface") continue;
  const file = join(ROOT, src.where.replace(/:\d+$/, ""));
  const text = readFileSync(file, "utf8");
  const prefix = name.split(".")[0];
  // a control or a shared popup cannot import the app: the screens that
  // carry it tell help its shapes, and one of them must
  if (!file.startsWith(SRC) || src.popup === true) {
    if (!shapesTold.has(prefix)) errors.push(`${src.where}  ${name} is opened here, but no file of the app tells help the shapes of “${prefix}”: import "../help/shapes/${prefix}.generated.json" and call helpShapes(…) where these screens are carried`);
    continue;
  }
  if (!new RegExp(`shapes/${prefix}\\.generated\\.json`).test(text) || !/\bhelpShapes\(/.test(text)) {
    errors.push(`${src.where}  ${name} is opened here, but the file does not tell help its shapes: import "../help/shapes/${prefix}.generated.json" and call helpShapes(…)`);
  }
}

// ---- the words
const all = readAll();
errors.push(...all.errors);
const inWords = new Map(); // name -> kind
const surfaces = []; // every "##" as written, the shared file's groups too
let surfaceCount = 0;
for (const f of all.files) {
  const isShared = f.parsed.prefix === SHARED;
  for (const s of f.parsed.surfaces) {
    surfaces.push(s);
    // (the shared file's "##" lines only group its pieces: no screen opens them)
    if (!isShared) {
      inWords.set(s.id, "surface");
      surfaceCount++;
    }
    for (const c of s.callouts) if (!c.use) inWords.set(c.id, "callout");
    for (const c of s.covers) {
      if (!existsSync(join(SRC, c)) && !existsSync(join(ROOT, c))) errors.push(`docs/help/${f.name}  ${s.id} covers “${c}”, which is not a file under app/src or the repo`);
    }
  }
}
for (const t of all.targets) {
  const have = existsSync(t.target) ? readFileSync(t.target, "utf8") : "";
  if (have !== compiled(t.surfaces, t.allow)) errors.push(`docs/help/${t.name}  its compiled words are out of date — run \`npm run help\` and commit ${rel(t.target)}`);
  const shapes = existsSync(t.shapes) ? readFileSync(t.shapes, "utf8") : "";
  if (shapes !== compiledShapes(t.surfaces)) errors.push(`docs/help/${t.name}  its compiled shapes are out of date — run \`npm run help\` and commit ${rel(t.shapes)}`);
}

// ---- both ways
for (const [name, kind] of inWords) {
  const src = inSource.get(name);
  if (!src) errors.push(`${name}  has words, but nothing in the source carries the name (${kind === "surface" ? "helpSurface or helpButton" : "helpName"}) — the control went, or was never named`);
  else if (src.kind !== kind) errors.push(`${name}  is a ${kind} in the words and a ${src.kind} in the source (${src.where})`);
}
for (const [name, src] of inSource) {
  if (!inWords.has(name)) errors.push(`${src.where}  ${name} is named in the source and has no words in docs/help/`);
}

// ---- the writing standard
const report = styleReport(surfaces);
const pct = (n) => `${Math.round(n * 100)}%`;
const soft = report.faults.filter((x) => !x.firm);
const firm = report.faults.filter((x) => x.firm);
for (const x of firm) errors.push(`${x.id}  ${x.rule}: ${x.detail}`);
if (report.share < LIMITS.share) errors.push(`the writing standard: ${report.passing} of ${report.total} callouts pass (${pct(report.share)}) — the floor is ${pct(LIMITS.share)}`);

console.log(`help-gate: ${inWords.size - surfaceCount} callouts on ${surfaceCount} surface${surfaceCount === 1 ? "" : "s"}; writing standard ${report.passing} of ${report.total} pass (${pct(report.share)}, floor ${pct(LIMITS.share)})`);
if (soft.length > 0) {
  console.log("  inside the allowance:");
  for (const x of soft) console.log(`    ${x.id}  ${x.rule}: ${x.detail}`);
}
if (errors.length > 0) {
  console.error("help-gate: FAILED\n  " + errors.join("\n  "));
  process.exit(1);
}
console.log("help-gate: OK");

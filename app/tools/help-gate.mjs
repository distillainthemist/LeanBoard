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
//   4. THE WRITING STANDARD (decision 1a; stage 0 walk, item 5): every
//      callout that breaks a rule is listed with the rule, and the build
//      fails when fewer than 80% of callouts pass. Two rules are firm,
//      outside the 80%: the word list, and two sentences at most.
//
// Run from app/: node tools/help-gate.mjs
// Exit 1 on any failure, with the callout or the file and line printed.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { styleReport, LIMITS } from "../../tools/help-parse.mjs";
import { readAll, compiled } from "../../tools/help-compile.mjs";

const ROOT = resolve(process.cwd(), "..");
const SRC = join(ROOT, "app", "src");
const SKIP = new Set(["node_modules", "generated", "__tests__", "dist", "vendor", "words"]);
const HOME = join(SRC, "help", "help.ts");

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

// ---- the names set in the source
const CALL = /\b(helpName|helpButton|helpSurface)\(\s*([^,)]*)/g;
const LITERAL = /^"([a-z0-9.]+)"$/;
const inSource = new Map(); // name -> { kind, where }
for (const f of files(SRC)) {
  if (f === HOME) continue;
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
    const kind = m[1] === "helpName" ? "callout" : "surface";
    const was = inSource.get(lit[1]);
    if (was && was.kind !== kind) errors.push(`${rel(f)}:${line}  ${lit[1]} is both a surface and a callout`);
    if (was && kind === "surface") errors.push(`${rel(f)}:${line}  the surface ${lit[1]} is opened from two places (the other: ${was.where})`);
    if (!was) inSource.set(lit[1], { kind, where: `${rel(f)}:${line}` });
  }
}

// ---- the words
const all = readAll();
for (const f of all) errors.push(...f.parsed.errors);
const inWords = new Map(); // name -> kind
const surfaces = [];
for (const f of all) {
  for (const s of f.parsed.surfaces) {
    surfaces.push(s);
    inWords.set(s.id, "surface");
    for (const c of s.callouts) inWords.set(c.id, "callout");
    for (const c of s.covers) {
      if (!existsSync(join(SRC, c))) errors.push(`docs/help/${f.name}  ${s.id} covers “${c}”, which is not a file under app/src`);
    }
  }
  if (f.parsed.errors.length === 0) {
    const have = existsSync(f.target) ? readFileSync(f.target, "utf8") : "";
    if (have !== compiled(f.parsed)) errors.push(`docs/help/${f.name}  its compiled words are out of date — run \`npm run help\` and commit ${rel(f.target)}`);
  }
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

console.log(`help-gate: ${inWords.size - surfaces.length} callouts on ${surfaces.length} surface${surfaces.length === 1 ? "" : "s"}; writing standard ${report.passing} of ${report.total} pass (${pct(report.share)}, floor ${pct(LIMITS.share)})`);
if (soft.length > 0) {
  console.log("  inside the allowance:");
  for (const x of soft) console.log(`    ${x.id}  ${x.rule}: ${x.detail}`);
}
if (errors.length > 0) {
  console.error("help-gate: FAILED\n  " + errors.join("\n  "));
  process.exit(1);
}
console.log("help-gate: OK");

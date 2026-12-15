// Org-key gate (2026-12-15, the team level —
// docs/cards-proposal-2026-12-15.md, piece 1). An organisation's address
// gained a fifth part, the team, and the address is also written as TEXT
// ("company|site|department|area", and "|team"). Code that joined or
// split that text by hand, counting four parts, would file a team's
// things under its area — with no error. Eleven places did build or read
// a key by hand; one of them (`underKey`) would have let a team's owner
// own its whole area. Now there is one rule:
//
//   shared/schema/orgAddress.ts   orgKey / orgFromKey / placeKey /
//                                 companyKey write and read a key;
//                                 orgWithin / isDescendant / sameOrg
//                                 compare addresses
//
// This gate refuses the ways back:
//   1. any `.split("|")`                      — reading a key by hand
//   2. a `.join("|")` over address parts      — writing one by hand
//   3. a template that puts "|" between address parts:  `${site}|${dept}`
//   4. trimming or prefix-matching a key's text: /\|+$/, "|||"
//
// "Address parts" are the words company, site, department, area, team.
// Text that is truly something else — a series' document key, a stamp of
// org marks, a fold state in an editor — carries
// `org-key-gate: ok — <why>` in a comment on the line or the line above.
//
// Run from app/: node tools/org-key-gate.mjs
// Exit 1 on any hit, with the file and line printed.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(process.cwd(), "..");
const DIRS = ["app/src", "utility/src", "shared", "controls"];
const SKIP = new Set(["node_modules", "generated", "__tests__", "out", "dist", "vendor"]);
/** The home of the rule. */
const HOMES = new Set(["shared/schema/orgAddress.ts"]);

const ALLOWED = /org-key-gate:\s*ok\s*—\s*\S/;
const PART = "(?:company|site|department|area|team)";
const SPLIT = /\.split\(\s*["'`]\|["'`]\s*\)/;
const JOIN = /\.join\(\s*["'`]\|["'`]\s*\)/;
const PARTS_ON_LINE = new RegExp(`\\b${PART}\\b`, "gi");
/** `${…site…}|` then another part further on: a key built in a template. */
const TEMPLATE = new RegExp(`\\$\\{[^}]*\\b${PART}\\b[^}]*\\}\\|+[^\`"']*\\$\\{[^}]*\\b${PART}\\b`, "i");
/** `${company}|||` — a company key by hand. */
const BARS = /\$\{[^}]*\}\|{2,}/;
/** /\|+$/ — a key's trailing bars trimmed to compare its text. */
const TRIM = /\\\|\+\$/;

function files(dir) {
  const out = [];
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...files(path));
    else if (/\.(ts|tsx|mts)$/.test(name) && !/\.test\.ts$/.test(name) && !/\.d\.ts$/.test(name)) out.push(path);
  }
  return out;
}

const hits = [];
let scanned = 0;
for (const dir of DIRS) {
  for (const file of files(join(ROOT, dir))) {
    const rel = file.slice(ROOT.length + 1);
    if (HOMES.has(rel)) continue;
    scanned++;
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, "");
      if (code.trim() === "") return;
      const excused = ALLOWED.test(line) || ALLOWED.test(lines[i - 1] ?? "");
      if (excused) return;
      const why = [];
      if (SPLIT.test(code)) why.push('.split("|") — read a key with orgFromKey');
      if (JOIN.test(code) && (code.match(PARTS_ON_LINE) ?? []).length >= 2) why.push('.join("|") over address parts — write a key with orgKey or placeKey');
      if (TEMPLATE.test(code)) why.push("a key built in a template — use orgKey or placeKey");
      if (BARS.test(code)) why.push('"${…}|||" — use companyKey');
      if (TRIM.test(code)) why.push("a key's text trimmed or matched by hand — compare addresses with orgWithin / sameOrg / isNoOrg");
      for (const w of why) hits.push(`${rel}:${i + 1}  ${w}\n      ${line.trim().slice(0, 150)}`);
    });
  }
}

if (hits.length > 0) {
  console.error(`org-key-gate: ${hits.length} place${hits.length === 1 ? "" : "s"} write or read an organisation's key by hand:\n`);
  for (const h of hits) console.error("  " + h);
  console.error("\nAn organisation's key is written and read in shared/schema/orgAddress.ts and nowhere else.");
  console.error("If the text is not an organisation's key, say so: // org-key-gate: ok — <why>");
  process.exit(1);
}
console.log(`org-key-gate: OK — ${scanned} files, an organisation's key is written and read in one place`);

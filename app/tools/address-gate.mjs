// Address gate (issue review 2026-12-06, issue 1): text was written into
// the address of a SharePoint request with only its apostrophes doubled.
// A `#` ends an address and a `?` starts its query, so a document named
// "… #2.docx" could not be checked out and an approval whose reason held
// a `#` failed. Twelve places did it. Now there is one rule:
//
//   shared/sp/address.ts   spAddr() — text made safe between the quotes
//                          of a SharePoint address
//
// and two things that never go in an address at all: a COMMENT (it
// travels in the body — SharePoint refuses a `?` in an address however
// it is coded) and a NEW NAME given to the older calls (Files/add,
// copyto, folders/add decode it a second time).
//
// This gate refuses the ways back, in any file that builds a SharePoint
// address (one that holds "_api/"):
//   1. text between quotes that is not spAddr(…):  …('${name}')…
//   2. the retired quoting, spQuote
//   3. the older calls: Files/add(, copyto(, folders/add(
//   4. a comment in the address: CheckIn(comment= / Approve(comment=
//
// A value that is not text a person typed needs no rule and is let
// through by its shape: a list id (guid'${…}'), a date (datetime'${…}')
// and a file's id (GetFileById('${…}')). Anything else that is truly
// safe — a Dataverse filter in the same file, say — carries
// `address-gate: ok — <why>` in a comment on the line or the line above.
//
// Run from app/: node tools/address-gate.mjs
// Exit 1 on any hit, with the file and line printed.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(process.cwd(), "..");
const DIRS = ["app/src", "utility/src", "shared", "controls"];
const SKIP = new Set(["node_modules", "generated", "__tests__", "out", "dist", "vendor"]);
/** The home of the rule. */
const HOMES = new Set(["shared/sp/address.ts"]);

const ALLOWED = /address-gate:\s*ok\s*—\s*\S/;
/** `'${` — text about to be placed between quotes. */
const QUOTED = /'\$\{/g;
/** What may follow it. */
const BY_THE_RULE = /^spAddr\(/;
/** Shapes that are ids and dates, never typed text. */
const SAFE_BEFORE = /(guid|datetime|GetFileById\()$/;
const OLD_QUOTING = /\bspQuote\b/;
const OLD_CALLS = /(Files\/add\(|\/copyto\(|folders\/add\()/i;
const COMMENT_IN_ADDRESS = /(CheckIn|Approve)\(comment=/i;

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
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.tsx?$/.test(name) && !/\.(test|d)\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const hits = [];
let scanned = 0;
let builders = 0;
for (const d of DIRS) {
  for (const f of files(join(ROOT, d))) {
    const rel = f.slice(ROOT.length + 1);
    if (HOMES.has(rel)) continue;
    scanned++;
    const text = readFileSync(f, "utf8");
    if (!text.includes("_api/")) continue;
    builders++;
    const lines = text.split("\n");
    lines.forEach((line, n) => {
      // a comment says what it likes; only code is judged
      const code = line.replace(/(^|\s)\/\/.*$/, "").replace(/^\s*\*.*$/, "").replace(/^\s*\/\*.*$/, "");
      const whys = [];
      for (const m of code.matchAll(QUOTED)) {
        const before = code.slice(0, m.index);
        const after = code.slice(m.index + m[0].length);
        if (BY_THE_RULE.test(after) || SAFE_BEFORE.test(before)) continue;
        whys.push("text between quotes in a SharePoint address — wrap it in spAddr() (shared/sp/address.ts)");
        break;
      }
      if (OLD_QUOTING.test(code)) whys.push("spQuote is retired — use spAddr() (shared/sp/address.ts)");
      if (OLD_CALLS.test(code)) whys.push("an older call that decodes a name twice — use …/AddUsingPath or copyFileTo/createFolder in docs/sp.ts");
      if (COMMENT_IN_ADDRESS.test(code)) whys.push("a comment in the address — it travels in the body: checkInFile/approveFile in docs/sp.ts");
      if (whys.length === 0) return;
      if (ALLOWED.test(line) || ALLOWED.test(lines[n - 1] ?? "")) return;
      for (const why of whys) hits.push(`${rel}:${n + 1}  ${why}\n      ${line.trim().slice(0, 110)}`);
    });
  }
}
if (hits.length > 0) {
  console.error(`address-gate: ${hits.length} place(s) put text into a SharePoint address outside the one rule (shared/sp/address.ts):`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log(`address-gate: OK — ${scanned} files, ${builders} that build a SharePoint address, every value between quotes goes through spAddr`);

// Popup gate (issue review 2026-12-02, issue 2): a popup placed by hand
// under its button ran off the bottom of the window — a menu opened from
// the last tile of a column could not be reached. 29 places did it, each
// its own way. Now there is one placing rule and one menu:
//
//   shared/ui/placePopup.ts   where a popup goes against its button
//   app/src/menu.ts           THE menu (openMenu) and the shell for a
//                             popup with controls in it (openPopover)
//
// This gate refuses the two ways back:
//   1. a `style.top` worked out from a rectangle's `bottom` or `top`
//   2. a menu box built by hand (`app-cp-menu`, and the two retired
//      looks `app-docs-menu` and `app-menu`)
//
// A popup that truly is its own thing (the ingestion grid's cell editor,
// which owns its keys) carries `popup-gate: ok — <why>` in a comment on
// the line or the line above, and still places itself with placePopup.
//
// Run from app/: node tools/popup-gate.mjs
// Exit 1 on any hit, with the file and line printed.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(process.cwd(), "..");
const DIRS = ["app/src", "utility/src", "shared/ui"];
const SKIP = new Set(["node_modules", "generated", "__tests__", "out", "dist", "vendor"]);
/** The homes of the rule, and the one type-ahead builder (its list is
 *  placed against a text box by its own tested rule). */
const HOMES = new Set(["app/src/menu.ts", "shared/ui/placePopup.ts", "shared/ui/typeAhead.ts"]);

const BY_HAND = /\.style\.top\s*=[^;]*\.(bottom|top)\b/;
const MENU_BOX = /["'`](app-cp-menu|app-docs-menu|app-menu)(["'`\s])/;
const ALLOWED = /popup-gate:\s*ok\s*—\s*\S/;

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

const hits = [];
let scanned = 0;
for (const d of DIRS) {
  for (const f of files(join(ROOT, d))) {
    const rel = f.slice(ROOT.length + 1);
    if (HOMES.has(rel)) continue;
    scanned++;
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((line, n) => {
      const code = line.replace(/(^|\s)\/\/.*$/, "");
      const why = BY_HAND.test(code) ? "placed by hand — use placePopup" : MENU_BOX.test(code) ? "a menu built by hand — use openMenu or openPopover" : "";
      if (why === "") return;
      if (ALLOWED.test(line) || ALLOWED.test(lines[n - 1] ?? "")) return;
      hits.push(`${rel}:${n + 1}  ${why}\n      ${line.trim().slice(0, 110)}`);
    });
  }
}
if (hits.length > 0) {
  console.error(`popup-gate: ${hits.length} popup(s) outside the one rule (shared/ui/placePopup.ts, app/src/menu.ts):`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log(`popup-gate: OK — ${scanned} files, every popup placed by the rule, every menu the shared one`);

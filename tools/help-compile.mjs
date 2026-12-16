// Compiles docs/help/*.md into app/src/help/words/<prefix>.generated.json
// — one file a tab, so opening help on one tab never loads another's
// words. Nothing in the output depends on the day or the commit: the
// same words always compile to the same bytes, so the files are
// committed with the words and a build never dirties the tree.
// Run by `npm run build` and `npm run help`; a parse error fails it.

import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHelpMarkdown, helpRev } from "./help-parse.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const docsDir = join(root, "docs", "help");
const outDir = join(root, "app", "src", "help", "words");

/** The bytes a words file compiles to. The gate compares with this. */
export function compiled(parsed) {
  const surfaces = parsed.surfaces.map((s) => ({
    id: s.id,
    title: s.title,
    rev: helpRev(s),
    callouts: s.callouts.map((c) => (c.at !== "" ? { id: c.id, title: c.title, text: c.text, at: c.at } : { id: c.id, title: c.title, text: c.text })),
  }));
  return JSON.stringify({ surfaces }, null, 1) + "\n";
}

/** Every words file, parsed. */
export function readAll() {
  const out = [];
  if (!existsSync(docsDir)) return out;
  for (const name of readdirSync(docsDir).sort()) {
    if (!name.endsWith(".md")) continue;
    const parsed = parseHelpMarkdown(readFileSync(join(docsDir, name), "utf8"), `docs/help/${name}`);
    out.push({ name, parsed, target: join(outDir, `${parsed.prefix}.generated.json`) });
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const all = readAll();
  const errors = all.flatMap((f) => f.parsed.errors);
  const prefixes = new Map();
  for (const f of all) {
    if (prefixes.has(f.parsed.prefix)) errors.push(`docs/help/${f.name}  shares the prefix “${f.parsed.prefix}” with ${prefixes.get(f.parsed.prefix)}`);
    prefixes.set(f.parsed.prefix, f.name);
  }
  if (errors.length > 0) {
    console.error("help-compile: FAILED\n  " + errors.join("\n  "));
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  let callouts = 0;
  for (const f of all) {
    writeFileSync(f.target, compiled(f.parsed));
    callouts += f.parsed.surfaces.reduce((n, s) => n + s.callouts.length, 0);
  }
  console.log(`help-compile OK — ${callouts} callouts on ${all.reduce((n, f) => n + f.parsed.surfaces.length, 0)} surfaces, ${all.length} file${all.length === 1 ? "" : "s"}`);
}

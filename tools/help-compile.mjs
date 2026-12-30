// Compiles docs/help/*.md into app/src/help/words/<prefix>.generated.json
// — one file a tab, so opening help on one tab never loads another's
// words. The file whose prefix is "shared" holds the pieces written
// once: its callouts are copied into every surface that takes them
// ("### use shared.x") and it compiles to no file of its own. Nothing
// in the output depends on the day or the commit: the same words always
// compile to the same bytes, so the files are committed with the words
// and a build never dirties the tree.
// Run by `npm run build` and `npm run help`; a parse error fails it.

import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHelpMarkdown, resolveHelp, helpRev, helpShape, SHARED } from "./help-parse.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const docsDir = join(root, "docs", "help");
const outDir = join(root, "app", "src", "help", "words");
// each surface's shape, a tab a file: the few bytes the dot needs BEFORE
// help is opened, carried by the tab's own code (never the words)
const shapesDir = join(root, "app", "src", "help", "shapes");

/** The bytes a file's resolved surfaces compile to. The gate compares
 *  with this. */
export function compiled(surfaces, allow = []) {
  const out = surfaces.map((s) => ({
    id: s.id,
    title: s.title,
    rev: helpRev(s),
    callouts: s.callouts.map((c) => {
      const o = { id: c.id, title: c.title, text: c.text };
      if (c.at !== "") o.at = c.at;
      if (c.in !== "") o.in = c.in;
      return o;
    }),
  }));
  return JSON.stringify(allow.length > 0 ? { allow, surfaces: out } : { surfaces: out }, null, 1) + "\n";
}

/** The bytes a file's shapes compile to: { surface: "hash:count" }. */
export function compiledShapes(surfaces) {
  return JSON.stringify(Object.fromEntries(surfaces.map((s) => [s.id, helpShape(s)])), null, 1) + "\n";
}

/** Every words file, parsed, and what they resolve to together. */
export function readAll() {
  const files = [];
  if (existsSync(docsDir)) {
    for (const name of readdirSync(docsDir).sort()) {
      if (!name.endsWith(".md")) continue;
      const parsed = parseHelpMarkdown(readFileSync(join(docsDir, name), "utf8"), `docs/help/${name}`);
      files.push({ name, parsed });
    }
  }
  const errors = files.flatMap((f) => f.parsed.errors);
  const prefixes = new Map();
  for (const f of files) {
    if (prefixes.has(f.parsed.prefix)) errors.push(`docs/help/${f.name}  shares the prefix “${f.parsed.prefix}” with ${prefixes.get(f.parsed.prefix)}`);
    prefixes.set(f.parsed.prefix, f.name);
  }
  const resolved = errors.length === 0 ? resolveHelp(files.map((f) => f.parsed)) : { files: [], errors: [] };
  errors.push(...resolved.errors);
  const targets = resolved.files.map((r) => ({ prefix: r.prefix, allow: r.allow, surfaces: r.surfaces, target: join(outDir, `${r.prefix}.generated.json`), shapes: join(shapesDir, `${r.prefix}.generated.json`), name: prefixes.get(r.prefix) }));
  return { files, errors, targets, shared: SHARED };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const all = readAll();
  if (all.errors.length > 0) {
    console.error("help-compile: FAILED\n  " + all.errors.join("\n  "));
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  mkdirSync(shapesDir, { recursive: true });
  let callouts = 0;
  let surfaces = 0;
  for (const t of all.targets) {
    writeFileSync(t.target, compiled(t.surfaces, t.allow));
    writeFileSync(t.shapes, compiledShapes(t.surfaces));
    surfaces += t.surfaces.length;
    callouts += t.surfaces.reduce((n, s) => n + s.callouts.length, 0);
  }
  console.log(`help-compile OK — ${callouts} callouts on ${surfaces} surface${surfaces === 1 ? "" : "s"}, ${all.targets.length} file${all.targets.length === 1 ? "" : "s"}`);
}

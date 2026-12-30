// The words of the help callouts (docs/help-callouts-plan-2026-12-17.md).
// docs/help/*.md is the one place they are written; this file reads it
// and measures it against the writing standard. Used by the compiler
// (tools/help-compile.mjs), the build check (app/tools/help-gate.mjs)
// and the tests. Pure: no file is read here.
//
// The file's shape:
//
//   # Help — Priorities
//   prefix: pri
//
//   ## pri.matrix — The Priorities matrix
//   covers: priorities/prioritiesScreen.ts
//
//   ### pri.matrix.year — The year
//   This is the year on screen. Press it to choose another year.
//
//   ### pri.matrix.tile.edge — The coloured edge
//   at: left
//   The edge shows how the priority is going.
//
// A "##" is a SURFACE (a screen, or a popup with all its tabs). A "###"
// is a CALLOUT, and their order in the file is their numbering on
// screen. A callout whose name extends another's ("…tile.edge" under
// "…tile") is a PART of it: where the thing repeats, its parts are
// marked on the one example the engine picks; "in: <name>" says the
// same of a callout whose name does not. "{label}" in a title or in the
// words is filled, when shown, with the text of the element itself —
// so a renamed button cannot make the words wrong.
//
// WRITTEN ONCE (stage 1 walk, item 3). A piece of the screen that is
// one piece of code drawn in several places (an initiative's row, the
// action card, a priority's fields) has its callouts in the file whose
// prefix is "shared", under any "##" heading, and names its own parts
// in its own code. A surface takes them with one line:
//
//   ### use shared.initrow          that callout and every part of it
//
// A file whose screens NAME a thing with a word the standard avoids
// ("Document tasks") says so under its prefix, and may then use it:
//
//   allow: task tasks
//
// A line that begins ">" is a note to whoever edits the file: it is not
// part of any callout. And a callout that says what another already
// says takes its words:
//
//   ### pri.summary.card.inits
//   same: pri.matrix.tile.circles

const ID = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/;
const AT = new Set(["left", "right", "top", "bottom"]);
/** The prefix of the file that holds the pieces written once. */
export const SHARED = "shared";

/** @param {string} text @param {string} file */
export function parseHelpMarkdown(text, file = "") {
  const errors = [];
  const surfaces = [];
  let prefix = "";
  let allow = [];
  let surface = null;
  let callout = null;
  const seen = new Set();
  const where = (n) => `${file !== "" ? file + ":" : "line "}${n + 1}`;
  const closeCallout = (n) => {
    if (!callout) return;
    callout.text = callout.lines.join(" ").replace(/\s+/g, " ").trim();
    delete callout.lines;
    if (callout.same !== "") {
      // (it may keep a title of its own: "The card's ⋮" for "A tile's ⋮")
      if (callout.text !== "") errors.push(`${where(n)}  ${callout.id} takes its words from ${callout.same}: it writes none of its own`);
    } else {
      if (callout.title === "") errors.push(`${where(n)}  ${callout.id} has no title (“name — title”)`);
      if (callout.text === "") errors.push(`${where(n)}  ${callout.id} has no words`);
    }
    callout = null;
  };
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, n) => {
    const line = raw.trim();
    // a note to whoever edits the file ("> The Cascade tab."): not words
    if (line.startsWith(">")) return;
    const use = /^###\s+use\s+(\S+)$/.exec(line);
    if (use) {
      closeCallout(n);
      if (!surface) errors.push(`${where(n)}  “use” comes before any surface`);
      else if (prefix === SHARED) errors.push(`${where(n)}  the shared file takes nothing with “use”`);
      else if (!use[1].startsWith(SHARED + ".")) errors.push(`${where(n)}  “use” takes a shared piece (${SHARED}.…), not ${use[1]}`);
      else surface.callouts.push({ use: use[1] });
      return;
    }
    const h3 = /^###\s+(\S+)(?:\s+—\s+(.+))?$/.exec(line);
    const h2 = h3 ? null : /^##\s+(\S+)\s+—\s+(.+)$/.exec(line);
    if (h2 || h3) {
      closeCallout(n);
      const [, id, title = ""] = h2 ?? h3;
      if (!ID.test(id)) errors.push(`${where(n)}  “${id}” is not a name (lower-case words joined by dots)`);
      if (seen.has(id)) errors.push(`${where(n)}  ${id} is written twice`);
      seen.add(id);
      if (prefix !== "" && id.split(".")[0] !== prefix) errors.push(`${where(n)}  ${id} does not begin with this file's prefix “${prefix}”`);
      if (h2) {
        surface = { id, title: title.trim(), covers: [], callouts: [] };
        surfaces.push(surface);
      } else if (!surface) {
        errors.push(`${where(n)}  ${id} comes before any surface (a “##” line)`);
      } else {
        // (the shared file's "##" lines only group its pieces)
        if (prefix !== SHARED && !id.startsWith(surface.id + ".")) errors.push(`${where(n)}  ${id} is not under its surface ${surface.id}`);
        callout = { id, title: title.trim(), at: "", in: "", same: "", lines: [] };
        surface.callouts.push(callout);
      }
      return;
    }
    if (/^#{1,3}\s/.test(line)) {
      // the file's own heading, or a heading with no “ — ”
      if (/^#{2,3}\s/.test(line)) errors.push(`${where(n)}  a heading needs “name — title”`);
      return;
    }
    const kv = /^([a-z]+):\s*(.*)$/.exec(line);
    if (kv && !callout && !surface && kv[1] === "prefix") {
      prefix = kv[2].trim();
      return;
    }
    if (kv && !callout && !surface && kv[1] === "allow") {
      allow = kv[2].toLowerCase().split(/\s+/).filter((s) => s !== "");
      for (const w of allow) if (!Object.prototype.hasOwnProperty.call(AVOID_WORDS, w)) errors.push(`${where(n)}  “allow” names “${w}”, which is not a word the standard avoids`);
      return;
    }
    if (kv && surface && !callout && kv[1] === "covers") {
      surface.covers = kv[2].split(/\s+/).filter((s) => s !== "");
      return;
    }
    if (kv && callout && callout.lines.length === 0 && kv[1] === "at") {
      if (!AT.has(kv[2].trim())) errors.push(`${where(n)}  “at” is one of left, right, top, bottom`);
      else callout.at = kv[2].trim();
      return;
    }
    if (kv && callout && callout.lines.length === 0 && (kv[1] === "in" || kv[1] === "same")) {
      if (!ID.test(kv[2].trim())) errors.push(`${where(n)}  “${kv[1]}” names a callout`);
      else callout[kv[1]] = kv[2].trim();
      return;
    }
    if (callout && line !== "") callout.lines.push(line);
  });
  closeCallout(lines.length);
  if (prefix === "") errors.push(`${file !== "" ? file + "  " : ""}the file names no prefix (a “prefix: xxx” line under its heading)`);
  for (const s of surfaces) if (s.callouts.length === 0) errors.push(`${file !== "" ? file + "  " : ""}${s.id} has no callouts`);
  for (const s of surfaces) s.allow = allow;
  return { prefix, allow, surfaces, errors };
}

/** Every file's surfaces with nothing left to look up: each "use" line
 *  replaced by the shared callouts it takes, each "same" by the words it
 *  points at. `files`: every parsed words file. The shared file itself
 *  has no surface, and is not in what comes back. */
export function resolveHelp(files) {
  const errors = [];
  const shared = files.filter((f) => f.prefix === SHARED).flatMap((f) => f.surfaces.flatMap((s) => s.callouts));
  const own = new Map();
  for (const f of files) for (const s of f.surfaces) for (const c of s.callouts) if (!c.use) own.set(c.id, c);
  const words = (c, seen = []) => {
    if (c.same !== "" && c.title !== "") return { title: c.title, text: words({ ...c, title: "" }, seen).text };
    if (c.same === "") return { title: c.title, text: c.text };
    const to = own.get(c.same);
    if (!to) {
      errors.push(`${c.id}  takes its words from ${c.same}, which is not written`);
      return { title: "", text: "" };
    }
    if (seen.includes(c.id)) {
      errors.push(`${c.id}  “same” goes round in a circle`);
      return { title: "", text: "" };
    }
    return words(to, [...seen, c.id]);
  };
  const full = (c) => ({ id: c.id, ...words(c), at: c.at, in: c.in });
  const used = new Set();
  const out = [];
  for (const f of files) {
    if (f.prefix === SHARED) continue;
    const surfaces = f.surfaces.map((s) => {
      const callouts = [];
      const had = new Set();
      for (const c of s.callouts) {
        const take = c.use ? shared.filter((x) => x.id === c.use || x.id.startsWith(c.use + ".")) : [c];
        if (c.use && take.length === 0) errors.push(`${s.id}  uses ${c.use}, which the shared file does not write`);
        for (const x of take) {
          if (had.has(x.id)) {
            errors.push(`${s.id}  has ${x.id} twice`);
            continue;
          }
          had.add(x.id);
          if (c.use) used.add(x.id);
          callouts.push(full(x));
        }
      }
      for (const c of callouts) if (c.in !== "" && !had.has(c.in)) errors.push(`${c.id}  is “in” ${c.in}, which is not on ${s.id}`);
      return { id: s.id, title: s.title, covers: s.covers, callouts };
    });
    out.push({ prefix: f.prefix, allow: f.allow ?? [], surfaces });
  }
  for (const c of shared) if (!used.has(c.id)) errors.push(`${c.id}  is written in the shared file and used by no surface`);
  return { files: out, errors };
}

/** A short, stable mark of a surface's words: it changes when a callout
 *  is added, removed, reordered or reworded. (FNV-1a, in hex.) */
export function helpRev(surface) {
  const s = JSON.stringify([surface.title, surface.callouts.map((c) => [c.id, c.title, c.text, c.at ?? "", c.in ?? ""])]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** A surface's SHAPE: which callouts it has, and how many — "hash:n".
 *  It changes when a callout is added, removed or renamed, and NOT
 *  when one is reworded or moved. The dot on Help comes back when a
 *  screen's shape has changed and has not shrunk (stage 4 walk, item
 *  2): a screen gained a callout. */
export function helpShape(surface) {
  const ids = surface.callouts.map((c) => c.id).sort();
  const s = ids.join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${h.toString(16).padStart(8, "0")}:${ids.length}`;
}

// ---- the writing standard (decision 1a; stage 0 walk, item 5) ----------
// ASD-STE100's writing rules that a machine can test, held to by 80% of
// the shipped callouts. The approved-word dictionary is a guide, not a
// gate. Two rules are FIRM, outside the 80%: the word list and the
// two-sentence limit.

/** A sentence that opens with one of these is an instruction. */
export const COMMAND_WORDS = ["press", "turn", "point", "use", "choose", "type", "open", "pick", "drag", "tick", "untick", "write", "add", "close", "fold", "scroll"];

/** One word for one thing: the word not to use, and the app's own. */
export const AVOID_WORDS = {
  goal: "priority",
  goals: "priorities",
  project: "initiative",
  projects: "initiatives",
  task: "action",
  tasks: "actions",
  kpi: "metric",
  kpis: "metrics",
  click: "press",
  clicks: "presses",
  clicking: "pressing",
  tap: "press",
  taps: "presses",
  hover: "point at",
  dialog: "popup",
  modal: "popup",
};

export const LIMITS = { sentences: 2, titleWords: 4, instructionWords: 20, descriptionWords: 25, share: 0.8 };

const PARTICIPLES = "shown|sent|set|kept|held|written|given|made|drawn|taken|chosen|seen|done|told|put|built|found|left";
const PASSIVE = new RegExp(`\\b(is|are|was|were|be|been|being)\\s+(\\w+ed|${PARTICIPLES})\\b`, "i");

export const sentencesOf = (text) =>
  text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s !== "");
export const wordsOf = (s) => s.split(/\s+/).filter((w) => /[A-Za-z0-9{]/.test(w));
const firstWord = (s) => (wordsOf(s)[0] ?? "").toLowerCase().replace(/[^a-z]/g, "");
export const isInstruction = (sentence) => COMMAND_WORDS.includes(firstWord(sentence));

/** What a callout breaks. `firm` faults fail the build by themselves.
 *  `allow`: avoided words that are the app's own names on its screens. */
export function styleFaults(callout, allow = []) {
  const faults = [];
  const sentences = sentencesOf(callout.text);
  if (sentences.length > LIMITS.sentences) faults.push({ rule: "two sentences at most", firm: true, detail: `${sentences.length} sentences` });
  for (const w of `${callout.title} ${callout.text}`.toLowerCase().match(/[a-z]+/g) ?? []) {
    if (!allow.includes(w) && Object.prototype.hasOwnProperty.call(AVOID_WORDS, w)) faults.push({ rule: "one word for one thing", firm: true, detail: `“${w}” — the app's word is “${AVOID_WORDS[w]}”` });
  }
  const titleWords = wordsOf(callout.title).length;
  if (titleWords > LIMITS.titleWords) faults.push({ rule: "a title of four words at most", firm: false, detail: `${titleWords} words` });
  const again = new RegExp(`(?:,|\\band\\b|\\bthen\\b)\\s+(${COMMAND_WORDS.join("|")})\\b`, "i");
  for (const s of sentences) {
    const n = wordsOf(s).length;
    const instruction = isInstruction(s);
    const cap = instruction ? LIMITS.instructionWords : LIMITS.descriptionWords;
    if (n > cap) faults.push({ rule: instruction ? "an instruction of 20 words at most" : "a description of 25 words at most", firm: false, detail: `${n} words` });
    if (instruction && again.test(s)) faults.push({ rule: "one instruction to a sentence", firm: false, detail: `“${again.exec(s)[1]}” is a second one` });
    const p = PASSIVE.exec(s);
    if (p) faults.push({ rule: "the active voice", firm: false, detail: `“${p[0]}”` });
  }
  return faults;
}

/** The figure, and the list behind it. */
export function styleReport(surfaces) {
  const faults = [];
  let total = 0;
  let passing = 0;
  for (const s of surfaces) {
    for (const c of s.callouts) {
      // a "use" line and a callout that takes another's words write none
      if (c.use || (c.same ?? "") !== "") continue;
      total++;
      const f = styleFaults(c, s.allow ?? []);
      if (f.length === 0) passing++;
      for (const x of f) faults.push({ id: c.id, ...x });
    }
  }
  return { total, passing, share: total === 0 ? 1 : passing / total, faults };
}

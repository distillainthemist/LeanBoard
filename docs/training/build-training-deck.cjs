// Builds the DRAFT slide pack for the Priorities and Improvement
// training from the session plans beside this file.
//
//   priorities-improvement-session-plans.md   →   LeanBoard-Priorities-Improvement-training-DRAFT.pptx
//
// The plan is the source: change the words there and run this again.
// Every slide that needs a picture carries a dashed RECTANGLE where the
// screenshot goes, with the capture instruction written inside it; the
// presenter's notes, and the instruction again, are in the notes pane.
//
// pptxgenjs is NOT a dependency of this repo. Install it somewhere else
// and point Node at it:
//
//   mkdir /tmp/deck && cd /tmp/deck && npm init -y && npm install pptxgenjs
//   NODE_PATH=/tmp/deck/node_modules node docs/training/build-training-deck.cjs
//
// An optional second argument is a theme-applier module exporting
// `applyTheme(file, theme)`; without it the deck still opens, on
// Office's stock colours.

const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const HERE = __dirname;
const PLAN = path.join(HERE, "priorities-improvement-session-plans.md");
const OUT = process.env.DECK_OUT || path.join(HERE, "LeanBoard-Priorities-Improvement-training-DRAFT.pptx");

// ---------------------------------------------------------------- the plan
const md = fs.readFileSync(PLAN, "utf8").replace(/\r\n/g, "\n");
const flat = (s) => s.replace(/\s+/g, " ").trim();
const clean = (s) => flat(s).replace(/\*\*/g, "");
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** The rows of the first markdown table at or after `from`. */
function tableAfter(text, from = 0) {
  const lines = text.slice(from).split("\n");
  const rows = [];
  let seen = false;
  for (const l of lines) {
    const t = l.trim();
    if (t.startsWith("|")) {
      seen = true;
      if (/^\|[\s:|-]+\|$/.test(t)) continue;
      rows.push(t.replace(/^\||\|$/g, "").split("|").map((c) => clean(c)));
    } else if (seen) break;
  }
  return rows;
}

function parseSlide(block) {
  const head = /^### (\d+\.\d+) (.+)$/m.exec(block);
  const body = block.slice(block.indexOf("\n") + 1);
  const at = (name) => body.indexOf(`- **${name}:**`);
  const iOn = at("On the slide");
  const iShot = at("Screenshot");
  const iNotes = at("Notes");
  const on = body.slice(iOn + "- **On the slide:**".length, iShot);
  const shot = clean(body.slice(iShot + "- **Screenshot:**".length, iNotes));
  const notes = clean(body.slice(iNotes + "- **Notes:**".length));
  // "On the slide": a lead sentence, then items, or a table
  const lines = on.split("\n");
  let lead = "";
  const items = [];
  let numbered = false;
  let inTable = false;
  for (const raw of lines) {
    if (raw.trim() === "") continue;
    if (raw.trim().startsWith("|")) {
      inTable = true;
      continue;
    }
    const m = /^\s{2}(-|\d+\.)\s+(.*)$/.exec(raw);
    if (m && !inTable) {
      if (m[1] !== "-") numbered = true;
      items.push(m[2].trim());
    } else if (items.length > 0 && !inTable) items[items.length - 1] += " " + raw.trim();
    else if (!inTable) lead += " " + raw.trim();
  }
  return { ref: head[1], title: head[2].trim(), lead: clean(lead), items: items.map(clean), numbered, table: tableAfter(on), shot, notes };
}

const sessions = [];
for (const part of md.split(/\n(?=# Session \d: )/).slice(1)) {
  const top = /^# Session (\d): (.+)$/m.exec(part);
  const untilAppendix = part.split(/\n# Appendix/)[0];
  const intro = untilAppendix.split(/\n### /)[0];
  const field = (name) => {
    const m = new RegExp(`\\*\\*${name}:\\*\\*([\\s\\S]*?)(?=\\*\\*[A-Z][a-z ]+:\\*\\*|\\n\\n|$)`).exec(intro);
    return m ? clean(m[1]) : "";
  };
  const slides = untilAppendix
    .split(/\n(?=### \d+\.\d+ )/)
    .slice(1)
    .map((b) => parseSlide(b.split(/\n---/)[0]));
  sessions.push({ n: Number(top[1]), title: top[2].trim(), who: field("For"), length: field("Length"), outcome: field("Outcome"), run: field("Run it as"), before: field("Before the session"), slides });
}
const practice = tableAfter(md, md.indexOf("## Before you capture anything"));
const conventions = (/\*\*Screenshot conventions\*\*\n\n([\s\S]*?)\n---/.exec(md) || ["", ""])[1]
  .split(/\n(?=- )/)
  .map((l) => clean(l.replace(/^- /, "")))
  .filter(Boolean);
const special = tableAfter(md, md.indexOf("**Shots that need a second account"));
const leftOut = tableAfter(md, md.indexOf("# Appendix: what this plan leaves out"));

// ---------------------------------------------------------------- the deck
const THEME = {
  name: "LeanBoard training",
  headFontFace: "Calibri",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1F1D1A",
    lt1: "FFFFFF",
    dk2: "1B2F6E", // LeanBoard's header blue, deepened
    lt2: "EEF1F7",
    accent1: "1F4096", // the app's blue
    accent2: "2E8540", // on track
    accent3: "B7791F", // support needed
    accent4: "A4262C", // off track
    accent5: "6B6F7B", // muted
    accent6: "0E7490",
    hlink: "1F4096",
    folHlink: "6B6F7B",
  },
};
const HAIR = "D5DAE5"; // table rules: hex only

const SHOW_HIDDEN = process.env.DECK_SHOW_HIDDEN === "1"; // for checking the layout only
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "LeanBoard training: Priorities and Improvement (draft)";
pres.author = "LeanBoard";
const C = pres.SchemeColor;
const W = 13.333;
const M = 0.6; // side margin
const TOP = 1.55; // where content starts under a title
const BODY_H = 5.0;

pres.defineSlideMaster({
  title: "LB Title",
  background: { color: C.text2 },
  objects: [
    { text: { text: "LeanBoard training", options: { x: 0.7, y: 0.5, w: 5, h: 0.35, fontSize: 12, color: C.background2, margin: 0 } } },
    { placeholder: { options: { name: "title", type: "title", x: 0.7, y: 2.0, w: 6.0, h: 2.0, fontSize: 40, bold: true, color: C.background1, align: "left", valign: "bottom", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.7, y: 4.2, w: 6.0, h: 1.9, fontSize: 20, color: C.background2, valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "LB Content",
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.4, w: W - 2 * M, h: 0.9, fontSize: 32, bold: true, color: C.text1, align: "left", valign: "middle", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: M, y: TOP, w: 5.0, h: BODY_H, fontSize: 18, color: C.text1, valign: "top", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: W - M - 0.6, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});
pres.defineSlideMaster({
  title: "LB Title only",
  background: { color: C.background1 },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: M, y: 0.4, w: W - 2 * M, h: 0.9, fontSize: 32, bold: true, color: C.text1, align: "left", valign: "middle", margin: 0 }, text: "" } }],
  slideNumber: { x: W - M - 0.6, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});

// ---- pieces ------------------------------------------------------------------
const foot = (slide, words) => slide.addText(words, { x: M, y: 6.95, w: 8, h: 0.3, fontSize: 10, color: C.accent5, margin: 0, isTextBox: true, objectName: "Plan reference" });

/** THE SCREENSHOT RECTANGLE: where the picture is pasted, with what to
 *  capture written inside it. Paste over it, then delete it. */
function shotBox(slide, x, y, w, h, instruction, label = "Screenshot goes here") {
  const small = w < 4 || h < 3;
  const size = instruction.length > 260 ? 13 : instruction.length > 150 || small ? 14 : 16;
  slide.addText(
    [
      { text: label, options: { bold: true, fontSize: 14, color: C.accent1, breakLine: true } },
      { text: cap(instruction), options: { fontSize: size, color: C.text1 } },
    ],
    { shape: pres.shapes.RECTANGLE, x, y, w, h, fill: { color: C.background2 }, line: { color: C.accent1, width: 1.25, dashType: "dash" }, align: "left", valign: "middle", margin: 16, paraSpaceAfter: 6, objectName: "Screenshot placeholder" }
  );
}

/** One or two rectangles in the right-hand column, by the instruction. */
function shots(slide, s, x = 5.9, y = TOP, w = W - M - 5.9, h = BODY_H) {
  const two = /^two shots/i.test(s.shot);
  if (!two) return shotBox(slide, x, y, w, h, s.shot);
  const rest = s.shot.replace(/^two shots[^:.]*[:.]\s*/i, "");
  let a = rest;
  let b = rest;
  const cut = rest.lastIndexOf(", and ");
  const one = rest.indexOf(", one ");
  if (cut > 0) {
    a = rest.slice(0, cut);
    b = rest.slice(cut + 6);
  } else if (one > 0) {
    a = rest.slice(0, one);
    b = rest.slice(one + 2);
  }
  const gap = 0.25;
  const hh = (h - gap) / 2;
  shotBox(slide, x, y, w, hh, a.replace(/\.$/, ""), "Screenshot 1 of 2 goes here");
  shotBox(slide, x, y + hh + gap, w, hh, b.replace(/\.$/, ""), "Screenshot 2 of 2 goes here");
}

/** The words of a slide into its body placeholder. */
function bodyText(slide, s, lead = "") {
  const total = s.items.join(" ").length + lead.length;
  const size = total <= 170 ? 20 : total <= 320 ? 18 : 16;
  const runs = [];
  if (lead !== "") runs.push({ text: cap(lead), options: { fontSize: size, breakLine: s.items.length > 0, paraSpaceAfter: 10 } });
  s.items.forEach((t, i) => runs.push({ text: t, options: { fontSize: size, bullet: s.numbered ? { type: "number" } : true, breakLine: i < s.items.length - 1, paraSpaceAfter: 10 } }));
  if (runs.length > 0) slide.addText(runs, { placeholder: "body", fit: "shrink" });
}

/** A list as rows: a number (or a dot) and the words, each on a tint. */
function rows(slide, items, o) {
  const n = items.length;
  if (n === 0) return;
  const gap = 0.16;
  const h = Math.min(0.95, (o.h - gap * (n - 1)) / n);
  const longest = Math.max(...items.map((t) => t.length));
  const perLine = Math.floor((o.w - 1.1) * 8.2);
  const size = h >= 0.8 && longest <= perLine * 2 ? 18 : longest <= perLine * 2 ? 16 : 14;
  items.forEach((t, i) => {
    const y = o.y + i * (h + gap);
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: o.x, y, w: o.w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 }, objectName: `Row ${i + 1}` });
    if (o.numbered) slide.addText(String(i + 1), { shape: pres.shapes.OVAL, x: o.x + 0.2, y: y + (h - 0.44) / 2, w: 0.44, h: 0.44, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0.5 }, color: C.background1, bold: true, fontSize: 14, align: "center", valign: "middle", margin: 0, objectName: `Number ${i + 1}` });
    else slide.addShape(pres.shapes.OVAL, { x: o.x + 0.33, y: y + (h - 0.18) / 2, w: 0.18, h: 0.18, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0.5 }, objectName: `Dot ${i + 1}` });
    slide.addText(t, { x: o.x + 0.85, y, w: o.w - 1.05, h, fontSize: size, color: C.text1, valign: "middle", margin: 0, isTextBox: true, fit: "shrink", objectName: `Row ${i + 1} words` });
  });
}

function box(slide, words, x, y, w, h, on = false, size = 16) {
  slide.addText(words, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y, w, h, fill: { color: on ? C.accent1 : C.background2 }, line: { color: on ? C.accent1 : C.background2, width: 0.5 }, color: on ? C.background1 : C.text1, bold: true, fontSize: size, align: "center", valign: "middle", margin: 4 });
}
const arrowDown = (slide, x, y, h) => slide.addShape(pres.shapes.LINE, { x, y, w: 0, h, line: { color: C.accent5, width: 1.5, endArrowType: "triangle" } });
const arrowRight = (slide, x, y, w) => slide.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: C.accent5, width: 1.5, endArrowType: "triangle" } });
const caption = (slide, words, x, y, w, h = 0.3, align = "left") => slide.addText(words, { x, y, w, h, fontSize: 12, color: C.accent5, margin: 0, align, valign: "middle", isTextBox: true });

function table(slide, rowsIn, colW, y = TOP, size = 13, rowH) {
  const head = rowsIn[0].map((t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.accent1 }, fontSize: size, valign: "middle" } }));
  const body = rowsIn.slice(1).map((r) => r.map((t, i) => ({ text: t, options: { color: C.text1, fontSize: size, bold: i === 0, valign: "middle" } })));
  slide.addTable([head, ...body], { x: M, y, w: W - 2 * M, colW, border: { type: "solid", color: HAIR, pt: 0.75 }, margin: [5, 8, 5, 8], ...(rowH ? { rowH } : {}) });
}

const minutes = (notes) => {
  const words = { five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
  const m = /^(\w+) minutes/i.exec(notes);
  return m && words[m[1].toLowerCase()] ? `${words[m[1].toLowerCase()]} min` : "";
};
const noteText = (s) => `${s.notes}${s.shot && !/^none\.?$/i.test(s.shot) ? `\n\nSCREENSHOT TO CAPTURE: ${cap(s.shot)}` : ""}\n\n(Plan reference: slide ${s.ref})`;
const hasShot = (s) => s.shot !== "" && !/^none/i.test(s.shot);
const sentences = (t) => t.split(/(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean);

// ---- the slides by kind --------------------------------------------------------
function titleSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Title", sectionTitle });
  const parts = sentences(s.lead);
  slide.addText(parts[0].replace(/\.$/, ""), { placeholder: "title" });
  slide.addText(
    [
      { text: parts.slice(1).join(" "), options: { breakLine: true, paraSpaceAfter: 14 } },
      { text: `Session ${sess.n} · ${cap(sess.who.replace(/\.$/, ""))} · ${sess.length.replace(/\.$/, "")}`, options: { fontSize: 14 } },
    ],
    { placeholder: "body" }
  );
  if (hasShot(s)) shotBox(slide, 7.3, 1.0, W - 7.3 - 0.7, 5.5, s.shot, "Picture goes here");
  else if (/^none, or /i.test(s.shot)) shotBox(slide, 7.3, 1.0, W - 7.3 - 0.7, 5.5, s.shot.replace(/^none, or /i, ""), "Optional picture");
  slide.addNotes(noteText(s));
}

function exerciseSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  const mins = minutes(s.notes);
  slide.addText(
    [
      { text: "Exercise", options: { fontSize: 28, bold: true, breakLine: true } },
      { text: mins || " ", options: { fontSize: 44, bold: true } },
    ],
    { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x: M, y: TOP, w: 3.3, h: BODY_H, fill: { color: C.text2 }, line: { color: C.text2, width: 0.5 }, color: C.background1, align: "left", valign: "middle", margin: 22, objectName: "Exercise panel" }
  );
  const x = M + 3.6;
  const w = W - M - x;
  const list = s.items.length > 0 ? s.items : sentences(s.lead);
  let y = TOP;
  let h = BODY_H;
  if (s.items.length > 0 && s.lead !== "") {
    slide.addText(cap(s.lead), { x, y, w, h: 0.6, fontSize: 18, bold: true, color: C.text1, margin: 0, valign: "middle", isTextBox: true });
    y += 0.75;
    h -= 0.75;
  }
  rows(slide, list, { x, y, w, h: Math.min(h, list.length * 1.1), numbered: s.items.length > 0 && s.numbered });
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
}

function listSlide(sess, s, sectionTitle, items = s.items, numbered = s.numbered, lead = "") {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  let y = TOP;
  let h = BODY_H;
  if (lead !== "") {
    slide.addText(cap(lead), { x: M, y, w: W - 2 * M, h: 0.6, fontSize: 18, bold: true, color: C.text1, margin: 0, valign: "middle", isTextBox: true });
    y += 0.75;
    h -= 0.75;
  }
  rows(slide, items, { x: M, y, w: W - 2 * M, h: Math.min(h, items.length * 1.1), numbered });
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
  return slide;
}

function shotSlide(sess, s, sectionTitle, lead = s.lead) {
  const slide = pres.addSlide({ masterName: "LB Content", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  bodyText(slide, s, lead);
  shots(slide, s);
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
  return slide;
}

// the chain: pillar → sub-pillar → priority → initiative → actions and metrics
function chainSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Content", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  bodyText(slide, s);
  const cx = 9.1;
  const bw = 3.4;
  const bh = 0.68;
  const step = 1.0;
  ["Pillar", "Sub-pillar", "Priority", "Initiative"].forEach((t, i) => {
    box(slide, t, cx - bw / 2, TOP + i * step, bw, bh, i >= 2);
    arrowDown(slide, cx, TOP + i * step + bh + 0.04, step - bh - 0.08);
  });
  const y = TOP + 4 * step;
  box(slide, "Actions", cx - bw / 2, y, bw / 2 - 0.1, bh);
  box(slide, "Metrics", cx + 0.1, y, bw / 2 - 0.1, bh);
  caption(slide, "The Priorities tab", cx + bw / 2 + 0.25, TOP + 2 * step, 2.2, bh);
  caption(slide, "The Improvement tab", cx + bw / 2 + 0.25, TOP + 3 * step, 2.2, bh);
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
}

// the same priority at several levels
function levelsSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Content", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  bodyText(slide, s);
  const x = 7.4;
  const bw = 3.6;
  const bh = 0.8;
  const step = 1.3;
  ["Company", "Site", "Department", "Area"].forEach((t, i) => {
    const y = TOP + i * step;
    caption(slide, t, 5.9, y, 1.4, bh, "right");
    box(slide, "Priority", x, y, bw, bh, i === 0);
    if (i < 3) {
      arrowDown(slide, x + bw / 2, y + bh + 0.05, step - bh - 0.1);
      caption(slide, i === 0 ? "held as written" : i === 1 ? "or its own version" : "work below counts above", x + bw / 2 + 0.2, y + bh + 0.08, 2.6, step - bh - 0.16);
    }
  });
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
}

// on track, support needed, off track
function statusSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  const tone = [C.accent2, C.accent3, C.accent4];
  const w = 5.0;
  const h = 1.05;
  s.items.slice(0, 3).forEach((t, i) => {
    const y = TOP + i * (h + 0.18);
    const [name, ...rest] = t.split(": ");
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y, w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 } });
    slide.addShape(pres.shapes.OVAL, { x: M + 0.22, y: y + (h - 0.36) / 2, w: 0.36, h: 0.36, fill: { color: tone[i] }, line: { color: tone[i], width: 0.5 }, objectName: `${name} colour` });
    slide.addText(
      [
        { text: name, options: { bold: true, fontSize: 18, breakLine: true } },
        { text: cap(rest.join(": ")), options: { fontSize: 14 } },
      ],
      { x: M + 0.8, y, w: w - 1.0, h, color: C.text1, valign: "middle", margin: 0, isTextBox: true }
    );
  });
  slide.addText(s.items.slice(3).join(" "), { x: M, y: TOP + 3 * (h + 0.18) + 0.05, w, h: 1.2, fontSize: 16, color: C.text1, valign: "top", margin: 0, isTextBox: true });
  shots(slide, s);
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
}

// four boxes joined by arrows, a small shot under each
function exampleSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  const names = ["The company priority", "The site, holding it as written", "The department's initiative", "One action"];
  const what = ["The company's tile", "The site's tile", "The initiative's row", "The action's row"];
  const gap = 0.45;
  const w = (W - 2 * M - 3 * gap) / 4;
  names.forEach((t, i) => {
    const x = M + i * (w + gap);
    box(slide, t, x, TOP, w, 0.95, i === 0, 15);
    if (i < 3) arrowRight(slide, x + w + 0.06, TOP + 0.475, gap - 0.12);
    shotBox(slide, x, TOP + 1.25, w, 3.75, what[i], `Screenshot ${i + 1} of 4`);
  });
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
}

function tableSlide(sess, s, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle });
  slide.addText(s.title, { placeholder: "title" });
  // shown to the room: large, with room in each row
  table(slide, s.table, [3.1, 4.5, 4.533], TOP, 20, 0.95);
  foot(slide, `Session ${sess.n} · slide ${s.ref}`);
  slide.addNotes(noteText(s));
}

function briefSlide(sess, sectionTitle) {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle });
  slide.hidden = !SHOW_HIDDEN;
  slide.addText(`Session ${sess.n}: presenter's brief`, { placeholder: "title" });
  const pairs = [
    ["For", sess.who],
    ["Length", sess.length],
    ["Outcome", sess.outcome],
    ["Run it as", sess.run],
    ["Before the session", sess.before],
  ].filter((p) => p[1] !== "");
  const gap = 0.16;
  const h = Math.min(1.0, (BODY_H - gap * (pairs.length - 1)) / pairs.length);
  pairs.forEach(([k, v], i) => {
    const y = TOP + i * (h + gap);
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y, w: W - 2 * M, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 } });
    slide.addText(k, { x: M + 0.3, y, w: 2.4, h, fontSize: 16, bold: true, color: C.accent1, valign: "middle", margin: 0, isTextBox: true });
    slide.addText(cap(v), { x: M + 2.8, y, w: W - 2 * M - 3.1, h, fontSize: v.length > 170 ? 14 : 16, color: C.text1, valign: "middle", margin: 0, isTextBox: true, fit: "shrink" });
  });
  foot(slide, "Hidden slide: for the presenter, not the audience");
  slide.addNotes(`Presenter's brief for session ${sess.n}. This slide is hidden and does not show when presenting.`);
}

// ---------------------------------------------------------------- build
const START = "Start here";
pres.addSection({ title: START });
{
  const slide = pres.addSlide({ masterName: "LB Title", sectionTitle: START });
  slide.addText("Priorities and Improvement", { placeholder: "title" });
  slide.addText(
    [
      { text: "Training pack, in four sessions", options: { breakLine: true, paraSpaceAfter: 14 } },
      { text: "DRAFT: screenshots still to be captured", options: { fontSize: 14 } },
    ],
    { placeholder: "body" }
  );
  const x = 7.3;
  const w = W - x - 0.7;
  sessions.forEach((sess, i) => {
    const y = 1.0 + i * 1.42;
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 1.22, rectRadius: 0.08, fill: { color: C.background1 }, line: { color: C.background1, width: 0.5 } });
    slide.addText(String(sess.n), { shape: pres.shapes.OVAL, x: x + 0.25, y: y + 0.36, w: 0.5, h: 0.5, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0.5 }, color: C.background1, bold: true, fontSize: 16, align: "center", valign: "middle", margin: 0 });
    slide.addText(
      [
        { text: sess.title, options: { bold: true, fontSize: 16, breakLine: true } },
        { text: `${cap(sess.who.replace(/\.$/, ""))} · ${sess.length.replace(/\.$/, "")}`, options: { fontSize: 12, color: C.accent5 } },
      ],
      { x: x + 0.95, y, w: w - 1.15, h: 1.22, color: C.text1, valign: "middle", margin: 0, isTextBox: true }
    );
  });
  slide.addNotes("Cover slide for the whole pack. Each session has its own title slide, so the sessions can be split into four files.");
}
{
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle: START });
  slide.hidden = !SHOW_HIDDEN;
  slide.addText("How to use this draft", { placeholder: "title" });
  rows(
    slide,
    [
      "A dashed rectangle is where a screenshot goes. What to capture is written inside it. Paste the picture over it, then delete the rectangle.",
      "The notes pane of every slide holds what the presenter says, and the capture instruction again.",
      "Button and label names were taken from the app at v0.107.0. Check each against the screen as you capture it.",
      "Slides marked as hidden are for whoever builds or presents the pack. They do not show when presenting.",
      "The number at the foot of a slide matches the session plan, so the two can be read side by side.",
    ],
    { x: M, y: TOP, w: W - 2 * M, h: BODY_H, numbered: true }
  );
  foot(slide, "Hidden slide: for whoever builds the pack");
  slide.addNotes("Built from docs/training/priorities-improvement-session-plans.md by build-training-deck.cjs. Change the words in the plan and build again, or edit the slides directly once the screenshots are in.");
}

for (const sess of sessions) {
  const sectionTitle = `Session ${sess.n}: ${sess.title}`;
  pres.addSection({ title: sectionTitle });
  briefSlide(sess, sectionTitle);
  const byRef = Object.fromEntries(sess.slides.map((s) => [s.ref, s]));
  for (const s of sess.slides) {
    const isExercise = /^(exercise|your turn|group exercise|break, then exercise)/i.test(s.title);
    if (/\.1$/.test(s.ref) && s.title === "Title") titleSlide(sess, s, sectionTitle);
    else if (s.ref === "1.3") chainSlide(sess, s, sectionTitle);
    else if (s.ref === "1.4") levelsSlide(sess, s, sectionTitle);
    else if (s.ref === "1.8") statusSlide(sess, s, sectionTitle);
    else if (s.ref === "4.2") exampleSlide(sess, s, sectionTitle);
    else if (s.table.length > 0) tableSlide(sess, s, sectionTitle);
    else if (isExercise) exerciseSlide(sess, s, sectionTitle);
    else if (s.ref === "1.19") listSlide(sess, s, sectionTitle, [...(byRef["1.2"] ? byRef["1.2"].items : []), "Where to get help: [add the name and the link]"], false);
    else if (s.ref === "4.12") shotSlide(sess, { ...s, items: ["Where the guides are: [add the link]", "Who to ask: [add the name]", "How to report an issue from inside the app"], numbered: false }, sectionTitle, "");
    else if (hasShot(s)) shotSlide(sess, s, sectionTitle);
    else listSlide(sess, s, sectionTitle, s.items, s.numbered, s.lead);
  }
}

const APPX = "Appendix: for whoever builds the pack";
pres.addSection({ title: APPX });
const appendix = (title, fill) => {
  const slide = pres.addSlide({ masterName: "LB Title only", sectionTitle: APPX });
  slide.hidden = !SHOW_HIDDEN;
  slide.addText(title, { placeholder: "title" });
  fill(slide);
  foot(slide, "Hidden slide: for whoever builds the pack");
  slide.addNotes("Appendix, from the session plan. Hidden: it does not show when presenting.");
};
const half = Math.ceil((practice.length - 1) / 2);
appendix("Practice data to set up first (1 of 2)", (sl) => table(sl, [practice[0], ...practice.slice(1, 1 + half)], [6.3, 5.833], TOP, 14));
appendix("Practice data to set up first (2 of 2)", (sl) => table(sl, [practice[0], ...practice.slice(1 + half)], [6.3, 5.833], TOP, 14));
appendix("Screenshot conventions", (sl) => rows(sl, conventions, { x: M, y: TOP, w: W - 2 * M, h: BODY_H, numbered: false }));
appendix("Shots that need a second account or a particular state", (sl) => table(sl, special, [2.2, 9.933], TOP, 14));
appendix("What this pack leaves out", (sl) => table(sl, leftOut, [4.6, 7.533], TOP, 14));

(async () => {
  await pres.writeFile({ fileName: OUT });
  const themer = process.argv[2];
  if (themer) {
    const { applyTheme } = require(path.resolve(themer));
    await applyTheme(OUT, THEME);
  }
  const shots = sessions.reduce((n, sess) => n + sess.slides.filter(hasShot).length, 0);
  console.log(`built ${path.basename(OUT)}: ${sessions.map((x) => `session ${x.n} ${x.slides.length}`).join(", ")}; ${shots} slides with a screenshot rectangle${themer ? "" : " (no theme applied)"}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

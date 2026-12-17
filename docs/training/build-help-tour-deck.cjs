// Builds the SELF-GUIDED TOUR: a short slide pack that sends a person
// round Priorities and Improvement using the app's own Help (the
// numbered callouts on the live screen, released in v0.108.0).
//
//   →  LeanBoard-Help-self-guided-tour-DRAFT.pptx
//
// One slide for each place Help opens, each with: how to get there, how
// to open Help there, a short list of things to try, and a dashed
// RECTANGLE where a screenshot is pasted (what to capture is written
// inside it, and again in the notes). Two slides at the start say how
// Help is opened and when it is there; three more say how the pieces
// fit and the two basic workflows (cascading a priority, linking an
// initiative); one at the end is a tick-off.
//
// The pages and the lines they name are the app's own: docs/help/*.md.
// When a callout's title changes there, change it in PAGES below.
// Every activity only LOOKS: none saves anything, so the tour is safe
// to take in production.
//
// pptxgenjs is NOT a dependency of this repo. Install it somewhere else
// and point Node at it:
//
//   mkdir /tmp/deck && cd /tmp/deck && npm init -y && npm install pptxgenjs
//   NODE_PATH=/tmp/deck/node_modules node docs/training/build-help-tour-deck.cjs [apply_theme.js]
//
// The optional argument is a theme-applier module exporting
// `applyTheme(file, theme)`; without it the deck still opens, on
// Office's stock colours.

const path = require("path");
const pptxgen = require("pptxgenjs");

const OUT = process.env.DECK_OUT || path.join(__dirname, "LeanBoard-Help-self-guided-tour-DRAFT.pptx");

// ---------------------------------------------------------------- the tour
/** One slide a page. `go`: how to get there. `open`: how Help is opened
 *  there. `who`: who has it. `tries`: what to try, in order. `shot`: what
 *  the screenshot should show. `notes`: for whoever runs or checks the tour. */
const PAGES = [
  {
    section: "Priorities",
    title: "The Priorities matrix",
    go: "Open the Priorities tab.",
    open: "Press Help in the top bar.",
    who: "Everyone",
    tries: [
      "Press Help. Read the list from 1 down, and find each number on the screen.",
      "Point at “The coloured edge” in the list. One tile is ringed. Now find a tile with an edge of another colour.",
      "Read “The three circles”. Close help, then point at a tile's circles to read why.",
      "Turn the Objectives switch off and press Help again. Which line has gone?",
      "With help open, press a tile. Nothing opens: the screen is held still while help is on.",
    ],
    shot: "The Priorities matrix with Help open: the list at the side, the numbered markers, and one tile ringed.",
    notes:
      "This is the first page of the tour, so let it take the longest. The point of activity 4 is that help only marks what is on the screen: with Objectives off there are no charts, so “The charts” leaves the list and the numbers close up. A person who manages the organisation sees more lines than a reader does (＋ Priority, Health check, a tile's ⋮).",
  },
  {
    section: "Priorities",
    title: "A priority",
    go: "Press any tile on the matrix.",
    open: "Press the ? beside the ✕, at the top right of the popup.",
    who: "Everyone",
    tries: [
      "Press ? on the Initiatives tab. The first lines describe the header. They are the same on every tab.",
      "Find “An initiative”. One row carries its markers. Point at “The star”.",
      "Press Escape. Help closes and the priority stays open.",
      "Open the Actions tab and press ?. Switch the card to Kanban and press ? again.",
      "Open Details and press ?. Read what “Planned end” does.",
      "Open Cascade and press ?. Read “Its answer”.",
    ],
    shot: "A priority's popup on the Initiatives tab with help open: the dark ? beside ✕, the list, and one initiative row ringed.",
    notes:
      "The popup covers the top bar, which is why it has a ? of its own. Help follows the tab in front: the header's lines come first on every tab, then that tab's. Commentary and Charter only show for a priority that has a primary initiative. On the Actions tab the lines change with the view (List, Kanban, Gantt).",
  },
  {
    section: "Priorities",
    title: "Adding a priority",
    go: "Press ＋ Priority on the matrix.",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who manage an organisation",
    tries: [
      "Press ＋ Priority, then ?. Read “Two ways to add”.",
      "Below the company level, read “A priority from above” and the two buttons under the list.",
      "Close help. Switch to “New priority” and press ? again. Read “What is filled in”.",
      "Press Escape, then Cancel. Nothing is saved.",
    ],
    shot: "The Add priority popup with help open, showing the ? at the end of its title and the switch between “Pull from above” and “New priority”.",
    notes:
      "＋ Priority shows only for people who manage the organisation on screen, so readers skip this page. At the company level the popup opens straight on the form; below it, it opens on the list of priorities to pull from above, and the switch at the top goes between the two. Hold and Decline open a small prompt that asks why: those prompts have no ?, because the prompt's own sentence is its help.",
  },
  {
    section: "Priorities",
    title: "The executive summary",
    go: "Press ▶ Executive summary on the matrix.",
    open: "Press the ? beside ✕ Exit summary. The summary fills the window, so it has its own.",
    who: "Everyone",
    tries: [
      "Press ?. Read “The pages” and “PREV and NEXT”.",
      "Point at “Initiatives” and read what the three circles count.",
      "Close help. Open one priority with the round arrow at its right, and press ? again.",
      "Go to the last page and press ?. Read “The last page”.",
      "Close help and press ✕ Exit summary.",
    ],
    shot: "The executive summary with help open: the ? between “Expand all” and “✕ Exit summary”, the list, and one priority's card ringed.",
    notes:
      "Help in the top bar cannot be seen here: the summary lies over it. In activity 3 the initiative's row carries the same lines, in the same words, as on a priority's Initiatives tab. That is deliberate: the row is one thing, explained once.",
  },
  {
    section: "Improvement",
    title: "The Improvement list",
    go: "Open the Improvement tab.",
    open: "Press Help in the top bar.",
    who: "Everyone",
    tries: [
      "Press Help. Read “Its status” and “The reasons”.",
      "Point at “Your role”. Find an initiative where you have one.",
      "Close help. Switch to Tiles and press Help. Read “Its first metric”.",
      "Switch to Gantt and press Help. Read “An action's bar” and “Today”.",
      "Read the “Filters” line. Close help and open Filters to see what it described.",
    ],
    shot: "The Improvement list in its List view with Help open: the list at the side and one initiative's row ringed.",
    notes:
      "The Filters panel closes as soon as anything else is pressed, so it cannot be open while help is on. Its line sits on the Filters button instead. The same is true of every ⋮ menu in the app.",
  },
  {
    section: "Improvement",
    title: "A new initiative",
    go: "Press ＋ Initiative on the Improvement tab.",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who start initiatives",
    tries: [
      "Press ＋ Initiative, then ?. Read “A template”.",
      "Close help. Choose a template and press ? again. The lines now run down the form.",
      "Read “Linked priorities” and “Roles”.",
      "Read “The rules”.",
      "Press Escape, then Cancel. Nothing is saved.",
    ],
    shot: "The New initiative popup on its form step with help open, showing the ? at the end of its title.",
    notes:
      "The popup has two steps and one ?. On the first step help marks a template; on the second it marks the form. Each field's line is headed by the field's own label, read off the screen. “The template's fields” is one line, because those fields are whatever the chosen template defines.",
  },
  {
    section: "Improvement",
    title: "An initiative's details",
    go: "Open an initiative's ⋮ and choose Edit details…",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who may edit the initiative",
    tries: [
      "Press ?. The lines are the same as for a new initiative: it is one form.",
      "Read “Other organisations”.",
      "Find a metric's row. Read “Its star” and “Its plan and limits”.",
      "Read “Edit…” to see what it changes.",
      "Press Escape, then Cancel. Nothing is saved.",
    ],
    shot: "Edit details with help open, scrolled so that a metric's row and its markers are in view.",
    notes:
      "Edit details is also reached from the ⋮ on an initiative's board. If the initiative has no metric yet, only the buttons that add one have lines. The wheel still scrolls the form while help is on, and pressing a line in the list brings its field into view.",
  },
  {
    section: "Improvement",
    title: "A metric",
    go: "In Edit details, press the button that adds a metric of the initiative's own.",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who may edit the initiative",
    tries: [
      "Press ?. Read “Plan (target)” and “The limits”.",
      "Read “Tracking” and “Cadence”.",
      "Close help. Change Tracking to a choice from a list and press ? again. “Options” has joined the list.",
      "Press Escape. Then press Cancel here, and Cancel again in Edit details. Nothing is saved.",
    ],
    shot: "The metric popup, open over Edit details, with help open and the lines for Plan and the limits in view.",
    notes:
      "This popup opens over another popup, and Escape closes help without closing either. A metric off its plan is one of the things that turns an initiative off track, so the plan and the limits are worth the time. The same editor sits under a priority's own measures, on its Objectives tab.",
  },
  {
    section: "Improvement",
    title: "An initiative's board",
    go: "Press an initiative in the Improvement list.",
    open: "Press Help in the top bar.",
    who: "Everyone",
    tries: [
      "Press Help. Read “The status band” and “Stage and gate”.",
      "Read “Current stage, or all”. Close help and try it.",
      "Press Help again and read “A card”. A card shows a picture of its content, so help does not go inside it.",
      "Close help. Open the side pane with the handle at the right edge, and press Help. Read “The stages”.",
    ],
    shot: "An initiative's board with Help open: the status band, the cards, and the list at the side.",
    notes:
      "Help is live on an initiative's board and grey on a meeting board: meeting boards have no help yet. With the side pane open the list moves to the other side of the window, so the pane's own markers stay in view.",
  },
];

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
    accent2: "2E8540",
    accent3: "B7791F",
    accent4: "A4262C",
    accent5: "6B6F7B", // muted
    accent6: "0E7490",
    hlink: "1F4096",
    folHlink: "6B6F7B",
  },
};
const HAIR = "D5DAE5"; // table rules: hex only

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "LeanBoard: a self-guided tour with Help (draft)";
pres.author = "LeanBoard";
const C = pres.SchemeColor;
const W = 13.333;
const M = 0.6; // side margin
const FOOT = "LeanBoard help tour · draft";

pres.defineSlideMaster({
  title: "LB Title",
  background: { color: C.text2 },
  objects: [
    { text: { text: "LeanBoard training", options: { x: 0.7, y: 0.5, w: 5, h: 0.35, fontSize: 12, color: C.background2, margin: 0 } } },
    { placeholder: { options: { name: "title", type: "title", x: 0.7, y: 1.9, w: 7.4, h: 2.1, fontSize: 40, bold: true, color: C.background1, align: "left", valign: "bottom", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.7, y: 4.2, w: 7.4, h: 1.9, fontSize: 20, color: C.background2, valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "LB Title only",
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.35, w: W - 2 * M, h: 0.85, fontSize: 32, bold: true, color: C.text1, align: "left", valign: "middle", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: M, y: 6.98, w: 6, h: 0.3, fontSize: 10, color: C.accent5, margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.6, y: 6.98, w: 0.6, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
});

// ---- pieces ------------------------------------------------------------------
/** THE SCREENSHOT RECTANGLE: where the picture is pasted, with what to
 *  capture written inside it. Paste over it, then delete it. */
function shotBox(slide, x, y, w, h, instruction) {
  slide.addText(
    [
      { text: "Screenshot goes here", options: { bold: true, fontSize: 14, color: C.accent1, breakLine: true } },
      { text: instruction, options: { fontSize: 15, color: C.text1 } },
    ],
    { shape: pres.shapes.RECTANGLE, x, y, w, h, fill: { color: C.background2 }, line: { color: C.accent1, width: 1.25, dashType: "dash" }, align: "left", valign: "middle", margin: 16, paraSpaceAfter: 6, objectName: "Screenshot goes here" }
  );
}

/** A numbered list as rows: a number in a circle and the words, each on a tint. */
function tries(slide, items, o) {
  const n = items.length;
  const gap = 0.12;
  const h = Math.min(0.95, (o.h - gap * (n - 1)) / n);
  const size = n >= 6 ? 14 : 15;
  items.forEach((t, i) => {
    const y = o.y + i * (h + gap);
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: o.x, y, w: o.w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 }, objectName: `Activity ${i + 1}` });
    slide.addText(String(i + 1), { shape: pres.shapes.OVAL, x: o.x + 0.16, y: y + (h - 0.4) / 2, w: 0.4, h: 0.4, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0.5 }, fontSize: 13, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, objectName: `Number ${i + 1}` });
    slide.addText(t, { x: o.x + 0.72, y, w: o.w - 0.86, h, fontSize: size, color: C.text1, valign: "middle", margin: 0, isTextBox: true, fit: "shrink", objectName: `Activity ${i + 1} words` });
  });
}

/** A card: a heading in the app's blue, and words under it. */
function card(slide, head, words, x, y, w, h) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 }, objectName: `Card: ${head}` });
  slide.addText(head, { x: x + 0.25, y: y + 0.18, w: w - 0.5, h: 0.42, fontSize: 18, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: `${head} (heading)` });
  slide.addText(words, { x: x + 0.25, y: y + 0.66, w: w - 0.5, h: h - 0.84, fontSize: 15, color: C.text1, margin: 0, valign: "top", isTextBox: true, fit: "shrink", paraSpaceAfter: 6, objectName: `${head} (words)` });
}

/** "Get there / Open help / Who" across the top of a page's slide. */
function wayIn(slide, p, y) {
  const cols = [
    ["Get there", p.go, 4.0],
    ["Open help", p.open, 4.9],
    ["Who has it", p.who, W - 2 * M - 4.0 - 4.9 - 0.3],
  ];
  let x = M;
  for (const [label, words, w] of cols) {
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.95, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 }, objectName: `${label} (box)` });
    slide.addText(
      [
        { text: label, options: { bold: true, fontSize: 12, color: C.accent1, breakLine: true } },
        { text: words, options: { fontSize: 14, color: C.text1 } },
      ],
      { x: x + 0.18, y, w: w - 0.36, h: 0.95, margin: 0, valign: "middle", isTextBox: true, fit: "shrink", objectName: label }
    );
    x += w + 0.15;
  }
}

/** A step of a workflow: a number, a heading and a sentence or two. */
function step(slide, n, head, words, x, y, w, h) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 }, objectName: `Step ${n}` });
  slide.addText(String(n), { shape: pres.shapes.OVAL, x: x + 0.2, y: y + 0.2, w: 0.42, h: 0.42, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0.5 }, fontSize: 14, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, objectName: `Step ${n} number` });
  slide.addText(head, { x: x + 0.74, y: y + 0.2, w: w - 0.9, h: 0.42, fontSize: 16, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, fit: "shrink", objectName: `Step ${n} heading` });
  slide.addText(words, { x: x + 0.2, y: y + 0.76, w: w - 0.4, h: h - 0.92, fontSize: 15, color: C.text1, margin: 0, valign: "top", isTextBox: true, fit: "shrink", paraSpaceAfter: 5, objectName: `Step ${n} words` });
}
/** Steps left to right, an arrow from each to the next. */
function flow(slide, steps, y, h) {
  const gap = 0.36;
  const w = (W - 2 * M - gap * (steps.length - 1)) / steps.length;
  steps.forEach(([head, words], i) => {
    const x = M + i * (w + gap);
    step(slide, i + 1, head, words, x, y, w, h);
    if (i < steps.length - 1) slide.addShape(pres.shapes.LINE, { x: x + w + 0.05, y: y + h / 2, w: gap - 0.1, h: 0, line: { color: C.accent5, width: 1.75, endArrowType: "triangle" }, objectName: `Arrow ${i + 1}` });
  });
}
/** A level of the tree: its name and what it is. */
function level(slide, name, words, x, y, w, h, on = false) {
  slide.addText(
    [
      { text: name, options: { bold: true, fontSize: 16, color: on ? C.background1 : C.accent1, breakLine: true } },
      { text: words, options: { fontSize: 13, color: on ? C.background1 : C.text1 } },
    ],
    { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x, y, w, h, fill: { color: on ? C.accent1 : C.background2 }, line: { color: on ? C.accent1 : C.background2, width: 0.5 }, margin: [4, 14, 4, 14], valign: "middle", fit: "shrink", objectName: name }
  );
}

// ---- 1. the title ----------------------------------------------------------------
pres.addSection({ title: "Start here" });
{
  const s = pres.addSlide({ masterName: "LB Title", sectionTitle: "Start here" });
  s.addText("Find your way round with Help", { placeholder: "title" });
  s.addText("A self-guided tour of Priorities and Improvement. Take it at your own pace, in the app.", { placeholder: "body" });
  s.addText(
    [
      { text: "Screenshot goes here", options: { bold: true, fontSize: 14, color: C.background1, breakLine: true } },
      { text: "Any screen with Help open, cropped to the list and a few numbered markers.", options: { fontSize: 14, color: C.background2 } },
    ],
    { shape: pres.shapes.RECTANGLE, x: 8.6, y: 1.5, w: 4.1, h: 4.5, fill: { color: C.text2 }, line: { color: C.background2, width: 1.25, dashType: "dash" }, align: "left", valign: "middle", margin: 16, objectName: "Screenshot goes here" }
  );
  s.addNotes(
    "A self-guided tour. Each slide after the two at the start is one place in the app where Help opens. A person goes there, opens Help, and tries the short list of activities. None of the activities saves anything, so the tour can be taken in the live app.\n\nHelp was released in v0.108.0. It covers Priorities and Improvement on a computer or a tablet.\n\nSCREENSHOT TO CAPTURE: any screen with Help open, cropped to the list and a few numbered markers."
  );
}

// ---- 2. how it is opened, and when ---------------------------------------------------
{
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: "Start here" });
  s.addText("How you open Help, and when it is there", { placeholder: "title" });
  const y = 1.4;
  const w = (W - 2 * M - 0.3) / 3;
  card(s, "On a screen", "Press Help in the top bar. It sits to the left of Add action.\nHelp is live when the screen has help. It is grey when the screen has none yet.", M, y, w, 2.45);
  card(s, "In a popup", "A popup covers the top bar, so it carries a ? of its own.\nLook beside its ✕, or at the right end of its title.", M + w + 0.15, y, w, 2.45);
  card(s, "By keyboard", "Press the ? key, which is Shift and /.\nIt opens help for whatever is in front. It does nothing while you type in a box.", M + 2 * (w + 0.15), y, w, 2.45);
  // when it is there, and when it is not
  s.addText(
    [
      { text: "Where you will find it", options: { bold: true, fontSize: 16, color: C.accent1, breakLine: true, paraSpaceAfter: 6 } },
      { text: "Priorities and Improvement, on a computer or a tablet.", options: { fontSize: 15, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "It is always there to open. It never opens by itself.", options: { fontSize: 15, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 10 } },
      { text: "Where it is not, yet", options: { bold: true, fontSize: 16, color: C.accent1, breakLine: true, paraSpaceAfter: 6 } },
      { text: "A phone, a meeting board, and the other tabs.", options: { fontSize: 15, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "A small prompt that asks one question. Its own sentence is its help.", options: { fontSize: 15, color: C.text1, bullet: true } },
    ],
    { x: M, y: 4.1, w: 6.2, h: 2.7, margin: 0, valign: "top", isTextBox: true, fit: "shrink", objectName: "Where you will find it" }
  );
  shotBox(s, 7.1, 4.1, W - M - 7.1, 2.7, "The app's top bar, cropped to show Help to the left of Add action.");
  s.addNotes(
    "This is the one slide to read before starting. Three ways in: Help in the top bar for a screen, a ? in the header of anything that covers the top bar, and the ? key for both.\n\nHelp is grey, not missing, on a screen that has no help yet, so the top bar does not shift about as you move between tabs.\n\nAnything that fills the window covers the top bar and so has a ? of its own: a priority's popup, the executive summary, and the popups for adding a priority, a new initiative, Edit details and a metric.\n\nSCREENSHOT TO CAPTURE: the app's top bar, cropped to show Help to the left of Add action."
  );
}

// ---- 3. what you see, and how to close it ---------------------------------------------
{
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: "Start here" });
  s.addText("What you see, and how you close it", { placeholder: "title" });
  tries(
    s,
    [
      "The screen fades a little and is held still. Nothing you press under it changes anything.",
      "A number sits on each thing on the screen. A list at the side says what each one is.",
      "Point at a number, a thing or a line. All three light up, and a ring shows how far the thing reaches.",
      "Help marks only what is on your screen, so two people may see different lists.",
      "Close it with Escape, with Help or ? again, or with the ✕ at the top of the list.",
    ],
    { x: M, y: 1.4, w: 5.9, h: 4.3 }
  );
  s.addText(
    [
      { text: "On each page of this tour", options: { bold: true, fontSize: 14, color: C.accent1, breakLine: true } },
      { text: "Go there. Open help. Try the activities. None of them saves anything.", options: { fontSize: 14, color: C.text1 } },
    ],
    { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.08, x: M, y: 5.85, w: 5.9, h: 0.95, fill: { color: C.background2 }, line: { color: C.accent1, width: 1 }, margin: 12, valign: "middle", objectName: "On each page of this tour" }
  );
  shotBox(s, 6.8, 1.4, W - M - 6.8, 5.4, "The Priorities matrix with Help open and one line of the list pointed at, so its marker is larger and its thing is ringed.");
  s.addNotes(
    "What help looks like once it is open, wherever it is opened.\n\nThe markers, the ring and the lit line are dark or grey on purpose, never green, amber or red: those colours mean status on these screens.\n\nIn a narrow window, and on a tablet held upright, there is no room for the list. The markers still show, and pressing one opens a small bubble with its words. A “Close help” button sits at the foot.\n\nThe wheel still scrolls the page while help is on, and pressing a line in the list brings its thing into view.\n\nSCREENSHOT TO CAPTURE: the Priorities matrix with Help open and one line of the list pointed at, so its marker is larger and its thing is ringed."
  );
}

// ---- 4. how the pieces fit ------------------------------------------------------------
pres.addSection({ title: "How it fits together" });
{
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: "How it fits together" });
  s.addText("How the pieces fit", { placeholder: "title" });
  const x = M + 0.55;
  const w = 5.55;
  const h = 0.84;
  const gap = 0.235;
  const levels = [
    ["Pillar", "A lasting theme of the strategy. Each has one header on the matrix."],
    ["Sub-pillar", "A part of a pillar. Each is one column of the matrix."],
    ["Priority", "What an organisation must achieve this year. Each is one tile."],
    ["Initiative", "A piece of work that delivers a priority. It has a board of its own."],
    ["Actions, metrics and updates", "What people do, measure and report on an initiative."],
  ];
  levels.forEach(([name, words], i) => {
    const y = 1.4 + i * (h + gap);
    level(s, name, words, x, y, w, h, i === 2);
    if (i < levels.length - 1) s.addShape(pres.shapes.LINE, { x: x + w / 2, y: y + h + 0.03, w: 0, h: gap - 0.06, line: { color: C.accent5, width: 1.75, endArrowType: "triangle" }, objectName: `Down ${i + 1}` });
  });
  // status travels the other way
  s.addShape(pres.shapes.LINE, { x: M + 0.2, y: 1.4 + 2 * (h + gap) + 0.1, w: 0, h: 2 * (h + gap) + h - 0.2, flipV: true, line: { color: C.accent1, width: 2.25, endArrowType: "triangle" }, objectName: "Status rolls up (arrow)" });
  card(
    s,
    "Status rolls up",
    "Nobody sets a status by hand.\nAn initiative goes off track on a late action, a metric off its plan, or no recent update. It shows support needed when someone asks for help.\nA priority takes the worst of the initiatives under it.",
    7.0,
    1.4,
    W - M - 7.0,
    2.65
  );
  shotBox(s, 7.0, 4.25, W - M - 7.0, 2.55, "The Priorities matrix, cropped to one pillar with its sub-pillars and a few tiles of different colours.");
  s.addNotes(
    "Read this before the tour: the screens make sense once the levels do.\n\nA priority belongs to one organisation and one year, and sits under a sub-pillar. An initiative can serve more than one priority, but one of them is its primary. The three circles on a tile count the priority's initiatives: on track, needing support, off track.\n\nBecause status is worked out from the work underneath, a tile can change colour with nobody touching the priority.\n\nSCREENSHOT TO CAPTURE: the Priorities matrix, cropped to one pillar with its sub-pillars and a few tiles of different colours."
  );
}

// ---- 5. cascading a priority ---------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: "How it fits together" });
  s.addText("The basic workflow: cascading a priority", { placeholder: "title" });
  flow(
    s,
    [
      ["Write it", "A manager adds a priority at their organisation, under a sub-pillar, for a year."],
      ["Send it down", "On its Cascade tab they tick the organisations beneath, and press Send."],
      ["Each one answers", "Accept takes it as it is. Customise takes it reworded. Hold and Decline ask for a reason."],
      ["It shows there", "Once taken, it is a tile on that organisation's matrix, still linked to the one above."],
    ],
    1.4,
    2.3
  );
  s.addText(
    [
      { text: "Good to know", options: { bold: true, fontSize: 16, color: C.accent1, breakLine: true, paraSpaceAfter: 6 } },
      { text: "It can also be pulled. An organisation presses ＋ Priority and takes one from above.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "Until it is answered, it waits in the rows at the foot of the matrix.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "The sender sees every answer, and its reason, on the Cascade tab.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "A cascade runs two levels down at most. A site may be set to take priorities only as they are.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 8 } },
      { text: "On the tour: pages 1, 2 and 3.", options: { fontSize: 14, bold: true, color: C.text1 } },
    ],
    { x: M, y: 3.95, w: 6.2, h: 2.85, margin: 0, valign: "top", isTextBox: true, fit: "shrink", objectName: "Good to know" }
  );
  shotBox(s, 7.1, 3.95, W - M - 7.1, 2.85, "A priority's Cascade tab: “Cascaded from” on the left, and the organisations with their ticks and answers on the right.");
  s.addNotes(
    "The one journey that links the levels of the organisation.\n\nA person who may add but not approve PROPOSES: a proposed priority, and a pull they make, wait for the organisation's owner or an admin. Taking a cascade back does not remove anything from the organisation that had it.\n\nCustomise keeps the link to the parent, so the sender still sees it as answered. Only people who manage an organisation see the buttons named here; everyone can read the Cascade tab.\n\nSCREENSHOT TO CAPTURE: a priority's Cascade tab, with “Cascaded from” on the left and the organisations with their ticks and answers on the right."
  );
}

// ---- 6. linking an initiative ----------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: "How it fits together" });
  s.addText("The basic workflow: linking an initiative", { placeholder: "title" });
  flow(
    s,
    [
      ["Start it", "Press Add initiative on a priority, or ＋ Initiative on the Improvement tab. Pick a template."],
      ["Link it", "The form lists its linked priorities. It may serve several, and one of them is its primary."],
      ["Star it", "On the priority's Initiatives tab, the star makes one initiative the primary. Its charter and updates lead the priority."],
      ["Run it", "Its actions, metrics and updates set its status. The priority's tile follows."],
    ],
    1.4,
    2.3
  );
  s.addText(
    [
      { text: "Good to know", options: { bold: true, fontSize: 16, color: C.accent1, breakLine: true, paraSpaceAfter: 6 } },
      { text: "Started from a priority, the initiative comes already linked to it.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "An initiative links to a priority at an organisation you manage, or one it has taken on.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "A star on a metric makes it a key metric, which shows on the initiative's row.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 4 } },
      { text: "A priority shows four measures at most on its tile, chosen on its Objectives tab.", options: { fontSize: 14, color: C.text1, bullet: true, breakLine: true, paraSpaceAfter: 8 } },
      { text: "On the tour: pages 2, 5, 6 and 9.", options: { fontSize: 14, bold: true, color: C.text1 } },
    ],
    { x: M, y: 3.95, w: 6.2, h: 2.85, margin: 0, valign: "top", isTextBox: true, fit: "shrink", objectName: "Good to know" }
  );
  shotBox(s, 7.1, 3.95, W - M - 7.1, 2.85, "A priority's Initiatives tab with two or more initiatives, one of them starred as the primary.");
  s.addNotes(
    "How work is tied to a priority, and why a tile's colour and charts change.\n\nThere are two different primaries, and they are easy to confuse. An INITIATIVE has a primary priority, set in its form. A PRIORITY has a primary initiative, set by the star on its Initiatives tab. A priority with a primary initiative gains two tabs, Commentary and Charter, which show that initiative's.\n\nA star on an initiative's metric does not put it on the priority's tile by itself: the priority's own list of measures decides what the tile shows, and the app offers the starred metric for that list.\n\nSCREENSHOT TO CAPTURE: a priority's Initiatives tab with two or more initiatives, one of them starred as the primary."
  );
}

// ---- 7 to 15. one slide a page ----------------------------------------------------------
let section = "";
PAGES.forEach((p, i) => {
  if (p.section !== section) {
    section = p.section;
    pres.addSection({ title: section });
  }
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: section });
  s.addText(`${i + 1}. ${p.title}`, { placeholder: "title" });
  wayIn(s, p, 1.3);
  s.addText("Try these", { x: M, y: 2.4, w: 5.9, h: 0.35, fontSize: 16, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: "Try these" });
  tries(s, p.tries, { x: M, y: 2.82, w: 5.9, h: 3.98 });
  shotBox(s, 6.8, 2.4, W - M - 6.8, 4.4, p.shot);
  s.addNotes(`${p.notes}\n\nGet there: ${p.go}\nOpen help: ${p.open}\nWho has it: ${p.who}\n\nSCREENSHOT TO CAPTURE: ${p.shot}`);
});

// ---- the tick-off ------------------------------------------------------------------------
pres.addSection({ title: "Finish" });
{
  const s = pres.addSlide({ masterName: "LB Title only", sectionTitle: "Finish" });
  s.addText("Your tour, ticked off", { placeholder: "title" });
  const head = ["", "Page", "How you open help", "Who has it", "Done"].map((t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.accent1 }, fontSize: 14, valign: "middle" } }));
  const body = PAGES.map((p, i) => [
    { text: String(i + 1), options: { fontSize: 14, bold: true, color: C.accent1, align: "center", valign: "middle" } },
    { text: p.title, options: { fontSize: 14, bold: true, color: C.text1, valign: "middle" } },
    { text: /top bar/.test(p.open) ? "Help in the top bar" : "The ? in its header", options: { fontSize: 14, color: C.text1, valign: "middle" } },
    { text: p.who, options: { fontSize: 14, color: C.text1, valign: "middle" } },
    { text: "☐", options: { fontSize: 18, color: C.text1, align: "center", valign: "middle" } },
  ]);
  s.addTable([head, ...body], { x: M, y: 1.4, w: W - 2 * M, colW: [0.6, 3.9, 3.2, 3.63, 0.8], rowH: 0.5, border: { type: "solid", color: HAIR, pt: 0.75 }, margin: [4, 8, 4, 8] });
  s.addNotes(
    "A page to print or keep open. Tick each page as it is done. A person who does not manage an organisation or edit initiatives can skip the pages marked for those who do: the buttons that open them are not on their screen.\n\nAfter the tour, Help stays where it was: in the top bar, and in the header of every popup that has it."
  );
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  const themer = process.argv[2];
  if (themer) {
    const { applyTheme } = require(path.resolve(themer));
    await applyTheme(OUT, THEME);
  }
  console.log(`built ${path.basename(OUT)}: ${PAGES.length} pages, ${PAGES.length + 7} slides, ${PAGES.length + 6} screenshot rectangles${themer ? ", theme applied" : ""}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

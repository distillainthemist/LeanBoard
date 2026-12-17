// Builds the SELF-GUIDED TOUR: a short slide pack that sends a person
// round Priorities and Improvement using the app's own Help (the
// numbered callouts on the live screen, released in v0.108.0).
//
//   →  LeanBoard-Help-self-guided-tour-DRAFT.pptx
//
// One slide for each place Help opens, each with: how to get there, how
// to open Help there, a short list of things to DO in the app — each
// with the Help line that explains it, for when a person is stuck —
// and a dashed RECTANGLE where a screenshot is pasted (what to capture
// is written inside it, and again in the notes). The tasks are about
// using the app; Help is the guide, not the subject (Ben, 2026-12-17:
// the first draft's tasks "interrogated help"). Two slides at the start say how
// Help is opened and when it is there; three more say how the pieces
// fit and the two basic workflows (cascading a priority, linking an
// initiative); one at the end is a tick-off.
//
// The pages and the lines they name are the app's own: docs/help/*.md.
// When a callout's title changes there, change it in PAGES below.
// No task saves anything to a priority or an initiative: the ones that
// fill in a form end with Cancel. So the tour is safe in production.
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
 *  there. `who`: who has it. `tries`: what to DO, in order — each a
 *  pair: the task, and the Help line (or lines) that explains it, ""
 *  for none. `shot`: what the screenshot should show. `notes`: for
 *  whoever runs or checks the tour. */
const PAGES = [
  {
    section: "Priorities",
    title: "The Priorities matrix",
    go: "Open the Priorities tab.",
    open: "Press Help in the top bar.",
    who: "Everyone",
    tries: [
      ["Change the year on screen to next year, then come back to this one.", "The year"],
      ["Show only one pillar. Then show them all again.", "A pillar"],
      ["Find a priority that is off track, and find out why.", "The coloured edge\nThe three circles"],
      ["Turn the short descriptions on, and the charts off.", "Description\nObjectives"],
      ["Go up to the level above yours and look at its priorities. Come back.", "Whose priorities"],
      ["Copy a link to exactly what you are looking at.", "The ⋮ menu"],
    ],
    shot: "The Priorities matrix with one pillar filtered, a mix of tile colours in view, and the Description and Objectives switches visible.",
    notes:
      "Every task here changes only what this person sees: the year, the filter, the two switches and the organisation are remembered for them and touch nobody else's view.\n\nTask 3 is the one that matters. The edge gives the answer at a glance; pointing at the three circles gives the reasons in words. Nobody sets a status by hand.\n\nA person who manages the organisation also has ＋ Priority and a ⋮ on each tile.",
  },
  {
    section: "Priorities",
    title: "A priority",
    go: "Press any tile on the matrix.",
    open: "Press the ? beside the ✕, at the top right of the popup.",
    who: "Everyone",
    tries: [
      ["Open a priority. Find its owner and its primary initiative.", "The facts"],
      ["Find the initiative that is in most trouble, and read why.", "Its status\nThe reasons"],
      ["Open that initiative's board. Then come back to the priority.", "An initiative"],
      ["On the Actions tab, find a late action. Look at the same actions as a Kanban, then a Gantt.", "The views"],
      ["On the Objectives tab, compare one measure with its plan.", "The charts"],
      ["On the Cascade tab, find which organisations have accepted this priority.", "Its answer"],
    ],
    shot: "A priority's popup on the Initiatives tab, with two or more initiatives of different status and the small “i” beside one of them.",
    notes:
      "The popup is where everything about one priority is read and changed. These tasks walk its tabs in the order a reader needs them: what is being done, how it is going, then where it came from and went.\n\nCommentary and Charter only show for a priority that has a primary initiative. Coming back from an initiative's board with the app's Back reopens the priority.\n\nThe popup covers the top bar, which is why its help is a ? of its own.",
  },
  {
    section: "Priorities",
    title: "Adding a priority",
    go: "Press ＋ Priority on the matrix.",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who manage an organisation",
    tries: [
      ["Press ＋ Priority and look at what your organisation could take from above.", "A priority from above"],
      ["Choose one. See which buttons become live. Do not press them.", "Adopt as-is\nCustomise…"],
      ["Switch to New priority. Type a statement and choose a sub-pillar.", "Statement\nSub-pillar"],
      ["Find who would own it, and which years it would run for.", "What is filled in"],
      ["Press Cancel. Nothing is saved.", ""],
    ],
    shot: "The Add priority popup on “New priority”, with a statement typed, a sub-pillar chosen and the line of defaults under them.",
    notes:
      "This is a rehearsal: the person goes as far as the last button and cancels. To do it for real they press Add, and the priority's Details tab opens next.\n\n＋ Priority shows only for people who manage the organisation on screen. At the company level there is nothing above to pull, so the popup opens straight on the form and tasks 1 and 2 do not apply.\n\nSomeone who may add but not approve sees Propose: what they add waits in the Proposed row for the organisation's owner or an admin.",
  },
  {
    section: "Priorities",
    title: "The executive summary",
    go: "Press ▶ Executive summary on the matrix.",
    open: "Press the ? beside ✕ Exit summary. The summary fills the window, so it has its own.",
    who: "Everyone",
    tries: [
      ["Step through every page of the summary, forward and back.", "PREV and NEXT"],
      ["Jump straight to the third page.", "The pages"],
      ["Open one priority to see its initiatives.", "Show its initiatives"],
      ["Open every priority on the page at once. Then close them all.", "Expand all"],
      ["Find an initiative that asked for support, and read what it asked for.", "Support needed"],
      ["Leave the summary.", "✕ Exit summary"],
    ],
    shot: "The executive summary with one priority opened to its initiatives, so the Support needed column is in view.",
    notes:
      "The summary is the view for a meeting: one sub-pillar a page, each priority with its status, its initiatives and its key metrics. Its last page lists what is waiting for this organisation's answer.\n\nNothing here changes anything. Escape leaves the summary too.",
  },
  {
    section: "Improvement",
    title: "The Improvement list",
    go: "Open the Improvement tab.",
    open: "Press Help in the top bar.",
    who: "Everyone",
    tries: [
      ["Find the initiatives where you hold a role.", "Your role"],
      ["Find an initiative by a word in its name.", "Search"],
      ["Narrow the list by status. Then clear the filter.", "Filters"],
      ["Look at the same initiatives as tiles, then on the Gantt. Find today.", "List, Tiles and Gantt\nToday"],
      ["Go to another organisation's initiatives. Come back.", "Whose initiatives"],
      ["Open an initiative's ⋮ and read what it offers. Press Escape.", "The row's ⋮"],
    ],
    shot: "The Improvement list in its List view with several initiatives of different status, and the search box, Filters and the view buttons in view.",
    notes:
      "Everything here changes only this person's view of the list.\n\nThe list opens on the initiatives where the person holds a role, then those their organisations own, then the rest. An initiative's row is the same row a priority's Initiatives tab shows.\n\nThe Filters panel closes as soon as anything else is pressed, so Help cannot be open over it. Its line in Help sits on the Filters button.",
  },
  {
    section: "Improvement",
    title: "A new initiative",
    go: "Press ＋ Initiative on the Improvement tab.",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who start initiatives",
    tries: [
      ["Press ＋ Initiative and compare the templates on offer.", "A template"],
      ["Choose one. Type a title and pick the organisation that owns it.", "Title\nSite · department · area"],
      ["Link it to a priority, and see which one is its primary.", "Linked priorities"],
      ["Put a person in one of its roles.", "Roles"],
      ["Look at the metrics the template brings with it.", "A metric"],
      ["Press Cancel. Nothing is saved.", ""],
    ],
    shot: "The New initiative popup on its form, with a title typed, an organisation picked and a priority linked.",
    notes:
      "A rehearsal again: fill the form in and cancel. To do it for real they press Create initiative, and the app makes the initiative and its board.\n\nStarted from Add initiative on a priority, the form opens with that priority already linked. An initiative can only be linked to a priority at an organisation the person manages, or one that organisation has taken on.\n\nThe Details group is whatever fields the chosen template defines, so it differs from template to template.",
  },
  {
    section: "Improvement",
    title: "An initiative's details",
    go: "Open an initiative's ⋮ and choose Edit details…",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who may edit the initiative",
    tries: [
      ["Open Edit details for an initiative you may edit.", ""],
      ["Find which priorities it serves, and which is its primary.", "Linked priorities"],
      ["Add a second organisation it should also show in.", "Other organisations"],
      ["Make another of its metrics a key metric.", "Its star"],
      ["Find one metric's plan and its limits. Read them, and leave them as they are.", "Its plan and limits"],
      ["Press Cancel and discard your changes. Nothing is saved.", ""],
    ],
    shot: "Edit details scrolled to the Metrics group, with two metrics in view and one of them starred.",
    notes:
      "It is the same form as a new initiative, so nothing here is new to learn: only the Save button differs.\n\nTasks 3 and 4 change the form only: nothing is written until Save details is pressed, and Cancel throws them away. Task 5 is a look, not a change, on purpose: the plan of a metric that is linked to a value driver belongs to the driver. Leave Link…, Promote… and Remove alone in a rehearsal too.\n\nEdit details is also reached from the ⋮ on the initiative's board.",
  },
  {
    section: "Improvement",
    title: "A metric",
    go: "In Edit details, press the button that adds a metric of the initiative's own.",
    open: "Press the ? at the right end of the popup's title.",
    who: "People who may edit the initiative",
    tries: [
      ["Give the metric a name and a unit.", "Name\nUnit"],
      ["Set a plan, and an upper limit.", "Plan (target)\nThe limits"],
      ["Change how it is tracked to a choice from a list, and look at the options.", "Tracking\nOptions"],
      ["Set how often a reading is entered.", "Cadence"],
      ["Press Cancel here. Then Cancel in Edit details. Nothing is saved.", ""],
    ],
    shot: "The metric popup, open over Edit details, with a name, a unit, a plan and a limit filled in.",
    notes:
      "A metric off its plan is one of the things that turns an initiative off track, so the plan and the limits are worth the time. A reading beyond a limit shows red.\n\nThe same editor sits under a priority's own measures, on its Objectives tab.\n\nThis popup opens over another popup. Escape closes Help without closing either.",
  },
  {
    section: "Improvement",
    title: "An initiative's board",
    go: "Press an initiative in the Improvement list.",
    open: "Press Help in the top bar.",
    who: "Everyone",
    tries: [
      ["Find the stage the initiative is at, and what its gate needs.", "Stage and gate"],
      ["Show only the cards of the current stage. Then show them all.", "Current stage, or all"],
      ["Read the latest update, and who wrote it.", "The latest update"],
      ["Open a card. Look round it, then come back to the board.", "A card"],
      ["Open the side pane and find each stage's target date.", "The stages"],
      ["Copy a link to this initiative.", "The ⋮ menu"],
    ],
    shot: "An initiative's board with its status band open and several cards under it.",
    notes:
      "Reading only: nothing here writes anything. A person with a role on the initiative also has ＋ Add update and, when a gate is ready, its buttons.\n\nA card on the board shows a picture of its content, so Help says what a card is and does not go inside one. Opening the card shows the real thing.\n\nHelp is live on an initiative's board and grey on a meeting board: meeting boards have no help yet.",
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

/** A numbered list as rows: a number in a circle and the words, each on
 *  a tint. An item is a sentence, or a pair [task, the Help line that
 *  explains it]: the Help line stands at the row's right, in grey. */
function tries(slide, items, o) {
  const n = items.length;
  const gap = 0.12;
  const h = Math.min(0.95, (o.h - gap * (n - 1)) / n);
  const hinted = items.some((t) => Array.isArray(t));
  const hintW = hinted ? 1.95 : 0;
  const size = n >= 6 ? 14 : 15;
  items.forEach((item, i) => {
    const [t, hint] = Array.isArray(item) ? item : [item, ""];
    const y = o.y + i * (h + gap);
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: o.x, y, w: o.w, h, rectRadius: 0.08, fill: { color: C.background2 }, line: { color: C.background2, width: 0.5 }, objectName: `Task ${i + 1}` });
    slide.addText(String(i + 1), { shape: pres.shapes.OVAL, x: o.x + 0.16, y: y + (h - 0.4) / 2, w: 0.4, h: 0.4, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0.5 }, fontSize: 13, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, objectName: `Number ${i + 1}` });
    slide.addText(t, { x: o.x + 0.72, y, w: o.w - 0.86 - hintW, h, fontSize: size, color: C.text1, valign: "middle", margin: 0, isTextBox: true, fit: "shrink", objectName: `Task ${i + 1} words` });
    if (hint !== "") {
      const lines = hint.split("\n");
      slide.addText(
        lines.map((l, k) => ({ text: `“${l}”`, options: { breakLine: k < lines.length - 1 } })),
        { x: o.x + o.w - hintW - 0.14, y, w: hintW, h, fontSize: 12, italic: true, color: C.accent5, align: "right", valign: "middle", margin: 0, isTextBox: true, fit: "shrink", objectName: `Task ${i + 1} help line` }
      );
    }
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
  s.addText("A self-guided tour of Priorities and Improvement. Do the tasks in the app, at your own pace. Help is there when you are stuck.", { placeholder: "body" });
  s.addText(
    [
      { text: "Screenshot goes here", options: { bold: true, fontSize: 14, color: C.background1, breakLine: true } },
      { text: "Any screen with Help open, cropped to the list and a few numbered markers.", options: { fontSize: 14, color: C.background2 } },
    ],
    { shape: pres.shapes.RECTANGLE, x: 8.6, y: 1.5, w: 4.1, h: 4.5, fill: { color: C.text2 }, line: { color: C.background2, width: 1.25, dashType: "dash" }, align: "left", valign: "middle", margin: 16, objectName: "Screenshot goes here" }
  );
  s.addNotes(
    "A self-guided tour. After the slides at the start, each slide is one place in the app. A person goes there and does the short list of tasks; beside each task is the line of Help that explains it, for when they are stuck. No task saves anything to a priority or an initiative — the ones that fill in a form end with Cancel — so the tour can be taken in the live app.\n\nHelp was released in v0.108.0. It covers Priorities and Improvement on a computer or a tablet.\n\nSCREENSHOT TO CAPTURE: any screen with Help open, cropped to the list and a few numbered markers."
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
      { text: "Go there and do the tasks. If one stumps you, open Help and find the line named beside it.", options: { fontSize: 14, color: C.text1 } },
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
  const LW = 6.75; // the tasks' column
  s.addText("Do these", { x: M, y: 2.4, w: 2.5, h: 0.35, fontSize: 16, bold: true, color: C.accent1, margin: 0, valign: "middle", isTextBox: true, objectName: "Do these" });
  s.addText("Stuck? Find this line in Help", { x: M + LW - 3.2 - 0.14, y: 2.4, w: 3.2, h: 0.35, fontSize: 12, italic: true, color: C.accent5, align: "right", margin: 0, valign: "middle", isTextBox: true, objectName: "Stuck? Find this line in Help" });
  tries(s, p.tries, { x: M, y: 2.82, w: LW, h: 3.98 });
  shotBox(s, M + LW + 0.3, 2.4, W - 2 * M - LW - 0.3, 4.4, p.shot);
  const helpLines = p.tries.filter(([, hint]) => hint !== "").map(([t, hint], k) => `${t} — Help: ${hint.split("\n").map((l) => `“${l}”`).join(", ")}`);
  s.addNotes(`${p.notes}\n\nGet there: ${p.go}\nOpen help: ${p.open}\nWho has it: ${p.who}\n\nTHE TASKS, AND THE HELP LINE FOR EACH:\n${helpLines.join("\n")}\n\nSCREENSHOT TO CAPTURE: ${p.shot}`);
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
    "A page to print or keep open. Tick each page as its tasks are done. A person who does not manage an organisation or edit initiatives can skip the pages marked for those who do: the buttons that open them are not on their screen.\n\nAfter the tour, Help stays where it was: in the top bar, and in the header of every popup that has it."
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

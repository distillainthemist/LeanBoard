// ActionBoard stylesheet — list and kanban layouts on top of the shared base
// CSS. Status/done colours are set inline by the editor (Safari rule).

export const ACTIONBOARD_CSS = `
.ltk-ab-body {
  flex: 1;
  overflow: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* a tile cannot scroll: the body clips (card-responsiveness-review-2026-10-30, R4) */
.ltk-tile .ltk-ab-body { overflow: hidden; }

/* ---- list view ---- */
.ltk-ab-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* ---- kanban view ---- */
/* The board takes the height its TALLEST column needs and never shrinks
   below it (flex 1 0 auto): the card's body scrolls, the columns do not.
   It used to shrink to the body (flex: 1; min-height: 0), so a long
   column's cards ran out past the bottom of its own background. Stretch
   keeps every column as tall as the tallest. */
.ltk-ab-kanban {
  flex: 1 0 auto;
  display: flex;
  align-items: stretch;
  gap: 12px;
  overflow-x: auto;
}
.ltk-ab-col {
  /* fluid columns (R4): three 200 px minimums made 624 px in a 616 px
     body — a permanent sideways scrollbar; 160 px holds a card's title */
  flex: 1 1 0;
  min-width: 160px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: var(--ltk-hairline);
  border-radius: 6px;
  padding: 10px;
  min-height: 120px;
}
/* a tile's columns still flex, but not to nothing: below this a card
   cannot hold a name. An over-wide board clips at the tile's edge
   (tiles hide scrollbars) rather than crushing every card (2026-11-11) */
.ltk-tile .ltk-ab-col { min-width: 120px; }
.ltk-ab-col-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ltk-muted);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ltk-ab-col-name { flex: 1; min-width: 0; overflow-wrap: anywhere; text-align: left; }
.ltk-ab-col-title { gap: 6px; }
.ltk-ab-col-add {
  flex: none; width: 28px; height: 28px; padding: 0; border-radius: 6px;
  border: 1px solid transparent; background: var(--ltk-bg); color: var(--ltk-muted);
  font: inherit; font-size: 15px; line-height: 1; cursor: pointer;
}
.ltk-ab-col-add:hover, .ltk-ab-col-add:focus-visible { border-color: var(--ltk-accent); color: var(--ltk-accent); outline: none; }
.ltk-tile .ltk-ab-col-add { display: none; }

/* the person's view switch: List | Kanban | Gantt */
/* on the LEFT: an untitled card floats its kebab at the top right */
.ltk-ab-views {
  align-self: flex-start; display: inline-flex; flex: none;
  border: 1px solid var(--ltk-hairline); border-radius: 8px; overflow: hidden;
}
.ltk-ab-viewbtn {
  border: none; background: var(--ltk-bg); color: var(--ltk-muted);
  font: inherit; font-size: 12.5px; padding: 6px 12px; min-height: 32px; cursor: pointer;
}
.ltk-ab-viewbtn + .ltk-ab-viewbtn { border-left: 1px solid var(--ltk-hairline); }
.ltk-ab-viewbtn:hover { color: var(--ltk-fg); }
.ltk-ab-viewbtn-on, .ltk-ab-viewbtn-on:hover { background: var(--ltk-accent); color: #fff; font-weight: 600; }
.ltk-tile .ltk-ab-views { display: none; }
/* what the kanban's columns stand for: a small select beside the views */
.ltk-ab-groupsel.ltk-input { flex: none; width: auto; min-height: 32px; padding: 4px 26px 4px 10px; font-size: 12.5px; }
.ltk-tile .ltk-ab-groupsel { display: none; }
/* by person: a shared action whose column's person has done their part */
.ltk-ab-partdone { font-size: 11.5px; font-weight: 600; color: #107c10; white-space: nowrap; }
/* a line the card says for a few seconds (a drop it refused) */
.ltk-ab-notice { margin: 0 0 8px; padding: 8px 12px; border-radius: 6px; background: #fff4ce; color: #5c4400; font-size: 13px; }
/* the tools row: the view switch and Show completed (every view, 2026-10-31) */
.ltk-ab-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; align-self: stretch; }
.ltk-ab-toggle {
  display: inline-flex; align-items: center; gap: 8px; border: none; background: none;
  font: inherit; font-size: 12.5px; color: var(--ltk-muted); padding: 4px 2px; min-height: 32px; cursor: pointer;
}
.ltk-ab-toggle-knob {
  position: relative; width: 30px; height: 16px; border-radius: 999px; background: var(--ltk-hairline); flex: none; transition: background 0.15s;
}
.ltk-ab-toggle-knob::after {
  content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: #fff; transition: left 0.15s;
}
.ltk-ab-toggle-on { color: var(--ltk-fg); }
.ltk-ab-toggle-on .ltk-ab-toggle-knob { background: var(--ltk-accent); }
.ltk-ab-toggle-on .ltk-ab-toggle-knob::after { left: 16px; }
.ltk-tile .ltk-ab-tools { display: none; }
.ltk-ab-col-hidden {
  border: 1px dashed var(--ltk-hairline); background: none; color: var(--ltk-muted); border-radius: 8px;
  font: inherit; font-size: 12px; padding: 8px; cursor: pointer; text-align: center;
}
.ltk-ab-col-hidden:hover { color: var(--ltk-accent); border-color: var(--ltk-accent); }
/* narrow (M4): the list stands in for the board and the Gantt — one
   quiet line says where they live; a tile keeps its silence */
.ltk-ab-narrownote { align-self: flex-start; font-size: 11.5px; color: var(--ltk-muted); padding: 2px 0 4px; }
.ltk-tile .ltk-ab-narrownote { display: none; }
/* the host's Gantt inside the card */
.ltk-ab-ganttx { flex: 1 0 auto; min-height: 0; display: flex; flex-direction: column; }

.ltk-ab-col-count {
  border-radius: 999px;
  background: var(--ltk-bg);
  padding: 1px 8px;
  font-weight: 600;
}
.ltk-ab-col.ltk-ab-col-drop {
  outline: 2px dashed var(--ltk-accent);
  outline-offset: 2px;
}
.ltk-ab-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

/* ---- kanban card ---- */
.ltk-ab-card {
  background: var(--ltk-bg);
  border: 1px solid var(--ltk-hairline);
  border-left: 3px solid var(--ltk-hairline);
  border-radius: 6px;
  padding: 8px 10px;
  cursor: pointer;
  /* a swipe scrolls; a card held still lifts (drag.ts, holdToDrag) */
  touch-action: manipulation;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: box-shadow 150ms ease;
}
.ltk-ab-card:hover { box-shadow: 0 2px 8px rgba(0,0,0,0.12); }
.ltk-ab-card.ltk-readonly { cursor: default; }
.ltk-ab-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ltk-ab-card-issue {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ltk-muted);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ltk-ab-card-desc { font-size: 13px; line-height: 1.35; overflow-wrap: break-word; }
.ltk-ab-card-desc.ltk-ab-done { text-decoration: line-through; }
/* a TILE is honest about what it cannot show (Sue, 2026-11-17): an
   action's words stop at three lines, and a column longer than the tile
   shows the cards that fit and "+N more" (editor.fitTile). The tile
   stays inert — the card opens for the rest. */
.ltk-tile .ltk-ab-card-desc, .ltk-tile .ltk-action-desc {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden;
}
.ltk-tile .ltk-ab-over { display: none !important; }
.ltk-tile .ltk-ab-cut > .ltk-ab-col-hidden { display: none; }
.ltk-ab-more { font-size: 12px; font-weight: 600; color: var(--ltk-muted); text-align: center; padding: 3px 0 1px; }
/* who · awaiting endorsement · due. The row WRAPS: unwrapped, a narrow
   card (a board tile) pushed "awaiting endorsement" out past its own
   edge and broke the due date over three lines (Ben, 2026-11-11) */
.ltk-ab-card-meta {
  font-size: 12px;
  font-weight: 600;
  color: var(--ltk-fg);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 8px;
}
.ltk-ab-card-meta > span { min-width: 0; overflow-wrap: anywhere; }
/* a card keeps the height its content needs, whatever the column's */
.ltk-ab-card { flex: none; }

/* drag ghost + source dim (shared pattern) */
.ltk-ab-ghost {
  position: fixed;
  z-index: 10001;
  opacity: 0.65;
  pointer-events: none;
  box-shadow: 0 4px 16px rgba(0,0,0,0.25);
  margin: 0;
}
.ltk-ab-dragging { opacity: 0.35; }

/* ---- gantt view: fixed left columns + scrollable, zoomable plot ---- */
.ltk-ab-gantt {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}
.ltk-ab-g-zoom {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}
.ltk-ab-g-zbtn {
  border: 1px solid var(--ltk-hairline);
  background: var(--ltk-bg);
  color: var(--ltk-fg);
  font-size: 15px;
  font-weight: 600;
  line-height: 1;
  min-width: 30px;
  min-height: 30px;
  border-radius: 6px;
  cursor: pointer;
}
.ltk-ab-g-zbtn:hover { border-color: var(--ltk-accent); color: var(--ltk-accent); }
.ltk-ab-g-main {
  display: flex;
  align-items: flex-start;
  min-height: 0;
}
/* Explicit width (= c0 30 + c1 244 + c2 78 + c3 128), not flex:0 0 auto:
   Safari resolves the shrink-to-fit width of these nested flex rows wrongly and
   the plot pane slides over the Dates column, worse after a zoom re-render. */
.ltk-ab-g-left { flex: 0 0 480px; width: 480px; }
.ltk-ab-g-lhead {
  display: flex;
  height: 28px;
  align-items: center;
  border-bottom: 1px solid var(--ltk-hairline);
}
.ltk-ab-g-hcell {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ltk-muted);
}
.ltk-ab-g-lrow {
  display: flex;
  align-items: center;
  height: 40px;
  border-bottom: 1px solid var(--ltk-hairline);
  cursor: pointer;
}
.ltk-ab-g-lrow:hover { background: var(--ltk-hairline); }
.ltk-ab-g-c0 {
  flex: 0 0 30px;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ltk-ab-g-c1 {
  flex: 0 0 244px;
  min-width: 0;
  padding-right: 10px;
  overflow: hidden;
  text-align: left;
}
.ltk-ab-g-c2 {
  flex: 0 0 78px;
  min-width: 0;
  padding-right: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
}
.ltk-ab-g-c3 {
  flex: 0 0 128px;
  min-width: 0;
  padding-right: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
}
.ltk-ab-g-desc {
  font-size: 12px;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
}
.ltk-ab-g-desc.ltk-ab-done { text-decoration: line-through; }
.ltk-ab-g-scroll { overflow-x: auto; flex: 1 1 auto; min-width: 0; }
.ltk-ab-g-inner { position: relative; }
.ltk-ab-g-scale {
  position: relative;
  height: 28px;
  border-bottom: 1px solid var(--ltk-hairline);
}
.ltk-ab-g-tick {
  position: absolute;
  top: 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--ltk-muted);
  white-space: nowrap;
  border-left: 1px solid var(--ltk-hairline);
  padding-left: 4px;
  height: 20px;
}
.ltk-ab-g-plot {
  position: relative;
  height: 40px;
  border-bottom: 1px solid var(--ltk-hairline);
  cursor: pointer;
}
.ltk-ab-g-bar {
  position: absolute;
  top: 9px;
  height: 22px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  overflow: hidden;
}
.ltk-ab-g-today {
  position: absolute;
  top: 0;
  width: 0;
  border-left: 2px dashed var(--ltk-accent);
  pointer-events: none;
  opacity: 0.6;
}
.ltk-ab-g-empty { color: var(--ltk-muted); font-size: 13px; padding: 12px 2px; }
.ltk-ab-g-undated-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ltk-muted);
  margin-top: 4px;
}

/* ---- add button ---- */
.ltk-ab-add {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 2px dashed var(--ltk-hairline);
  border-radius: 6px;
  background: none;
  color: var(--ltk-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 14px;
  min-height: 44px;
  cursor: pointer;
  transition: border-color 150ms ease, color 150ms ease;
}
.ltk-ab-add:hover { border-color: var(--ltk-accent); color: var(--ltk-accent); }
/* in the tools row: last, at the right, as tall as its neighbours */
.ltk-ab-tools .ltk-ab-add { margin-left: auto; align-self: center; min-height: 36px; padding: 6px 12px; }
@media (pointer: coarse) { .ltk-ab-tools .ltk-ab-add { min-height: 44px; } }
/* the Gantt's range controls, between Show completed and Add action
   (Ben, 2026-11-12: Add action had pushed them onto a row of their own).
   The slot takes what the row has left; on a card too narrow for one row
   the controls drop under it and Add action keeps the top right. Which
   of the two is MEASURED (fitToolsRow in editor.ts, 2026-12-09), never
   guessed from a width: on one row the controls do not wrap inside the
   slot; stacked, they may. */
.ltk-ab-toolslot { flex: 1 1 0; min-width: min-content; display: flex; justify-content: flex-end; align-items: center; }
.ltk-ab-toolslot + .ltk-ab-add { margin-left: 0; }
.ltk-ab-tools:not(.ltk-ab-tools-stack) .ltk-ab-toolslot > * { flex-wrap: nowrap; }
.ltk-ab-tools-stack .ltk-ab-toolslot { order: 1; flex-basis: 100%; }
.ltk-ab-tools-stack .ltk-ab-toolslot + .ltk-ab-add { margin-left: auto; }
/* the measuring pass: everything at its natural width, on one line */
.ltk-ab-tools-measure { flex-wrap: nowrap; }
.ltk-ab-tools-measure > * { flex: none; }
.ltk-ab-tools-measure .ltk-ab-toolslot { width: max-content; min-width: 0; }
.ltk-ab-tools-measure .ltk-ab-toolslot > * { flex: none; flex-wrap: nowrap; }
/* an untitled card pins its kebab over this corner */
.ltk-ab-tools-kebab { padding-right: 44px; }
.ltk-ab-verify { color: var(--ltk-muted); font-style: italic; }
.ltk-ab-support { color: var(--ltk-muted); font-size: 11.5px; cursor: default; }
/* several homes on one card (the priority popup): a heading per home in
   the list, a tag on each kanban card; the assignee filter in the tools row */
.ltk-ab-section { font-size: 12.5px; font-weight: 700; padding: 10px 4px 2px; }
.ltk-ab-section:first-child { padding-top: 2px; }
.ltk-ab-card-tag { font-size: 11px; color: var(--ltk-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ltk-ab-assignee {
  font: inherit; font-size: 13px; color: var(--ltk-fg); background: var(--ltk-bg); border: 1px solid var(--ltk-hairline);
  border-radius: 8px; padding: 0 8px; min-height: 36px; max-width: 220px;
}
/* a tile has no room for the phrase: the glyph stands, the title says it */
.ltk-tile .ltk-ab-verify-words { display: none; }

`;

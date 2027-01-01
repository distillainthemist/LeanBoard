// The Advanced winning conditions card's stylesheet. History is a run of
// narrow cells; the chosen day or shift is drawn again as one wide cell a
// condition, beside that shift's capture fields (plan, D2). Below the
// width its table needs the card is drawn as blocks (plan, D3).
//
// This text also goes into the card's picture: keep every comment free
// of angle brackets.

export const ADV_CONDITIONS_CSS = `
.ltk-ac-body {
  --ac-line: 32px;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px 10px;
}
@media (pointer: coarse) {
  .ltk-ac-body { --ac-line: 44px; }
}
.ltk-ac-empty { color: var(--ltk-muted); font-size: 13px; padding: 18px 4px; }

/* ---- the bar: the day and shift in view, and the two switches ---- */
.ltk-ac-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ltk-ac-when { font-size: 14px; font-weight: 700; color: var(--ltk-fg); padding: 0 6px; }
.ltk-ac-bar .ltk-btn { min-height: 32px; padding: 0 10px; font-size: 13px; }
.ltk-ac-bar .ltk-ac-step { min-width: 36px; padding: 0; font-size: 15px; }
.ltk-ac-spacer { flex: 1; }
.ltk-ac-note { font-size: 12px; color: var(--ltk-muted); }

/* ---- the table ---- */
.ltk-ac-scroll { flex: 1; min-height: 0; overflow: auto; }
.ltk-ac-grid { display: grid; column-gap: 2px; row-gap: 2px; align-items: stretch; }
.ltk-ac-hd {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--ltk-bg);
  font-size: 12px;
  font-weight: 700;
  color: var(--ltk-fg);
  display: flex;
  align-items: flex-end;
  padding: 0 0 4px;
  min-width: 0;
}
.ltk-ac-dayhead {
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--ltk-muted);
  cursor: pointer;
  border-radius: 4px;
}
.ltk-ac-dayhead .ltk-ac-daynum { font-size: 11px; font-weight: 700; color: var(--ltk-fg); }
.ltk-ac-dayhead .ltk-ac-month { font-weight: 700; color: var(--ltk-fg); }
.ltk-ac-dayhead.ltk-ac-chosen,
.ltk-ac-dayhead.ltk-ac-chosen .ltk-ac-daynum { color: var(--ltk-accent); }
.ltk-ac-dayhead.ltk-ac-chosen { box-shadow: inset 0 -2px 0 var(--ltk-accent); }
.ltk-ac-widehead { justify-content: center; font-size: 11px; color: var(--ltk-muted); }
.ltk-ac-fhead { display: grid; gap: 6px; padding-left: 9px; align-items: end; }
.ltk-ac-fhead span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ltk-ac-group {
  grid-column: 1 / -1;
  font-size: 13px;
  font-weight: 700;
  color: var(--ltk-fg);
  padding: 8px 0 3px;
  border-bottom: 1px solid var(--ltk-hairline);
}
.ltk-ac-rowhead {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  padding: 2px 8px 2px 0;
  border-top: 1px solid var(--ltk-hairline);
}
.ltk-ac-rowname { font-size: 13px; font-weight: 700; color: var(--ltk-fg); overflow-wrap: anywhere; line-height: 1.15; }
.ltk-ac-rowsub { font-size: 12px; font-weight: 600; color: var(--ltk-fg); overflow-wrap: anywhere; line-height: 1.15; }
.ltk-ac-crew { font-size: 11px; color: var(--ltk-muted); overflow-wrap: anywhere; line-height: 1.15; }

.ltk-ac-cond {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  height: var(--ac-line);
  padding-right: 6px;
  border-top: 1px solid var(--ltk-hairline);
}
.ltk-ac-condname,
.ltk-ac-condprompt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ltk-ac-condname { font-size: 13px; font-weight: 600; color: var(--ltk-fg); line-height: 1.2; }
.ltk-ac-condprompt { font-size: 10.5px; color: var(--ltk-muted); line-height: 1.2; }
.ltk-ac-nocond { font-size: 12px; color: var(--ltk-muted); }
.ltk-ac-spare { height: var(--ac-line); }

/* ---- cells: narrow history, and the wide one a mark is made in ---- */
.ltk-ac-cell {
  height: var(--ac-line);
  border-radius: 4px;
  border: 1px solid var(--ltk-hairline);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}
.ltk-ac-cell.ltk-ac-still { cursor: default; }
.ltk-ac-cell.ltk-ac-chosen { box-shadow: 0 0 0 2px var(--ltk-accent); }
/* a day and night cell: the chosen half is edged, day on top, night below */
.ltk-ac-cell.ltk-ac-chosen-d { box-shadow: inset 0 3px 0 var(--ltk-accent), 0 0 0 1px var(--ltk-accent); }
.ltk-ac-cell.ltk-ac-chosen-n { box-shadow: inset 0 -3px 0 var(--ltk-accent), 0 0 0 1px var(--ltk-accent); }
.ltk-ac-wide {
  font-size: 17px;
  border: 2px solid var(--ltk-fg);
  touch-action: none;
}
.ltk-ac-figure { font-size: 13px; font-weight: 700; overflow: hidden; white-space: nowrap; }
.ltk-ac-figure-long { font-size: 11px; }
.ltk-ac-figure-longer { font-size: 8.5px; }
.ltk-ac-figure.ltk-ac-unset { font-weight: 400; color: var(--ltk-muted); }
.ltk-ac-wide.ltk-ac-unset { border-style: dashed; border-color: var(--ltk-muted); }
.ltk-ac-wide.ltk-ac-still { border: 1px solid var(--ltk-hairline); }
.ltk-ac-wide:not(.ltk-ac-still):hover { filter: brightness(0.94); }

/* ---- the capture fields of the chosen day or shift ---- */
.ltk-ac-fields {
  display: grid;
  gap: 6px;
  min-width: 0;
  padding-left: 8px;
  border-left: 1px solid var(--ltk-hairline);
  border-top: 1px solid var(--ltk-hairline);
  align-items: stretch;
}
.ltk-ac-field {
  min-width: 0;
  overflow: hidden;
  border-radius: 6px;
  border: 1px solid transparent;
  padding: 2px 6px;
  font-size: 13px;
  line-height: 1.3;
  color: var(--ltk-fg);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.ltk-ac-field:hover { border-color: var(--ltk-hairline); }
.ltk-ac-field.ltk-ac-still { cursor: default; }
.ltk-ac-field.ltk-ac-still:hover { border-color: transparent; }
.ltk-ac-flabel { font-size: 11px; font-weight: 600; color: var(--ltk-muted); line-height: 1.2; }
.ltk-ac-fval { min-width: 0; overflow: hidden; overflow-wrap: anywhere; }
.ltk-ac-carried .ltk-ac-fval,
.ltk-ac-carried .ltk-ac-linetext { color: var(--ltk-muted); }
.ltk-ac-since { font-size: 10.5px; font-style: italic; color: var(--ltk-muted); line-height: 1.2; }

/* numbered lines: a line beside each condition where there are as many */
.ltk-ac-field.ltk-ac-haslines { padding: 0 6px; gap: 2px; }
.ltk-ac-line {
  display: flex;
  align-items: center;
  gap: 6px;
  height: var(--ac-line);
  min-width: 0;
  border-bottom: 1px solid var(--ltk-hairline);
}
.ltk-ac-lineno { flex: none; width: 22px; font-size: 12px; font-weight: 700; color: var(--ltk-muted); }
.ltk-ac-linetext { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ltk-ac-lineedit { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.ltk-ac-lineedit .ltk-input { flex: 1; min-width: 0; }

/* ---- the legend ---- */
.ltk-ac-legend { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--ltk-fg); }
.ltk-ac-legend-item { display: inline-flex; align-items: center; gap: 6px; }
.ltk-ac-swatch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}
.ltk-ac-hint { color: var(--ltk-muted); font-size: 11px; }

/* ---- blocks: the card where its table does not fit ---- */
.ltk-ac-blocks { display: flex; flex-direction: column; gap: 10px; }
.ltk-ac-block { border: 1px solid var(--ltk-hairline); border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.ltk-ac-blockhead { display: flex; flex-direction: column; gap: 1px; }
.ltk-ac-blockline { display: grid; column-gap: 2px; align-items: center; }
.ltk-ac-blockdays .ltk-ac-hd { position: static; padding-bottom: 2px; }
.ltk-ac-blockline .ltk-ac-cond { border-top: none; height: auto; min-height: var(--ac-line); }
.ltk-ac-blockline .ltk-ac-condname,
.ltk-ac-blockline .ltk-ac-condprompt { white-space: normal; }
.ltk-ac-blockfields { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid var(--ltk-hairline); padding-top: 6px; }
.ltk-ac-blockfields .ltk-ac-field { padding: 2px 0; }
.ltk-ac-blockfields .ltk-ac-field.ltk-ac-haslines { padding: 0; }
`;

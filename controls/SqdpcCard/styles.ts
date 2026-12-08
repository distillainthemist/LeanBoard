// SqdpcCard stylesheet — letter-shaped month calendars. Tile colours (and
// the diagonal shift gradient) are set inline (Safari rule).

export const SQDPC_CSS = `
.ltk-sq-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px 10px;
  overflow: auto;
}

/* ---- letter panels: fill the height; subtitle band on top, element centred ---- */
.ltk-sq-panels {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: stretch;
  /* centred so a card showing fewer dimensions than the width allows (one
     safety cross, say) sits in the middle instead of hard against the left —
     applies to the focused view and the captured svg alike */
  justify-content: center;
  gap: 20px;
  flex-wrap: wrap;
}
.ltk-sq-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.ltk-sq-caption {
  flex: 0 0 auto;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--ltk-fg);
  text-align: center;
  min-height: 22px;
  line-height: 22px;
  margin-bottom: 4px;
}
.ltk-sq-gridwrap {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ltk-sq-letter {
  display: grid;
  grid-auto-rows: var(--sq-tile, 30px);
  gap: 3px;
}

/* ---- tiles (sized by the --sq-tile scale-to-fill variable) ---- */
.ltk-sq-tile {
  width: var(--sq-tile, 30px);
  height: var(--sq-tile, 30px);
  border-radius: 5px;
  border: 1px solid var(--ltk-hairline);
  cursor: pointer;
  touch-action: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0;
  line-height: 1;
  overflow: hidden;
  transition: filter 150ms ease;
}
.ltk-sq-tile:hover { filter: brightness(0.93); }
.ltk-sq-tile.ltk-readonly { cursor: default; }
.ltk-sq-tile.ltk-sq-filler {
  background: var(--ltk-hairline);
  opacity: 0.45;
  cursor: default;
  pointer-events: none;
}
.ltk-sq-num { font-size: calc(var(--sq-tile, 30px) * 0.34); font-weight: 700; }
.ltk-sq-small .ltk-sq-num, .ltk-sq-small .ltk-sq-sub { display: none; }
.ltk-sq-sub { font-size: calc(var(--sq-tile, 30px) * 0.26); font-weight: 600; margin-top: 1px; opacity: 0.9; }
.ltk-sq-halo { text-shadow: 0 1px 2px rgba(0,0,0,0.55); }

/* ---- legend ---- */
.ltk-sq-legend {
  display: flex;
  gap: 14px;
  font-size: 12.5px;
  color: var(--ltk-muted);
  align-items: center;
  flex-wrap: wrap;
}
.ltk-sq-legend-item { display: inline-flex; align-items: center; gap: 4px; }
.ltk-sq-legend-none { font-style: italic; }
/* today's tile wears a ring — visible live and in the stored snapshot
   (design review Phase 3.4); negative offset so grid gaps never clip it */
.ltk-sq-tile.ltk-sq-todaytile {
  outline: 3px solid var(--ltk-accent);
  outline-offset: -2px;
  position: relative;
  z-index: 1;
}
.ltk-sq-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
}
.ltk-sq-legend-hint { margin-left: auto; }
/* definitions written: the legend is a rail down the left of the letters
   (issue round 2026-11-06, #4; rail per Ben the same day) — swatch and
   label on one line, the definition under it, the tap hint at the foot */
.ltk-sq-body-rail { flex-direction: row; align-items: stretch; gap: 16px; }
.ltk-sq-body-rail .ltk-sq-panels { flex: 1 1 auto; min-width: 0; }
.ltk-sq-body-rail .ltk-sq-legend-defs {
  flex: 0 0 200px;
  width: 200px;
  flex-direction: column;
  align-items: stretch;
  flex-wrap: nowrap;
  gap: 10px;
  min-height: 0;
  overflow: auto;
  padding-right: 4px;
  border-right: 1px solid var(--ltk-hairline);
}
/* stacked (a narrow box): the entries sit side by side under the letters */
.ltk-sq-legend-defs { align-items: flex-start; }
.ltk-sq-legend-entry { display: flex; flex-direction: column; gap: 2px; max-width: 280px; }
.ltk-sq-body-rail .ltk-sq-legend-entry { max-width: none; }
.ltk-sq-legend-def { font-size: 12px; line-height: 1.35; color: var(--ltk-fg); padding-left: 16px; }
.ltk-sq-body-rail .ltk-sq-legend-hint { margin-left: 0; margin-top: auto; padding-top: 6px; font-size: 11.5px; }
/* a board overview tile: the legend is ONE line under the letters —
   swatch, label, count — and the definitions are not drawn; they are for
   the opened card (observed 2026-12-09: three definitions took a 530 px
   tile's height and left the cross a speck) */
.ltk-tile .ltk-sq-legend { order: 2; }
.ltk-tile .ltk-sq-legend-def { display: none; }
.ltk-tile .ltk-sq-legend-entry { max-width: none; }
`;

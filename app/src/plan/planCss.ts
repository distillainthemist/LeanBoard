// The personal plan's own styles, loaded with its view (a chunk of its
// own): nothing of the plan is in style.css. The detailed card is the
// Actions card's (`.ltk-ab-card`, its stylesheet loaded under its own
// id); a row in the narrow layout is the shared row (`.ltk-action-row`).
// Nothing here is green, amber or red except what an action's own state
// already is: a review that is due is said in grey.

export const PLAN_CSS = `
.app-plan { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.app-plan-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; color: var(--ltk-muted); min-height: 32px; }
.app-plan-review { display: inline-flex; align-items: center; gap: 6px; }
.app-plan-review-due { font-weight: 600; color: var(--ltk-fg); }
.app-plan-review-due::before { content: ""; width: 8px; height: 8px; border-radius: 999px; background: #6b6b6b; display: inline-block; }
.app-plan-gap { flex: 1; }
.app-plan-note { font-size: 12.5px; color: var(--ltk-fg); background: #f1efe9; border: 1px solid var(--ltk-hairline); border-radius: 6px; padding: 6px 10px; }
.app-plan-btn { font-size: 12.5px; padding: 5px 10px; min-height: 32px; }

/* ---- five columns: Inbox and Next wide, three narrow ---- */
.app-plan-cols { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1.55fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 10px; align-items: start; }
.app-plan-col { background: #f7f6f3; border: 1px solid var(--ltk-hairline); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 6px; min-width: 0; min-height: 140px; }
.app-plan-col.app-plan-drop { outline: 2px dashed var(--ltk-accent); outline-offset: -2px; }
.app-plan-col-h { display: flex; align-items: baseline; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ltk-muted); padding: 2px 2px 4px; }
.app-plan-count { font-weight: 600; letter-spacing: 0; background: var(--ltk-bg); border: 1px solid var(--ltk-hairline); border-radius: 999px; padding: 0 7px; font-size: 11px; color: var(--ltk-fg); }
.app-plan-cards { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.app-plan-empty { font-size: 12px; color: var(--ltk-muted); padding: 2px 2px 4px; }
.app-plan-ctx { display: flex; flex-direction: column; gap: 6px; border-radius: 6px; padding: 4px; margin: 0 -4px; min-width: 0; }
/* while a card is carried: every context is a target with room for a hand */
.app-plan-dragon .app-plan-ctx { min-height: 52px; outline: 1px dashed #b3afa5; outline-offset: -1px; }
.app-plan-ctx.app-plan-drop { outline: 2px dashed var(--ltk-accent); outline-offset: -2px; background: var(--ltk-bg); }
.app-plan-ctx-h { font-size: 12px; font-weight: 600; color: var(--ltk-fg); }
.app-plan-ctx-none .app-plan-ctx-h { color: var(--ltk-muted); font-weight: 500; }

/* what the plan adds under a detailed card */
.app-plan-foot { display: flex; align-items: center; gap: 6px; min-height: 26px; margin-top: 2px; }
.app-plan-chip { font-size: 11px; border: 1px solid var(--ltk-hairline); border-radius: 999px; padding: 1px 8px; color: var(--ltk-muted); background: var(--ltk-bg); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.app-plan-chip-day { color: var(--ltk-fg); }
button.app-plan-more { margin-left: auto; flex: none; min-width: 30px; min-height: 30px; border-radius: 6px; font-size: 16px; line-height: 1; color: var(--ltk-muted); text-decoration: none; }
button.app-plan-more:hover { background: var(--ltk-hairline); color: var(--ltk-fg); }

/* the simple card of the three narrow columns: a line and its date */
.app-plan-simple { background: var(--ltk-bg); border: 1px solid var(--ltk-hairline); border-left: 3px solid var(--ltk-hairline); border-radius: 6px; padding: 6px 4px 6px 8px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 6px; row-gap: 2px; align-items: start; cursor: pointer; touch-action: none; font-size: 12.5px; }
.app-plan-simple:hover { box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12); }
.app-plan-simple.app-plan-ro { cursor: default; }
.app-plan-simple .ltk-action-circle { width: 20px; height: 20px; font-size: 11px; margin-top: 1px; }
.app-plan-simple-words { line-height: 1.3; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.app-plan-simple-meta { grid-column: 2 / 4; font-size: 11.5px; color: var(--ltk-muted); display: flex; gap: 8px; flex-wrap: wrap; }
.app-plan-simple button.app-plan-more { min-width: 26px; min-height: 26px; margin-top: -3px; }
.app-plan-simple-nocircle { grid-template-columns: minmax(0, 1fr); padding-left: 8px; }
.app-plan-simple-nocircle .app-plan-simple-meta { grid-column: 1; }

/* a closed line that opens to a list */
button.app-plan-disc { text-align: left; font-size: 12px; color: var(--ltk-muted); padding: 6px 2px; text-decoration: none; }
button.app-plan-disc:hover { color: var(--ltk-fg); }

/* the ghost of a card being dragged: over everything, never a target */
.app-plan-ghost { position: fixed; z-index: 10001; opacity: 0.7; pointer-events: none; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25); margin: 0; }
.app-plan-dragging { opacity: 0.35; }

/* ---- the page of groups: where five columns do not fit ---- */
.app-plan-page { display: flex; flex-direction: column; gap: 4px; }
.app-plan-group { font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ltk-muted); padding: 10px 2px 2px; display: flex; align-items: baseline; gap: 6px; }
.app-plan-sub { font-size: 12px; font-weight: 600; color: var(--ltk-fg); padding: 6px 2px 0; }
.app-plan-row { display: flex; align-items: stretch; gap: 6px; }
.app-plan-row > .ltk-action-row { flex: 1; min-width: 0; min-height: 44px; border-radius: 8px; }
button.app-plan-place { flex: none; align-self: center; font-size: 12px; min-height: 40px; padding: 4px 10px; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.app-plan-narrow .app-plan-row { flex-wrap: wrap; }
.app-plan-narrow .app-plan-row > .ltk-action-row { flex: 1 1 100%; }
.app-plan-narrow button.app-plan-place { margin-left: auto; min-height: 36px; }
.app-plan-narrow .app-plan-row > .ltk-action-row .ltk-action-right { flex: 1 1 calc(100% - 54px); min-width: 0; }
.app-plan-page .app-plan-simple { margin-left: 0; }

/* the "not before" day's small box, and the contexts editor */
.app-plan-day { display: flex; flex-direction: column; gap: 8px; padding: 10px; min-width: 220px; }
.app-plan-day-h { font-size: 12px; font-weight: 600; }
.app-plan-day-row { display: flex; gap: 8px; align-items: center; }
.app-plan-day-why { font-size: 12px; color: var(--ltk-muted); max-width: 240px; }
.app-plan-ctxrow { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto 32px; gap: 8px; align-items: center; padding: 3px 0; }
.app-plan-grip { cursor: grab; color: var(--ltk-muted); text-align: center; user-select: none; }
.app-plan-use { font-size: 12px; color: var(--ltk-muted); white-space: nowrap; }
.app-plan-ctxadd { display: flex; gap: 8px; align-items: center; padding-top: 8px; }
.app-plan-ctxadd .app-input { flex: 1; min-width: 0; }
.app-plan-refusal { font-size: 12.5px; color: #b3261e; min-height: 18px; padding-top: 4px; }
.app-plan-ctxrow.app-drop-before { box-shadow: 0 -2px 0 var(--app-accent, #2f5bd3); }
.app-plan-ctxrow.app-drop-after { box-shadow: 0 2px 0 var(--app-accent, #2f5bd3); }
`;

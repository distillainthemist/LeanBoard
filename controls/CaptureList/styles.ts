// Capture list stylesheet: what it adds to the Capture card's table
// (controls/CaptureCard/styles.ts), whose classes it uses.

export const CAPTURE_LIST_CSS = `
/* a list's rows keep their own height: the Capture card's table fills
   its card and shares the height out, which suits a form, not a list */
.ltk-cc-table.ltk-cl-table { height: auto; }
/* the day an entry was added: a grey column of its own, never edited */
.ltk-cl-added, .ltk-cc-table th.ltk-cl-addedhead { width: 1%; white-space: nowrap; color: var(--ltk-muted); }
.ltk-cl-added { font-size: 12px; }
/* the add row leads the list: newest first, so a new entry is typed at
   the top. It sticks under the head while the entries scroll */
.ltk-cc-table tbody tr.ltk-cl-addrow td { position: sticky; top: var(--cl-head, 28px); background: var(--ltk-bg); z-index: 1; border-bottom: 1px solid var(--ltk-hairline); }
/* under the table: all entries, the search, how many */
.ltk-cl-foot { display: flex; align-items: center; gap: 10px; flex: none; min-height: 30px; font-size: 13px; }
.ltk-cl-foot .ltk-cl-search { flex: 1 1 160px; min-width: 0; max-width: 320px; }
.ltk-cl-count { color: var(--ltk-muted); white-space: nowrap; }
.ltk-cl-note { color: var(--ltk-muted); font-size: 12px; }
.ltk-cl-warn { color: #9a3412; font-size: 12px; }
/* a tile is a picture of the newest entries: nothing to press */
.ltk-tile .ltk-cl-foot, .ltk-tile .ltk-cl-addrow { display: none; }
`;

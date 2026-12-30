// The help layer's own styles, carried in the engine's chunk and added
// to the page the first time help opens (shared/ui/dom ensureStylesheet)
// — not in style.css, which every person loads at start.
//
// Neutral on purpose (stage 0 walk, item 3): a marker, a ring and a lit
// line are dark or grey, NEVER green, amber or red. Those colours mean
// status on the screens being explained.
export const HELP_CSS = `
.app-help-layer { position: fixed; inset: 0; z-index: 10600; font-family: var(--ltk-font, "Segoe UI", system-ui, sans-serif); color: var(--ltk-fg, #26241f); }
.app-help-layer [hidden] { display: none !important; }
.app-help-veil { position: absolute; inset: 0; background: rgba(255, 255, 255, 0.38); }
.app-help-ring { position: fixed; border: 2px solid #26241f; border-radius: 8px; box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.9); pointer-events: none; box-sizing: border-box; }
.app-help-marker { position: fixed; width: 22px; height: 22px; border-radius: 50%; background: #26241f; color: #fff; font-size: 12px; font-weight: 600; line-height: 1; display: flex; align-items: center; justify-content: center; cursor: default; user-select: none; box-shadow: 0 0 0 2px #fff, 0 1px 4px rgba(0, 0, 0, 0.35); transition: transform 80ms; }
.app-help-marker-on { transform: scale(1.3); box-shadow: 0 0 0 2px #fff, 0 0 0 4px #26241f; z-index: 1; }
.app-help-list { position: fixed; width: 340px; box-sizing: border-box; display: flex; flex-direction: column; background: var(--ltk-bg, #fff); border: 1px solid var(--ltk-hairline, #ddd9d1); border-radius: 12px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.2); }
.app-help-head { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 14px; border-bottom: 1px solid var(--ltk-hairline, #ddd9d1); font-size: 14px; font-weight: 600; }
.app-help-head > span { flex: 1; min-width: 0; }
.app-help-close { flex: none; width: 36px; min-width: 36px; min-height: 36px; padding: 0; }
.app-help-items { list-style: none; margin: 0; padding: 6px; overflow-y: auto; min-height: 0; outline: none; }
.app-help-items:focus-visible { box-shadow: inset 0 0 0 2px #26241f; border-radius: 0 0 12px 12px; }
.app-help-item { display: flex; gap: 10px; padding: 7px 8px; border-radius: 8px; font-size: 13px; line-height: 1.4; cursor: default; }
.app-help-item-on { background: #efede7; }
.app-help-num { flex: none; width: 20px; height: 20px; margin-top: 1px; border-radius: 50%; background: #26241f; color: #fff; font-size: 11px; font-weight: 600; line-height: 1; display: flex; align-items: center; justify-content: center; }
.app-help-title { font-weight: 600; }
.app-help-text { color: var(--ltk-muted, #57534a); }
.app-help-none { list-style: none; padding: 12px 14px; }
.app-help-again, .app-help-again:hover { position: fixed; margin: 0; box-sizing: border-box; background: #26241f; border-color: #26241f; color: #fff; }
.app-help-bubble { position: fixed; box-sizing: border-box; width: 300px; max-width: calc(100% - 16px); padding: 10px 12px; background: var(--ltk-bg, #fff); border: 1px solid var(--ltk-hairline, #ddd9d1); border-radius: 10px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.2); font-size: 13px; line-height: 1.4; }
.app-help-narrowfoot { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; max-width: calc(100vw - 24px); }
.app-help-narrowfoot[hidden] { display: none; }
.app-help-list:has(.app-help-foot) .app-help-items:focus-visible { border-radius: 0; }
.app-help-foot { flex: none; padding: 8px 14px; border-top: 1px solid var(--ltk-hairline, #ddd9d1); font-size: 13px; }
.app-help-more { color: inherit; text-decoration: underline; }
.app-help-more-narrow { padding: 8px 12px; border-radius: 8px; background: var(--ltk-bg, #fff); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2); white-space: nowrap; font-size: 13px; }
`;

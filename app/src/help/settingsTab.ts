// Settings → Help (help callouts, stage 3;
// docs/help-callouts-plan-2026-12-17.md): the app's OWN words over the
// shipped ones, each screen's link, and how many people have opened
// help on each screen. Super admins. Loaded with its tab and never
// before — the settings chunk does not carry it.
//
// As walked with Ben (2026-12-18): one set for the whole app; a callout's
// heading and its sentences can be changed (a heading read off a control
// stays the control's own); by screen, with a search across all of them;
// a link for each screen and one for every screen without its own; a
// count for each screen and no names. Saved from the bar, and only what
// THIS editor changed is laid onto what is kept at that moment.

import { clear, el, ensureStylesheet } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { styleFaults } from "../../../tools/help-parse.mjs";
import { settingsSection } from "../settingsSection";
import { allHelpSeen, helpWordsJson, saveHelpWordsJson } from "../store/config";
import { listPeople } from "../store/people";
import type { HelpSurface, HelpWords } from "./model";
import { countSeen, headingIsOwnLabel, helpOwnJson, isStale, mergeOwn, ownFromBoxes, parseHelpOwn, parseSeen, shippedMark, validLink, type HelpOwn } from "./overrides";

interface Ctx {
  markDirty: () => void;
  markClean: () => void;
  registerSave: (fn: () => Promise<void>) => void;
}

const WORDS = import.meta.glob<{ default: HelpWords }>("./words/*.generated.json");
/** The words files' prefixes, in the order the tabs stand in the app. */
const TAB_ORDER = ["home", "board", "card", "tool", "doc", "pri", "imp", "drv", "uat", "issue", "design", "set"];

const CSS = `
.app-hs-find { max-width: 420px; margin-bottom: 10px; }
.app-hs-screens { display: grid; grid-template-columns: minmax(180px, 1.2fr) minmax(110px, 0.6fr) minmax(110px, 0.6fr) minmax(220px, 2fr); gap: 6px 14px; align-items: center; }
.app-hs-th { font-size: 12px; font-weight: 600; color: #6d675c; padding-bottom: 2px; border-bottom: 1px solid var(--ltk-hairline, #ddd9d1); }
.app-hs-screen { text-align: left; font-weight: 600; padding-left: 0; }
.app-hs-screen[aria-current="true"] { text-decoration: underline; }
.app-hs-cell { font-size: 13px; min-width: 0; }
.app-hs-link { display: flex; align-items: center; gap: 8px; min-width: 0; }
.app-hs-link .app-input { flex: 1; min-width: 0; }
.app-hs-bad { outline: 2px solid #b45309; outline-offset: -1px; }
.app-hs-warn { color: #b45309; font-size: 12.5px; }
.app-hs-rows { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(0, 1fr); gap: 10px 14px; align-items: start; }
.app-hs-num { width: 24px; height: 24px; border-radius: 12px; background: #26241f; color: #fff; font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
.app-hs-shipped { font-size: 13px; line-height: 1.45; min-width: 0; }
.app-hs-title { font-weight: 600; }
.app-hs-ownlabel { font-weight: 600; font-style: italic; color: #6d675c; }
.app-hs-also { color: #6d675c; font-size: 12px; margin-top: 2px; }
.app-hs-own { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.app-hs-own .app-input { width: 100%; box-sizing: border-box; }
.app-hs-own textarea.app-input { min-height: 58px; resize: vertical; font: inherit; font-size: 13px; }
.app-hs-own input.app-input { font-size: 13px; }
.app-hs-under .app-link { padding: 0; text-decoration: underline; }
.app-hs-head { font-weight: 600; margin-bottom: 10px; }
.app-hs-under { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; font-size: 12.5px; }
.app-hs-sep { grid-column: 1 / -1; border-top: 1px solid var(--ltk-hairline, #ddd9d1); }
.app-hs-flash { animation: app-hs-flash 1.6s ease-out; }
@keyframes app-hs-flash { from { background: rgba(38, 36, 31, 0.12); } to { background: transparent; } }
@media (max-width: 760px) {
  .app-hs-screens { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .app-hs-th { display: none; }
  .app-hs-rows { grid-template-columns: 28px minmax(0, 1fr); }
  .app-hs-own { grid-column: 2; }
}
`;

const copyOwn = (o: HelpOwn): HelpOwn => ({ words: Object.fromEntries(Object.entries(o.words).map(([k, v]) => [k, { ...v }])), links: { ...o.links } });

export async function renderHelpSettings(pane: HTMLElement, ctx: Ctx): Promise<void> {
  ensureStylesheet("app-help-set-css", CSS);
  // the tabs in the app's own order, then any other in its name's
  const place = (path: string): number => {
    const at = TAB_ORDER.findIndex((t) => path.endsWith(`/${t}.generated.json`));
    return at < 0 ? TAB_ORDER.length : at;
  };
  const paths = Object.keys(WORDS).sort((a, b) => place(a) - place(b) || a.localeCompare(b));
  const files = await Promise.all(paths.map((p) => WORDS[p]!()));
  const surfaces: HelpSurface[] = files.flatMap((f) => f.default.surfaces);
  const allowOn = new Map(files.flatMap((f) => f.default.surfaces.map((s) => [s.id, f.default.allow ?? []] as const)));
  /** A callout drawn on several screens is written once: where else it is. */
  const screensOf = new Map<string, HelpSurface[]>();
  for (const s of surfaces) for (const c of s.callouts) screensOf.set(c.id, [...(screensOf.get(c.id) ?? []), s]);

  let base = parseHelpOwn(await helpWordsJson());
  let mine = copyOwn(base);
  let chosen = surfaces[0]?.id ?? "";
  /** People who have opened help on each screen, and of how many: they
   *  arrive after the page (a count never holds the editor back). */
  let opened: Record<string, number> | null = null;
  let people = 0;
  let countFailed = false;

  clear(pane);
  const fail = el("div", "app-hs-warn");
  fail.hidden = true;
  pane.appendChild(fail);

  const screensSec = settingsSection("Screens");
  const wordsSec = settingsSection("Words");
  pane.append(screensSec, wordsSec);
  const screensBox = el("div");
  const wordsBox = el("div");
  screensSec.appendChild(screensBox);
  wordsSec.appendChild(wordsBox);

  const changed = (): void => {
    fail.hidden = true;
    ctx.markDirty();
  };
  const ownCount = (s: HelpSurface): { own: number; stale: number } => {
    let own = 0;
    let stale = 0;
    for (const c of s.callouts) {
      const o = mine.words[c.id];
      if (!o) continue;
      own++;
      if (isStale(o, c)) stale++;
    }
    return { own, stale };
  };

  // ---- the screens: own words, the count of use, each one's link ------------
  const linkCell = (key: string, name: string): HTMLElement => {
    const cell = el("div", "app-hs-cell app-hs-link");
    const box = el("input", "app-input") as HTMLInputElement;
    box.type = "url";
    box.placeholder = "Web address (https)";
    box.setAttribute("aria-label", `Link for ${name}`);
    box.value = mine.links[key] ?? "";
    const open = el("a", "app-link", "Open") as HTMLAnchorElement;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    const bad = el("span", "app-hs-warn", "Start it with https://");
    const paint = (): void => {
      const v = box.value.trim();
      const ok = v !== "" && validLink(v);
      box.classList.toggle("app-hs-bad", v !== "" && !ok);
      bad.hidden = v === "" || ok;
      open.hidden = !ok;
      if (ok) open.href = v;
    };
    box.addEventListener("input", () => {
      const v = box.value.trim();
      if (v === "") delete mine.links[key];
      else mine.links[key] = v;
      paint();
      changed();
    });
    paint();
    cell.append(box, open, bad);
    return cell;
  };
  const drawScreens = (): void => {
    clear(screensBox);
    const grid = el("div", "app-hs-screens");
    for (const h of ["Screen", "Own words", "Opened help", "Link to more"]) grid.appendChild(el("div", "app-hs-th", h));
    grid.append(el("div", "app-hs-cell", "Every screen without its own"), el("div", "app-hs-cell"), el("div", "app-hs-cell"), linkCell("", "every screen without its own"));
    for (const s of surfaces) {
      const pick = el("button", "app-link app-hs-screen", s.title) as HTMLButtonElement;
      pick.type = "button";
      pick.setAttribute("aria-current", String(s.id === chosen));
      pick.addEventListener("click", () => choose(s.id));
      const { own, stale } = ownCount(s);
      const ownCell = el("div", "app-hs-cell", own === 0 ? "None" : `${own} of ${s.callouts.length}`);
      if (stale > 0) ownCell.append(" ", el("span", "app-hs-warn", `${stale} to check`));
      const seenCell = el("div", "app-hs-cell", countFailed ? "Not counted" : opened === null ? "…" : `${opened[s.id] ?? 0} of ${people}`);
      seenCell.title = "People who have opened help on this screen at least once, of the people on the roster";
      const name = el("div", "app-hs-cell");
      name.appendChild(pick);
      grid.append(name, ownCell, seenCell, linkCell(s.id, s.title));
    }
    screensBox.appendChild(grid);
  };

  // ---- one screen's callouts ----------------------------------------------------
  const rowOf = new Map<string, HTMLElement>();
  /** Overrides read against changed shipped words and kept ("Keep my words"). */
  const checked = new Set<string>();
  const drawWords = (): void => {
    clear(wordsBox);
    rowOf.clear();
    const s = surfaces.find((x) => x.id === chosen);
    if (!s) return;
    wordsBox.appendChild(el("div", "app-hs-head", s.title));
    const rows = el("div", "app-hs-rows");
    s.callouts.forEach((c, i) => {
      if (i > 0) rows.appendChild(el("div", "app-hs-sep"));
      const ownLabel = headingIsOwnLabel(c);
      const shipped = el("div", "app-hs-shipped");
      shipped.append(ownLabel ? el("div", "app-hs-ownlabel", "The control's own label") : el("div", "app-hs-title", c.title), el("div", undefined, c.text));
      const also = (screensOf.get(c.id) ?? []).filter((o) => o.id !== s.id);
      if (also.length > 0) shipped.appendChild(el("div", "app-hs-also", `Also on: ${also.map((o) => o.title).join(", ")}`));

      const own = el("div", "app-hs-own");
      const title = el("input", "app-input") as HTMLInputElement;
      title.maxLength = 60;
      title.placeholder = "Your heading";
      title.setAttribute("aria-label", `Your heading for callout ${i + 1}`);
      title.value = mine.words[c.id]?.title ?? "";
      const text = el("textarea", "app-input") as HTMLTextAreaElement;
      text.maxLength = 400;
      text.rows = 2;
      text.placeholder = "Your words";
      text.setAttribute("aria-label", `Your words for callout ${i + 1}`);
      text.value = mine.words[c.id]?.text ?? "";
      const under = el("div", "app-hs-under");
      const paint = (): void => {
        clear(under);
        const o = mine.words[c.id];
        if (!o) return;
        if (isStale(o, c)) {
          under.appendChild(el("span", "app-hs-warn", "The shipped words have changed since this was written."));
          // read against the new shipped words and still right: say so,
          // and the mark goes
          const keep = el("button", "app-link", "Keep my words") as HTMLButtonElement;
          keep.type = "button";
          keep.addEventListener("click", () => {
            checked.add(c.id);
            mine.words[c.id] = { ...o, was: shippedMark(c) };
            paint();
            drawScreens();
            changed();
          });
          under.appendChild(keep);
        }
        // the writing standard, as a quiet note: it never stops a save
        const seen = new Set<string>();
        for (const f of styleFaults({ title: ownLabel ? "" : (o.title ?? c.title), text: o.text ?? c.text }, allowOn.get(chosen) ?? [])) {
          const line = `${f.rule[0]!.toUpperCase()}${f.rule.slice(1)}: ${f.detail}`;
          if (seen.has(line)) continue;
          seen.add(line);
          under.appendChild(el("span", "app-settings-note", line));
        }
        const back = el("button", "app-link", "Use the shipped words") as HTMLButtonElement;
        back.type = "button";
        back.addEventListener("click", () => {
          title.value = "";
          text.value = "";
          delete mine.words[c.id];
          checked.delete(c.id);
          paint();
          drawScreens();
          changed();
        });
        under.appendChild(back);
      };
      const read = (): void => {
        const was = base.words[c.id];
        const o = ownFromBoxes(c, title.value, text.value, was && checked.has(c.id) ? { ...was, was: shippedMark(c) } : was);
        const had = mine.words[c.id] !== undefined;
        if (o) mine.words[c.id] = o;
        else delete mine.words[c.id];
        paint();
        if (had !== (o !== null)) drawScreens();
        changed();
      };
      title.addEventListener("input", read);
      text.addEventListener("input", read);
      if (!ownLabel) own.appendChild(title);
      own.append(text, under);
      paint();
      const num = el("div", "app-hs-num", String(i + 1));
      rows.append(num, shipped, own);
      rowOf.set(c.id, shipped);
    });
    wordsBox.appendChild(rows);
  };

  const choose = (id: string, callout = ""): void => {
    chosen = id;
    drawScreens();
    drawWords();
    const at = callout !== "" ? rowOf.get(callout) : undefined;
    if (at) {
      at.scrollIntoView({ block: "center" });
      at.classList.add("app-hs-flash");
    } else if (callout === "") wordsSec.scrollIntoView({ block: "nearest" });
  };

  // ---- find a callout on any screen -------------------------------------------
  const find = buildTypeAhead({
    placeholder: "Find a callout on any screen",
    inputClass: "app-input",
    noneWords: "No callout matches.",
    maxLocal: 12,
    local: (ql) =>
      surfaces.flatMap((s) =>
        s.callouts
          .map((c, i) => ({ c, i, o: mine.words[c.id] }))
          .filter(({ c, o }) => `${headingIsOwnLabel(c) ? "" : c.title} ${c.text} ${o?.title ?? ""} ${o?.text ?? ""}`.toLowerCase().includes(ql))
          .map(({ c, i, o }) => ({
            label: `${i + 1}. ${headingIsOwnLabel(c) ? firstWords(o?.text ?? c.text) : (o?.title ?? c.title)}`,
            sub: s.title,
            ...(o ? { tag: "own words" } : {}),
            run: () => choose(s.id, c.id),
          }))
      ),
  });
  find.el.classList.add("app-hs-find");
  screensSec.insertBefore(find.el, screensBox);

  drawScreens();
  drawWords();

  // ---- the count of use: after the page, and never in its way -------------
  void Promise.all([allHelpSeen(), listPeople()])
    .then(([records, roster]) => {
      opened = countSeen(records.map(parseSeen), surfaces.map((s) => s.id));
      people = Math.max(roster.length, records.length);
    })
    .catch(() => {
      countFailed = true;
    })
    .then(() => {
      if (pane.isConnected) drawScreens();
    });

  // ---- save, from the bar -------------------------------------------------------
  ctx.registerSave(async () => {
    const badLink = Object.entries(mine.links).find(([, v]) => !validLink(v));
    if (badLink) {
      fail.textContent = "Not saved. A link must be a web address that starts with https://";
      fail.hidden = false;
      fail.scrollIntoView({ block: "nearest" });
      return;
    }
    try {
      // only what was changed HERE goes onto what is kept now: another
      // super admin's save of a different callout stands
      const merged = mergeOwn(parseHelpOwn(await helpWordsJson()), base, mine);
      await saveHelpWordsJson(helpOwnJson(merged));
      base = merged;
      mine = copyOwn(merged);
      checked.clear();
      // help that is already loaded reads the words again at its next press
      window.dispatchEvent(new Event("ltk-help-own"));
      fail.hidden = true;
      ctx.markClean();
      drawScreens();
      drawWords();
    } catch (e) {
      fail.textContent = `Not saved. ${e instanceof Error ? e.message : String(e)}`;
      fail.hidden = false;
      fail.scrollIntoView({ block: "nearest" });
    }
  });
}

/** The start of a callout's words, for a callout headed by its control's
 *  own label (which the editor cannot read). */
function firstWords(text: string): string {
  const w = text.split(/\s+/);
  return w.length <= 6 ? text : `${w.slice(0, 6).join(" ")}…`;
}

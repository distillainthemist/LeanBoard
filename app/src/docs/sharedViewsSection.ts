// Settings → Document interfaces → "Saved views": the shared Documents
// views, by site (field-interface-plan-2026-11-29.md, stage 5, item 3).
// A view is still MADE and CHANGED in Documents; here it is renamed,
// put in order, moved (a super admin) and deleted. Over a `ViewsHost`,
// so the harness runs the same section on made-up views.

import { copyText } from "../../../shared/ui/clipboard";
import { clear, el } from "../../../shared/ui/dom";
import { showLoading } from "../loading";
import { promptConfirm, promptText } from "../prompts";
import { settingsSection } from "../settingsSection";
import { popMenu } from "./fieldUi/popMenu";
import { groupTitle, lossWords, mayManageShared, withMoved, withOrder, withRemoved, withRenamed } from "./sharedViews";
import { askSite } from "./siteChoice";
import type { SharedView } from "./views";

export interface ViewsHost {
  list: () => Promise<SharedView[]>;
  /** One change, made on the stored list as it stands; null = refused. */
  change: (op: (all: SharedView[]) => SharedView[] | null) => Promise<SharedView[] | null>;
  /** A view in words — its libraries and filters — once the Documents
   *  configuration has been read. */
  describe: () => Promise<(v: SharedView) => string>;
  link: (v: SharedView) => string;
  /** Open Documents in this view. */
  open: (v: SharedView) => void;
}

const btn = (label: string, cls: string): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};
const low = (s: string): string => s.trim().toLowerCase();
const said = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 200);

export function mountSharedViews(parent: HTMLElement, host: ViewsHost, me: { role: string; site: string }, sites: () => Promise<string[]>): void {
  const isSuper = me.role === "superadmin";
  // an admin is asked here as an admin; a controller manages in Documents
  const who = { role: me.role, site: me.site, isController: false };
  const sec = settingsSection("Saved views");
  parent.appendChild(sec);
  const box = el("div", "app-fb-list");
  const note = el("div", "app-fb-viewsnote", "");
  sec.append(note, box);
  let words: (v: SharedView) => string = () => "";
  let seq = 0;

  const fail = (title: string) => (e: unknown) => void promptConfirm({ title, note: said(e), hideCancel: true });

  /** A change, then the list again. A refusal (a name taken) says so. */
  const apply = async (op: (all: SharedView[]) => SharedView[] | null, refused: string): Promise<void> => {
    try {
      const next = await host.change(op);
      if (next === null) await promptConfirm({ title: "Nothing was changed", note: refused, hideCancel: true });
      else paint(next);
    } catch (e) {
      fail("It could not be saved")(e);
    }
  };

  const paint = (all: SharedView[]) => {
    clear(box);
    const shown = isSuper ? all : all.filter((v) => v.site === "" || low(v.site) === low(me.site));
    const names = [...new Set(shown.filter((v) => v.site !== "").map((v) => v.site))].sort((a, b) => (low(a) === low(me.site) ? -1 : low(b) === low(me.site) ? 1 : a.localeCompare(b)));
    const groups = [...names.map((s) => ({ site: s, rows: shown.filter((v) => low(v.site) === low(s)) })), { site: "", rows: shown.filter((v) => v.site === "") }].filter((g) => g.rows.length > 0);
    note.textContent = groups.length === 0 ? "No shared views yet. Save one from the views menu in Documents." : "";
    for (const g of groups) {
      box.appendChild(el("div", "app-section", groupTitle(g.site)));
      const may = mayManageShared(who, g.site);
      g.rows.forEach((v, i) => {
        const row = el("div", "app-fb-row");
        const text = el("div", "app-fb-rowwords");
        text.appendChild(el("div", "app-fb-rowname", v.name));
        const sub = words(v);
        if (sub !== "") text.appendChild(el("div", "app-fb-rowsub", sub));
        row.appendChild(text);
        if (may) {
          const up = btn("↑", "app-btn app-fb-arrow");
          up.setAttribute("aria-label", `Move ${v.name} up`);
          up.disabled = i === 0;
          const down = btn("↓", "app-btn app-fb-arrow");
          down.setAttribute("aria-label", `Move ${v.name} down`);
          down.disabled = i === g.rows.length - 1;
          const move = (dir: -1 | 1) => {
            up.disabled = down.disabled = true;
            void apply((list) => withOrder(list, v.site, v.name, dir), "");
          };
          up.addEventListener("click", () => move(-1));
          down.addEventListener("click", () => move(1));
          row.append(up, down);
        }
        const open = btn("Open", "app-btn");
        open.title = "Open Documents in this view";
        open.addEventListener("click", () => host.open(v));
        row.appendChild(open);
        const more = btn("⋮", "app-btn app-fb-more");
        more.setAttribute("aria-label", `More for ${v.name}`);
        more.addEventListener("click", () =>
          popMenu(more, [
            {
              label: "Copy link",
              run: () => void copyText(host.link(v)).then((ok) => (note.textContent = ok ? `Link to “${v.name}” copied.` : "The link could not be copied.")),
            },
            ...(may
              ? [
                  {
                    label: "Rename",
                    run: () =>
                      void promptText({ title: "Rename view", initial: v.name, required: "A name is needed.", confirmLabel: "Rename" }).then((to) => {
                        if (to === null || to.trim() === "" || to.trim() === v.name) return;
                        void apply((list) => withRenamed(list, v.site, v.name, to), `There is already a view called “${to.trim()}” for ${v.site === "" ? "the company" : v.site}.`);
                      }),
                  },
                ]
              : []),
            ...(isSuper
              ? [
                  {
                    label: "Move to…",
                    run: () =>
                      void (async () => {
                        const to = await askSite({ title: `Move “${v.name}” to…`, label: "To", sites: await sites(), mine: me.site, confirm: "Move", without: v.site });
                        if (to === null) return;
                        const taken = (await host.list().catch(() => all)).some((x) => low(x.site) === low(to) && x.name === v.name);
                        let as = "";
                        if (taken) {
                          // never over another view: a new name is asked for
                          const name = await promptText({ title: `${to === "" ? "The company" : to} already has a view called “${v.name}”`, initial: `${v.name} 2`, required: "A name is needed.", confirmLabel: "Move under this name" });
                          if (name === null || name.trim() === "") return;
                          as = name.trim();
                        }
                        void apply((list) => withMoved(list, v.site, v.name, to, as), `There is already a view of that name for ${to === "" ? "the company" : to}.`);
                      })(),
                  },
                ]
              : []),
            ...(may
              ? [
                  {
                    label: "Delete",
                    danger: true,
                    run: () =>
                      void promptConfirm({ title: `Delete the ${v.site === "" ? "company" : v.site} view “${v.name}”?`, note: lossWords(v.site), confirmLabel: "Delete", danger: true }).then((yes) => {
                        if (yes) void apply((list) => withRemoved(list, v.site, v.name), "");
                      }),
                  },
                ]
              : []),
          ])
        );
        row.appendChild(more);
        box.appendChild(row);
      });
    }
  };

  const mine = ++seq;
  const stop = showLoading(box);
  void Promise.all([host.list(), host.describe().catch(() => (): string => "")]).then(
    ([all, describe]) => {
      stop();
      if (mine !== seq) return;
      words = describe;
      paint(all);
    },
    (e) => {
      stop();
      note.textContent = `The shared views could not be read: ${said(e)}`;
    }
  );
}

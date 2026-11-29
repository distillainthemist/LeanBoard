// What a frontline person can do with a document beyond opening it
// (field-interface-plan-2026-11-29.md, stage 3, question 8): star it,
// copy its link, flag it for review — and, from the page's own menu,
// report a problem with the app. Each is the app's EXISTING
// feature — the document flag, the person's favourites — reached from
// the field page. Live code: the page takes it as `extras`.

import { el } from "../../../../shared/ui/dom";
import { docLinkUrl, docLinkUrlWork } from "../../links";
import { currentViewer } from "../../runtime";
import { controllerMembers } from "../accessGates";
import { renderListPage } from "../data";
import { flagAudience, flagOwners, reviewLevelsOf, rolePeopleOf } from "../docFlagsModel";
import { docsConfig } from "../docsStore";
import { libRoleInternal } from "../model";
import { docPrefs, toggleFavorite } from "../prefs";
import { DocRow, VERSION_FIELD, buildRenderViewXml } from "../rows";
import type { FavDoc } from "../views";
import type { FieldInterface } from "./model";
import { FieldExtras, withOwn } from "./page";
import { favouriteRows } from "../favouriteRows";
import { readInterface } from "./store";

const toast = (text: string): void => {
  const line = el("div", "app-fi-opening", text);
  document.body.appendChild(line);
  setTimeout(() => line.remove(), 4000);
};

/** "Flag for review": the document flag, raised from the field. Who
 *  hears is the register's own rule (`flagAudience`): the document's
 *  owners, else the document controllers. */
async function flag(d: FieldInterface, row: DocRow): Promise<void> {
  const myEmail = (currentViewer()?.email ?? "").toLowerCase();
  const { app, libraries } = await docsConfig();
  const lib = libraries.find((l) => l.listId.toLowerCase() === row.listId.toLowerCase());
  const site = app.siteUrl !== "" ? app.siteUrl : d.siteUrl;
  const dict = app.sites[Object.keys(app.sites)[0] ?? ""] ?? { columns: [] as { internal: string; role: string }[] };
  const siteOwner = dict.columns.find((c) => c.role === "owner")?.internal ?? "";
  const ownerCol = lib ? libRoleInternal(lib.config.columns, "owner", "") || (lib.config.columns.some((c) => c.internal === siteOwner) ? siteOwner : "") : "";
  // the list's row carries only what the list shows: read the owner fresh
  let src = row;
  if (ownerCol !== "") {
    const page = await renderListPage(site, row.listId, buildRenderViewXml({ idIn: [row.id], fields: [ownerCol], rowLimit: 1 })).catch(() => ({ rows: [] as DocRow[] }));
    if (page.rows.length > 0) src = page.rows[0];
  }
  const named = rolePeopleOf(src.values, ownerCol);
  const ctl = flagOwners(named, myEmail).length === 0 ? (await controllerMembers().catch(() => [])).map((m) => ({ name: m.name, email: m.email })) : [];
  const { recipients, label } = flagAudience(named, ctl, myEmail);
  const host = el("div", "app-dlghost");
  document.body.appendChild(host);
  const { openFlagDialog } = await import("../flagDialog");
  openFlagDialog({
    host,
    doc: { site, listId: row.listId, itemId: row.id, uid: row.uniqueId, name: row.name, version: src.values[VERSION_FIELD] ?? "" },
    levels: reviewLevelsOf(app),
    source: "register",
    recipients,
    recipientsLabel: label,
    link: docLinkUrlWork(row.listId, row.id),
    onRaised: () => toast(`“${row.name}” flagged for review. Its owners have been told.`),
  });
}

export function liveExtras(): FieldExtras {
  const whoId = currentViewer()?.objectId ?? "";
  // the person's favourites, read once for the page and kept in step
  // with what they star here
  let favs: FavDoc[] = [];
  let loaded: Promise<FavDoc[]> | null = null;
  const load = (): Promise<FavDoc[]> => {
    loaded ??= (whoId === "" ? Promise.resolve([] as FavDoc[]) : docPrefs(whoId).then((p) => p.favorites)).then((f) => (favs = f));
    loaded.catch(() => (loaded = null)); // a failed read must not stick
    return loaded;
  };
  void load().catch(() => undefined);
  return {
    docLink: (row) => (row.id > 0 && row.listId !== "" ? docLinkUrl(row.listId, row.id) : ""),
    flag: (d, row) => {
      void flag(d, row).catch((e) => toast(`The flag could not be opened: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}`));
    },
    // the app's own Report (issues/report.ts), saying where the person was
    reportProblem: (d, place) => {
      void import("../../issues/report").then(
        ({ openReportDialog }) => openReportDialog({ host: document.body, prefill: { context: { fieldInterface: d.name, place } } }),
        () => toast("The report could not be opened. Try again.")
      );
    },
    // the scanner (stage 7), loaded when Scan is pressed. A LeanBoard
    // link of another kind is opened only once the person presses for it
    scan: (on) => {
      let close: (() => void) | null = null;
      let cancelled = false;
      void Promise.all([import("./scan"), import("../../links")]).then(
        ([{ openScanner }, { routeForScanned }]) => {
          if (cancelled) return;
          close = openScanner({
            onPlace: on.place,
            onDoc: on.doc,
            // a phone's player may not say which app it is running: a link
            // is then followed only if what it names is in this app's data
            knowsInterface: async (id) => (await readInterface(id)) !== null,
            knowsLibrary: async (listId) => (await docsConfig()).libraries.some((l) => l.listId.toLowerCase() === listId.trim().toLowerCase()),
            onOther: (link) => {
              window.location.hash = routeForScanned(link.params);
            },
          });
        },
        () => toast("The scanner could not be loaded. Check the connection and try again.")
      );
      return () => {
        cancelled = true;
        close?.();
      };
    },
    // the favourites with the list's columns, read from each one's own
    // library (a favourite may come from any library, not only the
    // interface's)
    favourites: async (d) => {
      const mine = await load();
      if (mine.length === 0) return [];
      const { app, libraries } = await docsConfig();
      const site = app.siteUrl !== "" ? app.siteUrl : d.siteUrl;
      const lib = (listId: string) => libraries.find((l) => l.listId.toLowerCase() === listId.toLowerCase());
      const wanted = d.columns.map((c) => c.internal);
      const rows = await favouriteRows(
        mine,
        (listId) => {
          const carried = new Set([...(lib(listId)?.config.columns ?? []).map((c) => c.internal), VERSION_FIELD]);
          return wanted.filter((c) => carried.has(c));
        },
        (listId, xml) => renderListPage(site, listId, xml)
      );
      // "Library" and "Modified" are filled in by the page's own rule
      return rows.map((r) => withOwn(r, { title: lib(r.listId)?.config.title || lib(r.listId)?.name || "" }));
    },
    isFavourite: (row) => favs.some((f) => f.uniqueId === row.uniqueId),
    toggleFavourite: async (row) => {
      if (whoId === "") throw new Error("not signed in");
      favs = await toggleFavorite(whoId, { uniqueId: row.uniqueId, name: row.name, ext: row.ext, serverUrl: row.serverUrl, listId: row.listId });
      loaded = Promise.resolve(favs);
      return favs.some((f) => f.uniqueId === row.uniqueId);
    },
  };
}

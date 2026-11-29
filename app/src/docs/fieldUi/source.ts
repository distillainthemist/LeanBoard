// The field interface's LIVE source: SharePoint through the register's
// own feed, the stored definition, and the app's viewer. Kept apart
// from page.ts so the page itself pulls in no connector (the harness
// and the builder's preview hand it their own source).

import { el } from "../../../../shared/ui/dom";
import { fieldInterfaceCode, fieldInterfaceUrl } from "../../links";
import { driveIdFor, renderListPage } from "../data";
import { docsConfig } from "../docsStore";
import { paneLabels, sortByDictionary } from "../model";
import { DocRow, buildRenderViewXml } from "../rows";
import { openDocViewer } from "../viewer";
import type { FieldInterface } from "./model";
import { liveExtras } from "./actions";
import type { FieldExtras, FieldSource } from "./page";
import { readInterface } from "./store";

/** Open a document from a field list. The list's rows carry only the
 *  few columns it shows, so the whole row is read first — the viewer's
 *  properties then read as they do everywhere else. The Documents
 *  configuration is read HERE, at the moment of reading a document,
 *  never before the list. */
function openDocument(d: FieldInterface, row: DocRow, closed: () => void, extras: FieldExtras): () => void {
  let shut = false;
  let closeViewer: (() => void) | null = null;
  const line = el("div", "app-fi-opening", "Opening the document…");
  document.body.appendChild(line);
  const fail = (text: string) => {
    line.textContent = text;
    setTimeout(() => line.remove(), 5000);
  };
  void (async () => {
    for (let tries = 0; ; tries++) {
      try {
        const { app, libraries } = await docsConfig();
        const lib = libraries.find((l) => l.listId.toLowerCase() === row.listId.toLowerCase()) ?? libraries.find((l) => d.libraries.some((x) => x.listId === l.listId.toLowerCase()));
        if (lib === undefined) return fail("This document's library is not available to you.");
        const site = app.siteUrl !== "" ? app.siteUrl : d.siteUrl;
        // a favourite carries no item number: it is opened by its file,
        // as the Documents screen opens its own favourites
        const [page, driveId] = await Promise.all([
          row.id > 0
            ? renderListPage(site, lib.listId, buildRenderViewXml({ idIn: [row.id], fields: lib.config.columns.filter((c) => c.available).map((c) => c.internal), rowLimit: 1 }))
            : Promise.resolve({ rows: [row], next: "", error: "" }),
          driveIdFor(site, lib.listId),
        ]);
        // a transport failure comes back SOFT: thrown here so it is retried
        if (page.error !== "") throw new Error(page.error);
        if (shut) return line.remove();
        const full = page.rows[0];
        if (full === undefined) return fail("This document is no longer there, or you cannot see it.");
        const dict = app.sites[Object.keys(app.sites)[0] ?? ""] ?? { columns: [] };
        line.remove();
        closeViewer = openDocViewer({
          site,
          row: full,
          driveId,
          libraryName: lib.config.title !== "" ? lib.config.title : lib.name,
          askToWork: false,
          detailsOpen: false,
          // the person closed it themselves: the page takes its Back
          // entry out again
          onClose: () => {
            if (!shut) closed();
          },
          favorite: { isFav: () => extras.isFavourite(full), toggle: () => extras.toggleFavourite(full) },
          labels: paneLabels(lib.config.columns, dict),
          columns: sortByDictionary(
            lib.config.columns.filter((c) => c.available).map((c) => c.internal),
            dict.columns.map((c) => c.internal)
          ),
        });
        return;
      } catch (e) {
        if (shut) return line.remove();
        if (tries >= 2) return fail(`The document could not be opened: ${(e instanceof Error ? e.message : String(e)).slice(0, 160)}`);
        await new Promise((r) => setTimeout(r, 900));
      }
    }
  })();
  return () => {
    shut = true;
    line.remove();
    closeViewer?.();
  };
}

/** The builder's preview: the live feed and viewer, less a document's
 *  menu and "My favourites" — they are the same on every interface and
 *  nothing in the form changes them (stage 4, item 4). */
export function previewSource(): FieldSource {
  return { ...liveSource(), extras: undefined };
}

export function liveSource(): FieldSource {
  const extras = liveExtras();
  return {
    definition: readInterface,
    page: async (d, lib, ask, next, limit) => {
      // by name, in name order, the register's own query
      const xml = buildRenderViewXml({ termFilters: ask.termFilters, nameWords: ask.nameWords, fields: ask.fields, rowLimit: limit, sortName: true, asc: true });
      const p = await renderListPage(d.siteUrl, lib.listId, xml, next);
      return { rows: p.rows, next: p.next, error: p.error };
    },
    open: (d, row, closed) => openDocument(d, row, closed, extras),
    linkTo: fieldInterfaceUrl,
    codeTo: fieldInterfaceCode,
    extras,
  };
}

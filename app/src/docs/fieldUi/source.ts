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
import { openFailureWords } from "../openWords";
import { openDocViewer } from "../viewer";
import type { FieldInterface } from "./model";
import { liveExtras } from "./actions";
import type { FieldExtras, FieldSource } from "./page";
import { readInterface } from "./store";

/** Open a document from a field list — AS DOCUMENTS DOES: with the row
 *  in hand. The library's drive is resolved (cached after the first
 *  open of a library) and the viewer opens; the viewer reads the
 *  properties pane itself (`itemDetails`).
 *
 *  Until 2026-12-01 this first read the document's WHOLE row again,
 *  every column of its library, on the belief that the viewer needed
 *  it. It did not. That read was the heaviest request on the path and
 *  the only one Documents does not make; in production, where a
 *  library carries many person and term columns, it was slow and
 *  failed with a gateway error (issue review 2026-11-30, issue 1).
 *
 *  ONE case still reads: a row that names its document by item number
 *  alone (a scanned document code) has no file to open yet, so its
 *  file's own fields are read — no columns.
 *
 *  The Documents configuration is read HERE, at the moment of opening
 *  a document, never before the list. */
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
        // the row in hand opens the document. Only a row with no file
        // behind it yet (a scanned code: a library and an item number)
        // is read, and only for the file's own fields
        const [page, driveId] = await Promise.all([
          row.uniqueId === "" && row.id > 0
            ? renderListPage(site, lib.listId, buildRenderViewXml({ idIn: [row.id], fields: [], rowLimit: 1 }))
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
        if (tries >= 2) {
          // in words (the raw reply is for whoever looks at the console)
          console.warn("field interface: a document did not open", e);
          return fail(openFailureWords(e instanceof Error ? e.message : String(e)));
        }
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

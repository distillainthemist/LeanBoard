// Settings → Document interfaces, live: the builder's screen
// (builderUi.ts) over Dataverse, SharePoint and the app's own viewer.
// For site admins and super admins only (Ben, 2026-11-29).

import { clear } from "../../../../shared/ui/dom";
import { docsViewUrl, fieldInterfaceCode, fieldInterfaceUrl, stashDocView } from "../../links";
import type { RosterPerson } from "../../store/mappers";
import { leanBoardSites, loadBuilderContext, readScope, termNodes } from "./builderData";
import type { BuilderContext } from "./builderModel";
import { DirtyCtx, mountInterfaces } from "./builderUi";
import { previewSource } from "./source";
import { deleteInterface, listInterfaces, saveInterface, saveOrder, stampChecked } from "./store";
import { docsConfig } from "../docsStore";
import { siteKey } from "../model";
import { stashSharedOpen } from "../sharedViews";
import { changeSharedViews, sharedViews } from "../sharedViewsStore";
import { viewFilterWords } from "../viewFeed";
import { SharedView, encodeDocView, encodeNamedView, viewOrgPicks } from "../views";

/** A shared view in words: its libraries, then what it filters by. */
async function viewWords(): Promise<(v: SharedView) => string> {
  const { app, libraries } = await docsConfig();
  const dict = app.sites[siteKey(app.siteUrl)];
  const labelOf = (col: string): string => dict?.columns.find((c) => c.internal === col)?.label || col;
  return (v) => {
    const titleOf = (id: string): string => {
      const l = libraries.find((x) => x.listId.toLowerCase() === id.toLowerCase());
      return l ? l.config.title || l.name : "a library no longer in Documents";
    };
    // one library, a set of them, or all
    const lib = v.listId !== "" ? titleOf(v.listId) : v.libs.length > 0 ? v.libs.map(titleOf).join(", ") : "All libraries";
    // a pick of a term itself alone reads as its row does: "Casthouse only"
    const word = (f: { path: string[]; only?: boolean }): string => (f.path.length > 0 ? `${f.path[f.path.length - 1]}${f.only === true ? " only" : ""}` : "");
    const terms = [...viewOrgPicks(v).map(word), ...v.filters.map(word)].filter((t) => t !== "");
    return [lib, ...terms, ...viewFilterWords(v, labelOf), ...(v.nonCurrent ? ["drafts and superseded included"] : [])].join(" · ");
  };
}

export async function renderDocInterfaces(pane: HTMLElement, me: RosterPerson, ctx: DirtyCtx): Promise<void> {
  clear(pane);
  // the Documents configuration is read once for the visit to the tab
  let contextP: Promise<BuilderContext> | null = null;
  const context = (): Promise<BuilderContext> => {
    contextP ??= loadBuilderContext();
    contextP.catch(() => (contextP = null)); // a failed read must not stick
    return contextP;
  };
  mountInterfaces(
    pane,
    {
      me: { who: me.who, role: me.role, site: me.site },
      sites: leanBoardSites,
      context,
      nodes: async (setId) => termNodes((await context()).siteUrl, setId),
      scope: readScope,
      list: listInterfaces,
      save: (d, nowIso) => saveInterface(d, me.who, nowIso),
      remove: deleteInterface,
      saveOrder,
      stampChecked,
      preview: previewSource(),
      linkTo: fieldInterfaceUrl,
      codeTo: fieldInterfaceCode,
      views: {
        list: sharedViews,
        change: changeSharedViews,
        describe: viewWords,
        link: (v) => docsViewUrl(encodeDocView(v)),
        // by name, and saying whose view it is: Documents opens as "View ·
        // <name>" with Update offered to whoever may manage it
        open: (v) => {
          stashSharedOpen(v.site, v.name);
          stashDocView(encodeNamedView(v));
          window.location.hash = "#/";
        },
      },
    },
    ctx
  );
}

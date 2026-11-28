// Settings → Document interfaces, live: the builder's screen
// (builderUi.ts) over Dataverse, SharePoint and the app's own viewer.
// For site admins and super admins only (Ben, 2026-11-29).

import { clear } from "../../../../shared/ui/dom";
import { fieldInterfaceUrl } from "../../links";
import type { RosterPerson } from "../../store/mappers";
import { leanBoardSites, loadBuilderContext, readScope, termNodes } from "./builderData";
import type { BuilderContext } from "./builderModel";
import { DirtyCtx, mountInterfaces } from "./builderUi";
import { previewSource } from "./source";
import { deleteInterface, listInterfaces, saveInterface, saveOrder, stampChecked } from "./store";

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
    },
    ctx
  );
}

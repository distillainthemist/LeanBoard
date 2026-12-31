// Field interfaces in Dataverse: one row each in ben_ltkdocinterface
// (field-interface-plan-2026-11-29.md, decision A) — saved by itself,
// so two site admins saving at once cannot overwrite each other, and
// fetched alone, so the page reads one small row and nothing else.

import { Ben_ltkdocinterfacesService as DocinterfacesRows } from "../../generated/services/Ben_ltkdocinterfacesService";
import type { Ben_ltkdocinterfaces } from "../../generated/models/Ben_ltkdocinterfacesModel";
import { allWhere, eq, firstWhere, upsertWhere, removeRow } from "../../store/dv";
import { writing } from "../../store/changes";
import { FieldInterface, parseInterface, serializeInterface } from "./model";
import { placed } from "../../store/placed";

// the rows sit at places: read and written through the one door
const Ben_ltkdocinterfacesService = placed(DocinterfacesRows, "interfaces");

const TOPIC = "docinterfaces";

const fromRow = (r: Ben_ltkdocinterfaces): FieldInterface =>
  parseInterface(r.ben_definitionjson ?? "", { id: r.ben_interfaceid, name: r.ben_name ?? "", site: r.ben_site ?? "", order: r.ben_order ?? 0 });

/** One interface by the id its links carry; null = there is none. */
export async function readInterface(id: string): Promise<FieldInterface | null> {
  if (id.trim() === "") return null;
  const row = await firstWhere(Ben_ltkdocinterfacesService.getAll, eq("ben_interfaceid", id));
  return row ? fromRow(row) : null;
}

/** Every interface, in the admin's order then by name. The list is
 *  short (a site has a handful); who may see which is the caller's. */
export async function listInterfaces(): Promise<FieldInterface[]> {
  const rows = await allWhere(Ben_ltkdocinterfacesService.getAll);
  return rows.map(fromRow).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export { interfacesFor, mayEditInterface } from "./model";

export async function saveInterface(d: FieldInterface, who: string, nowIso: string): Promise<void> {
  const saved: FieldInterface = { ...d, savedAt: nowIso, savedBy: who };
  await writing(
    TOPIC,
    upsertWhere(Ben_ltkdocinterfacesService, eq("ben_interfaceid", d.id), (row) => row.ben_ltkdocinterfaceid, {
      ben_interfaceid: d.id,
      ben_name: d.name,
      ben_site: d.site,
      ben_order: d.order,
      ben_definitionjson: serializeInterface(saved),
      ben_modifiedbyname: who,
      ben_savedat: nowIso,
    })
  );
}

const updated = (res: { success?: boolean; error?: { message?: string } }): void => {
  if (res.success === false) throw new Error(res.error?.message ?? "The change could not be saved.");
};

/** The admin's order (stage 4, item 2): each id's place in the list,
 *  written to the row's own column — the definition is not rewritten,
 *  so a move never touches who saved it or when. */
export async function saveOrder(order: { id: string; order: number }[]): Promise<void> {
  await writing(
    TOPIC,
    (async () => {
      for (const o of order) {
        const row = await firstWhere(Ben_ltkdocinterfacesService.getAll, eq("ben_interfaceid", o.id), ["ben_ltkdocinterfaceid"]);
        if (row) updated(await Ben_ltkdocinterfacesService.update(row.ben_ltkdocinterfaceid, { ben_order: o.order } as never));
      }
    })()
  );
}

/** Check ran over a SAVED interface nobody had changed: its date is
 *  recorded, and who saved the interface, and when, stay as they were. */
export async function stampChecked(d: FieldInterface, nowIso: string): Promise<void> {
  const row = await firstWhere(Ben_ltkdocinterfacesService.getAll, eq("ben_interfaceid", d.id), ["ben_ltkdocinterfaceid"]);
  if (!row) return;
  await writing(TOPIC, Ben_ltkdocinterfacesService.update(row.ben_ltkdocinterfaceid, { ben_definitionjson: serializeInterface({ ...d, checkedAt: nowIso }) } as never).then(updated));
}

/** Upkeep of a saved definition (a term renamed in the term manager):
 *  the definition and the name are written, and who saved the
 *  interface, when, and its Check date stay as they were. */
export async function resaveDefinition(d: FieldInterface): Promise<void> {
  const row = await firstWhere(Ben_ltkdocinterfacesService.getAll, eq("ben_interfaceid", d.id), ["ben_ltkdocinterfaceid"]);
  if (!row) return;
  await writing(TOPIC, Ben_ltkdocinterfacesService.update(row.ben_ltkdocinterfaceid, { ben_definitionjson: serializeInterface(d) } as never).then(updated));
}

export async function deleteInterface(id: string): Promise<void> {
  const row = await firstWhere(Ben_ltkdocinterfacesService.getAll, eq("ben_interfaceid", id), ["ben_ltkdocinterfaceid"]);
  if (row) await writing(TOPIC, removeRow(Ben_ltkdocinterfacesService, row.ben_ltkdocinterfaceid));
}

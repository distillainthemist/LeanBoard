// Field interfaces in Dataverse: one row each in ben_ltkdocinterface
// (field-interface-plan-2026-11-29.md, decision A) — saved by itself,
// so two site admins saving at once cannot overwrite each other, and
// fetched alone, so the page reads one small row and nothing else.

import { Ben_ltkdocinterfacesService } from "../../generated/services/Ben_ltkdocinterfacesService";
import type { Ben_ltkdocinterfaces } from "../../generated/models/Ben_ltkdocinterfacesModel";
import { allWhere, eq, firstWhere, upsertWhere } from "../../store/dv";
import { writing } from "../../store/changes";
import { FieldInterface, parseInterface, serializeInterface } from "./model";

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

/** The interfaces a person at `site` is offered: their site's and the
 *  company-wide ones. Pure. */
export function interfacesFor(all: FieldInterface[], site: string): FieldInterface[] {
  const mine = site.trim().toLowerCase();
  return all.filter((d) => d.site === "" || d.site.trim().toLowerCase() === mine);
}

/** May this person change an interface? A super admin, any; a site
 *  admin or a document controller, their own site's — never the
 *  company-wide ones. Pure. */
export function mayEditInterface(who: { role: string; site: string; isController: boolean }, d: { site: string }): boolean {
  if (who.role === "superadmin") return true;
  if (d.site === "") return false;
  const same = d.site.trim().toLowerCase() === who.site.trim().toLowerCase();
  return same && (who.role === "siteadmin" || who.isController);
}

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

export async function deleteInterface(id: string): Promise<void> {
  const row = await firstWhere(Ben_ltkdocinterfacesService.getAll, eq("ben_interfaceid", id), ["ben_ltkdocinterfaceid"]);
  if (row) await writing(TOPIC, Ben_ltkdocinterfacesService.delete(row.ben_ltkdocinterfaceid));
}

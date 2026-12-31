// A message's MARKS (cards proposal 2026-12-15, piece 4) —
// `ben_ltkmessagemark`: one row for each thing that happens to a
// message at an organisation. Rows are only ever ADDED here; what
// stands is folded from them (`messages/marks.ts`). A card reads the
// marks of the messages it shows in one cached read.

import { Ben_ltkmessagemarksService as MessagemarksRows } from "../generated/services/Ben_ltkmessagemarksService";
import type { Ben_ltkmessagemarks } from "../generated/models/Ben_ltkmessagemarksModel";
import { nowIso } from "../../../shared/schema/id";
import { OrgRef, orgRef } from "../../../shared/schema/orgAddress";
import { MarkKind, markKindOf, MessageMark, parseMarkDetail } from "../messages/marks";
import type { Who } from "../messages/model";
import { allWhere, eq, removeRow } from "./dv";
import { memoRead, writing } from "./changes";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkmessagemarksService = placed(MessagemarksRows, "marks");

export const MARKS_TOPIC = "messageMarks";
/** How many messages one request asks for: a filter is an address, and
 *  an address has a length. */
const IDS_A_READ = 20;

function fromRow(r: Ben_ltkmessagemarks): MessageMark | null {
  const kind = markKindOf(r.ben_kind);
  if (kind === null || !r.ben_messageid) return null;
  return {
    rowId: r.ben_ltkmessagemarkid,
    messageId: r.ben_messageid,
    kind,
    org: orgRef(r.ben_company ?? "", r.ben_site ?? "", r.ben_department ?? "", r.ben_area ?? "", r.ben_team ?? ""),
    detail: parseMarkDetail(r.ben_detailjson),
    by: { whoId: r.ben_actorid ?? "", who: r.ben_actorname ?? "" },
    at: r.ben_at ?? (r as { createdon?: string }).createdon ?? "",
  };
}

/** Every mark of these messages. */
export async function listMarks(messageIds: string[]): Promise<MessageMark[]> {
  const ids = [...new Set(messageIds.filter((id) => id !== ""))].sort();
  if (ids.length === 0) return [];
  const rows = await memoRead(MARKS_TOPIC, ids.join(","), async () => {
    const out: Ben_ltkmessagemarks[] = [];
    for (let i = 0; i < ids.length; i += IDS_A_READ) {
      const some = ids.slice(i, i + IDS_A_READ);
      out.push(...(await allWhere(Ben_ltkmessagemarksService.getAll, some.map((id) => eq("ben_messageid", id)).join(" or "))));
    }
    return out;
  });
  return rows.map(fromRow).filter((k): k is MessageMark => k !== null);
}

/** Add a mark. Its organisation is the one it is about — for a send,
 *  the one it was sent FROM. */
export async function addMark(messageId: string, kind: MarkKind, org: OrgRef, detail: Record<string, unknown>, actor: Who): Promise<void> {
  const made = await writing(
    MARKS_TOPIC,
    Ben_ltkmessagemarksService.create({
      ben_name: `${kind} ${messageId}`.slice(0, 200),
      ben_messageid: messageId,
      ben_kind: kind,
      ben_company: org.company,
      ben_site: org.site,
      ben_department: org.department,
      ben_area: org.area,
      ben_team: org.team,
      ben_detailjson: JSON.stringify(detail),
      ben_actorid: actor.whoId,
      ben_actorname: actor.who,
      ben_at: nowIso(),
    } as never)
  );
  if (made.success === false) throw new Error(made.error?.message ?? "it could not be saved");
}

/** Change the words of a thread entry, by its writer: the one change
 *  made to a mark that exists. The rest of its detail stands, and it
 *  is stamped as edited. */
export async function editEntry(k: { rowId: string; detail: Record<string, unknown> }, text: string): Promise<void> {
  const done = await writing(MARKS_TOPIC, Ben_ltkmessagemarksService.update(k.rowId, { ben_detailjson: JSON.stringify({ ...k.detail, text, edited: nowIso() }) } as never));
  if (done.success === false) throw new Error(done.error?.message ?? "it could not be saved");
}

/** Delete thread entries: a question with its answers, or one entry. */
export async function deleteEntries(rowIds: string[]): Promise<void> {
  for (const id of rowIds) await writing(MARKS_TOPIC, removeRow(Ben_ltkmessagemarksService, id));
}

/** Take a message's marks away with it (a message that is deleted). */
export async function removeMarksOf(messageId: string): Promise<void> {
  if (messageId === "") return;
  const rows = await allWhere(Ben_ltkmessagemarksService.getAll, eq("ben_messageid", messageId), ["ben_ltkmessagemarkid"]);
  for (const r of rows) await writing(MARKS_TOPIC, removeRow(Ben_ltkmessagemarksService, r.ben_ltkmessagemarkid)).catch(() => undefined);
}

/** Send a message from `from` to these organisations (keys), and take
 *  it off those: one mark each way, so a send is one row however many
 *  organisations it names. */
export async function sendMessage(messageId: string, from: OrgRef, plan: { add: string[]; remove: string[] }, actor: Who): Promise<void> {
  if (plan.remove.length > 0) await addMark(messageId, "off", from, { orgs: plan.remove }, actor);
  if (plan.add.length > 0) await addMark(messageId, "to", from, { orgs: plan.add }, actor);
}

/** Sign off for an organisation: "delivered to our people" (walk item
 *  4). `rev` is the asking it is given under; `forWho` names its owners
 *  when the signer is not one of them. */
export async function signOff(messageId: string, org: OrgRef, rev: number, forWho: string, actor: Who): Promise<void> {
  await addMark(messageId, "signed", org, { rev, forWho, note: "" }, actor);
}

/** Take a sign-off back. The row that signed stays: a line is kept. */
export async function takeBack(messageId: string, org: OrgRef, actor: Who): Promise<void> {
  await addMark(messageId, "unsigned", org, {}, actor);
}

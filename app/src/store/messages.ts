// Cascaded messages (cards proposal 2026-12-15, piece 4) —
// `ben_ltkmessage`, one row a message. The row holds what its WRITER
// sets; what happens to it at an organisation is a mark
// (`ben_ltkmessagemark`, read and written beside this from stage B).
//
// A card reads EVERY message of its site in one cached read, without
// the details (the words are read when a message is opened): which are
// running, started or past is worked out from the dates, on every
// paint, and nothing is written on the day a message starts. Every
// write goes through writing().

import { Ben_ltkmessagesService as MessagesRows } from "../generated/services/Ben_ltkmessagesService";
import type { Ben_ltkmessages } from "../generated/models/Ben_ltkmessagesModel";
import { nowIso } from "../../../shared/schema/id";
import { OrgRef, orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { cleanDetails, cleanLine, dayOf, Message, messageErrors, parseMessageData, serializeMessageData, Who } from "../messages/model";
import { allWhere, eq, removeRow } from "./dv";
import { memoRead, writing } from "./changes";
import { placed } from "./placed";

// the rows sit at places: read and written through the one door
const Ben_ltkmessagesService = placed(MessagesRows, "messages");

export const MESSAGES_TOPIC = "messages";

/** What a list reads: everything but the words. */
const LIST_COLUMNS = ["ben_ltkmessageid", "ben_name", "ben_company", "ben_site", "ben_department", "ben_area", "ben_team", "ben_starts", "ben_due", "ben_endedat", "ben_authorid", "ben_authorname", "ben_at", "ben_datajson", "createdon"];

function fromRow(r: Ben_ltkmessages): Message {
  return {
    rowId: r.ben_ltkmessageid,
    line: r.ben_name ?? "",
    details: r.ben_details ?? "",
    starts: dayOf(r.ben_starts),
    due: dayOf(r.ben_due),
    org: orgRef(r.ben_company ?? "", r.ben_site ?? "", r.ben_department ?? "", r.ben_area ?? "", r.ben_team ?? ""),
    by: { whoId: r.ben_authorid ?? "", who: r.ben_authorname ?? "" },
    at: r.ben_at ?? (r as { createdon?: string }).createdon ?? "",
    endedAt: r.ben_endedat ?? "",
    data: parseMessageData(r.ben_datajson),
  };
}

const siteFilter = (company: string, site: string): string => `${eq("ben_company", company)} and ${eq("ben_site", site)}`;

/** Every message written anywhere in a site, WITHOUT its details —
 *  what a card and Past messages list from. */
export async function listSiteMessages(company: string, site: string): Promise<Message[]> {
  if (site === "") return [];
  const rows = await memoRead(MESSAGES_TOPIC, orgKey(orgRef(company, site)), () => allWhere(Ben_ltkmessagesService.getAll, siteFilter(company, site), LIST_COLUMNS));
  return rows.map(fromRow);
}

/** One message in full, read afresh: what its popup opens on, so a save
 *  never writes back words read a minute ago. null = it is gone. */
export async function getMessage(rowId: string): Promise<Message | null> {
  if (rowId === "") return null;
  const got = await Ben_ltkmessagesService.get(rowId);
  if (got.success === false || !got.data) return null;
  return fromRow(got.data);
}

export interface MessageDraft {
  line: string;
  details: string;
  starts: string;
  due: string;
}

const fields = (d: MessageDraft) => ({
  ben_name: cleanLine(d.line),
  ben_details: cleanDetails(d.details),
  ben_starts: d.starts,
  ben_due: d.due,
});

const refuse = (d: MessageDraft): void => {
  const errs = Object.values(messageErrors(d));
  if (errs.length > 0) throw new Error(errs.join(" "));
};

/** Write a message at an organisation (a team's included). */
export async function createMessage(org: OrgRef, draft: MessageDraft, actor: Who): Promise<Message> {
  refuse(draft);
  const at = nowIso();
  const made = await writing(
    MESSAGES_TOPIC,
    Ben_ltkmessagesService.create({
      ...fields(draft),
      ben_company: org.company,
      ben_site: org.site,
      ben_department: org.department,
      ben_area: org.area,
      ben_team: org.team,
      ben_authorid: actor.whoId,
      ben_authorname: actor.who,
      ben_at: at,
      ben_datajson: serializeMessageData({ rev: 0, endedBy: null }),
    } as never)
  );
  if (made.success === false || !made.data) throw new Error(made.error?.message ?? "the message could not be saved");
  return fromRow(made.data);
}

/** Save a change to a message's own fields. Its data (which asking this
 *  is, who ended it) is written only when the caller changed it. */
export async function saveMessage(m: Message, draft: MessageDraft, data?: Message["data"]): Promise<Message> {
  refuse(draft);
  const done = await writing(MESSAGES_TOPIC, Ben_ltkmessagesService.update(m.rowId, { ...fields(draft), ...(data ? { ben_datajson: serializeMessageData(data) } : {}) } as never));
  if (done.success === false) throw new Error(done.error?.message ?? "the message could not be saved");
  return { ...m, line: cleanLine(draft.line), details: cleanDetails(draft.details), starts: draft.starts, due: draft.due, ...(data ? { data } : {}) };
}

/** End a message by hand (walk item 8): it leaves every card, nothing
 *  more is owed, and Past messages keeps it. */
export async function endMessage(m: Message, actor: Who): Promise<Message> {
  const endedAt = nowIso();
  const data = { ...m.data, endedBy: { whoId: actor.whoId, who: actor.who } };
  const done = await writing(MESSAGES_TOPIC, Ben_ltkmessagesService.update(m.rowId, { ben_endedat: endedAt, ben_datajson: serializeMessageData(data) } as never));
  if (done.success === false) throw new Error(done.error?.message ?? "the message could not be ended");
  return { ...m, endedAt, data };
}

/** Bring an ended message back: it runs again from where it stood. */
export async function resumeMessage(m: Message): Promise<Message> {
  const data = { ...m.data, endedBy: null };
  const done = await writing(MESSAGES_TOPIC, Ben_ltkmessagesService.update(m.rowId, { ben_endedat: "", ben_datajson: serializeMessageData(data) } as never));
  if (done.success === false) throw new Error(done.error?.message ?? "the message could not be brought back");
  return { ...m, endedAt: "", data };
}

/** Delete a message and its links and files. Offered only for one that
 *  was never sent (the screen's rule): a sent message is ENDED, so what
 *  was signed stays on record. */
export async function deleteMessage(m: Message): Promise<void> {
  const [{ removeAttachmentsOf }, { removeMarksOf }] = await Promise.all([import("./attachments"), import("./messageMarks")]);
  await removeAttachmentsOf({ kind: "message", id: m.rowId });
  await removeMarksOf(m.rowId);
  await writing(MESSAGES_TOPIC, removeRow(Ben_ltkmessagesService, m.rowId));
}

// THE check-in (Ben, 2026-12-30): every version the app makes goes
// through `checkInStamped`, which writes DMS Version and Title inside the
// check-out and then checks in. Nothing else calls `checkInFile` but the
// ingestion library's own edits and the probes (versionStamp.test.ts
// scans). The rules are versionStampModel.ts.
//
// A stamp SharePoint refuses never stops the check-in: a column set up
// wrongly would otherwise lock every document in the library. The person
// is told, the health report lists the document, and the next step the
// app takes on it puts it right.

import { docsConfig } from "./docsStore";
import { isRegisterLibrary, libRoleInternal, spErrorText, validateItemErrors } from "./model";
import { lookUntil, timed } from "./late";
import { checkInFile, fetchCheckInState, fetchFileStamp, fetchListRules, SpResult, validateUpdateListItem } from "./sp";
import { nextVersion, stampText, titleOf } from "./versionStampModel";

type FormValue = { FieldName: string; FieldValue: string };

/** The stamp gives up after this long, and the check-in goes on. */
const STAMP_MS = 12_000;
/** So does the question whether the version is to be a major one. */
const RULES_MS = 6_000;

/** Wait for `p`, but no longer than `ms`. */
async function inTime<T>(p: Promise<T>, ms: number, late: T): Promise<T> {
  let clock: ReturnType<typeof setTimeout> | undefined;
  const end = new Promise<T>((resolve) => {
    clock = setTimeout(() => resolve(late), ms);
  });
  const r = await Promise.race([p, end]);
  clearTimeout(clock);
  return r;
}

/** Does the library count versions, and minor ones, and is a version
 *  hidden from readers until it is approved? Asked once a sitting. */
interface LibraryRules {
  versions: boolean;
  minors: boolean;
  moderated: boolean;
  /** SharePoint did say whether the library uses content approval. */
  told: boolean;
}
const rules = new Map<string, Promise<LibraryRules>>();
function rulesOf(site: string, listId: string): Promise<LibraryRules> {
  const key = `${site}|${listId}`.toLowerCase();
  let hit = rules.get(key);
  if (hit === undefined) {
    hit = fetchListRules(site, listId).then((r) => {
      if (!r.ok) throw new Error(spErrorText(r.status));
      const d = (r.data ?? {}) as { EnableVersioning?: unknown; EnableMinorVersions?: unknown; EnableModeration?: unknown };
      return { versions: d.EnableVersioning === true, minors: d.EnableMinorVersions === true, moderated: d.EnableModeration === true, told: typeof d.EnableModeration === "boolean" };
    });
    hit.catch(() => rules.delete(key));
    rules.set(key, hit);
  }
  return hit;
}

/** Does the library hold a version back from readers until it is
 *  approved? null = SharePoint would not say, asked twice, which is never
 *  "no": a step that took it for no left readers on the old version and
 *  said it was done (2026-12-31). The answer a step already holds is
 *  used; a refusal is never kept. */
export async function contentApproval(site: string, listId: string): Promise<{ on: boolean | null; why: string }> {
  let why = "";
  for (let turn = 0; turn < 2; turn++) {
    try {
      const r = await inTime<LibraryRules | null>(rulesOf(site, listId), RULES_MS, null);
      if (r !== null && r.told) return { on: r.moderated, why: "" };
      why = r === null ? "SharePoint did not answer in time." : "SharePoint gave no answer.";
      if (r !== null) rules.delete(`${site}|${listId}`.toLowerCase());
    } catch (e) {
      why = e instanceof Error ? e.message : String(e);
    }
  }
  return { on: null, why };
}

/** The library's DMS Version column ("" = it has none), or null where
 *  its files are not stamped at all: an ingestion library holds files on
 *  their way in, and they are stamped where they land. */
async function stampColumn(listId: string): Promise<string | null> {
  const id = listId.toLowerCase();
  const lib = (await docsConfig()).libraries.find((l) => l.listId.toLowerCase() === id);
  if (lib === undefined) return "";
  return !isRegisterLibrary(lib) ? null : libRoleInternal(lib.config.columns, "dmsVersion");
}

interface StampTarget {
  site: string;
  listId: string;
  serverUrl: string;
  /** ONLY what a person typed about this version; "" = nobody typed. */
  words: string;
  major: boolean;
}

/** What to write under the check-out, as form values. */
async function stampValues(t: StampTarget): Promise<FormValue[]> {
  const column = await stampColumn(t.listId);
  if (column === null) return [];
  const [file, lib] = await Promise.all([fetchFileStamp(t.site, t.serverUrl), column !== "" ? rulesOf(t.site, t.listId) : null]);
  if (file.error !== "") throw new Error(file.error);
  const out: FormValue[] = [];
  const title = titleOf(file.name);
  if (title !== "") out.push({ FieldName: "Title", FieldValue: title });
  if (lib !== null && lib.versions) {
    const version = nextVersion(file.label, lib.minors, t.major);
    if (version === "") throw new Error("The document's version number could not be read.");
    out.push({ FieldName: column, FieldValue: stampText(version, t.words) });
  }
  return out;
}

/** Write them: "" or SharePoint's reason. One refused field refuses the
 *  whole call, so then each is tried by itself. */
async function writeStamp(t: StampTarget & { itemId: number }): Promise<string> {
  const values = await stampValues(t);
  if (values.length === 0) return "";
  const write = async (v: FormValue[]): Promise<string> => {
    const r = await validateUpdateListItem(t.site, t.listId, t.itemId, v, false);
    const errs = validateItemErrors(r.data);
    if (r.ok && errs.length === 0) return "";
    return errs.map((e) => `${e.field}: ${e.message}`).join("; ") || spErrorText(r.status);
  };
  const all = await write(values);
  if (all === "" || values.length === 1) return all;
  const each: string[] = [];
  for (const v of values) {
    const why = await write([v]);
    if (why !== "") each.push(why);
  }
  return each.join("; ");
}

export interface CheckInResult extends SpResult {
  /** Why DMS Version or Title was not written; "" = both were. */
  stamp: string;
  /** SharePoint gave no answer in time, and the document was read back:
   *  "notLanded" = it is still checked out; "unsure" = it could not be
   *  told, so nothing may be given back or tried again blindly. A late
   *  one that DID land is `ok`. */
  late?: "notLanded" | "unsure";
}

export const UNSURE_CHECK_IN = "LeanBoard could not tell whether the document was checked in. Open it again and look at its version before you do anything more with it.";

/** One line of words, as SharePoint may give them back. */
const plain = (s: string): string => s.replace(/\s+/g, " ").trim();

/** The check-in, and what became of one that gave no answer in time. */
async function settledCheckIn(o: { site: string; serverUrl: string; comment: string; major: boolean }): Promise<SpResult & Pick<CheckInResult, "late">> {
  const res = await timed(checkInFile(o.site, o.serverUrl, o.comment, o.major), "Check-in");
  if (res.late !== true) return { ok: res.ok, status: res.status, data: res.data };
  let out: boolean | null = null;
  const landed = await lookUntil(async () => {
    const s = await fetchCheckInState(o.site, o.serverUrl);
    if (s === null) return null;
    out = s.out;
    // still held: it may be on its way, so it is looked at again
    return s.out ? null : plain(s.comment) === plain(o.comment);
  });
  if (landed === true) return { ok: true, status: "", data: null };
  if (landed === null && out === true) return { ok: false, status: "SharePoint did not answer in time, and the document was not checked in", data: null, late: "notLanded" };
  return { ok: false, status: UNSURE_CHECK_IN, data: null, late: "unsure" };
}

/** Stamp, then check in. `quiet`: a road over many documents says the
 *  refusal itself (`stamp`); any other road's person is told here.
 *
 *  `publishes`: the step publishes this version for readers straight
 *  after (`publishReaderFacing`). Under content approval it is then a
 *  MAJOR one from the start. SharePoint approves only what is pending,
 *  and a minor check-in is a draft: the publish fell to the forms
 *  engine, which made a second version, 3.0 after 2.1, with no comment
 *  and the stamp of the first (Ben's rename, 2026-12-30). */
export async function checkInStamped(input: StampTarget & { itemId: number; comment: string; quiet?: boolean; publishes?: boolean }): Promise<CheckInResult> {
  const asMajor =
    !input.major &&
    input.publishes === true &&
    (await inTime(
      rulesOf(input.site, input.listId).then(
        (r) => r.moderated && r.minors,
        () => false
      ),
      RULES_MS,
      false
    ));
  const o = { ...input, major: input.major || asMajor };
  const stamp = await inTime(
    writeStamp(o).catch((e: unknown) => spErrorText(e instanceof Error ? e.message : String(e))),
    STAMP_MS,
    "SharePoint did not answer in time."
  );
  const res = await settledCheckIn(o);
  if (res.ok && stamp !== "" && o.quiet !== true) void tellNotStamped(o.serverUrl, stamp);
  return { ...res, stamp };
}

/** The one sentence for a stamp that was refused. */
export const notStampedWords = (why: string): string => `Its DMS Version or Title was not updated: ${why.slice(0, 240)}`;

async function tellNotStamped(serverUrl: string, why: string): Promise<void> {
  const { promptConfirm } = await import("../prompts");
  await promptConfirm({
    title: `“${serverUrl.slice(serverUrl.lastIndexOf("/") + 1)}” is checked in`,
    note: `${notStampedWords(why)} The next step on the document in LeanBoard writes it again.`,
    confirmLabel: "Close",
    hideCancel: true,
  });
}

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
import { checkInFile, fetchFileStamp, fetchListRules, SpResult, validateUpdateListItem } from "./sp";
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
}
const rules = new Map<string, Promise<LibraryRules>>();
function rulesOf(site: string, listId: string): Promise<LibraryRules> {
  const key = `${site}|${listId}`.toLowerCase();
  let hit = rules.get(key);
  if (hit === undefined) {
    hit = fetchListRules(site, listId).then((r) => {
      if (!r.ok) throw new Error(spErrorText(r.status));
      const d = (r.data ?? {}) as { EnableVersioning?: unknown; EnableMinorVersions?: unknown; EnableModeration?: unknown };
      return { versions: d.EnableVersioning === true, minors: d.EnableMinorVersions === true, moderated: d.EnableModeration === true };
    });
    hit.catch(() => rules.delete(key));
    rules.set(key, hit);
  }
  return hit;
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
  const res = await checkInFile(o.site, o.serverUrl, o.comment, o.major);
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

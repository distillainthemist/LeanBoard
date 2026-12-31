// A document in a SharePoint held in memory, which does what the real one
// was measured to do (docs/sharepoint-writes.md): content approval and
// minor versions on, a number that counts the check-out, an Approve that
// takes only what is pending. A call can be refused, or LAND WITH NO
// ANSWER in time (`silent`).

export interface Version {
  label: string;
  status: string;
  content: string;
  /** 0 approved, 2 pending, 3 draft. */
  mod: number;
  comment: string;
  author: string;
}
const TERMS: Record<string, string> = { Draft: "t-draft", "In review": "t-review", "Awaiting owner approval": "t-owner", Approved: "t-approved" };
const STAGES: Record<string, string> = { "t-draft": "draft", "t-review": "inReview", "t-owner": "inOwnerApproval", "t-approved": "approved" };
export const stageOfTerm = (id: string, label: string): never => (STAGES[id !== "" ? id : (TERMS[label] ?? "")] ?? "") as never;

export const v = (label: string, status: string, content: string, mod: number, comment = "", author = "Kat Lee"): Version => ({ label, status, content, mod, comment, author });

interface State {
  versions: Version[];
  held: { by: string; email: string; copy: Version } | null;
  /** What the columns hold beside the status. */
  fields: Record<string, unknown>;
  people: Record<string, { title: string; email: string }[]>;
  calls: string[];
  writes: Record<string, unknown>[];
  refuse: Map<string, string>;
  /** These land, and never answer. */
  silent: Set<string>;
  /** These neither land nor answer until `land()`. */
  stuck: Set<string>;
  waiting: (() => void)[];
  moderated: boolean;
  /** Can a version's own status be read? */
  versionStatus: boolean;
}
export const w: State = {} as State;
export const ME = { name: "Ann Lee", email: "ann@x.test", objectId: "me" };
export const SITE = "https://x.test/sites/d";
export const URL_ = "/sites/d/L/Crane.docx";
let site = 0;
/** A site of its own for each test: a library's rules are asked once. */
export let SITE_NOW = SITE;

export function world(versions: Version[], over: Partial<State> = {}): void {
  SITE_NOW = `${SITE}${++site}`;
  Object.assign(w, { versions, held: null, fields: {}, people: {}, calls: [], writes: [], refuse: new Map(), silent: new Set(), stuck: new Set(), waiting: [], moderated: true, versionStatus: true }, over);
}
export const now = (): Version => w.held?.copy ?? w.versions[w.versions.length - 1];
/** What readers are given. */
export const readers = (): Version | undefined => [...w.versions].reverse().find((x) => !w.moderated || x.mod === 0);
export const hold = (who: { name: string; email: string }): void => {
  const c = w.versions[w.versions.length - 1];
  const [a, b] = c.label.split(".").map(Number);
  w.held = { by: who.name, email: who.email, copy: { ...c, label: `${a}.${b + 1}`, mod: 3, comment: "", author: who.name } };
};

const ok = (data: unknown = null) => ({ ok: true, status: "", data });
const no = (status: string) => ({ ok: false, status, data: null });
const never = <T>(): Promise<T> => new Promise<T>(() => undefined);
/** One call: refused, silent, stuck, or done. */
async function call<T>(name: string, work: () => T): Promise<T> {
  w.calls.push(name);
  const why = w.refuse.get(name);
  if (why !== undefined) return no(why) as T;
  if (w.stuck.has(name)) return new Promise<T>((resolve) => w.waiting.push(() => resolve(work())));
  const r = work();
  return w.silent.has(name) ? never<T>() : r;
}
/** What was stuck lands now, and answers. */
export const land = (): void => {
  w.stuck.clear();
  for (const f of w.waiting.splice(0)) f();
};

const listed = () => {
  const c = now();
  const people = Object.fromEntries(Object.entries(w.people).map(([k, list]) => [k, list.map((p) => ({ id: "9", ...p }))]));
  return {
    ID: "7", UniqueId: "{U7}", FileLeafRef: "Crane.docx", FileRef: URL_, FSObjType: "0",
    Status: { Label: c.status, TermID: TERMS[c.status] },
    _UIVersionString: c.label, _ModerationStatus: c.mod === 0 ? "Approved" : c.mod === 2 ? "Pending" : "Draft",
    CheckoutUser: w.held === null ? "" : [{ title: w.held.by, email: w.held.email }],
    Editor: [{ id: "1", title: c.author, email: c.author === ME.name ? ME.email : "kat@x.test" }],
    ...people,
  };
};

export const sp = {
  spRequest: async (_s: string, _m: string, uri: string) => {
    if (uri.includes("RenderListDataAsStream")) return call("feed", () => ok({ Row: [listed()] }));
    if (/\/versions\?/.test(uri)) {
      const status = /,Status\b/.test(uri);
      if (status && !w.versionStatus) return no("The field 'Status' does not exist.");
      const all = w.held === null ? w.versions : [...w.versions, w.held.copy];
      return call("versions", () => ok({ value: [...all].reverse().map((x, i) => ({ VersionLabel: x.label, IsCurrentVersion: i === 0, CheckInComment: x.comment, Editor: { LookupValue: x.author }, OData__x005f_ModerationStatus: x.mod, ...(status ? { Status: { Label: "14", TermGuid: TERMS[x.status] } } : {}) })) }));
    }
    return no(`not in this world: ${uri}`);
  },
  fetchListItem: async () => call("item", () => ok({ Id: 7, Status: { Label: "14", TermGuid: TERMS[now().status] }, ...w.fields })),
  fetchRegionalSettings: async () => call("regional", () => ok({ LocaleId: 3081 })),
  fetchListRules: async () => call("rules", () => ok({ EnableVersioning: true, EnableMinorVersions: true, EnableModeration: w.moderated })),
  fetchFileVersions: async () => ok({ value: w.versions.slice(0, -1).map((x) => ({ VersionLabel: x.label })) }),
  fetchFileStamp: async () => ({ label: now().label, name: "Crane.docx", error: "" }),
  fetchFileInfo: async () => call("info", () => ok({ CheckOutType: w.held === null ? 2 : 0 })),
  fetchCheckInState: async () => (w.refuse.has("state") ? null : { out: w.held !== null, comment: now().comment }),
  fetchFileItemState: async () => call("moderation", () => ok({ OData__ModerationStatus: now().mod })),
  fetchVersionLabel: async () => now().label,
  fetchFileByUid: async () => ({ url: URL_, name: "Crane.docx", error: "" }),
  checkOutFile: async () =>
    call("out", () => {
      if (w.held !== null) return no(`The file is checked out for editing by ${w.held.email}.`);
      hold(ME);
      return ok();
    }),
  undoCheckOut: async () =>
    call("undo", () => {
      if (w.held === null) return no("The file is not checked out.");
      w.held = null;
      return ok();
    }),
  checkInFile: async (_s: string, _u: string, comment: string, major: boolean) =>
    call("in", () => {
      if (w.held === null) return no("The file is not checked out.");
      const [a] = w.held.copy.label.split(".").map(Number);
      w.versions.push({ ...w.held.copy, label: major ? `${a + 1}.0` : w.held.copy.label, mod: w.moderated ? (major ? 2 : 3) : 0, comment, author: ME.name });
      w.held = null;
      return ok();
    }),
  approveFile: async () =>
    call("approve", () => {
      if (w.held !== null || now().mod !== 2) return no("The file is not pending.");
      now().mod = 0;
      return ok();
    }),
  restoreFileVersion: async (_s: string, _u: string, label: string) =>
    call("restore", () => {
      const from = w.versions.find((x) => x.label === label);
      if (w.held === null || from === undefined) return no("You must first check out this document.");
      Object.assign(w.held.copy, { status: from.status, content: from.content });
      return ok();
    }),
  connectorPatchItem: async (_s: string, _l: string, _i: number, p: Record<string, unknown>) =>
    call("patch", () => {
      if (w.held === null) return no("The file is not checked out.");
      const s = p.Status as { Value?: string } | undefined;
      if (s?.Value !== undefined) w.held.copy.status = s.Value;
      w.writes.push(p);
      return ok();
    }),
  validateUpdateListItem: async (_s: string, _l: string, _i: number, f: { FieldName: string; FieldValue: string }[]) => {
    if (f[0]?.FieldName === "_ModerationStatus") return call("forms", () => no("No right to approve."));
    return call("write", () => {
      if (w.held === null) return no("The file is not checked out.");
      w.writes.push(Object.fromEntries(f.map((x) => [x.FieldName, x.FieldValue])));
      return ok({ value: [] });
    });
  },
};

/** What a row on the screen says of the document at `at`. */
export const rowAt = (at: Version) => ({
  id: 7, uniqueId: "u7", name: "Crane.docx", ext: "docx", serverUrl: URL_, listId: "l1", modified: "", checkoutName: "", checkoutEmail: "",
  values: { Status: at.status, "Status#termid": TERMS[at.status], _UIVersionString: at.label } as Record<string, string>,
});
export const asked = (at: Version, held = false) => ({
  site: SITE_NOW, listId: "l1", itemId: 7, statusInternal: "Status", stageOfTerm,
  offered: { stage: stageOfTerm(TERMS[at.status], ""), version: at.label, held },
  refresh: () => void w.calls.push("refresh"),
});

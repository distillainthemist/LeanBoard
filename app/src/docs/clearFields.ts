// What an Edit properties save CLEARS (issue review 2026-12-21, issue 4).
// PURE. Until then the form never wrote an empty field ("Empty fields
// are left unchanged"), so a value put on by mistake could not be taken
// off: a controller could not blank a MOS area a bulk change had set,
// and removing a document's last tag saved nothing. The ingestion grid,
// the Excel round trip and the bulk change already treat a saved value
// that is emptied as a clear; this is the same rule for the form.

import type { AddFieldValue } from "./model";

/** What the form knows of one field when Save is pressed. */
export interface FieldAtSave {
  internal: string;
  kind: AddFieldValue["kind"];
  /** A multi-value term column (tags). */
  multi?: boolean;
  required: boolean;
  /** The editor holds nothing now. */
  empty: boolean;
  /** The document had a value in this field when the form opened. */
  hadValue: boolean;
  /** The editor was seen holding a value in this sitting: its saved
   *  value ARRIVED. A term field's value lands a moment after the form
   *  opens, and a Save pressed in that moment must not read as "the
   *  person emptied it". */
  seenFilled: boolean;
  /** A field the form manages by a rule of its own (the document id,
   *  Importance): never cleared here. */
  managed?: boolean;
}

/** A field's saved value, as the form was prefilled with it. */
export function hadValue(initial: { text?: string; people?: unknown[]; term?: { termId: string }; terms?: unknown[] } | undefined): boolean {
  if (initial === undefined) return false;
  return (initial.text ?? "").trim() !== "" || (initial.people?.length ?? 0) > 0 || (initial.term?.termId ?? "") !== "" || (initial.terms?.length ?? 0) > 0;
}

/** The fields this save clears: one that had a value, that the person
 *  emptied in this sitting, and that may be blank. */
export function clearedFields(fields: FieldAtSave[]): AddFieldValue[] {
  return fields
    .filter((f) => f.empty && f.hadValue && f.seenFilled && !f.required && f.managed !== true)
    .map((f) => ({ internal: f.internal, kind: f.kind, clear: true, ...(f.multi === true ? { multi: true } : {}) }));
}

/** Did the person change this field since the form opened? A save writes
 *  only those (Ben, 2026-12-31, "Fix the 35"): it wrote every field as
 *  it was when the form opened, and so took back what somebody else had
 *  changed meanwhile. */
export function touchedField(read: AddFieldValue, initial: { text?: string; people?: { email: string }[]; term?: { termId: string }; terms?: { termId: string }[] } | undefined): boolean {
  const ids = (list: { termId?: string }[]): string => list.map((t) => (t.termId ?? "").trim().toLowerCase()).filter((x) => x !== "").sort().join(";");
  if (read.kind === "person") {
    const mails = (list: { email: string }[] | undefined): string => (list ?? []).map((p) => p.email.trim().toLowerCase()).filter((x) => x !== "").sort().join(";");
    return mails(read.people) !== mails(initial?.people);
  }
  if (read.kind === "taxonomy") {
    const now = read.multi === true && read.terms !== undefined ? read.terms : [{ termId: read.termId ?? "" }];
    const was = initial?.terms !== undefined && read.multi === true ? initial.terms : initial?.term !== undefined ? [initial.term] : [];
    return ids(now) !== ids(was);
  }
  const text = (v: string | undefined): string => (v ?? "").replace(/\r\n?/g, "\n").trim();
  return text(read.text) !== text(initial?.text);
}

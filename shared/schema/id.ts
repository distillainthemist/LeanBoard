/** Short unique id for elements created inside a control. */
export function newId(prefix = "n"): string {
  return prefix + Math.random().toString(36).slice(2, 10);
}

/** Today's date as yyyy-mm-dd (local time) — the toolkit's date format. */
export function todayIso(): string {
  const d = new Date();
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The same time of day, `n` calendar days on (or back). THE one way to
 *  step a day (2027-01-01): 24 hours is not a day on the two Sundays the
 *  clocks change. Stepping back 24 hours from the Monday after they go
 *  forward gave the Saturday, and stepping on from the Sunday they go
 *  back gave the Sunday again. */
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds());
}

/** The day a stored instant fell on, by this person's clock: its first ten
 *  letters are the day in London. */
export function dayOf(iso: string): string {
  const d = new Date(iso);
  if (iso.length <= 10 || Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const p = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Current instant as an ISO timestamp, for envelope meta.updated. */
export function nowIso(): string {
  return new Date().toISOString();
}

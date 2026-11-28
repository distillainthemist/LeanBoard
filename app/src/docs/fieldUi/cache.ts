// What the field interface keeps ON THE DEVICE (plan question 9: "fast
// to find, always fresh to read"): an interface's definition, so its
// tiles show at once on a return visit, and the last list seen at each
// place, shown at once with the time it was fetched. A DOCUMENT is
// never kept — it always comes from SharePoint.
//
// Pure over a storage it is handed, so it is tested without a browser;
// every read and write is guarded, because a device may refuse storage
// (a private window, a full quota) and the page must still open.

export interface KeyValue {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const PREFIX = "ltk.fieldui.";
const defKey = (id: string) => `${PREFIX}def.${id}`;
const listKey = (id: string, place: string) => `${PREFIX}list.${id}.${place}`;
/** The lists kept per interface, oldest dropped first. */
export const LISTS_KEPT = 12;
/** Rows kept of one list — a first screenful and more, not the library. */
export const ROWS_KEPT = 200;

export interface KeptList<T> {
  at: string;
  rows: T[];
  /** Were there more rows than were kept or fetched? */
  more: boolean;
}

export function keepDefinition(store: KeyValue | null, id: string, json: string): void {
  try {
    store?.setItem(defKey(id), json);
  } catch {
    /* no room, or no storage: the page reads the row instead */
  }
}

export function keptDefinition(store: KeyValue | null, id: string): string {
  try {
    return store?.getItem(defKey(id)) ?? "";
  } catch {
    return "";
  }
}

/** Forget an interface on this device (it was deleted, or its link no
 *  longer names one). */
export function forgetInterface(store: KeyValue | null, id: string): void {
  try {
    store?.removeItem(defKey(id));
    for (const place of indexOf(store, id)) store?.removeItem(listKey(id, place));
    store?.removeItem(`${PREFIX}index.${id}`);
  } catch {
    /* nothing kept, nothing to forget */
  }
}

function indexOf(store: KeyValue | null, id: string): string[] {
  try {
    const raw = store?.getItem(`${PREFIX}index.${id}`) ?? "";
    const v: unknown = raw === "" ? [] : JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Keep the list seen at a place. The newest LISTS_KEPT places are
 *  kept; a full device drops this list rather than failing the page. */
export function keepList<T>(store: KeyValue | null, id: string, place: string, list: KeptList<T>): void {
  try {
    if (!store) return;
    const kept: KeptList<T> = { at: list.at, rows: list.rows.slice(0, ROWS_KEPT), more: list.more || list.rows.length > ROWS_KEPT };
    store.setItem(listKey(id, place), JSON.stringify(kept));
    const index = [place, ...indexOf(store, id).filter((p) => p !== place)];
    for (const old of index.slice(LISTS_KEPT)) store.removeItem(listKey(id, old));
    store.setItem(`${PREFIX}index.${id}`, JSON.stringify(index.slice(0, LISTS_KEPT)));
  } catch {
    /* kept nothing */
  }
}

export function keptList<T>(store: KeyValue | null, id: string, place: string): KeptList<T> | null {
  try {
    const raw = store?.getItem(listKey(id, place)) ?? "";
    if (raw === "") return null;
    const v = JSON.parse(raw) as { at?: unknown; rows?: unknown; more?: unknown };
    if (typeof v.at !== "string" || !Array.isArray(v.rows)) return null;
    return { at: v.at, rows: v.rows as T[], more: v.more === true };
  } catch {
    return null;
  }
}

/** "Fetched at 10:42" / "Fetched yesterday at 16:05" / a date — the line
 *  over a list shown from the device. */
export function fetchedWords(atIso: string, now: Date): string {
  const at = new Date(atIso);
  if (Number.isNaN(at.getTime())) return "";
  const time = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (day(at) === day(now)) return `Fetched at ${time}`;
  if (day(at) === day(yesterday)) return `Fetched yesterday at ${time}`;
  return `Fetched on ${at.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} at ${time}`;
}

/** The device's storage, or null where there is none to use. */
export function deviceStore(): KeyValue | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

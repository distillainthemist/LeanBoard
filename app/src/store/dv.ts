// Thin helpers over the generated Dataverse services — OData string
// escaping, first-match queries, and upsert-by-column emulation (the
// generated clients expose create/update by GUID; our tables carry
// alternate keys, so the store queries by the key column then creates or
// updates).

import { answered, readEnded, readStarted } from "./reads";

export interface ListResult<T> {
  /** The SDK's IOperationResult flag. A REFUSED call resolves with
   *  success:false — it does not reject. */
  success?: boolean;
  data?: T[];
  error?: { message?: string };
  /** The SDK's token for the next page; absent on the last page. */
  skipToken?: string;
}

export interface OneResult<T> {
  success?: boolean;
  data?: T;
  error?: { message?: string };
}

/**
 * Refuse to read failure as emptiness. A denied Dataverse call RESOLVES
 * with success:false, so `result.data ?? []` turns "permission denied"
 * into an empty table — which is how a user missing a table privilege
 * saw "Standard documents haven't been set up yet" instead of the real
 * refusal (production, 2026-08-05). Only an explicit false throws;
 * absent means a source that never reports the flag.
 *
 * WRITES TOO (2026-12-29): a bare `Service.update(…)` that nobody looks
 * at says "saved" over a refusal. Every write in the stores is settled.
 */
export function settle<R extends { success?: boolean; error?: { message?: string } }>(
  result: R,
  what: string
): R {
  if (result.success === false) {
    throw new Error(
      `Dataverse ${what} failed: ${result.error?.message ?? "unknown error"}`
    );
  }
  return result;
}

/** A generated service, as `removeRow` takes it. */
interface Removes {
  delete(id: string): Promise<unknown>;
}

/**
 * Delete a row, and throw where Dataverse refused. The generated `delete`
 * answers nothing: the SDK tells it `success: false` and it drops that, so
 * a mark taken off read as saved and came back (2026-12-31). The answer is
 * taken from the client the service itself uses. A row that is no longer
 * there is what was wanted.
 */
export async function removeRow(service: Removes, id: string): Promise<void> {
  const own = service as unknown as { client?: { deleteRecordAsync?: (table: string, id: string) => Promise<unknown> }; dataSourceName?: string };
  const result = own.client?.deleteRecordAsync && own.dataSourceName ? await own.client.deleteRecordAsync(own.dataSourceName, id) : await service.delete(id);
  const r = (result ?? {}) as OneResult<unknown>;
  if (r.success === false && /0x80040217|does not exist/i.test(r.error?.message ?? "")) return;
  settle(r, "delete");
}

/** Escape a value for an OData string literal. */
export function odata(value: string): string {
  return value.replace(/'/g, "''");
}

export function eq(column: string, value: string): string {
  return `${column} eq '${odata(value)}'`;
}

type GetAll<T> = (options?: {
  filter?: string;
  select?: string[];
  orderBy?: string[];
  top?: number;
  maxPageSize?: number;
  skipToken?: string;
}) => Promise<ListResult<T>>;

/** The page the SDK is asked for (Dataverse's ceiling is 5000; the SDK's
 *  own default is 500). */
export const READ_PAGE_SIZE = 5000;
/** The most rows one "all" read will follow pages for — a guard against
 *  a runaway table, not a budget (production's roster crossed the SDK's
 *  500-row first page on 2026-11-01). */
export const READ_ROWS_CAP = 50_000;

export async function firstWhere<T>(
  getAll: GetAll<T>,
  filter: string,
  select?: string[]
): Promise<T | null> {
  // counted in and out (store/reads.ts): "the screen has finished its
  // own loading" is read from here
  readStarted();
  try {
    const result = settle(await answered(getAll({ filter, top: 1, select })), "read");
    return result.data?.[0] ?? null;
  } finally {
    readEnded();
  }
}

/** EVERY matching row. The SDK's retrieveMultiple returns ONE page (500
 *  rows by default) and a skip token for the next; until 2026-11-01 this
 *  read the first page only, so a roster past 500 people showed 500. The
 *  pages are asked for at Dataverse's ceiling and followed to the end. */
export async function allWhere<T>(
  getAll: GetAll<T>,
  filter?: string,
  select?: string[],
  orderBy?: string[]
): Promise<T[]> {
  const out: T[] = [];
  let skipToken: string | undefined;
  readStarted();
  try {
    for (;;) {
      const result = settle(await answered(getAll({ filter, select, orderBy, maxPageSize: READ_PAGE_SIZE, ...(skipToken ? { skipToken } : {}) })), "read");
      const page = result.data ?? [];
      out.push(...page);
      const next = result.skipToken;
      if (!next || page.length === 0 || out.length >= READ_ROWS_CAP) return out;
      skipToken = next;
    }
  } finally {
    readEnded();
  }
}

/**
 * The write half of an upsert when the caller has ALREADY read the row
 * (an action's save reads it to merge what others wrote, 2026-11-17) —
 * update it, or create when there is none. Returns the row's GUID.
 */
export async function writeKnown<TFields extends object, TRow>(
  service: {
    create: (record: never) => Promise<OneResult<TRow>>;
    update: (id: string, fields: never) => Promise<OneResult<TRow>>;
  },
  existing: TRow | null,
  idOf: (row: TRow) => string,
  fields: TFields
): Promise<string> {
  if (existing) {
    const id = idOf(existing);
    settle(await service.update(id, fields as never), "update");
    return id;
  }
  const created = settle(await service.create(fields as never), "create");
  const row = created.data;
  if (!row) throw new Error("create returned no row");
  return idOf(row);
}

/**
 * Upsert emulation: find by filter; update the matched row's GUID or
 * create. Returns the row's GUID.
 */
export async function upsertWhere<TFields extends object, TRow>(
  // the generated services require FULL base types on create (statecode
  // etc. are marked required); never-typed params keep this helper
  // assignable while callers pass their typed sparse field objects
  service: {
    getAll: GetAll<TRow>;
    create: (record: never) => Promise<OneResult<TRow>>;
    update: (id: string, fields: never) => Promise<OneResult<TRow>>;
  },
  filter: string,
  idOf: (row: TRow) => string,
  fields: TFields,
  /** Lay the write over the row as it stands NOW (a field several people
   *  append to — an action's comments). Updates only. */
  merge?: (existing: TRow, fields: TFields) => TFields
): Promise<string> {
  const existing = await firstWhere(service.getAll, filter);
  if (existing) {
    const id = idOf(existing);
    settle(await service.update(id, (merge ? merge(existing, fields) : fields) as never), "update");
    return id;
  }
  const created = settle(await service.create(fields as never), "create");
  const row = created.data;
  if (!row) throw new Error(`create returned no row for filter ${filter}`);
  return idOf(row);
}

/** How many writes of one job travel at once. */
const WRITES_TOGETHER = 6;

/**
 * One write an item, a few at a time (2026-12-29: a meeting's cards were
 * made one after another). It ends only when EVERY write has: a caller
 * that clears up after a failure must not have some still landing behind
 * it. The first failure is then thrown.
 */
export async function eachTogether<T>(items: T[], write: (item: T) => Promise<unknown>, atOnce = WRITES_TOGETHER): Promise<void> {
  const waiting = [...items];
  const failed: unknown[] = [];
  const lane = async () => {
    while (waiting.length > 0 && failed.length === 0) {
      const item = waiting.shift() as T;
      await write(item).catch((err: unknown) => failed.push(err));
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, lane));
  if (failed.length > 0) throw failed[0];
}

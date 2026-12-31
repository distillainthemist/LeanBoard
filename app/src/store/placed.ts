// THE ONE DOOR to every table whose rows sit at a PLACE (2026-12-29).
//
// A store wraps the generated service in `placed(service, table)` and
// uses nothing else (a test scans for one that does not), and goes on
// holding a place by its names, as every screen does. This turns the two
// into each other:
//
//   a READ  brings the names on a row to the names of today, by the id
//           the row holds (shared/schema/places.ts has the rule);
//   a WRITE puts the place's id beside the names it writes;
//   a QUERY by a site's or a company's name asks for the names it had
//           before as well: a row's names are a copy, and one that a
//           rename has not reached yet must still be found.
//
// With no places (the setup has not run) every one of these does nothing.

import type { PlaceBook } from "../../../shared/schema/places";
import { places, placesAfresh } from "./places";
import { PLACE_TABLES, PlaceTable, PlaceTableKey, askedNow, isPlaced, rowNow, selectNow, toWrite } from "./placeRows";
import { settle } from "./dv";

type Row = Record<string, unknown>;
interface Raw {
  getAll(o?: { filter?: string; select?: string[] }): Promise<{ success?: boolean; data?: unknown[] }>;
  get(id: string, o?: { select?: string[] }): Promise<{ success?: boolean; data?: unknown }>;
  create(record: never): Promise<unknown>;
  update(id: string, fields: never): Promise<unknown>;
}

/** The fields of a write with the place's id. A place this window has not
 *  heard of yet (made a moment ago in another) is asked for once. */
async function written(t: PlaceTable, fields: Row, whole: () => Promise<Row>): Promise<Row> {
  let book = await places();
  if (book.empty) return fields;
  // a write of SOME of the names means nothing without the others
  // (brought to the names of today first; the id it had is not carried,
  // because the names being written are what was chosen)
  const row = t.levels.every((l) => `ben_${l}` in fields) || !isPlaced(t, fields) ? fields : { ...rowNow(t, await whole(), book), ben_placeid: null, ...fields };
  if (toWrite(t, row, book).unknown) book = await placesAfresh().catch(() => book);
  const out = toWrite(t, row, book).row;
  return Object.fromEntries(Object.entries(out).filter(([k]) => k in fields || (isPlaced(t, fields) && (k === "ben_placeid" || t.levels.some((l) => k === `ben_${l}`)))));
}

export function placed<S>(service: S, table: PlaceTableKey): S {
  const raw = service as unknown as Raw;
  const t: PlaceTable = PLACE_TABLES[table];
  const over = {
    getAll: async (o?: { filter?: string; select?: string[] }) => {
      const asked = o?.filter;
      // a query with no place in it need not wait for the places
      const first = asked !== undefined && /ben_(site|company) eq/.test(asked) ? await places() : null;
      const go = (book: PlaceBook | null) => raw.getAll({ ...o, ...(asked !== undefined && book ? { filter: askedNow(asked, book) } : {}), ...(o?.select ? { select: selectNow(t, o.select, book) } : {}) });
      const early = first === null && o?.select !== undefined && isPlaced(t, Object.fromEntries(o.select.map((k) => [k, 1])));
      const [book, r] = first !== null ? [first, await go(first)] : early ? await places().then(async (b) => [b, await go(b)] as const) : await Promise.all([places(), go(null)]);
      if (book.empty || !r.data) return r;
      return { ...r, data: r.data.map((x) => rowNow(t, x as Row, book)) };
    },
    get: async (id: string, o?: { select?: string[] }) => {
      const [book, r] = await Promise.all([places(), raw.get(id, o)]);
      return book.empty || !r.data ? r : { ...r, data: rowNow(t, r.data as Row, book) };
    },
    create: async (record: Row) => raw.create((await written(t, record, async () => ({}))) as never),
    update: async (id: string, fields: Row) =>
      raw.update(
        id,
        (await written(t, fields, async () => {
          const r = settle(await raw.get(id, { select: [...t.levels.map((l) => `ben_${l}`), "ben_placeid"] }), "read");
          return (r.data ?? {}) as Row;
        })) as never
      ),
    delete: (id: string) => (raw as unknown as { delete(id: string): Promise<void> }).delete(id),
    // what `removeRow` (dv.ts) asks for the answer of a delete
    client: (raw as unknown as { client?: unknown }).client,
    dataSourceName: (raw as unknown as { dataSourceName?: string }).dataSourceName,
    getMetadata: (o: unknown) => (raw as unknown as { getMetadata(o: unknown): unknown }).getMetadata(o),
  };
  return over as unknown as S;
}

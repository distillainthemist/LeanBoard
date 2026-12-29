// Who has which card open now (ben_ltkcardopen; two people on one card,
// 2026-12-29). One row a window, made as a card opens and deleted as it is
// left. Read and written by live/watch.ts, which holds every rule.

import { Ben_ltkcardopensService as Rows } from "../generated/services/Ben_ltkcardopensService";
import type { Ben_ltkcardopens } from "../generated/models/Ben_ltkcardopensModel";
import type { OpenRow, OpenState, WatchStore } from "../live/watch";
import { allWhere, eq, settle } from "./dv";

const COLUMNS = ["ben_ltkcardopenid", "ben_name", "ben_whoid", "ben_idle", "ben_mark", "modifiedon"];
/** A row this old was never taken away: its window is long gone. */
const LEFT_BEHIND = 10 * 60_000;

const rowOf = (r: Ben_ltkcardopens): OpenRow => ({
  id: r.ben_ltkcardopenid,
  whoId: r.ben_whoid ?? "",
  who: r.ben_name ?? "",
  idle: (r.ben_idle as unknown) === true,
  mark: r.ben_mark ?? "",
  at: Date.parse(r.modifiedon ?? "") || 0,
});

/** The rows of one card, for one window. `cardKey` is the card's record,
 *  or board|card where its readings live in the series. */
export function cardOpenStore(cardKey: string, me: { whoId: string; who: string }): WatchStore {
  let beat = 0;
  const fields = (s: OpenState) => ({ ben_idle: s.idle, ben_mark: s.mark, ben_beat: String(++beat) });
  const remove = (id: string) => Rows.delete(id);
  return {
    rows: async () => (await allWhere(Rows.getAll, eq("ben_cardkey", cardKey), COLUMNS)).map(rowOf),
    add: async (s) => {
      const made = settle(await Rows.create({ ben_cardkey: cardKey, ben_name: me.who.slice(0, 200) || "?", ben_whoid: me.whoId, ...fields(s) } as never), "create");
      if (!made.data) throw new Error("create returned no row");
      // rows of this person's that no window took away. Quiet, and never
      // waited for: they are not shown either way
      const mine = rowOf(made.data);
      if (me.whoId !== "" && mine.at > 0)
        void allWhere(Rows.getAll, eq("ben_whoid", me.whoId), COLUMNS)
          .then((rows) => Promise.all(rows.map(rowOf).filter((r) => mine.at - r.at > LEFT_BEHIND).map((r) => remove(r.id))))
          .catch(() => undefined);
      return mine.id;
    },
    update: async (id, s) => void settle(await Rows.update(id, fields(s) as never), "update"),
    remove,
  };
}

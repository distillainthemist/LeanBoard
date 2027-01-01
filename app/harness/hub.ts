// The REAL hub (screens/hub.ts) over the in-memory Dataverse: what the
// Actions tab does when the person comes back to it (2026-12-29).
//   ?n=40       how many of the viewer's own actions
//   ?zone=Pacific/Auckland   the site's own clock (2027-01-01)
//   #/actions   the tab to open on
// `colleague(i, { words, due })` changes a row as someone else would, with
// nothing told to this window; `someone(table, words, patch)` does it to a
// row of any table that holds those words (patch null = deleted), and
// `library.rename / add / remove` to a document in SharePoint, which
// hubSharePoint.ts stands in for. `log()` lists every request made since
// it was last asked, by table: a look is "table?", a read "table".
// `reads()` counts the reads of actions made
// since it was last asked. `slow(ms)` holds each read that long.
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { mountHub } from "../src/screens/hub";
import { upsertActions } from "../src/store/actions";
import { newAction } from "../../shared/schema/actions";
import { setActionViewerProvider } from "../../shared/ui/actionLinkProvider";
import { saveMeetingBoard } from "../src/store/boards";
import { saveSiteSettings } from "../src/store/config";
import { saveDriver } from "../src/store/valueDrivers";
import { newNode } from "../src/improvement/vdt/model";
import { seed } from "./prioritiesSeed";
import { dump, getClient } from "./dataverseStub";

import { DOCS_SITE, installSharePoint } from "./hubSharePoint";

const n = Number(new URLSearchParams(location.search).get("n") ?? "40");
const day = (k: number): string => {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

void (async () => {
  await detectHost();
  await seed();
  setActionViewerProvider(() => ({ whoId: "u1", who: "Ben Pechey" }));
  const make = (words: string, due: string, who: { whoId: string; who: string }) => {
    const a = newAction({ source: "leanhub", sourceId: "" });
    a.instanceId = `hub:${who.whoId}`;
    a.description = words;
    a.due = due;
    a.assignees = [{ ...who, done: false }];
    return a;
  };
  await upsertActions([
    ...Array.from({ length: n }, (_, i) => make(`Task ${i}`, day(i + 1), { whoId: "u1", who: "Ben Pechey" })),
    make("Priya's task", day(3), { whoId: "u2", who: "Priya Deol" }),
  ]);
  // a meeting every day at 08:00, and a value driver tree of three
  const zone = new URLSearchParams(location.search).get("zone") ?? "";
  if (zone !== "") await saveSiteSettings("Weipa", { timezone: zone, accent: "", rosterPatternsJson: "[]" });
  await saveMeetingBoard(
    "mt-1",
    JSON.stringify({
      cardType: "MeetingScheduler",
      title: "Morning huddle",
      config: { category: "daily", daysOfWeek: "Mon,Tue,Wed,Thu,Fri,Sat,Sun", timeOfDay: new URLSearchParams(location.search).get("at") ?? "23:30", daysPrior: 7, columns: "Chair" },
      meeting: { purpose: "Start the day", org: { site: "Weipa", department: "Mining", area: "" }, owner: { whoId: "u1", who: "O'Brien, Ben" }, participants: [{ whoId: "u1", who: "O'Brien, Ben" }] },
    })
  );
  const top = { ...newNode("Weipa", "", "Tonnes"), cadence: "monthly" as const, unit: "t" };
  await saveDriver(top);
  await saveDriver({ ...newNode("Weipa", top.id, "Yield"), cadence: "weekly" as const, unit: "%" });
  await saveDriver({ ...newNode("Weipa", top.id, "Flow"), cadence: "monthly" as const, unit: "kL" });
  const client = getClient({}) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
  const real = client.retrieveMultipleRecordsAsync.bind(client);
  let count = 0;
  let hold = 0;
  client.retrieveMultipleRecordsAsync = async (...a: unknown[]) => {
    const out = await real(...a);
    if (String(a[0]).toLowerCase().includes("ltkaction")) {
      count += 1;
      if (hold > 0) await new Promise((r) => setTimeout(r, hold));
    }
    return out;
  };
  let asked: string[] = [];
  const counted = client.retrieveMultipleRecordsAsync;
  client.retrieveMultipleRecordsAsync = async (...a: unknown[]) => {
    asked.push(String(a[0]).replace(/^ben_ltk/, "") + ((a[1] as { count?: boolean } | undefined)?.count === true ? "?" : ""));
    return counted(...a);
  };
  const library = await installSharePoint((what) => asked.push(what));
  const table = Object.keys(dump() as object).find((k) => /ltkactions?$/i.test(k)) ?? "";
  Object.assign(window, {
    library,
    site: DOCS_SITE,
    log: () => {
      const n = new Map<string, number>();
      for (const x of asked) n.set(x, (n.get(x) ?? 0) + 1);
      asked = [];
      return [...n].map(([k, v]) => (v > 1 ? `${k} x${v}` : k)).join(", ");
    },
    someone: (name: string, words: string, patch: Record<string, unknown> | null) => {
      const key = Object.keys(dump() as object).find((k) => new RegExp(`ltk${name}$`, "i").test(k)) ?? "";
      const rows = dump(key) as Record<string, unknown>[] | undefined;
      const row = rows?.find((r) => Object.values(r).some((v) => typeof v === "string" && v.includes(words)));
      if (!rows || !row) return `no ${name} row with "${words}" (${Object.keys(dump() as object).join(" ")})`;
      if (patch === null) rows.splice(rows.indexOf(row), 1);
      else {
        for (const [k, v] of Object.entries(patch)) {
          if (k !== "words") row[k] = v;
          else for (const c of Object.keys(row)) if (typeof row[c] === "string") row[c] = (row[c] as string).split(words).join(String(v));
        }
        row.modifiedon = new Date().toISOString();
      }
      return patch === null ? "deleted" : "changed";
    },
    colleague: (words: string, to: { words?: string; due?: string }) => {
      const row = (dump(table) as Record<string, unknown>[]).find((r) => Object.values(r).includes(words));
      if (!row) return "no such action";
      // the row's name and its description both hold the words
      if (to.words !== undefined) for (const k of Object.keys(row)) if (row[k] === words) row[k] = to.words;
      if (to.due !== undefined) row.ben_due = to.due;
      row.modifiedon = new Date().toISOString();
      return "changed";
    },
    reads: () => {
      const was = count;
      count = 0;
      return was;
    },
    slow: (ms: number) => (hold = ms),
    row: (words: string) => [...document.querySelectorAll<HTMLElement>(".ltk-action-row")].map((r) => r.innerText.replace(/\s+/g, " ")).find((t) => t.includes(words)) ?? "not shown",
  });
  // everything seeded reads as an hour old, so only a change made from
  // here on is one
  for (const k of Object.keys(dump() as object)) for (const r of dump(k) as Record<string, unknown>[]) r.modifiedon = new Date(Date.now() - 3_600_000).toISOString();
  mountHub(document.getElementById("host")!);
})();

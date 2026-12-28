// The REAL hub (screens/hub.ts) over the in-memory Dataverse: what the
// Actions tab does when the person comes back to it (2026-12-29).
//   ?n=40       how many of the viewer's own actions
//   #/actions   the tab to open on
// `colleague(i, { words, due })` changes a row as someone else would, with
// nothing told to this window. `reads()` counts the reads of actions made
// since it was last asked. `slow(ms)` holds each read that long.
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { mountHub } from "../src/screens/hub";
import { upsertActions } from "../src/store/actions";
import { newAction } from "../../shared/schema/actions";
import { setActionViewerProvider } from "../../shared/ui/actionLinkProvider";
import { seed } from "./prioritiesSeed";
import { dump, getClient } from "./dataverseStub";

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
  const table = Object.keys(dump() as object).find((k) => /ltkactions?$/i.test(k)) ?? "";
  Object.assign(window, {
    colleague: (words: string, to: { words?: string; due?: string }) => {
      const row = (dump(table) as Record<string, unknown>[]).find((r) => Object.values(r).includes(words));
      if (!row) return "no such action";
      // the row's name and its description both hold the words
      if (to.words !== undefined) for (const k of Object.keys(row)) if (row[k] === words) row[k] = to.words;
      if (to.due !== undefined) row.ben_due = to.due;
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
  mountHub(document.getElementById("host")!);
})();

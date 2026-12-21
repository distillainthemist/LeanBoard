// The Capture list (issue review 2026-12-21, issue 1) through the real
// mounter, over the in-memory series stub: a list longer than the card
// shows, with entries on several days and two on one day.
//   ?ro=1    read-only (a closed meeting)
//   ?all=1   the card set to show every entry
//   ?empty=1 no entries yet
//   ?tile=1  as a board tile
import "../src/style.css";
import { defaultTheme } from "../../shared/tokens";
import { cardMounter } from "../src/cardRegistry";
import { seed } from "./seriesStub";

const q = new URLSearchParams(location.search);
const day = (ago: number): string => {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ago);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
const entry = (id: string, ago: number, what: string, who: string, area: string) => ({ key: `e|${id}`, date: day(ago), shift: "-", value: what, long: JSON.stringify({ what, who: [`|${who}`], area }) });
if (q.get("empty") !== "1") {
  seed("b1", "wins", [
    entry("20261221091500000aaa", 0, "Pot line 3 ran a full week with no anode effects", "Priya Deol", "pot"),
    entry("20261221074000000aab", 0, "Night crew cleared the casthouse backlog", "Sam Okafor", "cast"),
    entry("20261219101000000aac", 2, "First crane inspection signed off on the new checklist", "Tom Hall", "cast"),
    entry("20261216143000000aad", 5, "Bake furnace relight finished a day early", "Emily Jukes", "bake"),
    entry("20261212090000000aae", 9, "Zero recordable injuries for 90 days in Carbon", "Ben Pechey", "bake"),
    entry("20261205113000000aaf", 16, "Rodding room 5S audit scored 94", "Priya Deol", "bake"),
    entry("20261128080000000aag", 23, "Stacker repair done in the planned window", "Sam Okafor", "cast"),
    entry("20261114160000000aah", 37, "Alumina unloading rate up 8 percent", "Tom Hall", "pot"),
    entry("20261030120000000aai", 52, "New starters all through induction in week one", "Emily Jukes", "pot"),
    entry("20261002093000000aaj", 80, "Regrowth trial plot established at the north pit", "Ben Pechey", "pot"),
  ]);
}
const host = document.getElementById("host")!;
const pane = document.createElement("div");
pane.style.cssText = q.get("tile") === "1" ? "width:420px;height:300px;background:#fff;border:1px solid #e4dfd6;border-radius:10px;overflow:hidden;position:relative" : "height:560px;max-width:980px;background:#fff;border:1px solid #e4dfd6;border-radius:10px;overflow:hidden;position:relative";
if (q.get("tile") === "1") pane.className = "ltk-tile";
host.appendChild(pane);
const columns = [
  { key: "what", label: "What went well", type: "text" },
  { key: "who", label: "Who", type: "person", multi: true },
  { key: "area", label: "Area", type: "list", options: [{ value: "pot", label: "Potrooms" }, { value: "cast", label: "Casthouse" }, { value: "bake", label: "Carbon bake" }] },
];
cardMounter("CaptureList")?.({
  host: pane,
  title: "Celebrate success",
  boardId: "b1",
  cardId: "wins",
  outputJson: "",
  theme: defaultTheme(),
  settings: { config: { columnsJSON: JSON.stringify(columns), ...(q.get("all") === "1" ? {} : { shown: 4 }) } },
  instanceKey: "b1:wins",
  instanceWhen: "",
  actions: [],
  people: [
    { whoId: "u1", who: "Ben Pechey" },
    { whoId: "u2", who: "Priya Deol" },
    { whoId: "u3", who: "Sam Okafor" },
  ],
  readOnly: q.get("ro") === "1",
  sources: [],
  viewer: { whoId: "u1", who: "Ben" },
  onSave: () => undefined,
  onTile: () => undefined,
  onActions: () => undefined,
} as never);

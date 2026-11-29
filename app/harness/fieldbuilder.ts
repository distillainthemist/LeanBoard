// Settings → Document interfaces on made-up data (field-interface plan,
// stage 4): the real list and builder (builderUi.ts) over a fake host.
// `?role=siteadmin` signs in as Bell Bay's site admin (default: a super
// admin); `?big=1` makes the scope too large to read; `?slow=1` delays.
import "../src/style.css";
import type { BuilderContext } from "../src/docs/fieldUi/builderModel";
import { mountInterfaces } from "../src/docs/fieldUi/builderUi";
import { FieldInterface, emptyInterface, rowAtPlace } from "../src/docs/fieldUi/model";
import { SharedView, emptyDocView } from "../src/docs/views";
import { def, docs, org, q, source, types } from "./fieldFake";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const slow = q.get("slow") === "1";
const process = ["Operate", "Maintain", "Plan"].map((p) => ({ id: p.toLowerCase(), labels: [p] }));
const ctx: BuilderContext = {
  siteUrl: "https://example/sites/dms",
  libraries: [
    { listId: "l1", title: "Standards", uatOnly: false, carries: ["Org", "DocType", "Status", "Effective", "Process", "Modified", "_UIVersionString"] },
    { listId: "l2", title: "Records", uatOnly: false, carries: ["Org", "Status", "Modified", "_UIVersionString"] },
    { listId: "l3", title: "Standards (UAT)", uatOnly: true, carries: ["Org", "DocType", "Status", "Effective", "Modified", "_UIVersionString"] },
  ],
  termColumns: [
    { key: "org", label: "Organisation", cols: ["Org"], setId: "org" },
    { key: "DocType", label: "Document type", cols: ["DocType"], setId: "types" },
    { key: "Process", label: "Process", cols: ["Process"], setId: "process" },
  ],
  listColumns: [
    { internal: "DocType", label: "Type", kind: "text" },
    { internal: "Effective", label: "Approved", kind: "date" },
    { internal: "_UIVersionString", label: "Version", kind: "text" },
    { internal: "__library", label: "Library", kind: "text" },
    { internal: "Modified", label: "Modified", kind: "date" },
    { internal: "NextReview", label: "Next review", kind: "date" },
  ],
  status: { col: "Status", approved: ["Approved"] },
  orgKey: "org",
  typeKey: "DocType",
  defaultColumns: ["DocType", "Effective"],
};
const sets: Record<string, { id: string; labels: string[] }[]> = { org, types, process };
let rows: FieldInterface[] = [
  { ...def, order: 1, savedAt: "2026-11-27T02:00:00Z", savedBy: "Sam Lee", checkedAt: "2026-11-27T02:00:00Z" },
  { ...def, id: "bbcarbon", name: "Carbon control room", order: 2, steps: def.steps.slice(1), savedAt: "2026-11-28T02:00:00Z", savedBy: "Kim Lowe", checkedAt: "2026-11-20T02:00:00Z" },
  { ...emptyInterface(), ...def, id: "company", name: "Company policies", site: "", order: 1, prefilters: [], steps: def.steps.slice(2), savedAt: "2026-11-10T02:00:00Z", savedBy: "Ben", checkedAt: "" },
];

let views: SharedView[] = [
  { ...emptyDocView(), name: "Policies", site: "" },
  { ...emptyDocView(), name: "Procedures", site: "Bell Bay", listId: "l1", query: "procedure" },
  { ...emptyDocView(), name: "Forms and checklists", site: "Bell Bay", listId: "l1" },
  { ...emptyDocView(), name: "Procedures", site: "Weipa", listId: "l1" },
  { ...emptyDocView(), name: "Registers", site: "" },
];

const bar = document.getElementById("bar")!;
let saveFn: () => Promise<void> = async () => undefined;
const paintBar = (dirty: boolean) => {
  bar.style.display = dirty ? "flex" : "none";
  bar.replaceChildren();
  if (!dirty) return;
  const save = document.createElement("button");
  save.className = "app-btn app-btn-primary";
  save.textContent = "Save now";
  save.onclick = () => void saveFn();
  bar.append("You have unsaved changes.", save);
};
let dirty = false;

mountInterfaces(
  document.getElementById("host")!,
  {
    me: { who: "Ben O'Brien", role: q.get("role") ?? "superadmin", site: "Bell Bay" },
    sites: async () => ["Bell Bay", "Weipa"],
    context: async () => {
      await wait(slow ? 1200 : 40);
      return ctx;
    },
    nodes: async (setId) => {
      await wait(slow ? 1200 : 40);
      return { nodes: sets[setId] ?? [], partial: false };
    },
    scope: async (d, onCount) => {
      await wait(slow ? 1500 : 150);
      if (q.get("big") === "1") return { rows: [], tooLarge: true };
      const got = docs.filter((r) => d.libraries.some((l) => l.listId === r.listId) && rowAtPlace(d, [], r.values)).map((r) => ({ name: r.name, values: r.values }));
      onCount(got.length);
      await wait(slow ? 800 : 100);
      return { rows: got, tooLarge: false };
    },
    list: async () => {
      await wait(slow ? 1000 : 40);
      return [...rows].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    },
    save: async (d, nowIso) => {
      await wait(120);
      const next = { ...d, savedAt: nowIso };
      rows = rows.some((r) => r.id === d.id) ? rows.map((r) => (r.id === d.id ? next : r)) : [...rows, next];
    },
    remove: async (id) => {
      rows = rows.filter((r) => r.id !== id);
    },
    saveOrder: async (order) => {
      rows = rows.map((r) => ({ ...r, order: order.find((o) => o.id === r.id)?.order ?? r.order }));
    },
    stampChecked: async (d, nowIso) => {
      rows = rows.map((r) => (r.id === d.id ? { ...r, checkedAt: nowIso } : r));
    },
    preview: { ...source, extras: undefined },
    linkTo: source.linkTo,
    views: {
      list: async () => {
        await wait(slow ? 900 : 40);
        return views;
      },
      change: async (op) => {
        await wait(100);
        const next = op(views);
        if (next !== null) views = next;
        return next;
      },
      describe: async () => (v) => [v.listId === "" ? "All libraries" : "Standards", v.query !== "" ? `“${v.query}”` : ""].filter((x) => x !== "").join(" · "),
      link: (v) => `https://apps.powerapps.com/play/e/env/app/appid?docview=${encodeURIComponent(v.name)}`,
      open: (v) => {
        document.getElementById("bar")!.style.display = "flex";
        document.getElementById("bar")!.textContent = `(Documents would open in the view “${v.name}”)`;
      },
    },
  },
  {
    markDirty: () => paintBar((dirty = true)),
    markClean: () => paintBar((dirty = false)),
    registerSave: (fn) => {
      saveFn = fn;
    },
    isDirty: () => dirty,
    saveCurrent: () => saveFn(),
  }
);

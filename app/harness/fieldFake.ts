// Made-up data for the field-interface harness pages (fieldui.html, the
// page; fieldbuilder.html, the builder): an organisation, document
// types, a few hundred documents, and a source that answers as
// SharePoint is asked. `?slow=1` delays every read; `?fail=1` refuses
// them; `?empty=1` makes one path end in nothing.
import type { DocRow } from "../src/docs/rows";
import { FieldInterface, emptyInterface, rowAtPlace, termsAtLevel, tileFor } from "../src/docs/fieldUi/model";
import type { FieldSource } from "../src/docs/fieldUi/page";
import { openScanner } from "../src/docs/fieldUi/scan";

export const q = new URLSearchParams(location.search);
export const org = [
  { id: "site", labels: ["Bell Bay"] },
  ...[
    ["red", "Reduction", ["Potlines", "Pot repair"]],
    ["car", "Carbon", ["Green carbon", "Bake ovens", "Rodding"]],
    ["cst", "Casting", ["Casthouse", "Metal quality"]],
    ["mnt", "Maintenance & Engineering", ["Fixed plant", "Mobile equipment", "Capital projects"]],
    ["hse", "HSE & Quality", ["Safety", "Environment", "Quality systems"]],
    ["bus", "Business Services", ["Procurement", "Finance", "People"]],
  ].flatMap(([id, name, areas]) => [{ id: id as string, labels: ["Bell Bay", name as string] }, ...(areas as string[]).map((a) => ({ id: `${id}-${a.toLowerCase().replace(/[^a-z]+/g, "")}`, labels: ["Bell Bay", name as string, a] }))]),
];
export const types = ["Procedure", "Work instruction", "Form or checklist", "Risk assessment", "Standard", "Training material"].map((t) => ({ id: t.toLowerCase().replace(/[^a-z]+/g, "-"), labels: [t] }));
const depts = termsAtLevel(org, 2).map((t) => tileFor(t, org));
const areas = termsAtLevel(org, 3).map((t) => tileFor(t, org, depts));
export const def: FieldInterface = {
  ...emptyInterface(),
  id: "bellbay",
  name: "Bell Bay documents",
  site: "Bell Bay",
  siteUrl: "https://example/sites/dms",
  libraries: [{ listId: "l1", title: "Standards", carries: ["Org", "DocType", "Status", "Effective"] }],
  prefilters: [{ cols: ["Org"], colLabel: "Organisation", picks: [{ id: "site", label: "Bell Bay" }], labels: ["bell bay"], ids: org.map((o) => o.id) }],
  steps: [
    { cols: ["Org"], colLabel: "Department", level: 2, heading: "", tiles: depts, all: true, other: false },
    { cols: ["Org"], colLabel: "Area", level: 3, heading: "", tiles: areas, all: true, other: true },
    { cols: ["DocType"], colLabel: "Document type", level: 1, heading: "", tiles: types.slice(0, 5).map((t) => tileFor(t, types)), all: true, other: true },
  ],
  columns: [
    { internal: "DocType", label: "Type", kind: "text" },
    { internal: "Effective", label: "Approved", kind: "date" },
  ],
  status: { col: "Status", approved: ["Approved"] },
};

// made-up documents: every area × type × a few subjects
const subjects = ["Isolation and lock-out", "Pre-start inspection", "Anode change", "Metal tapping", "Spill response", "Crane operation", "Sampling", "Shift handover"];
export const docs: DocRow[] = [];
let n = 0;
for (const a of [...termsAtLevel(org, 3), ...termsAtLevel(org, 2)]) {
  for (const t of types) {
    for (const s of subjects) {
      n++;
      if ((n * 7) % 10 > 3) continue;
      if (q.get("empty") === "1" && a.id === "car-greencarbon" && t.id === "form-or-checklist") continue;
      const day = 1 + (n % 27);
      const month = 1 + (n % 11);
      docs.push({
        id: n,
        uniqueId: `u${n}`,
        name: `${s} ${t.labels[0].toLowerCase()} ${a.labels[a.labels.length - 1]}.${n % 5 === 0 ? "docx" : "pdf"}`,
        ext: n % 5 === 0 ? "docx" : "pdf",
        serverUrl: `/sites/dms/Standards/${n}`,
        listId: "l1",
        modified: "",
        values: { Org: a.labels[a.labels.length - 1], "Org#termid": a.id, DocType: t.labels[0], "DocType#termid": t.id, Status: "Approved", Effective: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T07:00:00Z` },
      });
    }
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const starred = new Set<string>(["u3", "u11"]);
export const log: string[] = [];
(window as unknown as { log: string[] }).log = log;
export const source: FieldSource = {
  definition: async () => {
    await wait(q.get("slow") === "1" ? 1500 : 30);
    return def;
  },
  page: async (d, _lib, ask, next, limit) => {
    log.push(`page ${ask.termFilters.map((t) => t.labels[0]).join("+")} words=${(ask.nameWords ?? []).join(" ")} next=${next}`);
    await wait(q.get("slow") === "1" ? 1500 : 60);
    if (q.get("fail") === "1") return { rows: [], next: "", error: "The request could not be sent" };
    // the server's half: by NAME, as SharePoint is asked
    const hit = docs
      .filter((r) => ask.termFilters.every((t) => t.cols.some((c) => t.labels.some((l) => l.toLowerCase() === (r.values[c] ?? "").toLowerCase()) || (c === "Org" && t.labels.includes("bell bay")))))
      .filter((r) => (ask.nameWords ?? []).every((w) => r.name.toLowerCase().includes(w.toLowerCase())))
      .sort((a, b) => a.name.localeCompare(b.name));
    void d;
    void rowAtPlace;
    const from = next === "" ? 0 : Number(next);
    return { rows: hit.slice(from, from + limit), next: from + limit < hit.length ? String(from + limit) : "", error: "" };
  },
  open: (_d, row) => {
    log.push(`open ${row.name}`);
    const banner = document.createElement("div");
    banner.style.cssText = "position:fixed;inset:auto 16px 16px 16px;padding:12px 14px;background:#26241f;color:#fff;border-radius:10px;z-index:50";
    banner.textContent = `(the viewer would open) ${row.name}`;
    document.body.appendChild(banner);
    setTimeout(() => banner.remove(), 1600);
  },
  linkTo: (id, picks) => `https://apps.powerapps.com/play/e/env/app/appid?ltkfind=${encodeURIComponent([id, ...picks].join("~"))}`,
  extras: {
    docLink: (row) => `https://apps.powerapps.com/play/e/env/app/appid?ltkdoc=l1:${row.id}`,
    flag: (_d, row) => log.push(`flag ${row.name}`),
    reportProblem: (_d, place) => log.push(`report a problem at ${place}`),
    // the real scanner; `?scan=<text>` treats that text as scanned, so
    // each answer can be seen without a camera
    scan: (on) =>
      openScanner({
        onPlace: on.place,
        onDoc: on.doc,
        onOther: (l) => log.push(`open in LeanBoard: ${l.what}`),
        pretend: q.get("scan") ?? undefined,
      }),
    favourites: async () => {
      await wait(60);
      // as the live read gives them: with their columns — but for one
      // kept bare, as a favourite whose file is gone would be
      return docs.filter((r) => starred.has(r.uniqueId)).map((r) => (r.uniqueId === "u11" ? { ...r, id: 0, values: {} } : r));
    },
    isFavourite: (row) => starred.has(row.uniqueId),
    toggleFavourite: async (row) => {
      if (starred.has(row.uniqueId)) starred.delete(row.uniqueId);
      else starred.add(row.uniqueId);
      return starred.has(row.uniqueId);
    },
  },
};


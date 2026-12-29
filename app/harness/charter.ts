// The charter card with bound fields of every kind (a stub binding over an
// in-memory header), and the forms' field inputs underneath.
import "../src/style.css";
import { CanvasEditor } from "../../controls/CanvasCard/editor";
import { CanvasBinding, CanvasConfig, CanvasField } from "../../controls/CanvasCard/types";
import { canvasFieldFor, decodeFieldValue, encodeFieldValue, plainFieldValue } from "../src/improvement/fieldCodec";
import { fieldInput } from "../src/improvement/fieldInput";
import { FIELD_KINDS, TemplateField } from "../src/improvement/templateModel";

const defs: TemplateField[] = [
  { key: "problem", label: "Problem statement", kind: "richtext", options: [], required: true },
  { key: "scope", label: "Scope", kind: "longtext", options: [], required: false },
  { key: "saving", label: "Target saving", kind: "number", options: [], required: false },
  { key: "risk", label: "Risk level", kind: "picklist", options: ["Low", "Medium", "High"], required: false },
  { key: "areas", label: "Areas affected", kind: "multichoice", options: ["Line 1", "Line 2", "Warehouse"], required: false },
  { key: "window", label: "Delivery window", kind: "daterange", options: [], required: false },
  { key: "funded", label: "Funded", kind: "yesno", options: [], required: false },
  { key: "coach", label: "Coach", kind: "person", options: [], required: false },
  { key: "confidence", label: "Confidence", kind: "rating", options: [], required: false },
  { key: "progress", label: "Progress", kind: "percent", options: [], required: false },
];
// ?long=1 puts forty lines in Scope (Damon's charter, 2026-11-17: one
// long field made every row tall); ?tile=1 mounts the card as a board
// TILE (Sue: the tile's text at half size); ?label=1 gives one field a
// long label (Alicia: a question as a label)
const q = new URLSearchParams(location.search);
const longScope = Array.from({ length: 40 }, (_, n) => `Line item ${n + 1} in scope`).join("\n");
const values: Record<string, string> = { scope: q.has("long") ? longScope : "Filler 2 changeovers only.\nExcludes labelling.", problem: "Changeover takes 48 minutes on average", saving: "12500.5" };
if (q.has("tile")) document.getElementById("c")!.classList.add("ltk-tile");
const def = (k: string) => defs.find((d) => d.key === k)!;
const log: string[] = [];
(window as unknown as { values: typeof values; log: string[] }).values = values;
(window as unknown as { log: string[] }).log = log;

// ?slow=1500: a linked field's save takes that long to land, as the real
// one does (the value itself is in memory at once)
const lands = () => new Promise<void>((done) => setTimeout(done, Number(q.get("slow") ?? 0)));
const binding: CanvasBinding = {
  get: (b) => (b === "title" ? "Reduce changeover on line 2" : b.startsWith("field:") ? plainFieldValue(def(b.slice(6)).kind, values[b.slice(6)]) : ""),
  canEdit: () => true,
  edit: (b) => log.push(`POPUP ${b}`),
  kind: () => "text",
  set: async (b, v) => void log.push(`set ${b}=${v}`),
  typeOf: (b) => {
    if (b === "title") return { type: "text", options: [] };
    const cf = canvasFieldFor(def(b.slice(6)));
    return { type: cf.type, options: cf.options };
  },
  value: (b) => (b === "title" ? "Reduce changeover on line 2" : decodeFieldValue(def(b.slice(6)).kind, values[b.slice(6)])),
  setValue: async (b, next) => {
    if (b === "title") return void log.push(`title=${String(next)}`);
    values[b.slice(6)] = encodeFieldValue(def(b.slice(6)).kind, next);
    log.push(`${b}=${values[b.slice(6)]}`);
    await lands();
    log.push(`${b} landed`);
  },
};

// every canvas field is laid out as RICH TEXT — the target's type must win
const f = (id: string, label: string, bound: string, w = 1, h = 2): CanvasField => ({ id, type: "richtext", label, w, h, hint: "", required: false, options: [], columns: [], bound });
const config: CanvasConfig = {
  cols: 3,
  fields: [
    f("t", "Initiative", "title", 3, 1),
    f("p", "Problem statement", "field:problem", 2, 3),
    f("s", "Scope", "field:scope", 1, 3),
    f("sv", q.has("label") ? "What did any of us do to work more safely on our last shift, and what would we do again?" : "Target saving", "field:saving", 1, 1),
    f("r", "Risk level", "field:risk", 1, 1),
    f("fu", "Funded", "field:funded", 1, 1),
    f("a", "Areas affected", "field:areas", 1, 2),
    f("w", "Delivery window", "field:window", 1, 1),
    f("co", "Coach", "field:coach", 1, 1),
    { ...f("free", "Notes (free rich text)", "", 1, 2) },
    { ...f("n1", "First free line", "", 1, 1), type: "text" },
    { ...f("n2", "Second free line", "", 1, 1), type: "text" },
  ],
};
window.addEventListener("error", (e) => log.push(`ERROR ${e.message}`));
const ed = new CanvasEditor(document.getElementById("c")!, { onChange: () => log.push("doc changed"), onSnapshot: (svg) => Object.assign(window, { picture: svg }) });
ed.setConfig(config);
ed.setPeople([{ whoId: "u1", who: "Jane Smith", initials: "JS" }, { whoId: "u2", who: "Sam Lee", initials: "SL" }]);
ed.setBinding(binding);

const form = document.getElementById("f")!;
const formValues: Record<string, string> = { ...values };
(window as unknown as { formValues: typeof formValues }).formValues = formValues;
const ctx = { people: [{ whoId: "u1", who: "Jane Smith", initials: "JS" }, { whoId: "u2", who: "Sam Lee", initials: "SL" }], palette: { good: "#107c10", at_risk: "#c19c00", bad: "#d13438" } };
const all: TemplateField[] = [...defs, ...FIELD_KINDS.filter((k) => !defs.some((d) => d.kind === k.value)).map((k) => ({ key: `x_${k.value}`, label: k.label, kind: k.value, options: [], required: false }))];
for (const cf of all) {
  const row = document.createElement("div");
  row.className = "app-field";
  row.dataset.key = cf.key;
  const label = document.createElement("span");
  label.className = "app-field-label";
  label.textContent = `${cf.label} · ${cf.kind}`;
  row.append(label, fieldInput(cf, formValues[cf.key] ?? "", (raw) => (formValues[cf.key] = raw), ctx));
  form.appendChild(row);
}

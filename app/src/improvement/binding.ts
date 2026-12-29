// Improvement — the charter's bound-field provider (P6d, design 2.5).
// Board.ts and the card editor hand this to every CanvasCard mounted on
// an `init-` board: get() reads the initiative header, edit() opens the
// right affordance (text prompt, people picker) and writes the header —
// edit here or there, same data. Stage is read-only here (the stepper is
// its edit affordance).

import type { CanvasBinding, CanvasFieldType, CanvasValue } from "../../../controls/CanvasCard/types";
import type { ListOption } from "../../../controls/CaptureCard/types";
import { canvasFieldFor, decodeFieldValue, encodeFieldValue, plainFieldValue } from "./fieldCodec";
import { promptConfirm, promptText } from "../prompts";
import { listPeople } from "../store/people";
import { listInitiatives, saveInitiative } from "../store/initiatives";
import { initiativeCopy, levelInitiative } from "./initiativeMerge";
import { track } from "../store/inflight";
import { pickOwner, pickPeople } from "../priorities/dialogs";
import { myDirectoryRoad } from "../people/directoryAdd";
import { getTemplate, listTemplates } from "../store/templates";
import { improvementSettingsJson } from "../store/config";
import { activeRoles, fieldKindLabel, parseImprovementSettings, roleFillersAt } from "./templateModel";
import type { TemplateField, TemplateRole } from "./templateModel";
import { orgName as priorityOrgName, orgOf } from "../priorities/model";

/** The header fields a charter field on this board may bind to: the
 *  app's standard fields (every initiative) + the template's own. Works
 *  for a template board (`tpl-<id>`) and an initiative board (`init-`,
 *  via the initiative's template). Labels are the fields' display
 *  labels; the group says where each is defined. */
export async function headerFieldsForBoard(boardId: string): Promise<HeaderField[]> {
  const imp = parseImprovementSettings(await improvementSettingsJson().catch(() => ""));
  let templateId = boardId.startsWith("tpl-") ? boardId.slice(4) : "";
  if (boardId.startsWith("init-")) {
    const i = (await listInitiatives()).find((x) => x.boardId === boardId) ?? null;
    templateId = i?.templateId ?? "";
  }
  let tpl = templateId !== "" ? await getTemplate(templateId).catch(() => null) : null;
  // a template board whose id is not tpl-<templateId>: find it by boardId
  if (!tpl && boardId.startsWith("tpl-")) tpl = (await listTemplates().catch(() => [])).find((t) => t.boardId === boardId) ?? null;
  return headerFieldsFrom(imp, tpl);
}

type HeaderField = { key: string; label: string; group: string; field: TemplateField };
type ImprovementSettings = ReturnType<typeof parseImprovementSettings>;
type Template = NonNullable<Awaited<ReturnType<typeof getTemplate>>>;
type Initiative = Awaited<ReturnType<typeof listInitiatives>>[number];

/** The header fields from settings and a template already in hand. */
function headerFieldsFrom(imp: ImprovementSettings, tpl: Template | null): HeaderField[] {
  const out: HeaderField[] = [];
  const seen = new Set<string>();
  const add = (fs: TemplateField[], group: string) => {
    for (const f of fs) {
      if (f.key === "" || seen.has(f.key)) continue;
      seen.add(f.key);
      out.push({ key: f.key, label: f.label || f.key, group, field: f });
    }
  };
  add(imp.standardFields, "Standard fields");
  add(tpl?.fields ?? [], tpl ? `Template fields · ${tpl.name}` : "Template fields");
  return out;
}

/** EVERY bindable header target for a charter field on this board
 *  (Ben's review, 2026-09-15): the header itself, every role the template
 *  uses (standard, app-level and template roles alike), then the custom
 *  fields. `value` is the binding key the CanvasCard stores. */
export async function bindingTargetsForBoard(boardId: string): Promise<{ value: string; label: string; group: string }[]> {
  let templateId = boardId.startsWith("tpl-") ? boardId.slice(4) : "";
  let initiative: Awaited<ReturnType<typeof listInitiatives>>[number] | null = null;
  if (boardId.startsWith("init-")) {
    initiative = (await listInitiatives()).find((x) => x.boardId === boardId) ?? null;
    templateId = initiative?.templateId ?? "";
  }
  let tpl = templateId !== "" ? await getTemplate(templateId).catch(() => null) : null;
  if (!tpl && boardId.startsWith("tpl-")) tpl = (await listTemplates().catch(() => [])).find((t) => t.boardId === boardId) ?? null;
  const header: [string, string][] = [
    ["title", "Initiative title"],
    ["description", "Description"],
    ["period", "Period"],
    ["method", "Method"],
    ["status", "Status (read-only)"],
    ["stage", "Stage (read-only)"],
    ["stage_target", "Stage target date (read-only)"],
    ["org", "Organisation (read-only)"],
    ["org:site", "Site (read-only)"],
    ["org:department", "Department (read-only)"],
    ["org:area", "Area (read-only)"],
    ["priority", "Primary priority (read-only)"],
    ["template", "Template (read-only)"],
    ["metric:primary", "Primary metric (read-only)"],
  ];
  const out = header.map(([value, label]) => ({ value, label, group: "Initiative header" }));
  // roles: the template's active roles, else the initiative's snapshot
  const roles: { key: string; label: string }[] = tpl
    ? activeRoles(tpl).map((r: TemplateRole) => ({ key: r.key, label: r.label }))
    : Object.entries(initiative?.snapshot.roleLabels ?? {}).map(([key, label]) => ({ key, label }));
  for (const r of roles) out.push({ value: `role:${r.key}`, label: r.label, group: "Roles" });
  // the type rides the label: a bound field is shown and edited AS its
  // target's type, whatever type the layout gave it
  for (const f of await headerFieldsForBoard(boardId)) out.push({ value: `field:${f.key}`, label: `${f.label} (${fieldKindLabel(f.field.kind)})`, group: f.group });
  return out;
}

/** Everyone holding a role on this board's initiative: the people
 *  assigned on the row plus the site's standard-role fillers for roles
 *  the template defines. Fronts the action-assignee picker on `init-`
 *  boards (Ben, 2026-08-27) — the rest of the roster stays behind the
 *  search box, as on meetings. */
export async function initiativeAssignees(boardId: string): Promise<{ whoId: string; who: string }[]> {
  const ctx = await initiativeContext(boardId);
  return ctx ? assigneesFrom(ctx.i, ctx.imp) : [];
}

/** What every card on an `init-` board reads about its initiative: the
 *  row, the improvement settings and the template — ONE load, the last
 *  two together. A card switch used to fetch the settings twice, the
 *  template twice, the roster and the whole priority cascade, one after
 *  another, before any card painted (Ben, 2026-11-17). */
export interface InitiativeContext {
  i: Initiative;
  imp: ImprovementSettings;
  tpl: Template | null;
}

export async function initiativeContext(boardId: string): Promise<InitiativeContext | null> {
  const i = (await listInitiatives()).find((x) => x.boardId === boardId) ?? null;
  if (!i) return null;
  const [impRaw, tpl] = await Promise.all([
    improvementSettingsJson().catch(() => ""),
    i.templateId !== "" ? getTemplate(i.templateId).catch(() => null) : Promise.resolve(null),
  ]);
  return { i, imp: parseImprovementSettings(impRaw), tpl };
}

/** The people of an initiative, for its action forms — each with the
 *  role they hold on it, in the initiative's own words, in the roles'
 *  order (issue review 2026-12-17, issue 9: the roles were left off and
 *  every box read alike). A person in two roles shows the first. */
export function assigneesFrom(i: Initiative, imp: ImprovementSettings): { whoId: string; who: string; role: string }[] {
  const seen = new Set<string>();
  const out: { whoId: string; who: string; role: string }[] = [];
  const add = (p: { whoId: string; who: string }, role: string) => {
    const key = p.whoId !== "" ? p.whoId : p.who;
    if (p.who === "" || seen.has(key)) return;
    seen.add(key);
    out.push({ whoId: p.whoId, who: p.who, role });
  };
  for (const [key, people] of Object.entries(i.roles)) for (const p of people) add(p, i.snapshot.roleLabels[key] ?? key);
  const roleKeys = new Set([...Object.keys(i.roles), ...Object.keys(i.snapshot.roleLabels)]);
  for (const std of imp.standardRoles) {
    if (!roleKeys.has(std.key)) continue;
    for (const p of roleFillersAt(std, i.org.site)) add(p, i.snapshot.roleLabels[std.key] ?? std.label);
  }
  return out;
}

export interface InitiativeBindingOpts {
  /** The initiative's row, settings and template, when the caller has
   *  them (the card walk keeps one per board). */
  context?: InitiativeContext | null;
  /** The roster for the role pickers — asked for only when a picker
   *  opens, never to paint. */
  roster?: () => Promise<Awaited<ReturnType<typeof listPeople>>>;
  /** The targets this card binds, when known: the primary priority's
   *  statement is fetched only if "priority" is among them. Unknown
   *  (several cards share the binding) = fetch it. */
  binds?: string[];
  /** A change made through the binding was saved. */
  onSaved?: () => void;
}

export async function makeInitiativeBinding(boardId: string, onChanged: () => void, opts: InitiativeBindingOpts = {}): Promise<CanvasBinding | null> {
  const ctx = opts.context !== undefined ? opts.context : await initiativeContext(boardId);
  if (!ctx) return null;
  const { i, tpl } = ctx;
  // the primary priority's statement (a read-only target): ONE row, and
  // only for a card that shows it
  const primaryPriorityId = i.priorities.find((l) => l.primary)?.priorityId ?? "";
  const wantsPriority = primaryPriorityId !== "" && (opts.binds === undefined || opts.binds.includes("priority"));
  const priorityLabel: string | null = wantsPriority
    ? await import("../store/priorities").then(({ priorityStatement }) => priorityStatement(primaryPriorityId)).catch(() => "")
    : null;
  const rosterNow = opts.roster ?? (() => listPeople());
  // the header's custom fields: labels for the edit prompt, kinds for the
  // typed editors
  const headerFields = headerFieldsFrom(ctx.imp, tpl);
  const fieldLabel = new Map(headerFields.map((f) => [f.key, f.label]));
  const fieldDef = new Map(headerFields.map((f) => [f.key, f.field]));

  const roleDefs = new Map((tpl ? activeRoles(tpl) : []).map((r) => [r.key, r]));
  const roleKeyOf = (bound: string): string | null => (bound === "owner" ? "owner" : bound.startsWith("role:") ? bound.slice(5) : null);
  const roleLabel = (key: string) => roleDefs.get(key)?.label ?? i.snapshot.roleLabels[key] ?? key;
  const READONLY = new Set(["stage", "stage_target", "status", "org", "org:site", "org:department", "org:area", "priority", "template", "metric:primary"]);

  const get = (bound: string): string => {
    if (bound === "title") return i.title;
    if (bound === "description") return i.description;
    if (bound === "period") return i.period;
    if (bound === "method") return i.method;
    if (bound === "status") return i.status;
    if (bound === "stage") return i.singleAction ? "single action" : (i.snapshot.stages.find((s) => s.id === i.stageId)?.name ?? "");
    if (bound === "stage_target") return i.stageTargets[i.stageId] ?? "";
    if (bound === "org") return priorityOrgName(orgOf(i.org));
    if (bound === "org:site") return i.org.site;
    if (bound === "org:department") return i.org.department;
    if (bound === "org:area") return i.org.area;
    if (bound === "template") return tpl?.name ?? "";
    if (bound === "priority") return i.priorities.find((l) => l.primary)?.priorityId !== undefined ? (priorityLabel ?? "") : "";
    if (bound === "metric:primary") {
      const m = i.metrics.find((x) => x.primary) ?? i.metrics[0];
      return m ? `${m.name}${m.target !== null ? ` · plan ${m.target}${m.unit ? " " + m.unit : ""}` : ""}` : "";
    }
    const rk = roleKeyOf(bound);
    if (rk !== null) return (i.roles[rk] ?? []).map((p) => p.who).join(", ");
    if (bound.startsWith("field:")) {
      const key = bound.slice(6);
      const def = fieldDef.get(key);
      return def ? plainFieldValue(def.kind, i.fieldValues[key]) : (i.fieldValues[key] ?? "");
    }
    return "";
  };

  // ---- typed targets (2026-09-29): the card shows and edits a bound
  // field AS its target's type — the same editors as a free field
  const HEADER_TYPES: Record<string, CanvasFieldType> = { title: "text", description: "longtext", period: "text", method: "text" };
  const typeOf = (bound: string): { type: CanvasFieldType; options: ListOption[] } | null => {
    if (HEADER_TYPES[bound] !== undefined) return { type: HEADER_TYPES[bound], options: [] };
    if (bound.startsWith("field:")) {
      const def = fieldDef.get(bound.slice(6));
      // a field the settings no longer define stays a line of text
      if (!def) return { type: "text", options: [] };
      const cf = canvasFieldFor(def);
      return { type: cf.type, options: cf.options };
    }
    return null;
  };
  const value = (bound: string): CanvasValue | undefined => {
    if (bound.startsWith("field:")) {
      const key = bound.slice(6);
      const def = fieldDef.get(key);
      if (def) return decodeFieldValue(def.kind, i.fieldValues[key]);
    }
    const s = get(bound);
    return s === "" ? undefined : s;
  };
  /** What the initiative holds now, as a way back to it: from `after`,
   *  how it stood when the change was sent. THAT change alone goes; one
   *  made since, or brought in from somebody else, stays (2026-12-29). */
  const keep = (): ((after: Initiative) => void) => {
    const was = initiativeCopy(i);
    return (after) => levelInitiative(i, after, was);
  };
  /** Save a change already made in memory. A REFUSED write used to
   *  vanish: nothing caught it, the card kept showing text the server
   *  never took, and it was gone on the next open (issue review
   *  2026-12-13, report 2). Now what is stored is put back and a message
   *  says so. Never rejects: the card repaints either way. */
  const saveOr = async (undo: (after: Initiative) => void): Promise<void> => {
    const after = initiativeCopy(i);
    try {
      await track(saveInitiative(i));
      opts.onSaved?.();
    } catch {
      undo(after);
      void promptConfirm({
        title: "Not saved",
        note: "The change could not be saved, so this shows what is stored. Try again; if it happens again you may not have the right to change this initiative.",
        confirmLabel: "Close",
        hideCancel: true,
      });
    }
    onChanged();
  };
  const setValue = async (bound: string, next: CanvasValue | undefined): Promise<void> => {
    if (bound.startsWith("field:")) {
      const key = bound.slice(6);
      const def = fieldDef.get(key);
      const undo = keep();
      i.fieldValues[key] = def ? encodeFieldValue(def.kind, next) : typeof next === "string" ? next.trim() : "";
      await saveOr(undo);
      return;
    }
    await set(bound, typeof next === "string" ? next : next === undefined ? "" : String(next));
  };

  const canEdit = (bound: string): boolean => !READONLY.has(bound) && i.status === "active";
  const kind = (bound: string): "text" | "people" | "readonly" => (READONLY.has(bound) ? "readonly" : roleKeyOf(bound) !== null ? "people" : "text");

  /** Direct write of a text target (the card's inline editor). */
  const set = async (bound: string, value: string): Promise<void> => {
    const v = value.trim();
    const undo = keep();
    if (bound === "title") i.title = v;
    else if (bound === "description") i.description = v;
    else if (bound === "period") i.period = v;
    else if (bound === "method") i.method = v;
    else if (bound.startsWith("field:")) i.fieldValues[bound.slice(6)] = v;
    else return;
    await saveOr(undo);
  };

  const edit = (bound: string): void => {
    void (async () => {
      const undo = keep();
      const rk = roleKeyOf(bound);
      if (rk !== null) {
        const def = roleDefs.get(rk);
        const multi = def ? def.multi : rk !== "owner";
        const cur = i.roles[rk] ?? [];
        const roster = await rosterNow().catch(() => []);
        const host = document.body;
        if (multi) {
          const directory = await myDirectoryRoad({ site: i.org.site, department: i.org.department }, roster);
          const res = await pickPeople(host, roster, cur, roleLabel(rk), { directory });
          if (res === null) return;
          i.roles[rk] = res.map((p) => ({ whoId: p.whoId, who: p.who }));
        } else {
          const directory = await myDirectoryRoad({ site: i.org.site, department: i.org.department }, roster);
          const res = await pickOwner(host, roster, cur[0] ?? null, roleLabel(rk), { directory });
          if (res === null) return;
          i.roles[rk] = res === "clear" ? [] : [{ whoId: res.whoId, who: res.who }];
        }
      } else {
        const labels: Record<string, string> = { title: "Initiative title", description: "Description", period: "Period", method: "Method" };
        const label = bound.startsWith("field:") ? (fieldLabel.get(bound.slice(6)) ?? bound.slice(6).replace(/_/g, " ")) : (labels[bound] ?? bound);
        const v = await promptText({ title: label, initial: get(bound), confirmLabel: "Save" });
        if (v === null) return;
        if (bound === "title") i.title = v.trim();
        else if (bound === "description") i.description = v.trim();
        else if (bound === "period") i.period = v.trim();
        else if (bound === "method") i.method = v.trim();
        else if (bound.startsWith("field:")) i.fieldValues[bound.slice(6)] = v.trim();
      }
      await saveOr(undo);
    })();
  };

  return { get, canEdit, edit, kind, set, typeOf, value, setValue };
}

/** Everything a focused card on an `init-` board needs, in one go: the
 *  people who front the assignee picker and, for a card that takes it
 *  (`binds` not null — store/tiles.ts `initiativeBinds`), the binding. */
export async function initiativeCardSide(
  boardId: string,
  opts: { context: InitiativeContext | null; binds: string[] | null; roster: InitiativeBindingOpts["roster"]; onSaved?: () => void }
): Promise<{ binding: CanvasBinding | undefined; assignees: { whoId: string; who: string; role?: string }[] }> {
  if (!opts.context) return { binding: undefined, assignees: [] };
  const binding = opts.binds !== null ? await makeInitiativeBinding(boardId, () => undefined, { context: opts.context, binds: opts.binds, roster: opts.roster, onSaved: opts.onSaved }) : null;
  return { binding: binding ?? undefined, assignees: assigneesFrom(opts.context.i, opts.context.imp) };
}

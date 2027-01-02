// Pure row ↔ domain conversions (no IO — unit tested). The domain types
// are the toolkit's own schemas; JSON columns hold the nested structures
// verbatim per docs/actions-dataverse.md and master-leanboard.md.

import { cardSpec } from "../../../controls/CardSettings/registry";
import { LtkAction, sanitizeAction } from "../../../shared/schema/actions";
import type { Ben_ltkactionsBase, Ben_ltkactions } from "../generated/models/Ben_ltkactionsModel";
import type { Ben_ltkboards } from "../generated/models/Ben_ltkboardsModel";
import type { Ben_ltkpeoples } from "../generated/models/Ben_ltkpeoplesModel";
import type { Ben_ltksitesettingses } from "../generated/models/Ben_ltksitesettingsesModel";

// ---- boards ----

export interface BoardSummary {
  id: string; // Dataverse GUID
  boardId: string;
  name: string;
  kind: "meeting" | "project";
  category: string;
  site: string;
  department: string;
  /** The board's area and — for a TEAM's own board — its team
   *  (2026-12-15; "" for a board saved before, until it is next saved). */
  area: string;
  team: string;
  isTemplate: boolean;
  /** The process the ritual governs (node id, "" = none) — mirrored
   *  from the blob's meeting.processNodeId on save. */
  processNodeId: string;
  isArchived: boolean;
  /** The zone of the ritual's own site, "" = none: what its meetings'
   *  clock is (shared/schema/siteClock.ts). Put on by the one read path
   *  (store/boards.ts), never stored. */
  zone: string;
  occurrenceSettingsRaw: string;
  manifestRaw: string;
  peopleRaw: string;
}

/** A board as a LIST brings it: without its layout, which can be a
 *  megabyte (`boardLayouts`, store/boards.ts, reads those asked for). */
export type BoardHead = Omit<BoardSummary, "manifestRaw" | "peopleRaw">;

export function boardFromRow(row: Ben_ltkboards): BoardSummary {
  return {
    id: row.ben_ltkboardid,
    boardId: row.ben_boardid,
    name: row.ben_name ?? row.ben_boardid,
    kind: row.ben_boardkind === "project" ? "project" : "meeting",
    category: row.ben_category ?? "",
    site: row.ben_site ?? "",
    department: row.ben_department ?? "",
    area: row.ben_area ?? "",
    team: row.ben_team ?? "",
    isTemplate: row.ben_istemplate === true,
    processNodeId: row.ben_processnodeid ?? "",
    isArchived: row.ben_isarchived === true,
    zone: "",
    occurrenceSettingsRaw: row.ben_occurrencesettings ?? "",
    manifestRaw: row.ben_manifestjson ?? "",
    peopleRaw: row.ben_peoplejson ?? "",
  };
}

// ---- board manifest ----

export interface ManifestSlot {
  pos: number;
  w: number;
  h: number;
  nav: number;
  cardId: string;
  cardType: string;
  title: string;
  /** The slot's settings blob (object), incl. board.policy + theme. */
  settings: Record<string, unknown>;
}

export interface BoardManifest {
  grid: string;
  columnTitles: string[];
  slots: ManifestSlot[];
  /**
   * Cards taken off the board but kept for later (board setup's Archive).
   * A SEPARATE array rather than a flag on `slots` on purpose: `slots` has
   * many consumers — the tiles join, instance seeding, the close-meeting
   * archive, the board render, the editor's walk sequence, the link and
   * escalation source pickers — and one missed filter would silently
   * resurrect or re-seed an archived card. Keeping them out of `slots`
   * leaves every existing consumer correct with no change.
   */
  archivedSlots: ManifestSlot[];
}

function parseSlots(raw: unknown): ManifestSlot[] {
  const slots: ManifestSlot[] = [];
  if (!Array.isArray(raw)) return slots;
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const s = item as Record<string, unknown>;
    const cardId = typeof s.cardId === "string" ? s.cardId : "";
    if (cardId === "") continue;
    const settings =
      s.settingsJSON && typeof s.settingsJSON === "object"
        ? (s.settingsJSON as Record<string, unknown>)
        : typeof s.settingsJSON === "string" && s.settingsJSON.trim().startsWith("{")
          ? (JSON.parse(s.settingsJSON) as Record<string, unknown>)
          : {};
    slots.push({
      pos: Number(s.pos) >= 1 ? Math.round(Number(s.pos)) : 0,
      w: Number(s.w) >= 1 ? Math.round(Number(s.w)) : 1,
      h: Number(s.h) >= 1 ? Math.round(Number(s.h)) : 1,
      nav: Number(s.nav) >= 1 ? Math.round(Number(s.nav)) : 0,
      cardId,
      cardType: typeof s.cardType === "string" ? s.cardType : "",
      title: typeof s.title === "string" ? s.title : "",
      settings,
    });
  }
  return slots;
}

export function parseManifest(raw: string): BoardManifest {
  const empty: BoardManifest = {
    grid: "3",
    columnTitles: [],
    slots: [],
    archivedSlots: [],
  };
  const t = raw.trim();
  if (t === "" || !t.startsWith("{")) return empty;
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    return {
      grid: typeof o.grid === "string" && o.grid !== "" ? o.grid : "3",
      columnTitles: Array.isArray(o.columnTitles)
        ? o.columnTitles.map((v) => String(v ?? ""))
        : [],
      slots: parseSlots(o.slots),
      archivedSlots: parseSlots(o.archivedSlots),
    };
  } catch {
    return empty;
  }
}

function slotToJson(s: ManifestSlot) {
  return {
    pos: s.pos,
    w: s.w,
    h: s.h,
    nav: s.nav,
    cardId: s.cardId,
    cardType: s.cardType,
    title: s.title,
    settingsJSON: s.settings,
  };
}

export function serializeManifest(manifest: BoardManifest): string {
  return JSON.stringify({
    grid: manifest.grid,
    columnTitles: manifest.columnTitles,
    slots: manifest.slots.map(slotToJson),
    // omitted entirely when empty, so existing manifests round-trip byte-clean
    ...(manifest.archivedSlots.length > 0
      ? { archivedSlots: manifest.archivedSlots.map(slotToJson) }
      : {}),
  });
}

/**
 * The slot's data policy, defaulted per the design (carry).
 *
 * Series-backed cards are ALWAYS shared, whatever the blob says: their data
 * lives in the Card Series table (keyed board+card, windowed by the meeting
 * date), so every meeting shows the same data regardless — shared makes the
 * live row their document and gets each close its archived tile image.
 *
 * "link" is retired (the LinkCard card type replaced it); a stored link
 * policy falls through to carry like any other unknown value.
 */
export function slotPolicy(slot: ManifestSlot): "clear" | "carry" | "shared" {
  const spec = cardSpec(slot.cardType);
  if (spec?.seriesBacked) return "shared";
  if (spec?.fixedPolicy) return spec.fixedPolicy;
  const board = (slot.settings.board ?? {}) as Record<string, unknown>;
  const policy = typeof board.policy === "string" ? board.policy : "";
  if (policy === "clear" || policy === "shared") return policy;
  return "carry";
}

export function slotLinkSource(slot: ManifestSlot): { boardId: string; cardId: string } {
  const board = (slot.settings.board ?? {}) as Record<string, unknown>;
  const source = (board.source ?? {}) as Record<string, unknown>;
  return {
    boardId: typeof source.boardId === "string" ? source.boardId : "",
    cardId: typeof source.cardId === "string" ? source.cardId : "",
  };
}

// ---- actions ----

function parseJsonOr<T>(raw: string | undefined, fallback: T): T {
  const t = (raw ?? "").trim();
  if (t === "") return fallback;
  try {
    return JSON.parse(t) as T;
  } catch {
    return fallback;
  }
}

export function actionFromRow(row: Ben_ltkactions): LtkAction {
  return sanitizeAction({
    id: row.ben_actionid,
    instanceId: row.ben_instanceid ?? "",
    issue: row.ben_issue ?? "",
    description: row.ben_description ?? "",
    assignees: parseJsonOr(row.ben_assigneesjson, []),
    supporters: parseJsonOr(row.ben_supportersjson, undefined),
    start: (row.ben_start ?? "").slice(0, 10),
    due: (row.ben_due ?? "").slice(0, 10),
    status: (row.ben_status as LtkAction["status"]) ?? "open",
    pdca: (row.ben_pdca as LtkAction["pdca"]) || undefined,
    comments: parseJsonOr(row.ben_commentsjson, []),
    escalated: row.ben_escalated === true,
    acknowledged: parseJsonOr(row.ben_acknowledgedjson, undefined),
    context: {
      source: row.ben_source ?? "",
      sourceId: row.ben_sourceid ?? "",
      hint: row.ben_hint || undefined,
    },
    history: parseJsonOr(row.ben_historyjson, undefined),
    verified:
      row.ben_verifiedat && row.ben_verifiedat !== ""
        ? { whoId: row.ben_verifiedby ?? "", who: "", when: row.ben_verifiedat }
        : undefined,
    // the completion moment (2026-11-17). A row closed before the stamp
    // existed stands on its endorsement, else on when it was last written
    doneAt: row.ben_doneat || (row.ben_status === "done" || row.ben_status === "verify" ? row.ben_verifiedat || row.modifiedon || undefined : undefined),
    initiativeId: row.ben_initiativeid || undefined,
    confidential: row.ben_confidential === true ? true : undefined,
    createdBy: row.ben_createdby || undefined,
    visibleTo: parseJsonOr(row.ben_visiblejson, undefined),
  });
}

export function actionToRow(
  action: LtkAction,
  boardId?: string
): Partial<Ben_ltkactionsBase> {
  return {
    ben_actionid: action.id,
    ben_name: (action.issue || action.description).slice(0, 300),
    ben_instanceid: action.instanceId,
    // omit when unknown (e.g. hub edits across boards) so an update
    // never clobbers a stamped board id
    ...(boardId !== undefined ? { ben_boardid: boardId } : {}),
    ben_issue: action.issue.slice(0, 400),
    ben_description: action.description,
    ben_assigneesjson: JSON.stringify(action.assignees),
    ben_supportersjson: (action.supporters ?? []).length > 0 ? JSON.stringify(action.supporters) : "",
    // null CLEARS a date. `undefined` is dropped by the SDK, and the old
    // date came back: a removed due date could not be removed (2026-12-25)
    ben_start: (action.start !== "" ? action.start : null) as unknown as string | undefined,
    ben_due: (action.due !== "" ? action.due : null) as unknown as string | undefined,
    ben_status: action.status,
    ben_commentsjson: JSON.stringify(action.comments),
    ben_escalated: action.escalated,
    ben_acknowledgedjson: action.acknowledged ? JSON.stringify(action.acknowledged) : "",
    ben_source: action.context.source,
    ben_sourceid: action.context.sourceId,
    ben_hint: action.context.hint ?? "",
    ben_historyjson: action.history ? JSON.stringify(action.history) : "",
    ben_verifiedby: action.verified?.whoId ?? "",
    ben_verifiedat: (action.verified?.when ?? null) as unknown as string | undefined,
    ben_initiativeid: action.initiativeId ?? "",
    ben_confidential: action.confidential === true,
    ben_createdby: action.createdBy ?? "",
    ben_visiblejson: action.confidential === true ? JSON.stringify(action.visibleTo ?? []) : "",
    ben_pdca: action.pdca ?? "",
    // null CLEARS it (a reopen); undefined would leave the old moment
    ben_doneat: (action.doneAt ?? null) as unknown as string | undefined,
  };
}

// ---- people ----

export interface RosterPerson {
  whoId: string;
  who: string;
  email: string;
  /** The older free pick from the site's rotation places; no longer
   *  set since 2026-12-15 (a person's TEAM replaced it). */
  crew?: string;
  /** The team they belong to, under their area ("" = none): one of the
   *  area's teams, by name (cards proposal 2026-12-15, piece 1). */
  team: string;
  site: string;
  department: string;
  area: string;
  /** "user" (default) | "siteadmin" | "superadmin" */
  role: string;
  active: boolean;
  /** the build stamp the person last booted on ("" = never recorded) */
  lastBuild?: string;
}

export function personFromRow(row: Ben_ltkpeoples): RosterPerson {
  return {
    whoId: row.ben_whoid,
    who: row.ben_name ?? row.ben_whoid,
    email: row.ben_email ?? "",
    crew: row.ben_crew || undefined,
    site: row.ben_site ?? "",
    department: row.ben_department ?? "",
    area: row.ben_area ?? "",
    team: row.ben_team ?? "",
    role: row.ben_role || "user",
    active: row.ben_active !== false,
    lastBuild: row.ben_lastbuild ?? "",
  };
}

/** The peopleJSON shape every control consumes. */
export function toPeopleJson(people: RosterPerson[]): string {
  return JSON.stringify(
    // no crew (2026-12-15): the older free pick is read nowhere now
    people.map((p) => ({ whoId: p.whoId, who: p.who }))
  );
}

// ---- site settings → org tree + protected times ----

export function orgTreeFromRows(rows: Pick<Ben_ltksitesettingses, "ben_site" | "ben_departments" | "ben_siteorder">[]): unknown[] {
  // ordered sites first (ben_siteorder ascending), unordered after in row order
  const ord = (r: Pick<Ben_ltksitesettingses, "ben_siteorder">) =>
    typeof r.ben_siteorder === "number" && Number.isFinite(r.ben_siteorder) ? r.ben_siteorder : Number.MAX_SAFE_INTEGER;
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => ord(a.r) - ord(b.r) || a.i - b.i)
    .map(({ r }) => ({
      site: r.ben_site,
      departments: parseJsonOr<unknown[]>(r.ben_departments, []),
    }))
    .filter((s) => typeof s.site === "string" && s.site !== "");
}

export function protectedTimesForSite(
  rows: Pick<Ben_ltksitesettingses, "ben_site" | "ben_protectedtimes">[],
  site: string
): string {
  const row = rows.find((r) => r.ben_site === site);
  return row?.ben_protectedtimes ?? "[]";
}

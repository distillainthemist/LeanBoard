// A card's stored document as that card itself would write it (two people
// on one card, 2026-12-29). Opening an old or an empty record fills it in:
// a RACI starts with four roles, a fishbone with its bones. Without this a
// save would take what the card filled in for something the person did.
// Pure: the cards' own readers and writers, no editor.

import { parseAgenda, serializeAgenda } from "../../controls/AgendaCard/types";
import { parseBenefitEffort, serializeBenefitEffort } from "../../controls/BenefitEffort/types";
import { parseCanvas, serializeCanvas } from "../../controls/CanvasCard/types";
import { parseCapture, serializeCapture } from "../../controls/CaptureCard/types";
import { parseFaultTree, serializeFaultTree } from "../../controls/FaultTree/types";
import { parseCategoriesSetting, parseFishbone, serializeFishbone } from "../../controls/Fishbone/types";
import { parseFiveWhys, serializeFiveWhys } from "../../controls/FiveWhys/types";
import { parseHeatmap, serializeHeatmap } from "../../controls/HeatmapCard/types";
import { parseLinks, serializeLinks } from "../../controls/LinksCard/types";
import { parsePareto, serializePareto } from "../../controls/ParetoCard/types";
import { MapMode, parseProcessMap, serializeProcessMap } from "../../controls/ProcessMap/types";
import { parseRaci, serializeRaci } from "../../controls/Raci/types";
import { parseRiskMatrix, serializeRiskMatrix } from "../../controls/RiskMatrix/types";
import { parseSkills, serializeSkills } from "../../controls/SkillsMatrix/types";
import { parseStatusTile, serializeStatusTile } from "../../controls/StatusTile/types";
import { forCard, withMarksOf } from "../../shared/schema/docMerge";

type Settings = Record<string, unknown>;

/** One setting as the text its reader takes (cardRegistry's `cfgRaw`). */
function setting(settings: Settings, key: string): string {
  const c = settings.config;
  const v = c && typeof c === "object" ? (c as Settings)[key] : undefined;
  return typeof v === "string" ? v : v === undefined || v === null ? "" : JSON.stringify(v);
}

const WRITTEN: Record<string, (raw: string, settings: Settings) => string> = {
  AgendaCard: (r) => serializeAgenda(parseAgenda(r).envelope),
  BenefitEffort: (r) => serializeBenefitEffort(parseBenefitEffort(r).envelope),
  CanvasCard: (r) => serializeCanvas(parseCanvas(r).envelope),
  CaptureCard: (r) => serializeCapture(parseCapture(r).envelope),
  FaultTree: (r) => serializeFaultTree(parseFaultTree(r).envelope),
  FiveWhys: (r) => serializeFiveWhys(parseFiveWhys(r).envelope),
  Fishbone: (r, settings) => {
    const env = parseFishbone(r, parseCategoriesSetting(setting(settings, "categories"))).envelope;
    // the card puts a cause with no bone on the first one
    for (const c of env.data.causes) if (c.category === "") c.category = env.data.categories[0] ?? "";
    return serializeFishbone(env);
  },
  HeatmapCard: (r) => serializeHeatmap(parseHeatmap(r).envelope),
  LinksCard: (r) => serializeLinks(parseLinks(r)),
  ParetoCard: (r) => {
    // its counts are readings of their own; the document's are always 0
    const env = parsePareto(r).envelope;
    return serializePareto({ ...env, data: { ...env.data, items: env.data.items.map((i) => ({ ...i, count: 0 })) } });
  },
  ProcessMap: (r, settings) => {
    const type = setting(settings, "mapType");
    const env = parseProcessMap(r, (["simple", "swimlane", "sipoc", "vsm"].includes(type) ? type : "simple") as MapMode).envelope;
    // a map whose kind is set by the card shows that kind
    if (["simple", "swimlane", "sipoc", "vsm"].includes(type)) env.data.mode = type as MapMode;
    return serializeProcessMap(env);
  },
  Raci: (r) => serializeRaci(parseRaci(r).envelope),
  RiskMatrix: (r) => serializeRiskMatrix(parseRiskMatrix(r).envelope),
  SkillsMatrix: (r) => serializeSkills(parseSkills(r).envelope),
  StatusTile: (r) => serializeStatusTile(parseStatusTile(r).envelope),
};

/** `raw` as the card would write it, the marks of its saves kept. A card
 *  not named here is read as it is stored. */
export function asWritten(cardType: string, settings: Settings, raw: string): string {
  const write = WRITTEN[cardType];
  return write ? withMarksOf(raw, write(forCard(raw), settings)) : raw;
}

/** The cards whose own form is known here (the test holds the list). */
export const KNOWN_FORMS = Object.keys(WRITTEN);

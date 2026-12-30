// Help on a card's OWN SCREEN (Ben, 2026-12-31: full help for every kind
// of card). A board shows a picture of a card, so nothing inside one can
// be marked from there. The card's screen HIDES the app's top bar
// (main.ts, the "edit" route), so it carries its own "?", as a popup does.
// One line a kind, each name a plain string (tools/help-gate.mjs).
// "tool." = the problem-solving and planning charts (docs/help/tools.md);
// "card." = the rest (docs/help/cards.md). The frame round every card
// (the tabs, Back, Present, ＋ Action) is `shared.cardframe`.

import { helpButton } from "./help/help";
import { helpShapes } from "./help/dot";
import actShapes from "./help/shapes/act.generated.json";
import cardShapes from "./help/shapes/card.generated.json";
import toolShapes from "./help/shapes/tool.generated.json";

helpShapes(actShapes);
helpShapes(cardShapes);
helpShapes(toolShapes);

const KINDS: Record<string, (root: HTMLElement) => HTMLButtonElement> = {
  FiveWhys: (r) => helpButton("tool.whys", r),
  Fishbone: (r) => helpButton("tool.fishbone", r),
  FaultTree: (r) => helpButton("tool.fault", r),
  BenefitEffort: (r) => helpButton("tool.benefit", r),
  RiskMatrix: (r) => helpButton("tool.risk", r),
  ProcessMap: (r) => helpButton("tool.process", r),
  Raci: (r) => helpButton("tool.raci", r),
  SkillsMatrix: (r) => helpButton("tool.skills", r),
  HeatmapCard: (r) => helpButton("tool.heatmap", r),
  ParetoCard: (r) => helpButton("tool.pareto", r),
  StatusTile: (r) => helpButton("tool.status", r),
  AgendaCard: (r) => helpButton("card.agenda", r),
  KpiTrendCard: (r) => helpButton("card.trend", r),
  MetricsCard: (r) => helpButton("card.metrics", r),
  SqdpcCard: (r) => helpButton("card.sqdpc", r),
  ConditionsCard: (r) => helpButton("card.conditions", r),
  AdvancedConditions: (r) => helpButton("card.advanced", r),
  LinksCard: (r) => helpButton("card.links", r),
  CaptureCard: (r) => helpButton("card.capture", r),
  CaptureList: (r) => helpButton("card.list", r),
  CaptureRollup: (r) => helpButton("card.rollup", r),
  CanvasCard: (r) => helpButton("card.canvas", r),
  CanvasRollup: (r) => helpButton("card.canvasroll", r),
  ActionBoard: (r) => helpButton("card.actions", r),
  EscalationViewer: (r) => helpButton("card.escalation", r),
  ProblemCard: (r) => helpButton("card.problems", r),
  MessageCard: (r) => helpButton("card.messages", r),
  EmbedCard: (r) => helpButton("card.embed", r),
  LinkCard: (r) => helpButton("card.linked", r),
  DocsCard: (r) => helpButton("card.docs", r),
  DocHealth: (r) => helpButton("card.dochealth", r),
  PrioritiesCard: (r) => helpButton("card.priorities", r),
  GanttCard: (r) => helpButton("card.gantt", r),
};

/** The "?" for the card's title line; null for a kind with no help. */
export function cardHelp(cardType: string, root: HTMLElement): HTMLButtonElement | null {
  const b = KINDS[cardType]?.(root) ?? null;
  if (b !== null) {
    b.title = "What is on this card";
    b.setAttribute("aria-label", "Help: what is on this card");
  }
  return b;
}

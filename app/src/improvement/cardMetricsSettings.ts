// A MEETING card's metrics, set in the card's settings (cards proposal
// 2026-12-15, piece 2; Ben chose the settings over a button on the
// card). The same list editor an initiative and a priority use
// (`renderMetricsList`), over the card's own list (`settings.metrics`,
// up to eight). No star: a meeting's metrics feed no tile, status or
// summary.
//
// The card studio BUFFERS everything so Cancel means something. So does
// this: the list edits the draft; a metric's readings are deleted, and
// a linked metric's readings moved into its driver, only AFTER the
// studio's Save has written the card (`afterSave`).
//
// On an initiative's board the list is the initiative's: nothing to set
// here, and the pane says so.

import { el } from "../../../shared/ui/dom";
import { promptConfirm } from "../prompts";
import { currentViewer } from "../runtime";
import { hasOwnReadings, removedForGood } from "./metricRemoval";
import { isInitiativeBoard } from "./metricsCard";
import { renderMetricsList } from "./metricsList";
import { mayPromoteDrivers, parseImprovementSettings, TemplateMetric } from "./templateModel";

/** The most metrics one card carries (Ben, review question 9). */
export const CARD_METRIC_CAP = 8;

/** Where a typed metric's readings live on a meeting board: under the
 *  card (`metricLocation`'s own rule, with no seeded cards to find). */
export const cardMetricSeries = (cardId: string, m: Pick<TemplateMetric, "key">): string => `${cardId}/${m.key}`;

export interface CardMetricsHandle {
  /** Run once the studio has saved the card. */
  afterSave: () => Promise<void>;
}

export async function mountCardMetrics(o: {
  host: HTMLElement;
  boardId: string;
  cardId: string;
  /** The draft's list — changed in place. */
  metrics: TemplateMetric[];
  /** The draft changed: mark it, and draw the card again. */
  onChanged: () => void;
}): Promise<CardMetricsHandle> {
  const box = el("div", "app-studio-metrics");
  o.host.appendChild(box);
  box.appendChild(el("div", "app-studio-section", "Metrics"));
  if (isInitiativeBoard(o.boardId)) {
    box.appendChild(el("div", "app-settings-note", "On an initiative\u2019s board the metrics are the initiative\u2019s. Set them in Edit details."));
    return { afterSave: async () => undefined };
  }
  const [{ getBoard }, { improvementSettingsJson }, { viewerPerson }] = await Promise.all([import("../store/boards"), import("../store/config"), import("../store/people")]);
  const viewerId = currentViewer()?.objectId ?? "";
  const [board, impRaw, me] = await Promise.all([getBoard(o.boardId).catch(() => null), improvementSettingsJson().catch(() => ""), viewerId !== "" ? viewerPerson(viewerId).catch(() => null) : Promise.resolve(null)]);
  const site = board?.site ?? "";
  const imp = parseImprovementSettings(impRaw);

  // what was on the card when the pane opened: only THEIR readings exist
  const atOpen = o.metrics.map((m) => ({ ...m }));
  const wasOn = (m: TemplateMetric) => atOpen.some((x) => x.key === m.key);
  const takenOff: TemplateMetric[] = [];
  const linked: TemplateMetric[] = [];

  renderMetricsList({
    host: box,
    metrics: o.metrics,
    site: () => site,
    // by the Value-drivers editor role alone. (It was also asked whether
    // the studio's STANDARD CONTENT was editable — never, for this card —
    // so Promote was greyed for everyone: found 2026-12-16.)
    canPromote: mayPromoteDrivers(imp, me?.role, site, viewerId),
    noun: "card",
    noStar: true,
    noTree: site === "",
    max: CARD_METRIC_CAP,
    onChanged: o.onChanged,
    // a metric already on the card is asked about, with its count
    readingsOf: async (m) => {
      if (!wasOn(m) || !hasOwnReadings(m)) return 0;
      const { countReadings } = await import("../store/series");
      return countReadings(o.boardId, cardMetricSeries(o.cardId, m));
    },
    readingCells: async (m) => {
      if (!wasOn(m) || !hasOwnReadings(m)) return [];
      const { allReadings } = await import("../store/series");
      return allReadings(o.boardId, cardMetricSeries(o.cardId, m));
    },
    onRemoved: (m) => {
      if (wasOn(m)) takenOff.push({ ...m });
    },
    // linked as the driver itself: its own readings go into the driver's
    // series — at Save, with the rest
    onLinked: async (m) => {
      if (wasOn(m) && m.driverId && m.driverLink !== "leads" && !linked.some((x) => x.key === m.key)) linked.push({ ...m });
    },
  });

  return {
    afterSave: async () => {
      const failed: string[] = [];
      const [{ deleteSeriesAt }, { mergeCardSeriesIntoDriver }] = await Promise.all([import("../store/series"), import("../store/driverSeries")]);
      let moved = 0;
      for (const m of linked) {
        // still on the card, and still that driver
        const now = o.metrics.find((x) => x.key === m.key);
        if (!now || !now.driverId || now.driverLink === "leads") continue;
        try {
          const r = await mergeCardSeriesIntoDriver(o.boardId, cardMetricSeries(o.cardId, m), now.driverId);
          moved += r.moved;
        } catch {
          failed.push(m.name);
        }
      }
      for (const m of removedForGood(takenOff, o.metrics)) {
        try {
          await deleteSeriesAt(o.boardId, cardMetricSeries(o.cardId, m));
        } catch {
          failed.push(m.name);
        }
      }
      if (moved > 0) await promptConfirm({ title: "Readings moved", note: `${moved} reading${moved === 1 ? "" : "s"} moved into the value driver\u2019s series. The card records into the driver from now on.`, confirmLabel: "OK", hideCancel: true });
      if (failed.length > 0) {
        await promptConfirm({ title: "The card is saved", note: `The readings of ${failed.join(", ")} could not be moved or removed. Check the connection; they are untouched and can be dealt with later.`, confirmLabel: "OK", hideCancel: true });
      }
    },
  };
}

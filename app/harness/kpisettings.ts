// A standalone KPI card's settings as a status picklist (report 5, issue
// review 2026-12-08): the column reads "Counts as", the card's four
// starter options show as real rows, and a new row counts as nothing
// until it is chosen — outlined, and left out of the card until then.
// Left: nothing stored. Right: options stored before the release.
// Under each: what the card would offer for a reading.
import "../src/style.css";
import { defaultTheme } from "../../shared/tokens";
import { defaultPalette, defaultTitlePalette } from "../../shared/palette";
import { CardSettingsEditor } from "../../controls/CardSettings/editor";
import { parseDraft } from "../../controls/CardSettings/types";
import { parseCardTracking } from "../../controls/KpiTrendCard/tracking";
import { openMenu } from "../src/menu";

const host = document.getElementById("host")!;
const one = (title: string, config: Record<string, unknown>) => {
  const box = document.createElement("div");
  box.style.cssText = "background:#fff;border:1px solid #e4dfd6;border-radius:10px;padding:10px";
  const offered = document.createElement("div");
  offered.className = "offered";
  offered.style.cssText = "font-size:12px;color:#57534a;margin-top:8px;border-top:1px dashed #e4dfd6;padding-top:8px";
  const inner = document.createElement("div");
  box.append(inner, offered);
  host.appendChild(box);
  const say = (cfg: Record<string, unknown>) => {
    const t = parseCardTracking(cfg.tracking, cfg.trackingOptions);
    offered.textContent = `The card offers: ${t ? t.options.map((o) => `${o.label} (${o.state})`).join(", ") : "numbers"}`;
  };
  say(config);
  const settings = new CardSettingsEditor(inner, { onChange: (draft) => say((draft as unknown as { config?: Record<string, unknown> }).config ?? {}) });
  settings.setTheme(defaultTheme());
  settings.setOptionWords({ cells: ["Down", "Down", "Running"].map((value) => ({ value })), menu: openMenu });
  settings.setPalettes(defaultPalette(), defaultTitlePalette());
  settings.setDraft(parseDraft(JSON.stringify({ cardType: "KpiTrendCard", title, config })), true);
};
one("Nothing stored", { tracking: "picklist" });
one("Stored before the release", { tracking: "picklist", cadence: "quarterly", trackingOptions: [{ label: "Running", state: "green" }, { label: "Support needed from group", state: "amber" }] });

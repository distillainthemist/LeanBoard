// The Messages card on a meeting board (cards proposal 2026-12-15, piece
// 4, stage A), over the in-memory Dataverse: an area's board and one of
// its teams', with messages seeded so the list, the "starts" mark, a
// late due date and Past messages all have something to show.
//
//   ?ro=1   the area's card read-only (a closed meeting)
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { orgRef } from "../../shared/schema/orgAddress";
import { todayIso } from "../../shared/schema/id";
import { seed } from "./prioritiesSeed";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { mountMessageCard } from "../src/messages/messageCard";
import { addDaysIso } from "../src/improvement/ganttWindow";
import { saveSiteDepartments, saveSiteTeams, siteCompanies } from "../src/store/config";
import { createMessage, endMessage, listSiteMessages } from "../src/store/messages";

const q = new URLSearchParams(location.search);
const host = document.getElementById("host")!;
const panel = (label: string, height = 300): HTMLElement => {
  const cell = document.createElement("div");
  const cap = document.createElement("div");
  cap.textContent = label;
  cap.style.cssText = "font-size:12px;color:#57534a;margin-bottom:4px";
  const box = document.createElement("div");
  box.style.cssText = `height:${height}px;background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column`;
  cell.append(cap, box);
  host.appendChild(cell);
  return box;
};

void (async () => {
  await detectHost();
  await seed();
  const board = (id: string, name: string, org: Record<string, string>) =>
    Ben_ltkboardsService.create({
      ben_boardid: id,
      ben_name: name,
      ben_boardkind: "meeting",
      ben_site: org.site,
      ben_department: org.department ?? "",
      ben_occurrencesettings: JSON.stringify({ title: name, meeting: { org, owner: { whoId: "u1", who: "Ben Pechey" }, participants: [] } }),
    } as never);
  await board("m-team", "Red crew huddle", { site: "Weipa", department: "Mining", area: "Bake", team: "Red" });
  await board("m-area", "Bake start of shift", { site: "Weipa", department: "Mining", area: "Bake" });
  await saveSiteDepartments("Weipa", JSON.stringify([{ department: "Mining", areas: ["Bake", "Haul"] }]));
  await saveSiteTeams("Weipa", [{ department: "Mining", area: "Bake", team: "Red", owners: [], pattern: "", place: "" }]);

  const ben = { whoId: "u1", who: "Ben Pechey" };
  const co = (await siteCompanies().catch(() => ({}) as Record<string, string>))["Weipa"] ?? "";
  const AREA = orgRef(co, "Weipa", "Mining", "Bake");
  const RED = orgRef(co, "Weipa", "Mining", "Bake", "Red");
  const today = todayIso();
  const day = (n: number) => addDaysIso(today, n);
  await createMessage(AREA, { line: "GM update: competitive edge", details: "Read the GM's note to the crew.\nTake questions.", starts: day(-2), due: day(5) }, ben);
  await createMessage(AREA, { line: "Banner: BSL Carbon PFI", details: "", starts: day(-12), due: day(-3) }, ben);
  await createMessage(AREA, { line: "Christmas roster changes", details: "", starts: day(9), due: day(16) }, ben);
  await endMessage(await createMessage(AREA, { line: "Old site notice", details: "", starts: day(-30), due: day(-20) }, ben), ben);
  await createMessage(AREA, { line: "Winter driving reminder", details: "", starts: day(-140), due: day(-130) }, { whoId: "u2", who: "Priya Deol" });
  await createMessage(RED, { line: "Crew barbecue Friday", details: "", starts: day(0), due: day(3) }, ben);

  (window as unknown as { list: () => Promise<string> }).list = async () =>
    JSON.stringify((await listSiteMessages(co, "Weipa")).map((m) => ({ line: m.line, org: m.org.team || m.org.area, starts: m.starts, due: m.due, ended: m.endedAt !== "" })));

  const mount = (box: HTMLElement, boardId: string, readOnly = false) =>
    mountMessageCard({
      host: box,
      title: "",
      boardId,
      cardId: "mc1",
      outputJson: "",
      people: [
        { whoId: "u1", who: "Ben Pechey", initials: "BP" },
        { whoId: "u2", who: "Priya Deol", initials: "PD" },
      ],
      theme: defaultTheme(),
      readOnly,
      settings: {},
      instanceKey: `${boardId}:mc1`,
      instanceWhen: "",
      actions: [],
      palette: {},
      sources: [],
      viewer: ben,
      onSave: () => undefined,
      onTile: () => undefined,
      onActions: () => undefined,
    });
  mount(panel("The area's board: Bake start of shift"), "m-area", q.get("ro") === "1");
  mount(panel("The team's own board: Red crew huddle", 220), "m-team");
})();

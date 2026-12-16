// The Messages card on a meeting board (cards proposal 2026-12-15, piece
// 4, stage A), over the in-memory Dataverse: an area's board and one of
// its teams', with messages seeded so the list, the "starts" mark, a
// late due date and Past messages all have something to show.
//
//   ?ro=1     the area's card read-only (a closed meeting)
//   ?width=N  the site's card in a pane N px wide (blocks where it does not fit)
// Stage B: a site, a department, an area and two teams, with messages
// sent down, so every level's columns have something to count.
// Stage C: a four-place roster whose base date is set from today, so
// one team has worked since the overdue message started and the other
// has not; sign-offs seeded; the area's board follows the roster, so
// the team on shift has its one-tap button.
//   ?palette=1  odd state colours, to see them come from the palette
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { orgKey, orgRef } from "../../shared/schema/orgAddress";
import { todayIso } from "../../shared/schema/id";
import { seed } from "./prioritiesSeed";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { mountMessageCard } from "../src/messages/messageCard";
import { addDaysIso } from "../src/improvement/ganttWindow";
import { saveSiteDepartments, saveSiteOwners, saveSiteSettings, saveSiteTeams, siteCompanies, siteSettings } from "../src/store/config";
import { createMessage, endMessage, listSiteMessages } from "../src/store/messages";
import { addMark, listMarks, sendMessage, signOff } from "../src/store/messageMarks";

const q = new URLSearchParams(location.search);
const host = document.getElementById("host")!;
const panel = (label: string, height = 300, width = ""): HTMLElement => {
  const cell = document.createElement("div");
  if (width !== "") cell.style.width = width;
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
  // the roster: A is on days from eight days ago, so it was OFF for the
  // four days up to yesterday and is back on (nights) today
  const base = addDaysIso(todayIso(), -8);
  const PATTERN = "4D-4O-4N-4O";
  const board = (id: string, name: string, org: Record<string, string>, rostered = false) =>
    Ben_ltkboardsService.create({
      ben_boardid: id,
      ben_name: name,
      ben_boardkind: "meeting",
      ben_site: org.site,
      ben_department: org.department ?? "",
      ben_occurrencesettings: JSON.stringify({
        title: name,
        ...(rostered ? { config: { category: "shiftly", rosterPattern: PATTERN, rosterPatternId: "p1", crewList: "A,B,C,D", baseStartDate: base, timeOfDay: "18:00" } } : {}),
        meeting: { org, owner: { whoId: "u1", who: "Ben Pechey" }, participants: [] },
      }),
    } as never);
  await board("m-team", "Red crew huddle", { site: "Weipa", department: "Mining", area: "Bake", team: "Red" });
  await board("m-area", "Bake start of shift", { site: "Weipa", department: "Mining", area: "Bake" }, true);
  await board("m-dept", "Mining weekly", { site: "Weipa", department: "Mining" });
  await board("m-site", "Weipa site meeting", { site: "Weipa" });
  await saveSiteDepartments(
    "Weipa",
    JSON.stringify([
      { department: "Mining", areas: ["Bake", "Haul"] },
      { department: "Processing", areas: ["Crush"] },
    ])
  );
  await saveSiteTeams("Weipa", [
    { department: "Mining", area: "Bake", team: "Red", owners: [{ whoId: "u2", who: "Priya Deol" }], pattern: "p1", place: "A" },
    { department: "Mining", area: "Bake", team: "Blue", owners: [], pattern: "p1", place: "B" },
    { department: "Mining", area: "Haul", team: "Days", owners: [], pattern: "", place: "" },
  ]);
  await saveSiteOwners("Weipa", { site: { whoId: "u1", who: "Ben Pechey" }, departments: { Mining: { whoId: "u2", who: "Priya Deol" } }, areas: { "Mining/Bake": { whoId: "u3", who: "Sam Okafor" } } });
  await saveSiteSettings("Weipa", { ...(await siteSettings("Weipa")), rosterPatternsJson: JSON.stringify([{ id: "p1", name: "Continuous", pattern: PATTERN, baseDate: base, crews: ["A", "B", "C", "D"], dayStart: "06:00" }]) });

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
  // from the site: one to everyone, one to Mining's Bake branch only, one loaded for later
  const SITE = orgRef(co, "Weipa");
  const o = (d = "", a = "", t = "") => orgKey(orgRef(co, "Weipa", d, a, t));
  const everyone = [o("Mining"), o("Mining", "Bake"), o("Mining", "Bake", "Red"), o("Mining", "Bake", "Blue"), o("Mining", "Haul"), o("Mining", "Haul", "Days"), o("Processing"), o("Processing", "Crush")];
  const all = await createMessage(SITE, { line: "Site safety stand-down", details: "Stop work at 10 for the stand-down.\nEvery crew attends.", starts: day(-1), due: day(6) }, ben);
  await sendMessage(all.rowId, SITE, { add: everyone, remove: [] }, ben);
  // the stand-down's thread: a question from Red that Bake answered, an
  // open one from Processing, and feedback given with Days's sign-off
  const priya = { whoId: "u2", who: "Priya Deol" };
  const sam = { whoId: "u3", who: "Sam Okafor" };
  await addMark(all.rowId, "question", orgRef(co, "Weipa", "Mining", "Bake", "Red"), { text: "Does this cover the contractors on the oven rebuild?" }, priya);
  const asked = (await listMarks([all.rowId])).find((x) => x.kind === "question");
  if (asked) await addMark(all.rowId, "answer", orgRef(co, "Weipa", "Mining", "Bake"), { text: "Yes. Their supervisor brings them.", replyTo: asked.rowId }, sam);
  await addMark(all.rowId, "question", orgRef(co, "Weipa", "Processing"), { text: "Is the crusher shut for it, or only the crews?" }, sam);
  await addMark(all.rowId, "feedback", orgRef(co, "Weipa", "Mining", "Haul", "Days"), { text: "Crew asked for it to be before smoko next time.", signoff: true }, sam);
  const some = await createMessage(SITE, { line: "Bake oven rebuild dates", details: "", starts: day(-4), due: day(-1) }, ben);
  await sendMessage(some.rowId, SITE, { add: [o("Mining", "Bake"), o("Mining", "Bake", "Red"), o("Mining", "Bake", "Blue")], remove: [] }, ben);
  // sign-offs on the stand-down: the site, Mining, and Haul's team by its own leader
  await signOff(all.rowId, SITE, 0, "", ben);
  await signOff(all.rowId, orgRef(co, "Weipa", "Mining"), 0, "Priya Deol", ben);
  await signOff(all.rowId, orgRef(co, "Weipa", "Mining", "Haul", "Days"), 0, "", { whoId: "u3", who: "Sam Okafor" });
  const later = await createMessage(SITE, { line: "New year start-up plan", details: "", starts: day(12), due: day(19) }, ben);
  await sendMessage(later.rowId, SITE, { add: everyone, remove: [] }, ben);
  (window as unknown as { marks: () => Promise<string> }).marks = async () => {
    const ms = await listSiteMessages(co, "Weipa");
    const ks = await listMarks(ms.map((m) => m.rowId));
    return JSON.stringify(ks.map((x) => ({ m: ms.find((y) => y.rowId === x.messageId)?.line, kind: x.kind, at: x.org.team || x.org.area || x.org.department || x.org.site, by: x.by.who, forWho: x.detail.forWho ?? "", orgs: ((x.detail.orgs as string[] | undefined) ?? []).map((key) => key.split("|").filter((p) => p !== "").pop()) })));
  };

  (window as unknown as { list: () => Promise<string> }).list = async () =>
    JSON.stringify((await listSiteMessages(co, "Weipa")).map((m) => ({ line: m.line, org: m.org.team || m.org.area, starts: m.starts, due: m.due, ended: m.endedAt !== "" })));

  const saves: string[] = [];
  (window as unknown as { saves: string[] }).saves = saves;
  (window as unknown as { lastSvg: Record<string, string> }).lastSvg = {};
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
      instanceWhen: boardId === "m-area" ? `${todayIso()}T18:00:00` : "",
      actions: [],
      ...(q.get("palette") === "1" ? { palette: { good: "#0b6fa4", issue: "#b8005c", neutral: "#5b5b5b" } } : {}),
      sources: [],
      viewer: ben,
      onSave: (doc, svg) => {
        saves.push(`${boardId} ${doc} svg:${svg.length}`);
        (window as unknown as { lastSvg: Record<string, string> }).lastSvg[boardId] = svg;
      },
      onTile: (svg) => {
        (window as unknown as { lastSvg: Record<string, string> }).lastSvg[boardId] = svg;
      },
      onActions: () => undefined,
    });
  const w = q.get("width");
  mount(panel("The site's board: Weipa site meeting", 240, w ? `${w}px` : ""), "m-site");
  mount(panel("The department's board: Mining weekly", 240), "m-dept");
  mount(panel("The area's board: Bake start of shift", 300), "m-area", q.get("ro") === "1");
  mount(panel("The team's own board: Red crew huddle", 220), "m-team");
})();

// The Improvement tab, and an initiative's board, on the in-memory
// Dataverse (dataverseStub + appStub) with the Priorities page's seed:
// one initiative, "Haul cycle time", with two metrics and a board. Under
// a top bar of the app's own shape (header.app-bar > nav.app-nav), since
// Help lives there (main.ts) and a screen that covers the bar must be
// SEEN to cover it — press Help by its place on the screen, not by
// script (the executive summary's lesson, 2026-12-17).
//   (no query)      the Improvement tab
//   ?board=1        the seeded initiative's board
//   ?as=u9          sign in as someone else (u1 owns Weipa; u9 is a plain user)
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { orgKey, orgRef } from "../src/priorities/model";
import { seed } from "./prioritiesSeed";
import { rememberShared } from "../src/sessionView";
import { mountImprovement } from "../src/improvement/improvementTab";
import { mountBoard } from "../src/screens/board";
import { helpBarButton } from "../src/help/help";
import { helpSeen } from "../src/help/dot";
import { todayIso } from "../../shared/schema/id";

const q = new URLSearchParams(location.search);

void (async () => {
  await detectHost();
  await seed();
  rememberShared(orgKey(orgRef("PacOps", "Weipa")), q.get("year") ?? "2026");
  const host = document.getElementById("host")!;
  if (q.get("board") === "1") {
    // the seed marks its board "initiative"; the app's own word for a
    // board that is not a meeting's is "project" (store/mappers.ts)
    const { Ben_ltkboardsService } = await import("../src/generated/services/Ben_ltkboardsService");
    const { eq, upsertWhere } = await import("../src/store/dv");
    await upsertWhere(Ben_ltkboardsService, eq("ben_boardid", "init-in-h1"), (row) => row.ben_ltkboardid, { ben_boardid: "init-in-h1", ben_boardkind: "project" } as never);
    mountBoard(host, "init-in-h1", todayIso());
  }
  // ?tpl=1: the template wizard, for a new template (issue review
  // 2026-12-24, issue 10: a template's sites)
  if (q.get("tpl") === "1") {
    const { mountTemplateWizard } = await import("../src/improvement/templateWizard");
    mountTemplateWizard(host, "");
    return;
  }
  if (q.get("board") !== "1") mountImprovement(host);
  const nav = document.querySelector<HTMLElement>("#bar .app-nav");
  if (nav) nav.appendChild(helpBarButton(nav));
  // the home screen hands help the person's record at start; ?seen=none
  // stands in for a person who has opened help nowhere (the dot shows)
  if (new URLSearchParams(location.search).get("seen") === "none") helpSeen({});
})();

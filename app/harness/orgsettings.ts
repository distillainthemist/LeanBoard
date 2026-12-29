// Settings → Organisation on the in-memory Dataverse (the seed of
// priorities.html): the tree with its fifth level, an area's TEAMS
// (2026-12-15, cards proposal piece 1, stage 1).
//   ?as=u2   sign in as someone else
//   ?lost=1     items at places the site has no longer
//   ?rosters=1   a pattern and four teams as they were stored before a
//                place had an id (2026-12-29): rename one in Places
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { seed } from "./prioritiesSeed";
import { mountSettings } from "../src/screens/settings";
import { saveSiteDepartments, saveSiteSettings, saveSiteTeams } from "../src/store/config";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";

void (async () => {
  await detectHost();
  await seed();
  // two rostered meetings at the first site (stage 4a): one saved before
  // patterns had an identity, on a pattern text the site can be given;
  // one on a pattern the site will not have
  const meeting = (id: string, name: string, pattern: string) =>
    Ben_ltkboardsService.create({
      ben_boardid: id,
      ben_name: name,
      ben_kind: "meeting",
      ben_site: "Weipa",
      ben_occurrencesettings: JSON.stringify({
        title: name,
        config: { category: "shiftly", rosterPattern: pattern, crewList: "A,B,C,D", baseStartDate: "2026-01-05", timeOfDay: "06:00" },
        org: { site: "Weipa", department: "", area: "" },
        // crews set by hand, as a meeting saved before stage 4b carries them
        meeting: { org: { site: "Weipa", department: "", area: "" }, participants: [{ whoId: "u2", who: "Priya Deol", crew: "B" }, { whoId: "u3", who: "Sam Okafor", crew: "C" }, { whoId: "u4", who: "No Crew" }] },
      }),
    } as never);
  await meeting("m-sos", "Start of shift", "2D-2N-4O");
  await meeting("m-old", "Old huddle", "7D-7O");
  if (new URLSearchParams(location.search).get("rosters") === "1") {
    await saveSiteDepartments("Weipa", JSON.stringify([{ department: "Mining", areas: ["Pit"] }, { department: "Processing", areas: ["Wash plant"] }]));
    await saveSiteSettings("Weipa", {
      timezone: "",
      accent: "",
      rosterPatternsJson: JSON.stringify([{ id: "rp1", name: "4-crew rotating", pattern: "2D-2N-4O", baseDate: "2026-01-05", crews: ["A", "B", "C", "D"], dayStart: "06:00" }]),
    });
    const t = (area: string, team: string, place: string) => ({ department: area === "Pit" ? "Mining" : "Processing", area, team, owners: [], pattern: "rp1", place });
    await saveSiteTeams("Weipa", [t("Pit", "Red", "A"), t("Pit", "Blue", "B"), t("Pit", "Green", "C"), t("Pit", "Gold", "D"), t("Wash plant", "Night owls", "C")]);
  }
  // ?lost=1: two priorities whose department the site has no longer, and a
  // person at a team that is gone (2026-12-29: "Unplaced items")
  if (new URLSearchParams(location.search).get("lost") === "1") {
    const { Ben_ltkprioritiesService } = await import("../src/generated/services/Ben_ltkprioritiesService");
    for (const [id, department] of [["lost1", "Minning"], ["lost2", "Minning"], ["lost3", "Old smelter"]])
      await Ben_ltkprioritiesService.create({ ben_priorityid: id, ben_statement: `Lost ${id}`, ben_company: "", ben_site: "Weipa", ben_department: department, ben_area: "" } as never);
  }
  // ?setup=1: places have their ids already
  if (new URLSearchParams(location.search).get("setup") === "1") await import("../src/store/placeWork").then((m) => m.setUp());
  // ?tab=cadence opens Site cadence (the roster grids, stage 2)
  mountSettings(document.getElementById("host")!, new URLSearchParams(location.search).get("tab") ?? "org");
})();

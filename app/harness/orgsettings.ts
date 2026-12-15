// Settings → Organisation on the in-memory Dataverse (the seed of
// priorities.html): the tree with its fifth level, an area's TEAMS
// (2026-12-15, cards proposal piece 1, stage 1).
//   ?as=u2   sign in as someone else
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { seed } from "./prioritiesSeed";
import { mountSettings } from "../src/screens/settings";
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
  // ?tab=cadence opens Site cadence (the roster grids, stage 2)
  mountSettings(document.getElementById("host")!, new URLSearchParams(location.search).get("tab") ?? "org");
})();

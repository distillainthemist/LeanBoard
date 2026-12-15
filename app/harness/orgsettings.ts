// Settings → Organisation on the in-memory Dataverse (the seed of
// priorities.html): the tree with its fifth level, an area's TEAMS
// (2026-12-15, cards proposal piece 1, stage 1).
//   ?as=u2   sign in as someone else
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { seed } from "./prioritiesSeed";
import { mountSettings } from "../src/screens/settings";

void (async () => {
  await detectHost();
  await seed();
  // ?tab=cadence opens Site cadence (the roster grids, stage 2)
  mountSettings(document.getElementById("host")!, new URLSearchParams(location.search).get("tab") ?? "org");
})();

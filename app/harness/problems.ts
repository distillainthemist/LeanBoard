// The Problems card on a meeting board (cards proposal 2026-12-15, piece
// 3, stage A), over the in-memory Dataverse: a team's own board, and its
// area's. Raise one, open it, change it, add an update, close it — and
// the count of INITIATIVES the app sees, which a problem must never join.
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { defaultTheme } from "../../shared/tokens";
import { seed } from "./prioritiesSeed";
import { Ben_ltkboardsService } from "../src/generated/services/Ben_ltkboardsService";
import { mountProblemCard } from "../src/problems/problemCard";
import { listInitiatives, listProblems } from "../src/store/initiatives";

const host = document.getElementById("host")!;
const panel = (label: string): HTMLElement => {
  const cell = document.createElement("div");
  const cap = document.createElement("div");
  cap.textContent = label;
  cap.style.cssText = "font-size:12px;color:#57534a;margin-bottom:4px";
  const box = document.createElement("div");
  box.style.cssText = "height:300px;background:#fff;border:1px solid #d9d3c8;border-radius:10px;overflow:hidden;display:flex;flex-direction:column";
  cell.append(cap, box);
  host.appendChild(cell);
  return box;
};

void (async () => {
  await detectHost();
  await seed();
  const board = (id: string, name: string, org: Record<string, string>) =>
    Ben_ltkboardsService.create({ ben_boardid: id, ben_name: name, ben_boardkind: "meeting", ben_site: org.site, ben_department: org.department ?? "", ben_occurrencesettings: JSON.stringify({ title: name, meeting: { org } }) } as never);
  await board("m-team", "Red crew huddle", { site: "Weipa", department: "Mining", area: "Bake", team: "Red" });
  await board("m-area", "Bake start of shift", { site: "Weipa", department: "Mining", area: "Bake" });
  const tally = document.createElement("div");
  tally.id = "tally";
  tally.style.cssText = "font-size:12.5px;color:#57534a";
  host.appendChild(tally);
  const count = async () => {
    const [inits, probs] = await Promise.all([listInitiatives(), listProblems()]);
    tally.textContent = `The app sees ${inits.length} initiatives and ${probs.length} problems.`;
  };
  (window as unknown as { count: () => Promise<void> }).count = count;
  await count();
  const mount = (label: string, boardId: string) =>
    mountProblemCard({
      host: panel(label),
      title: "",
      boardId,
      cardId: "pc1",
      outputJson: "",
      people: [
        { whoId: "u1", who: "Ben Pechey", initials: "BP" },
        { whoId: "u2", who: "Priya Deol", initials: "PD" },
        { whoId: "u3", who: "Sam Okafor", initials: "SO" },
      ],
      theme: defaultTheme(),
      readOnly: false,
      settings: {},
      instanceKey: `${boardId}:pc1`,
      instanceWhen: "",
      actions: [],
      palette: {},
      sources: [],
      viewer: { whoId: "u1", who: "Ben Pechey" },
      onSave: () => undefined,
      onActions: () => undefined,
    });
  mount("A team's own board (Weipa › Mining › Bake › Red)", "m-team");
  mount("Its area's board (Weipa › Mining › Bake)", "m-area");
})();

// The Priorities page itself, on the in-memory Dataverse (dataverseStub
// + appStub): a company with three sites, two pillars, sub-pillars that
// change between 2026 and 2027, priorities, a proposal, a cascade waiting
// on the site, one on hold, a pull proposed by a direct report, and a
// priority whose sub-pillar ended. Seeded through the stores' own save
// functions, so what the screen reads is what the app would have written.
//   ?org=PacOps        view the company (default: the site Weipa)
//   ?as=u2             sign in as someone else (u1 owns Weipa; u2 is a
//                      direct report; u9 is a plain user)
//   ?year=2027         the year in view
//   ?own=1             the app has its own words for two callouts of
//                      the matrix, a link for the matrix and one for
//                      every other screen (help callouts, stage 3)
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { orgKey, orgRef } from "../src/priorities/model";
import { seed } from "./prioritiesSeed";
import { rememberShared } from "../src/sessionView";
import { mountPriorities } from "../src/priorities/prioritiesScreen";
import { helpBarButton } from "../src/help/help";
import { helpSeen } from "../src/help/dot";
import { setActionLinkProvider, setActionViewerProvider } from "../../shared/ui/actionLinkProvider";
import { priorityOfKey, priorityTarget } from "../../shared/schema/actionLinks";
import { priorityStatement } from "../src/store/priorities";

const q = new URLSearchParams(location.search);

// the action dialog's "Linked to" names a priority through the provider,
// as the app's own does (actions/linkTargets.ts)
setActionViewerProvider(() => ({ whoId: q.get("as") ?? "u1", who: "Harness viewer" }));
setActionLinkProvider(() =>
  Promise.resolve({
    targets: [],
    personalWho: q.get("as") ?? "u1",
    openBoardId: null,
    openHome: "",
    resolve: async (instanceId: string) => {
      const id = priorityOfKey(instanceId);
      const statement = id !== "" ? await priorityStatement(id) : "";
      return statement !== "" ? { ...priorityTarget(id, statement, "", ""), boardId: instanceId } : null;
    },
  })
);

void (async () => {
  await detectHost();
  await seed();
  // the org and year in view are the session's: set them before the mount
  rememberShared(orgKey(q.get("org") === "PacOps" ? orgRef("PacOps") : orgRef("PacOps", "Weipa")), q.get("year") ?? "2026");
  if (q.get("own") === "1") {
    const { saveHelpWordsJson } = await import("../src/store/config");
    await saveHelpWordsJson(
      JSON.stringify({
        words: {
          "pri.matrix.org": { title: "Whose plan this is", text: "Our own words for this one. Press it to move to another part of the business.", was: "" },
          "pri.matrix.add": { title: "Never shown", text: "Our own words under the button's own label." },
        },
        links: { "pri.matrix": "https://example.com/training/priorities", "": "https://example.com/training" },
      })
    );
  }
  // ?acts=1 seeds the initiative's actions BEFORE the mount: the screen
  // reads its initiatives' actions once, as it is drawn
  const seedActs = async (): Promise<number> => {
    const [{ upsertActions }, { newAction }] = await Promise.all([import("../src/store/actions"), import("../../shared/schema/actions")]);
    // people, a late one, one on hold and one done, for the table's
    // "Actions" filter and its ticked set (issue review 2026-12-24)
    const list = (
      [
        ["Brief the crews on the new haul route", "2026-12-28", "Dana Field", "do"],
        ["Resurface the Andoom east ramp", "2026-12-10", "Sam Okafor", "do"],
        ["Review tyre life weekly", "2027-01-15", "Dana Field", "hold"],
        ["Mark the new haul route on the pit map", "2026-11-20", "Priya Deol", "closed"],
      ] as const
    ).map(([what, due, who, pdca]) => {
      const a = newAction({} as never);
      a.initiativeId = "in-h1";
      a.instanceId = "init-in-h1:board";
      a.description = what;
      a.due = due;
      a.assignees = [{ whoId: `h-${who.split(" ")[0].toLowerCase()}`, who, done: pdca === "closed" }];
      a.pdca = pdca;
      if (pdca === "closed") a.status = "done";
      a.comments = what.startsWith("Resurface") ? [{ whoId: "h-sam", who: "Sam Okafor", when: "2026-12-01", text: "Contractor booked for the 8th.", id: "c-h1" }] : [];
      return a;
    });
    await upsertActions(list);
    return list.length;
  };
  if (q.get("acts") === "1") await seedActs();
  mountPriorities(document.getElementById("host")!);
  // "Help" lives in the app's top bar (main.ts): the harness gives it a
  // bar of the same shape — header.app-bar > nav.app-nav — above the host
  const nav = document.querySelector<HTMLElement>("#bar .app-nav");
  if (nav) nav.appendChild(helpBarButton(nav));
  // the home screen hands help the person's record at start; ?seen=none
  // stands in for a person who has opened help nowhere (the dot shows)
  if (new URLSearchParams(location.search).get("seen") === "none") helpSeen({});
  // the replay of report 2 (issue review 2026-12-08), for the console:
  //   __star()     stars the initiative's second metric, as Edit details
  //                would (an initiative write, nothing told to the screen)
  //   __fronted()  the hub fronting the Priorities tab again
  const w = window as unknown as Record<string, unknown>;
  w.__star = async () => {
    const { listInitiatives, saveInitiative } = await import("../src/store/initiatives");
    const i = (await listInitiatives()).find((x) => x.id === "in-h1");
    if (!i) return "no initiative";
    const m = i.metrics.find((x) => x.key === "tyres");
    if (m) m.primary = true;
    await saveInitiative(i);
    return "starred";
  };
  // the replay of report 8 (taking a cascade back from an org that held
  // the priority as written): give that org an initiative and an action
  // on it, then read back where they ended up
  //   __link("pr-c4")            links the seeded initiative to a priority
  //   __act("pr-c4", "<orgKey>") raises an action on it at that org
  //   __where("pr-c4")           the initiative's links, the actions' keys
  w.__link = async (priorityId: string) => {
    const { listInitiatives, saveInitiative } = await import("../src/store/initiatives");
    const i = (await listInitiatives()).find((x) => x.id === "in-h1");
    if (!i) return "no initiative";
    i.priorities.push({ priorityId, primary: false });
    await saveInitiative(i);
    return "linked";
  };
  //   __initActs()               three actions on the seeded initiative, for
  //                              the admin table's list (test 15, 2026-12-21)
  w.__initActs = seedActs;
  //   __initActIds()             [id, words] of each action on an initiative
  w.__initActIds = async () => {
    const { actionsForInitiatives } = await import("../src/store/actions");
    return (await actionsForInitiatives()).map((a) => [a.id, a.description]);
  };
  //   __actionLink(id)           what the hub does with an action link's
  //                              id: read the action, go to its home, open
  //                              it (2026-12-22). The harness has no router,
  //                              so the home shows in the address's hash alone.
  w.__actionLink = async (id: string) => {
    const { openLinkedAction } = await import("../src/actions/actionLink");
    void openLinkedAction(id);
    return "asked";
  };
  w.__act = async (priorityId: string, org: string) => {
    const [{ upsertActions }, { newAction }, { priorityKey }] = await Promise.all([import("../src/store/actions"), import("../../shared/schema/actions"), import("../../shared/schema/actionLinks")]);
    const a = newAction({} as never);
    a.instanceId = priorityKey(priorityId, org);
    a.description = "Brief the crews";
    await upsertActions([a]);
    return a.id;
  };
  w.__where = async () => {
    const [{ listInitiatives }, { actionsForPriorities }, { loadCascade }, { priorityOfKey }] = await Promise.all([import("../src/store/initiatives"), import("../src/store/actions"), import("../src/store/priorities"), import("../../shared/schema/actionLinks")]);
    const i = (await listInitiatives()).find((x) => x.id === "in-h1");
    const data = await loadCascade("");
    const name = (id: string) => {
      const p = data.priorities.find((x) => x.id === id);
      return p ? `${p.statement} @ ${p.org.site || p.org.company}${p.parentId !== "" ? " (has a parent)" : ""}` : `MISSING ${id}`;
    };
    return {
      initiativeLinks: (i?.priorities ?? []).map((l) => name(l.priorityId)),
      actions: (await actionsForPriorities()).map((a) => `${a.description}: ${name(priorityOfKey(a.instanceId))}`),
    };
  };
  w.__fronted = async () => {
    const { tabFronted } = await import("../src/store/changes");
    tabFronted("priorities");
    return "fronted";
  };
})();

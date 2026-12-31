// Settings → Organisation: what is done to a PLACE that exists
// (2026-12-29; architecture §3.9a). Renaming one, removing one (what is
// there is counted, then moved or archived), bringing one back, giving
// every place its id the first time, and the items whose place nobody
// knows. The work itself is store/placeWork.ts; the rows of the tree are
// settingsOrg.ts.

import { nameKey } from "../../../shared/schema/namedIds";
import { OrgRef, orgKey, orgLevel, orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook, addressesOf, restOf, steps } from "../../../shared/schema/places";
import { TeamDef } from "../../../shared/schema/teams";
import { clear, el } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { byPath, orgOptions, orgPath } from "../../../shared/ui/orgOptions";
import { helpName } from "../help/help";
import { modal } from "../priorities/dialogs";
import { progressNote, promptChoice, promptConfirm } from "../prompts";
import { SiteOwners, addSite, allSiteOwners, allSiteTeams, companies, orgJson, saveCompanies, saveSiteDepartments, saveSiteOwners, saveSiteTeams } from "../store/config";
import { PLACE_TABLES, PlaceTableKey } from "../store/placeRows";
import { SiteTree, likeness, parseKept, putBack, takenOut } from "../store/placeTree";
import { Counts, PassResult, Unplaced, heldAt, itsNow, keepPlaces, keepRetired, levelAll, moveEverything, placesSetUp, previewSetUp, renamePlaces, setArchived, setUp, unplaced } from "../store/placeWork";
import { placesAfresh } from "../store/places";
import { parseOrgTree } from "../../../shared/schema/meeting";

/** A rename waiting for the save: the place as it was called when it was
 *  renamed, and its new name. */
export interface StagedRename {
  at: OrgRef;
  to: string;
}

const and = (list: string[]): string => (list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);
/** "3 priorities, 12 people and 1 board", "" for none. */
export function countWords(c: Counts): string {
  return and((Object.entries(c) as [PlaceTableKey, number][]).filter(([, n]) => n > 0).map(([k, n]) => `${n.toLocaleString()} ${n === 1 ? PLACE_TABLES[k].one : PLACE_TABLES[k].many}`));
}
const total = (c: Counts): number => Object.values(c).reduce((a, n) => a + n, 0);
/** "Weipa › Mining", without the company. */
const pathOf = (o: OrgRef): string => steps(o).map((s) => s.name).join(" › ");
const last = (o: OrgRef): string => o[orgLevel(o)];
const items = (n: number): string => `${n.toLocaleString()} item${n === 1 ? "" : "s"}`;
const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export interface OrgPlacesDeps {
  host: HTMLElement;
  isSuper: boolean;
  /** The sites this person edits. */
  sites: string[];
  /** The tree as it was loaded. */
  loaded: { companies: string[]; sites: Parameters<typeof addressesOf>[1] };
  guardLeave: () => Promise<boolean>;
  /** Read everything again and draw the page. */
  reload: () => Promise<void>;
  /** A line at the top of the page. */
  say: (words: string) => void;
  /** The SharePoint terms follow. */
  push: (o: { removed?: string[][]; restored?: string[][] }) => Promise<void>;
}

export interface OrgPlaces {
  /** The setup has run: places can be renamed, moved and archived. */
  ready: boolean;
  /** "" when a place can be changed, else why not. */
  why: string;
  /** One that is archived has this address: its name is not free. */
  archivedAt: (at: OrgRef) => boolean;
  /** What is new on this page and not saved yet. */
  isNew: (at: OrgRef) => boolean;
  stage: (at: OrgRef, to: string) => void;
  /** The × on a place that exists. */
  remove: (at: OrgRef) => Promise<void>;
  /** The save: renames first, then `tree`, then everything that names a
   *  place. The words to show, "" for none. */
  save: (tree: () => Promise<void>) => Promise<string>;
  /** One rename at once (a site, a company). */
  renameNow: (at: OrgRef, to: string) => Promise<string>;
  /** A site is under another company now: everything there follows. */
  moveSite: () => Promise<string>;
  /** Setting up, when it has not run: at the head of the page. */
  setupBox: HTMLElement | null;
  /** Unplaced items and archived places: at its foot. */
  footBox: HTMLElement;
}

/** What the last look found, for this sitting: it survives the page being
 *  drawn again. */
let found: Unplaced[] | null = null;

export async function orgPlaces(d: OrgPlacesDeps): Promise<OrgPlaces> {
  // the table comes with the solution: without it nothing here can run
  const book = await placesAfresh().catch(() => null);
  const ready = book !== null && !book.empty && (await placesSetUp());
  const why = ready ? "" : book === null ? "The organisation's ids cannot be read here yet. The newest solution has to be imported first." : d.isSuper ? "Give every organisation an id first: see the top of this page." : "A super admin has to give every organisation an id first, on this page.";
  const loadedKeys = new Set(addressesOf(d.loaded.companies, d.loaded.sites).map(({ at }) => orgKey({ ...at, company: orgLevel(at) === "company" ? at.company : "" })));
  const renames: StagedRename[] = [];

  /** An address on the page as the saved tree still calls it. */
  const asSaved = (at: OrgRef): OrgRef => {
    let o = { ...at, company: orgLevel(at) === "company" ? at.company : "" };
    for (const r of [...renames].reverse()) {
      const level = orgLevel(r.at);
      if (restOf(o, { ...r.at, [level]: r.to }) !== null) o = { ...o, [level]: r.at[level] };
    }
    return o;
  };
  /** …and back: a new place under a name another has just left is new. */
  const asShown = (saved: OrgRef): OrgRef => renames.reduce((o, r) => (restOf(o, r.at) !== null ? { ...o, [orgLevel(r.at)]: r.to } : o), saved);

  const working = async <T>(title: string, work: (say: (w: string) => void) => Promise<T>): Promise<T> => {
    const note = progressNote(title, "Reading…");
    try {
      return await work(note.set);
    } finally {
      note.close();
    }
  };
  /** What could not be done, in words; "" when all was. */
  const short = (r: PassResult): string => (r.failed > 0 ? `${items(r.failed)} could not be written. Press "Check for unknown organisations" and bring them level.` : "");
  const restamp = async (say: (w: string) => void): Promise<void> => {
    say("Updating the open actions…");
    await import("../store/actionOrgs").then((m) => m.restampAllOpen((a, b) => say(`${a.toLocaleString()} of ${b.toLocaleString()} actions`))).catch((e) => console.warn("action org stamps", e));
  };

  const readSite = async (site: string): Promise<SiteTree> => {
    const [tree, owners, teams] = await Promise.all([orgJson(true), allSiteOwners(), allSiteTeams()]);
    return { departments: (parseOrgTree(tree) as { site: string; departments: SiteTree["departments"] }[]).find((t) => t.site === site)?.departments ?? [], owners: owners[site] ?? ({ departments: {}, areas: {} } as SiteOwners), teams: teams[site] ?? [] };
  };
  const writeSite = async (site: string, t: SiteTree): Promise<void> => {
    await saveSiteDepartments(site, t.departments);
    await saveSiteOwners(site, t.owners);
    await saveSiteTeams(site, t.teams);
  };

  // ---- which place? -------------------------------------------------------------

  const choosePlace = (o: { title: string; note: string; confirm: string; from: Place[]; like: string; where: PlaceBook }): Promise<Place | null> =>
    new Promise((resolve) => {
      const m = modal(d.host, o.title, o.note);
      let picked: Place | null = null;
      const done = (p: Place | null) => {
        m.close();
        document.removeEventListener("keydown", onKey, true);
        resolve(p);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape" && !m.overlay.isConnected) done(null);
      };
      document.addEventListener("keydown", onKey, true);
      const said = el("div", "app-modal-note");
      const go = el("button", "app-btn app-btn-primary", o.confirm) as HTMLButtonElement;
      go.type = "button";
      go.disabled = true;
      const take = (p: Place, path: string[]) => () => {
        picked = p;
        ta.input.value = orgPath(path);
        said.textContent = "";
        go.disabled = false;
      };
      const tree = o.from
        .map((p) => ({ p, path: steps(o.where.address(p)).map((s) => s.name) }))
        .sort((a, b) => byPath(a.path, b.path))
        .map((x) => ({ ...x, run: take(x.p, x.path) }));
      // the likest named first, under a heading: an order, not an answer
      const near = tree.map((x) => ({ x, by: o.like === "" ? 0 : likeness(x.p.name, o.like) })).filter((n) => n.by > 0.4).sort((a, b) => b.by - a.by).slice(0, 5);
      const ta = buildTypeAhead({
        placeholder: "Search organisations",
        inputClass: "app-input",
        listOnFocus: true,
        noneWords: "No organisation matches.",
        keepText: true,
        maxLocal: Infinity,
        local: (ql) => [
          ...(ql !== "" ? [] : near.map(({ x }, i) => ({ label: x.p.name, sub: orgPath(x.path), run: x.run, ...(i === 0 ? { head: "Most alike" } : {}) }))),
          ...orgOptions(tree, ql).map((t, i) => (ql === "" && i === 0 && near.length > 0 ? { ...t, head: "All organisations" } : t)),
        ],
      });
      ta.input.addEventListener("input", () => {
        picked = null;
        go.disabled = true;
      });
      m.body.append(ta.el, said);
      const cancel = el("button", "app-link", "Cancel") as HTMLButtonElement;
      cancel.type = "button";
      cancel.addEventListener("click", () => done(null));
      go.addEventListener("click", () => done(picked));
      m.footer.append(cancel, go);
    });

  // ---- renames --------------------------------------------------------------------

  const follow = async (list: StagedRename[], tree: () => Promise<void>): Promise<string> => {
    if (list.length === 0) {
      await tree();
      await keepPlaces();
      return "";
    }
    return working("Renaming", async (say) => {
      await keepPlaces(); // a place an older build added has its row first
      await renamePlaces(list);
      await tree();
      await keepPlaces();
      const r = await levelAll(say);
      // the SharePoint terms are by name (an action's stamps are ids)
      const path = (o: OrgRef) => steps(o).map((s) => s.name);
      const named = list.filter((x) => ["site", "department", "area"].includes(orgLevel(x.at))).map((x) => ({ from: path(x.at), to: path({ ...x.at, [orgLevel(x.at)]: x.to }) }));
      await import("../docs/orgJournal").then((m) => m.journalOrgRenames(named)).catch((e) => console.warn("the Organisation terms' journal", e));
      const sites = list.filter((x) => orgLevel(x.at) === "site");
      if (sites.length > 0)
        await import("../docs/sharedViewsStore")
          .then((m) => m.changeSharedViews((all) => (all.some((v) => sites.some((s) => nameKey(s.at.site) === nameKey(v.site))) ? all.map((v) => ({ ...v, site: sites.find((s) => nameKey(s.at.site) === nameKey(v.site))?.to ?? v.site })) : null)))
          .catch((e) => console.warn("shared document views", e));
      return short(r);
    });
  };

  // ---- the × ------------------------------------------------------------------------

  const archive = async (place: Place, at: OrgRef): Promise<void> => {
    const { tree, kept } = takenOut(await readSite(at.site), at);
    await setArchived(place, true, JSON.stringify(kept));
    await writeSite(at.site, tree);
    await d.push({ removed: at.team !== "" ? [] : [[at.site, at.department, ...(at.area !== "" ? [at.area] : [])], ...kept.areas.map((a) => [at.site, at.department, a])] });
  };

  const remove = async (onPage: OrgRef): Promise<void> => {
    const was = asSaved(onPage);
    const id = await placesAfresh().then(async (b) => {
      const p = b.named(was, false);
      if (p) return p.id;
      await keepPlaces();
      return (await placesAfresh()).named(was, false)?.id ?? "";
    });
    if (!(await d.guardLeave())) return;
    const now = await placesAfresh();
    const place = now.get(id);
    if (place === null) return d.reload();
    const at = now.address(place);
    const held = await working(`Looking at what is held at ${place.name}`, (say) => heldAt(at, say));
    const counts = held?.counts ?? {};
    let words = "";
    if (total(counts) > 0) {
      const under = { department: ", its areas and their teams", area: " and its teams", team: "", site: "", company: "" }[place.level];
      const choice = await promptChoice({
        title: `Remove ${place.name}?`,
        note: `${place.name}${under} hold${under === "" ? "s" : ""} ${countWords(counts)}, closed ones too. Archived, they stay as they are and ${place.name} can be restored.`,
        choices: [
          { key: "archive", label: "Archive as it is" },
          { key: "move", label: "Move everything to…", primary: true },
        ],
      });
      if (choice === null) return d.reload();
      if (choice === "move") {
        const inside = new Set(now.subtree(place).map((p) => p.id));
        const deep = place.level === "team";
        const to = await choosePlace({
          title: `Move everything at ${place.name} to…`,
          note: `${countWords(counts)}. ${place.name} is then archived.`,
          confirm: "Move",
          like: "",
          where: now,
          from: now.list.filter((p) => !now.gone(p) && !inside.has(p.id) && p.level !== "company" && (deep || p.level !== "team") && (d.isSuper || d.sites.includes(now.address(p).site))),
        });
        if (to === null) return d.reload();
        const r = await working("Moving", async (say) => {
          const done = await moveEverything(place, to, say);
          await restamp(say);
          return done;
        });
        if (r.failed > 0) {
          // what could not be moved would be left at a place nobody sees
          await d.reload();
          return d.say(`${items(r.failed)} could not be moved, so ${place.name} stays. Press × again to carry on.`);
        }
        words = `${items(total(r.written))} moved to ${pathOf(now.address(to))}.${r.left > 0 ? ` ${r.left} shared ${r.left === 1 ? "priority was" : "priorities were"} there already.` : ""} `;
      }
    }
    await working(`Archiving ${place.name}`, () => archive(place, at));
    await d.reload();
    d.say(`${words}${place.name} is archived. It can be restored at the foot of this page.`);
  };

  // ---- bringing one back -------------------------------------------------------------

  const restore = async (b: PlaceBook, p: Place): Promise<void> => {
    if (!(await d.guardLeave())) return;
    const at = b.address(p);
    if (p.level === "company") await saveCompanies([...(await companies()), p.name]);
    else if (p.level === "site") {
      await addSite(p.name, at.company);
    } else {
      const live = b.children(p).filter((c) => !c.archived);
      const kept = parseKept(p.kept) ?? {
        areas: p.level === "department" ? live.map((c) => c.name) : [],
        areaOwners: {},
        teams: (p.level === "department" ? live.flatMap((a) => b.children(a).filter((t) => !t.archived)) : p.level === "area" ? live : []).map((t): TeamDef => {
          const o = b.address(t);
          return { department: o.department, area: o.area, team: o.team, owners: [], pattern: "", place: "" };
        }),
      };
      const next = putBack(await readSite(at.site), at, kept);
      if (typeof next === "string") {
        await promptConfirm({ title: `${p.name} cannot be restored yet`, note: next, confirmLabel: "Close", hideCancel: true });
        return;
      }
      await writeSite(at.site, next);
    }
    await setArchived(p, false);
    await d.push({ restored: p.level === "team" || p.level === "company" ? [] : [steps(at).map((s) => s.name)] });
    await d.reload();
    d.say(`${p.name} is restored.`);
  };

  const archivedBox = (b: PlaceBook): HTMLElement | null => {
    const inTree = (p: Place): boolean => loadedKeys.has(orgKey({ ...b.address(p), company: p.level === "company" ? p.name : "" }));
    const out = b.list.filter((p) => {
      const up = b.parent(p);
      const top = p.level === "company" || p.level === "site" || (up !== null && !b.gone(up) && inTree(up));
      return top && !inTree(p) && (d.isSuper || d.sites.includes(b.address(p).site));
    });
    if (out.length === 0) return null;
    const box = helpName("set.org.archived", el("details", "app-org-archived") as HTMLDetailsElement);
    box.appendChild(el("summary", undefined, `Archived organisations (${out.length})`));
    for (const x of out.map((p) => ({ p, path: pathOf(b.address(p)) })).sort((a, c) => a.path.localeCompare(c.path))) {
      const row = el("div", "app-org-archived-row");
      row.appendChild(el("span", "app-site-name", x.path));
      const back = el("button", "app-btn", "Restore") as HTMLButtonElement;
      back.type = "button";
      back.addEventListener("click", () => void restore(b, x.p).catch((e) => d.say(`${x.p.name} could not be restored: ${reason(e)}`)));
      row.appendChild(back);
      box.appendChild(row);
    }
    return box;
  };

  // ---- the first time ------------------------------------------------------------------

  const runSetUp = async (): Promise<void> => {
    if (!(await d.guardLeave())) return;
    const p = await working("Looking at what there is", (say) => previewSetUp(say));
    const lost = p.unplaced.reduce((n, u) => n + total(u.counts), 0);
    const yes = await promptConfirm({
      title: "Give every organisation an id?",
      note: `${p.places.toLocaleString()} organisations get an id, and ${items(total(p.written))} get the id of theirs: ${countWords(p.written) || "none"}. The open actions are stamped with them. ${
        lost === 0 ? "" : `${items(lost)} name ${p.unplaced.length === 1 ? "an organisation" : `${p.unplaced.length} organisations`} nobody knows. They stay as they are and are listed afterwards. `
      }No name changes and nothing moves. It can be run again.`,
      confirmLabel: "Run",
    });
    if (!yes) return;
    const r = await working("Giving every organisation an id", async (say) => {
      const done = await setUp(say);
      await restamp(say);
      return done;
    });
    found = r.unplaced;
    await d.reload();
    d.say(r.failed > 0 ? `${items(r.failed)} could not be written. Press "Set up organisation ids…" again to carry on.` : `Done: ${r.places.toLocaleString()} organisations, ${items(total(r.written))}.`);
  };

  const setupBox = ((): HTMLElement | null => {
    if (ready) return null;
    const row = helpName("set.org.setup", el("div", "app-org-stamps app-org-setup"));
    row.appendChild(el("span", "app-settings-note", book === null || !d.isSuper ? `Renaming, moving and archiving are off. ${why}` : "Renaming, moving and archiving are off until every organisation has an id."));
    if (book !== null && d.isSuper) {
      const go = el("button", "app-btn app-btn-primary", "Set up organisation ids…") as HTMLButtonElement;
      go.type = "button";
      go.addEventListener("click", () => void runSetUp().catch((e) => d.say(`The organisation ids could not be set up: ${reason(e)}`)));
      row.appendChild(go);
    }
    return row;
  })();

  // ---- what nobody knows ------------------------------------------------------------------

  const footBox = el("div", "app-org-placesfoot");
  const lostBox = el("div");
  const drawLost = (behind = 0): void => {
    clear(lostBox);
    if (!ready || !d.isSuper) return;
    const head = helpName("set.org.unknown", el("div", "app-org-stamps"));
    const line = el("span", "app-settings-note", found === null ? "Items can name an organisation nobody knows." : behind > 0 ? `${items(behind)} are behind the names of today.` : found.length === 0 ? "Every item has an organisation that is known." : `Unknown organisations: ${found.length === 1 ? "one name" : `${found.length} names`} that nobody knows.`);
    const go = el("button", "app-btn", behind > 0 ? "Bring them level" : "Check for unknown organisations") as HTMLButtonElement;
    go.type = "button";
    go.addEventListener("click", () => {
      void (async () => {
        if (behind > 0) {
          const r = await working("Bringing everything level", (say) => setUp(say));
          found = r.unplaced;
          drawLost(r.failed);
        } else {
          const r = await working("Looking for unknown organisations", (say) => unplaced(say));
          found = r.list;
          drawLost(r.behind);
        }
      })().catch((e) => {
        line.textContent = `That could not be finished: ${reason(e)}`;
      });
    });
    head.append(line, go);
    lostBox.appendChild(head);
    if (!found || found.length === 0) return;
    const list = helpName("set.org.lost", el("div", "ltk-lost app-org-unplaced"));
    for (const u of found) {
      const row = el("div", "ltk-lost-row");
      row.appendChild(el("span", "ltk-lost-says", `“${pathOf(u.at)}”: ${countWords(u.counts)}`));
      const act = (label: string, work: () => Promise<PassResult | null>) => {
        const b = el("button", "app-btn ltk-lost-now", label) as HTMLButtonElement;
        b.type = "button";
        b.addEventListener("click", () => {
          void work()
            .then(async (r) => {
              if (r === null) return;
              found = r.unplaced;
              await d.reload();
              d.say(short(r) || `“${last(u.at)}” is settled.`);
            })
            .catch((e) => d.say(`“${last(u.at)}” could not be settled: ${reason(e)}`));
        });
        row.appendChild(b);
      };
      act("It’s now…", async () => {
        const b = await placesAfresh();
        const lvl = orgLevel(u.at);
        const to = await choosePlace({
          title: `What is “${last(u.at)}” now?`,
          note: `${pathOf(u.at)}: ${countWords(u.counts)}.`,
          confirm: "Link them",
          like: last(u.at),
          where: b,
          from: b.list.filter((p) => !b.gone(p) && (lvl === "company" ? p.level === "company" : p.level !== "company") && (lvl === "team" || p.level !== "team")),
        });
        if (to === null) return null;
        return working("Linking", async (say) => {
          const r = await itsNow(u, to, say);
          await restamp(say);
          return r;
        });
      });
      act("Keep as a retired organisation", () => working("Keeping it", (say) => keepRetired(u, say)));
      list.appendChild(row);
    }
    lostBox.appendChild(list);
  };
  drawLost();
  footBox.appendChild(lostBox);
  const old = ready && book ? archivedBox(book) : null;
  if (old) footBox.appendChild(old);

  return {
    ready,
    why,
    archivedAt: (at) => book?.named(asSaved(at), false)?.archived === true,
    isNew: (at) => !loadedKeys.has(orgKey(asSaved(at))) || orgKey(asShown(asSaved(at))) !== orgKey({ ...at, company: orgLevel(at) === "company" ? at.company : "" }),
    stage: (at, to) => void renames.push({ at: { ...orgRef(), ...at, company: "" }, to }),
    remove: (at) => remove(at).catch(async (e) => {
      await d.reload();
      d.say(`That could not be finished: ${reason(e)}`);
    }),
    // kept until all is done: a save that failed is pressed again
    save: async (tree) => {
      const words = await follow(renames, tree);
      renames.length = 0;
      return words;
    },
    renameNow: (at, to) => follow([{ at, to }], async () => undefined),
    moveSite: () =>
      working("Moving the site", async (say) => {
        await keepPlaces();
        return short(await levelAll(say));
      }),
    setupBox,
    footBox,
  };
}

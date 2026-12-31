// The MeetingWizard view — a stepper that walks a maker through setting up
// a meeting: Basics → Organisation → Cadence → Participants →
// Meeting records → Review. Every edit commits the draft to the wrapper
// (outputJSON follows live); the Review step's Create button fires
// onSubmit so the app knows the maker finished.
//
// Organisation is a cascading site → department → area picklist from the
// orgJSON tree; free-text fallbacks appear when no tree is supplied.
// Rostered cadences (daily/shiftly) pick one of the site's configured
// rosters on the Cadence page — no custom roster entry.

import { placeKey } from "../../shared/schema/orgAddress";
import { ProcessNode, ProcessTree, buildProcessTree, processPathLabel, siteRootOf } from "../../shared/schema/process";
import { mountProcessPicker } from "../../shared/ui/processPicker";
import { applyThemeVars, defaultTheme, Theme } from "../../shared/tokens";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { newId } from "../../shared/schema/id";
import { named, NamedThing, nameKey } from "../../shared/schema/namedIds";
import { clear, el, ensureStylesheet } from "../../shared/ui/dom";
import { helpName } from "../../shared/ui/helpName";
import { lostWordsList } from "../../shared/ui/lostWords";
import { TypeAheadRemote, buildTypeAhead } from "../../shared/ui/typeAhead";
import { parsePrompts, Prompts, renderTitleBar } from "../../shared/ui/chrome";
import { OrgSite } from "../../shared/schema/meeting";
import { Person } from "../../shared/schema/people";
import { coverByPlace, coveredTeams } from "../../shared/schema/teamRosters";
import {
  CADENCE_CHOICES,
  CADENCES,
  cadenceChoice,
  csvItems,
  csvJoin,
  emptyDraft,
  hasDayRows,
  hasWeekdays,
  isAnchored,
  isRostered,
  isSingleDay,
  NWEEKS,
  WEEKDAYS,
  topicsReworded,
  topicsTyped,
  WizardDraft,
} from "./types";
import { addColumn, cadenceLabel, MAX_COLUMNS, MeetingColumn, parseColumns, parseIntervalWeeks, serializeColumns } from "../../shared/schema/recurrence";
import { WIZARD_CSS } from "./styles";

import { findWho, matchesWho } from "../../shared/schema/personMatch";
export interface MeetingWizardCallbacks {
  onChange: (draft: WizardDraft) => void;
  /** The Review step's Create button — the maker says the setup is done. */
  onSubmit: () => void;
  /** A participant added from the DIRECTORY search (maybe not an app
   * user yet) — the host registers them into its roster. */
  onDirectoryAdd?: (person: Person) => void;
}

interface Step {
  key: string;
  label: string;
  /** One line saying what the step is FOR — shown under its title. */
  description: string;
  render: (body: HTMLElement) => void;
}

export class MeetingWizardView {
  private readonly root: HTMLElement;
  private draft: WizardDraft = emptyDraft();
  private orgTree: OrgSite[] = [];
  private processTree: ProcessTree = buildProcessTree([]);
  private siteRoots: Record<string, string> = {};
  private people: Person[] = [];
  private theme: Theme = defaultTheme();
  private cardTitle = "";
  private prompts: Prompts = { general: [], fields: {} };
  private lastPromptsRaw: string | null = null;
  private readOnly = false;
  /** The topics as the settings were opened, and whether a card on the
   *  board is focused by them: what the line under the rotation needs. */
  private topicsAtStart: NamedThing[] = [];
  private topicFocused = false;
  private topicNotes: HTMLElement | null = null;
  private stepKey = "basics";
  private submitLabel = "Create meeting";
  private submitHostDisabled = false;
  private submitBtn: HTMLButtonElement | null = null;
  private boardStepMount: ((host: HTMLElement) => void) | null = null;
  /** Chips field to refocus after an add re-renders (typing flow). */
  private pendingFocus = "";
  /** The participants step's roster search, kept across renders. */
  /** Re-applies the basics gate to forward nav without a full re-render. */
  private refreshGates: () => void = () => undefined;
  /** Named roster patterns per site (site settings library). */
  private rosterPatterns: Record<
    string,
    { id?: string; name: string; pattern: string; baseDate?: string; crews?: string[]; dayStart?: string }[]
  > = {};
  /** Each site's TEAMS, under their areas, with the roster each is on
   *  (2026-12-15): a board may be one team's own. */
  private teams: Record<string, { department: string; area: string; team: string; pattern: string; place: string }[]> = {};
  /** Admin-managed meeting categories ([] = field hidden). */
  private meetingCategories: string[] = [];
  /** Org-directory people search (e.g. Entra); null hides the section. */
  private directorySearch: ((query: string) => Promise<Person[]>) | null = null;

  constructor(
    host: HTMLElement,
    private readonly cb: MeetingWizardCallbacks
  ) {
    ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
    ensureStylesheet("ltk-meetingwizard-css", WIZARD_CSS);
    this.root = el("div", "ltk-root");
    host.appendChild(this.root);
    this.render();
  }

  // ---- host-facing API ----

  /** Whether a card on the meeting's board is focused by topic. */
  setTopicFocused(on: boolean): void {
    this.topicFocused = on;
  }

  setDraft(draft: WizardDraft): void {
    this.draft = draft;
    this.topicsAtStart = draft.topics;
    this.stepKey = "basics";
    this.render();
  }

  /**
   * Add a final "Meeting board" step whose body the APP fills (it gets
   * an empty host per render). null removes the step. The submit button
   * always sits on the last step, so it moves onto this one.
   */
  setBoardStep(mount: ((host: HTMLElement) => void) | null): void {
    this.boardStepMount = mount;
    this.render();
  }

  /** Submit button label ("Create meeting" / "Save changes"). */
  setSubmitLabel(label: string): void {
    if (label !== this.submitLabel) {
      this.submitLabel = label;
      this.render();
    }
  }

  /**
   * Enable/disable submit (edit mode keeps it off until a change).
   * Updates the live button in place — no re-render, so focus survives.
   */
  setSubmitEnabled(on: boolean): void {
    this.submitHostDisabled = !on;
    if (this.submitBtn) {
      this.submitBtn.disabled =
        this.submitHostDisabled || this.readOnly || !this.canLeaveBasics();
    }
  }

  setOrgTree(tree: OrgSite[]): void {
    if (JSON.stringify(tree) === JSON.stringify(this.orgTree)) return;
    this.orgTree = tree;
    this.render();
  }

  /** The process model (term-store-proposal §6): the nodes and each
   *  site's type, so the Organisation step can offer a process. */
  setProcesses(nodes: ProcessNode[], siteRoots: Record<string, string>): void {
    this.processTree = buildProcessTree(nodes);
    this.siteRoots = siteRoots;
    this.render();
  }

  setPeople(people: Person[]): void {
    if (JSON.stringify(people) === JSON.stringify(this.people)) return;
    this.people = people;
    this.render();
  }

  setTheme(theme: Theme): void {
    if (JSON.stringify(theme) === JSON.stringify(this.theme)) return;
    this.theme = theme;
    this.render();
  }

  setChrome(cardTitle: string, promptsRaw: string): void {
    if (cardTitle === this.cardTitle && promptsRaw === this.lastPromptsRaw) return;
    this.cardTitle = cardTitle;
    this.lastPromptsRaw = promptsRaw;
    this.prompts = parsePrompts(promptsRaw);
    this.render();
  }

  setReadOnly(ro: boolean): void {
    if (this.readOnly !== ro) {
      this.readOnly = ro;
      this.render();
    }
  }

  /** Admin-managed meeting categories (empty = the field stays hidden). */
  setMeetingCategories(categories: string[]): void {
    if (JSON.stringify(categories) === JSON.stringify(this.meetingCategories)) return;
    this.meetingCategories = categories;
    this.render();
  }

  /**
   * Wire an org-directory search (e.g. Entra via Office 365 Users) so
   * participants can be added even before they are app users. null (the
   * default) hides the section.
   */
  setDirectorySearch(fn: ((query: string) => Promise<Person[]>) | null): void {
    this.directorySearch = fn;
    this.render();
  }

  /** Each site's teams ({site: [{department, area, team, pattern, place}]}). */
  setTeams(lib: Record<string, { department: string; area: string; team: string; pattern: string; place: string }[]>): void {
    if (JSON.stringify(lib) === JSON.stringify(this.teams)) return;
    this.teams = lib;
    this.render();
  }

  /** The team this draft's board is the own board of, or undefined. */
  private ownTeam(): { department: string; area: string; team: string; pattern: string; place: string } | undefined {
    const o = this.draft.org;
    const name = (o.team ?? "").toLowerCase();
    if (name === "" || o.area === "") return undefined;
    return (this.teams[o.site] ?? []).find((t) => t.department === o.department && t.area === o.area && t.team.toLowerCase() === name);
  }

  /** The site pattern the draft follows, or undefined (a roster of its
   *  own, or none). */
  private followedPattern(): { id?: string; name: string; pattern: string; crews?: string[] } | undefined {
    const d = this.draft;
    const list = this.rosterPatterns[d.org.site] ?? [];
    return (d.rosterPatternId !== "" ? list.find((sp) => (sp.id ?? "") === d.rosterPatternId) : undefined) ?? (d.rosterPattern !== "" ? list.find((sp) => sp.pattern === d.rosterPattern) : undefined);
  }

  /** The teams the draft's meeting covers: those on its roster, under
   *  its own organisation (2026-12-15). */
  private covered(): { department: string; area: string; team: string; pattern: string; place: string }[] {
    const sp = this.followedPattern();
    return sp ? coveredTeams(this.teams[this.draft.org.site] ?? [], this.draft.org, sp.id ?? "") : [];
  }

  /** The site-settings roster-pattern library ({site: [{name, pattern}]}). */
  setRosterPatterns(
    lib: Record<
      string,
      { id?: string; name: string; pattern: string; baseDate?: string; crews?: string[]; dayStart?: string }[]
    >
  ): void {
    if (JSON.stringify(lib) === JSON.stringify(this.rosterPatterns)) return;
    this.rosterPatterns = lib;
    this.render();
  }

  destroy(): void {
    this.root.remove();
  }

  // ---- steps ----

  private steps(): Step[] {
    const list: Step[] = [
      {
        key: "basics",
        label: "Basics",
        description: "Name the meeting and say what it is for.",
        render: (b) => this.renderBasics(b),
      },
      {
        key: "org",
        label: "Organisation",
        description: "Where in the organisation this meeting lives.",
        render: (b) => this.renderOrg(b),
      },
      {
        key: "cadence",
        label: "Cadence",
        description: "When it runs and how often.",
        render: (b) => this.renderCadence(b),
      },
    ];
    // crews/roster fold into the Cadence page as one site-roster pick
    list.push(
      {
        key: "people",
        label: "Participants",
        description: "Who owns and attends it.",
        render: (b) => this.renderPeople(b),
      },
      {
        key: "records",
        label: "Meeting records",
        description: "What gets captured on each meeting's record.",
        render: (b) => this.renderRecords(b),
      },
      {
        key: "review",
        label: "Review",
        description: "Check the setup before it goes live.",
        render: (b) => this.renderReview(b),
      }
    );
    if (this.boardStepMount !== null) {
      list.push({
        key: "board",
        label: "Meeting board",
        description: "Lay out the cards the meeting runs on.",
        render: (b) => this.renderBoardStep(b),
      });
    }
    return list;
  }

  /**
   * Final "Meeting board" step: the wizard renders only the step chrome
   * and hands an empty host to the app, which mounts its own board
   * designer there. Keeps this control free of any board dependencies.
   */
  private renderBoardStep(body: HTMLElement): void {
    const host = helpName("board.setup.cards", el("div", "ltk-mw-boardhost"));
    body.appendChild(host);
    this.boardStepMount?.(host);
  }

  /** One edit of the rotation's topics: a reworded one stays the topic a
   *  card is focused on, and where a card has a focus that is said. */
  private typeTopic(edit: () => void): void {
    topicsTyped(this.draft, edit, () => newId("tp"));
    this.paintTopicNotes();
    this.commit();
  }

  private paintTopicNotes(): void {
    const box = this.topicNotes;
    if (!box) return;
    clear(box);
    const notes = this.topicFocused && !this.readOnly ? topicsReworded(this.topicsAtStart, this.draft.topics) : [];
    const list = lostWordsList(
      [],
      null,
      notes.map((n) => ({
        says: `\u201C${n.from}\u201D is now \u201C${n.to}\u201D. The Priorities card keeps the focus it had.`,
        undo: () => {
          this.draft.topics = this.draft.topics.map((t) => (nameKey(t.name) === nameKey(n.to) ? named(newId("tp"), t.name) : t));
          this.paintTopicNotes();
          this.commit();
        },
        undoLabel: "It\u2019s a new topic",
      }))
    );
    if (list) box.appendChild(list);
  }

  private commit(): void {
    this.cb.onChange(this.draft);
  }

  /** Basics is the only gate: a meeting needs a title. */
  private canLeaveBasics(): boolean {
    return this.draft.title.trim() !== "";
  }

  // ---- rendering ----

  private render(): void {
    clear(this.root);
    applyThemeVars(this.root, this.theme);
    renderTitleBar(this.root, this.cardTitle, this.prompts);

    const steps = this.steps();
    let idx = steps.findIndex((s) => s.key === this.stepKey);
    if (idx === -1) idx = 0; // e.g. roster step vanished with the cadence
    const step = steps[idx];

    // stepper header — visited steps are tappable; forward steps open once
    // the basics gate passes (kept live by refreshGates, not the render)
    const gated: HTMLButtonElement[] = [];
    const head = helpName("board.setup.steps", el("div", "ltk-mw-steps"));
    steps.forEach((s, i) => {
      const dot = el("button", "ltk-mw-step") as HTMLButtonElement;
      dot.type = "button";
      // done steps trade their number for a ✓ (design review Phase 4.1)
      dot.append(
        el("span", "ltk-mw-step-n", i < idx ? "✓" : String(i + 1)),
        el("span", "ltk-mw-step-label", s.label)
      );
      if (i === idx) {
        dot.classList.add("ltk-mw-step-current");
        dot.setAttribute("aria-current", "step");
      }
      if (i < idx) dot.classList.add("ltk-mw-step-done");
      if (i > idx) gated.push(dot);
      dot.addEventListener("click", () => {
        this.stepKey = s.key;
        this.render();
      });
      head.appendChild(dot);
    });
    this.root.appendChild(head);

    const body = el("div", "ltk-mw-body");
    this.root.appendChild(body);
    // the centred form column — fields compose the same at any host width
    const form = el("div", "ltk-mw-form");
    body.appendChild(form);
    // the step announces itself before its fields (Phase 4.2)
    form.appendChild(el("div", "ltk-mw-stephead", step.label));
    form.appendChild(el("div", "ltk-mw-stepdesc", step.description));
    step.render(form);

    // footer: Back / Next, or Create on the review step
    const foot = el("div", "ltk-mw-foot");
    if (idx > 0) {
      const back = el("button", "ltk-mw-btn", "‹ Back") as HTMLButtonElement;
      back.type = "button";
      back.addEventListener("click", () => {
        this.stepKey = steps[idx - 1].key;
        this.render();
      });
      foot.appendChild(back);
    }
    foot.appendChild(el("span", "ltk-mw-foot-gap"));
    // orientation in the middle of the footer (Phase 4.5)
    foot.appendChild(el("span", "ltk-mw-stepcount", `Step ${idx + 1} of ${steps.length}`));
    foot.appendChild(el("span", "ltk-mw-foot-gap"));
    if (idx < steps.length - 1) {
      const next = el(
        "button",
        "ltk-mw-btn ltk-mw-btn-primary",
        `Next: ${steps[idx + 1].label} ›`
      ) as HTMLButtonElement;
      next.type = "button";
      if (step.key === "basics") gated.push(next);
      next.addEventListener("click", () => {
        this.stepKey = steps[idx + 1].key;
        this.render();
      });
      foot.appendChild(next);
    } else {
      const create = helpName("board.setup.done", el("button", "ltk-mw-btn ltk-mw-btn-primary", this.submitLabel) as HTMLButtonElement);
      create.type = "button";
      create.disabled = this.readOnly || !this.canLeaveBasics() || this.submitHostDisabled;
      create.addEventListener("click", () => this.cb.onSubmit());
      this.submitBtn = create;
      foot.appendChild(create);
    }
    this.root.appendChild(foot);

    this.refreshGates = () => {
      const block = !this.canLeaveBasics();
      for (const b of gated) {
        b.disabled = block;
        b.title = block ? "Give the meeting a title first" : "";
      }
    };
    this.refreshGates();
  }

  // ---- field helpers ----

  /** A bordered toggle row: 22px control, bold claim, plain-language
   *  consequence underneath (design review Phase 4.4). */
  private checkRow(
    claim: string,
    consequence: string,
    checked: boolean,
    onChange: (v: boolean) => void
  ): HTMLElement {
    const wrap = el("label", "ltk-mw-checkrow");
    const box = el("input", "") as HTMLInputElement;
    box.type = "checkbox";
    box.checked = checked;
    box.disabled = this.readOnly;
    box.addEventListener("change", () => onChange(box.checked));
    const text = el("span", "ltk-mw-checkrow-text");
    text.append(
      el("span", "ltk-mw-checkrow-claim", claim),
      el("span", "ltk-mw-checkrow-why", consequence)
    );
    wrap.append(box, text);
    return wrap;
  }

  private row(label: string, input: HTMLElement, help?: string): HTMLElement {
    const row = el("div", "ltk-mw-row");
    row.appendChild(el("label", "ltk-mw-label", label));
    row.appendChild(input);
    if (help) row.appendChild(el("div", "ltk-mw-help", help));
    return row;
  }

  private textInput(
    value: string,
    onChange: (v: string) => void,
    placeholder = "",
    type = "text"
  ): HTMLInputElement {
    const input = el("input", "ltk-mw-input") as HTMLInputElement;
    input.type = type;
    input.value = value;
    input.placeholder = placeholder;
    input.disabled = this.readOnly;
    input.addEventListener("change", () => {
      onChange(input.value.trim());
      this.commit();
    });
    return input;
  }

  private selectInput(
    value: string,
    options: { value: string; label: string }[],
    onChange: (v: string) => void
  ): HTMLSelectElement {
    const select = el("select", "ltk-mw-input") as HTMLSelectElement;
    for (const opt of options) {
      const o = el("option", undefined, opt.label) as HTMLOptionElement;
      o.value = opt.value;
      select.appendChild(o);
    }
    select.value = value;
    if (select.value !== value) select.value = options[0]?.value ?? "";
    select.disabled = this.readOnly;
    select.addEventListener("change", () => {
      onChange(select.value);
      this.commit();
    });
    return select;
  }

  /** CSV editor as removable chips + an adder (Enter / comma / blur). */
  private chipsInput(
    csv: string,
    onChange: (csv: string) => void,
    placeholder: string,
    focusKey: string
  ): HTMLElement {
    const wrap = el("div", "ltk-mw-chips");
    const items = csvItems(csv);
    for (const item of items) {
      const chip = el("span", "ltk-mw-chip", item);
      if (!this.readOnly) {
        const x = el("button", "ltk-mw-chip-x", "×") as HTMLButtonElement;
        x.type = "button";
        x.addEventListener("click", () => {
          onChange(csvJoin(items.filter((v) => v !== item)));
          this.commit();
          this.render();
        });
        chip.appendChild(x);
      }
      wrap.appendChild(chip);
    }
    const adder = el("input", "ltk-mw-chip-add") as HTMLInputElement;
    adder.type = "text";
    adder.placeholder = items.length === 0 ? placeholder : "";
    adder.disabled = this.readOnly;
    const add = (refocus: boolean) => {
      const value = adder.value.replace(/,/g, " ").trim();
      if (value === "" || items.includes(value)) {
        adder.value = "";
        return;
      }
      onChange(csvJoin([...items, value]));
      adder.value = "";
      this.commit();
      if (refocus) this.pendingFocus = focusKey; // keep the typing flow going
      this.render();
    };
    adder.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        add(true);
      }
    });
    adder.addEventListener("blur", () => add(false));
    wrap.appendChild(adder);
    if (this.pendingFocus === focusKey) {
      this.pendingFocus = "";
      setTimeout(() => adder.focus(), 0);
    }
    return wrap;
  }

  /** The row columns: a chip each. Pressing a name renames the column and
   *  keeps its key, so the words typed under it stay (2026-12-31). */
  private columnsInput(): HTMLElement {
    const wrap = helpName("board.setup.columns", el("div", "ltk-mw-chips"));
    const cols = parseColumns(this.draft.columns);
    const keep = (next: MeetingColumn[]) => {
      this.draft.columns = serializeColumns(next);
      this.commit();
      this.render();
    };
    const field = (value: string, done: (typed: string) => void): HTMLInputElement => {
      const input = el("input", "ltk-mw-chip-add") as HTMLInputElement;
      input.type = "text";
      input.value = value;
      input.disabled = this.readOnly;
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        done(input.value.replace(/,/g, " ").trim());
        over = !input.isConnected; // still on the page: nothing was taken
      };
      input.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== ",") return;
        e.preventDefault();
        this.pendingFocus = value === "" ? "columns" : ""; // keep the typing flow going
        end();
      });
      input.addEventListener("blur", end);
      return input;
    };
    for (const col of cols) {
      const chip = el("span", "ltk-mw-chip");
      const name = el("button", "ltk-mw-chip-name", col.label) as HTMLButtonElement;
      name.type = "button";
      name.title = "Rename";
      name.disabled = this.readOnly;
      name.addEventListener("click", () => {
        const input = field(col.label, (typed) => {
          const taken = cols.some((c) => c !== col && c.label.toLowerCase() === typed.toLowerCase());
          if (typed === "" || typed === col.label || taken) this.render();
          else keep(cols.map((c) => (c === col ? { ...c, label: typed } : c)));
        });
        chip.replaceChildren(input);
        input.focus();
        input.select();
      });
      chip.appendChild(name);
      if (!this.readOnly) {
        const x = el("button", "ltk-mw-chip-x", "×") as HTMLButtonElement;
        x.type = "button";
        x.title = `Remove ${col.label}`;
        x.addEventListener("click", () => keep(cols.filter((c) => c !== col)));
        chip.appendChild(x);
      }
      wrap.appendChild(chip);
    }
    if (cols.length < MAX_COLUMNS) {
      const adder = field("", (typed) => {
        const next = addColumn(cols, typed);
        if (next !== cols) keep(next);
        else adder.value = "";
      });
      adder.placeholder = cols.length === 0 ? "Topic, Chair, Notetaker" : "";
      wrap.appendChild(adder);
      if (this.pendingFocus === "columns") {
        this.pendingFocus = "";
        setTimeout(() => adder.focus(), 0);
      }
    }
    return wrap;
  }

  // ---- step bodies ----

  private renderBasics(body: HTMLElement): void {
    const title = this.textInput(
      this.draft.title,
      (v) => (this.draft.title = v),
      "e.g. Packing line standup"
    );
    // keep the draft (and the forward-nav gate) live per keystroke — the
    // change event only fires on blur, which left Next stuck disabled
    title.addEventListener("input", () => {
      this.draft.title = title.value.trim();
      this.refreshGates();
    });
    body.appendChild(helpName("board.setup.title", this.row("Meeting title", title, "Becomes the card title on the board.")));

    if (this.meetingCategories.length > 0) {
      const cat = this.selectInput(
        this.draft.meetingCategory,
        [
          { value: "", label: "\u2014" },
          ...this.meetingCategories.map((c) => ({ value: c, label: c })),
        ],
        (v) => {
          this.draft.meetingCategory = v;
          this.commit();
        }
      );
      body.appendChild(helpName("board.setup.category", this.row("Category", cat, "How this meeting is classified.")));
    }

    const purpose = el("textarea", "ltk-mw-input ltk-mw-textarea") as HTMLTextAreaElement;
    purpose.value = this.draft.purpose;
    purpose.placeholder = "Why does this meeting exist? What should it decide?";
    purpose.disabled = this.readOnly;
    purpose.addEventListener("change", () => {
      this.draft.purpose = purpose.value.trim();
      this.commit();
    });
    body.appendChild(helpName("board.setup.purpose", this.row("Purpose", purpose)));

    // owner: a real identity picked from the roster or the org directory
    // (never free text — confidentiality and person scoping must be able
    // to recognise the owner)
    const ownerWrap = el("div");
    const paintOwner = () => {
      clear(ownerWrap);
      if (this.draft.owner) {
        const chip = el("div", "ltk-mw-person");
        chip.appendChild(el("span", "ltk-mw-person-name", this.draft.owner.who));
        if (!this.readOnly) {
          const x = el("button", "ltk-mw-person-x", "×") as HTMLButtonElement;
          x.type = "button";
          x.title = "Change owner";
          x.addEventListener("click", () => {
            this.draft.owner = null;
            this.commit();
            paintOwner();
          });
          chip.appendChild(x);
        }
        ownerWrap.appendChild(chip);
        return;
      }
      if (this.readOnly) {
        ownerWrap.appendChild(el("div", "ltk-mw-help", "Not set."));
        return;
      }
      // the standing type-ahead (shared/ui/typeAhead.ts, tranche 5, F3):
      // the roster matches at once, the directory under its own heading
      const pick = (p: Person, fromDirectory: boolean) => {
        this.draft.owner = { whoId: p.whoId, who: p.who, crew: "" };
        // a directory owner may not be an app user yet — register them
        if (fromDirectory) this.cb.onDirectoryAdd?.(p);
        this.commit();
        paintOwner();
      };
      const search = buildTypeAhead({
        placeholder: this.directorySearch !== null ? "Search the roster or directory…" : "Search the roster…",
        label: "Owner: search people",
        inputClass: "ltk-mw-input",
        noneWords: "No one matches.",
        local: (ql) => findWho(ql, this.people).map((p) => ({ label: p.who, run: () => pick(p, false) })),
        remote: this.directoryRemote(
          () => [],
          (p) => pick(p, true)
        ),
      });
      ownerWrap.appendChild(search.el);
    };
    paintOwner();
    body.appendChild(
      helpName("board.setup.owner", this.row("Owner", ownerWrap))
    );

    body.appendChild(
      helpName("board.setup.confidential", this.checkRow(
        "Confidential",
        "Only the owner and participants can see this meeting anywhere in the app.",
        this.draft.confidential,
        (v) => {
          this.draft.confidential = v;
          this.commit();
        }
      ))
    );
  }

  private renderOrg(body: HTMLElement): void {
    const d = this.draft;
    if (this.orgTree.length === 0) {
      // no picklist supplied — free text keeps the wizard usable anywhere
      body.appendChild(this.row("Site", this.textInput(d.org.site, (v) => (d.org.site = v))));
      body.appendChild(
        this.row("Department", this.textInput(d.org.department, (v) => (d.org.department = v)))
      );
      body.appendChild(this.row("Area", this.textInput(d.org.area, (v) => (d.org.area = v))));
      body.appendChild(
        el("div", "ltk-mw-help", "Bind orgJSON to offer these as picklists instead.")
      );
      return;
    }

    const site = this.orgTree.find((s) => s.site === d.org.site);
    body.appendChild(
      helpName("board.setup.site", this.row(
        "Site",
        this.selectInput(
          d.org.site,
          [{ value: "", label: "Choose a site…" }, ...this.orgTree.map((s) => ({ value: s.site, label: s.site }))],
          (v) => {
            d.org.site = v;
            d.org.department = "";
            d.org.area = "";
            delete d.org.team;
            this.render();
          }
        )
      ))
    );

    const departments = site?.departments ?? [];
    const dept = departments.find((x) => x.department === d.org.department);
    body.appendChild(
      this.row(
        "Department",
        this.selectInput(
          d.org.department,
          [
            { value: "", label: site ? "Whole site" : "Choose a site first" },
            ...departments.map((x) => ({ value: x.department, label: x.department })),
          ],
          (v) => {
            d.org.department = v;
            d.org.area = "";
            delete d.org.team;
            this.render();
          }
        ),
        "Optional — leave as whole site for a site-level meeting."
      )
    );

    if (dept && dept.areas.length > 0) {
      body.appendChild(
        this.row(
          "Area",
          this.selectInput(
            d.org.area,
            [
              { value: "", label: "Whole department" },
              ...dept.areas.map((a) => ({ value: a, label: a })),
            ],
            (v) => {
              d.org.area = v;
              delete d.org.team; // a team belongs to its area
              this.render();
            }
          ),
          "Optional — leave as whole department if the meeting is not area-specific."
        )
      );
    } else if (d.org.area !== "") {
      // stale area from a previous department choice
      d.org.area = "";
      delete d.org.team;
      this.commit();
    }
    // a TEAM's own board (2026-12-15): offered once an area with teams
    // is chosen. Left as the whole area, the board is the area's — the
    // one its teams share.
    const areaTeams = d.org.area === "" ? [] : (this.teams[d.org.site] ?? []).filter((t) => t.department === d.org.department && t.area === d.org.area);
    if (areaTeams.length > 0) {
      body.appendChild(
        helpName("board.setup.team", this.row(
          "Team",
          this.selectInput(
            d.org.team ?? "",
            [{ value: "", label: "Whole area" }, ...areaTeams.map((t) => ({ value: t.team, label: t.team }))],
            (v) => {
              if (v === "") delete d.org.team;
              else d.org.team = v;
              this.render();
            }
          ),
          "Optional — one team's own board. Leave as whole area for a board its teams share."
        ))
      );
    } else if ((d.org.team ?? "") !== "" && Object.keys(this.teams).length > 0) {
      // a team since removed, or an area changed under it
      delete d.org.team;
      this.commit();
    }
    // the process the ritual governs — optional, under the site's type
    if (d.org.site !== "" && siteRootOf(this.processTree, d.org.site) !== "") {
      const host = el("div", "ltk-mw-procpick");
      mountProcessPicker(host, {
        tree: this.processTree,
        siteRoots: this.siteRoots,
        site: d.org.site,
        value: d.processNodeId,
        selectClass: "ltk-mw-input",
        disabled: this.readOnly,
        onChange: (v) => {
          d.processNodeId = v;
          this.commit();
        },
      });
      body.appendChild(helpName("board.setup.process", this.row("Process", host, "Optional — the process this ritual governs; a parent level is a valid choice.")));
    } else if (d.processNodeId !== "") {
      d.processNodeId = "";
      this.commit();
    }
    this.renderAlsoOrgs(body);
  }

  /** "Also shown in": further organisations whose Cadence lists this
   *  ritual (Ben, 2026-09-08). The primary org above stays the owner. */
  private alsoDraft: { site: string; department: string; area: string } = { site: "", department: "", area: "" };
  private renderAlsoOrgs(body: HTMLElement): void {
    const d = this.draft;
    const label = (o: { site: string; department: string; area: string }) => [o.site, o.department, o.area].filter((v) => v !== "").join(" / ");
    const key = (o: { site: string; department: string; area: string }) => placeKey(o);
    const box = el("div", "ltk-mw-also");
    const chips = el("div", "ltk-mw-chips");
    if (d.alsoOrgs.length === 0) chips.appendChild(el("span", "ltk-mw-help", "None — the ritual shows only in its own organisation's cadence."));
    d.alsoOrgs.forEach((o, i) => {
      const chip = el("span", "ltk-mw-chip", label(o));
      const x = el("button", "ltk-mw-chip-x", "×");
      x.type = "button";
      x.title = "Remove";
      x.addEventListener("click", () => {
        d.alsoOrgs.splice(i, 1);
        this.commit();
        this.render();
      });
      chip.appendChild(x);
      chips.appendChild(chip);
    });
    box.appendChild(chips);
    // the add row: the same site / department / area choice as above
    const a = this.alsoDraft;
    const addRow = el("div", "ltk-mw-alsoadd");
    const site = this.orgTree.find((s) => s.site === a.site);
    const departments = site?.departments ?? [];
    const dept = departments.find((x) => x.department === a.department);
    addRow.appendChild(
      this.selectInput(a.site, [{ value: "", label: "Site…" }, ...this.orgTree.map((s) => ({ value: s.site, label: s.site }))], (v) => {
        a.site = v;
        a.department = "";
        a.area = "";
        this.render();
      })
    );
    addRow.appendChild(
      this.selectInput(a.department, [{ value: "", label: site ? "Whole site" : "Department" }, ...departments.map((x) => ({ value: x.department, label: x.department }))], (v) => {
        a.department = v;
        a.area = "";
        this.render();
      })
    );
    if (dept && dept.areas.length > 0) {
      addRow.appendChild(this.selectInput(a.area, [{ value: "", label: "Whole department" }, ...dept.areas.map((x) => ({ value: x, label: x }))], (v) => (a.area = v)));
    }
    const add = el("button", "ltk-btn ltk-btn-secondary", "＋ Add");
    add.type = "button";
    add.disabled = a.site === "";
    add.addEventListener("click", () => {
      if (a.site === "") return;
      const o = { ...a };
      if (key(o) === key(d.org) || d.alsoOrgs.some((x) => key(x) === key(o))) {
        this.alsoDraft = { site: "", department: "", area: "" };
        this.render();
        return;
      }
      d.alsoOrgs.push(o);
      this.alsoDraft = { site: "", department: "", area: "" };
      this.commit();
      this.render();
    });
    addRow.appendChild(add);
    box.appendChild(addRow);
    body.appendChild(helpName("board.setup.also", this.row("Also shown in", box, "Other organisations whose cadence lists this ritual. The organisation above stays its owner.")));
  }

  private renderCadence(body: HTMLElement): void {
    const d = this.draft;
    body.appendChild(
      helpName("board.setup.cadence", this.row(
        "Cadence",
        this.selectInput(cadenceChoice(d.category, d.intervalWeeks), CADENCE_CHOICES, (v) => {
          if (v === NWEEKS) {
            d.category = "fortnightly";
            if (d.intervalWeeks <= 2) d.intervalWeeks = 4;
          } else {
            d.category = v;
            d.intervalWeeks = 2;
          }
          this.render(); // weekday / roster visibility follows
        })
      ))
    );
    if (cadenceChoice(d.category, d.intervalWeeks) === NWEEKS) {
      const n = this.textInput(
        String(d.intervalWeeks),
        (v) => {
          // 2 is a fortnight: the picker turns back to Fortnightly on the next paint
          d.intervalWeeks = parseIntervalWeeks(v);
        },
        "4",
        "number"
      );
      n.min = "2";
      n.max = "12";
      n.step = "1";
      body.appendChild(this.row("Every … weeks", n, "2 to 12 — the meeting runs on its day every this many weeks, counted from the first occurrence."));
    }
    // rostered cadences pick one of the site's configured rosters here
    if (isRostered(d.category)) this.renderRosterPick(body);
    if (hasWeekdays(d.category)) {
      // weekday toggles read better than a chips field for a fixed set;
      // weekly/fortnightly meetings run on exactly ONE day
      const single = isSingleDay(d.category);
      const days = el("div", "ltk-mw-days");
      const active = csvItems(d.daysOfWeek);
      for (const day of WEEKDAYS) {
        const btn = el("button", "ltk-mw-day", day) as HTMLButtonElement;
        btn.type = "button";
        if (active.includes(day)) btn.classList.add("ltk-mw-day-on");
        btn.disabled = this.readOnly;
        btn.addEventListener("click", () => {
          const next = single
            ? [day]
            : active.includes(day)
              ? active.filter((x) => x !== day)
              : [...active, day];
          d.daysOfWeek = csvJoin(WEEKDAYS.filter((x) => next.includes(x)));
          this.commit();
          this.render();
        });
        days.appendChild(btn);
      }
      body.appendChild(
        helpName("board.setup.days", single
          ? this.row("Day of week", days, "The one day this meeting runs on.")
          : this.row(
              "Days of week",
              days,
              d.category === "weekly"
                ? "One or more days — a kickoff and a closeout, say. Each day can carry its own time and topic below."
                : "None selected = every day."
            ))
      );
    }
    if (isAnchored(d.category)) {
      body.appendChild(
        helpName("board.setup.first", this.row(
          "First occurrence",
          this.textInput(d.baseStartDate, (v) => (d.baseStartDate = v), "", "date"),
          d.category === "fortnightly"
            ? d.intervalWeeks > 2
              ? `Anchors the count — occurrences fall in the same week as this date, then every ${d.intervalWeeks} weeks.`
              : "Anchors which alternating week — occurrences fall in the same week as this date, every second week."
            : "The recurrence projects forward from this date — e.g. its 2nd Tuesday repeats every " +
                (d.category === "monthly" ? "month." : d.category === "quarterly" ? "quarter." : "year.")
        ))
      );
    }
    body.appendChild(
      this.row(
        hasDayRows(d.category) ? "Default time" : "Time",
        this.textInput(d.timeOfDay, (v) => (d.timeOfDay = v), "07:00", "time"),
        d.category === "shiftly"
          ? "The day-shift meeting; the night-shift meeting is 12 hours later. Days below may override it."
          : hasDayRows(d.category)
            ? "Used unless a day (or week) below sets its own time."
            : undefined
      )
    );
    if (d.category === "daily") {
      // what the day's own session is called — the calendar says
      // "meeting: label" (Ben, 2026-10-01)
      body.appendChild(
        this.row(
          "Label for the default time",
          this.textInput(d.timeLabel, (v) => (d.timeLabel = v), "e.g. Morning huddle"),
          "Optional. The calendar shows the meeting as “name: label”."
        )
      );
      // further sessions on the same day — the same board, the same
      // record: a core meeting in the morning, a check-in later
      const list = el("div", "ltk-mw-people");
      const paintExtra = () => {
        while (list.firstChild) list.removeChild(list.firstChild);
        d.checkIns.forEach((c, i) => {
          const row = el("div", "ltk-mw-person ltk-mw-rotrow");
          row.appendChild(el("span", "ltk-mw-topic-ordinal", `Check-in ${i + 1}`));
          const time = el("input", "ltk-mw-input ltk-mw-time") as HTMLInputElement;
          time.type = "time";
          time.value = c.time;
          time.disabled = this.readOnly;
          time.setAttribute("aria-label", `Check-in ${i + 1} time`);
          time.addEventListener("change", () => {
            c.time = time.value.trim();
            this.commit();
          });
          row.appendChild(time);
          const label = el("input", "ltk-mw-input") as HTMLInputElement;
          label.type = "text";
          label.value = c.label;
          label.placeholder = "Label, e.g. Afternoon check-in";
          label.disabled = this.readOnly;
          label.setAttribute("aria-label", `Check-in ${i + 1} label`);
          label.addEventListener("change", () => {
            c.label = label.value.trim();
            this.commit();
          });
          row.appendChild(label);
          if (!this.readOnly) {
            const x = el("button", "ltk-mw-chip-x", "×") as HTMLButtonElement;
            x.type = "button";
            x.title = "Remove this check-in";
            x.setAttribute("aria-label", `Remove check-in ${i + 1}`);
            x.addEventListener("click", () => {
              d.checkIns.splice(i, 1);
              this.commit();
              paintExtra();
            });
            row.appendChild(x);
          }
          list.appendChild(row);
        });
        if (!this.readOnly) {
          const add = el("button", "ltk-mw-btn", "＋ Add a check-in") as HTMLButtonElement;
          add.type = "button";
          add.addEventListener("click", () => {
            d.checkIns.push({ time: "", label: "" });
            paintExtra();
            (list.querySelectorAll<HTMLInputElement>("input[type=time]")[d.checkIns.length - 1] ?? null)?.focus();
          });
          list.appendChild(add);
        }
      };
      paintExtra();
      body.appendChild(
        helpName("board.setup.checkins", this.row(
          "Check-ins",
          list,
          "Further sessions on the same day, each with its own label — the team meets at the default time and checks in with the same board later. Every check-in works on that day's one record; close the meeting after the last check-in."
        ))
      );
    }
    body.appendChild(
      this.row(
        "Past days shown",
        this.textInput(d.daysPrior, (v) => (d.daysPrior = v), "14", "number"),
        "How many past days of instances the scheduler lists. Empty = 14."
      )
    );
    body.appendChild(
      helpName("board.setup.ahead", this.row(
        "Future days shown",
        this.textInput(d.daysAhead, (v) => (d.daysAhead = v), "0", "number"),
        "How many upcoming days the scheduler also lists. Empty = none."
      ))
    );

    // rotation tables (Ben, 2026-08-19): each day — and for weekly each
    // week of the month — can carry its own TIME and topic. Blank time =
    // the default. A day's time beats a week's time.
    const timeCell = (value: string, onChange: (v: string) => void): HTMLInputElement => {
      const input = el("input", "ltk-mw-input ltk-mw-time") as HTMLInputElement;
      input.type = "time";
      input.value = value;
      input.placeholder = d.timeOfDay;
      input.title = "Blank = the default time";
      input.disabled = this.readOnly;
      input.addEventListener("change", () => {
        onChange(input.value.trim());
        this.commit();
      });
      return input;
    };
    if (hasDayRows(d.category)) {
      const active = csvItems(d.daysOfWeek);
      const scope = active.length > 0 ? active : WEEKDAYS;
      const box = el("div", "ltk-mw-people");
      for (const day of scope) {
        const row = el("div", "ltk-mw-person ltk-mw-rotrow");
        row.appendChild(el("span", "ltk-mw-topic-ordinal", day));
        row.appendChild(
          timeCell(this.draft.dayTimes[day] ?? "", (v) => {
            if (v === "") delete this.draft.dayTimes[day];
            else this.draft.dayTimes[day] = v;
          })
        );
        const input = el("input", "ltk-mw-input") as HTMLInputElement;
        input.type = "text";
        input.value = this.draft.dayTopics[day] ?? "";
        input.placeholder = d.category === "weekly" ? "e.g. Kickoff" : "e.g. Quality focus";
        input.disabled = this.readOnly;
        input.addEventListener("change", () => {
          const v = input.value.trim();
          this.typeTopic(() => {
            if (v === "") delete this.draft.dayTopics[day];
            else this.draft.dayTopics[day] = v;
          });
        });
        row.appendChild(input);
        box.appendChild(row);
      }
      body.appendChild(
        helpName("board.setup.byday", this.row(
          "By day — time · topic",
          box,
          "Optional — a time and a topic for each day it runs; a blank time uses the default. Shown on every scheduler row."
        ))
      );
    }
    this.topicNotes = el("div");
    if (d.category === "weekly") {
      const box = el("div", "ltk-mw-people");
      const ORDINALS = ["1st week", "2nd week", "3rd week", "4th week", "5th week"];
      ORDINALS.forEach((label, i) => {
        const row = el("div", "ltk-mw-person ltk-mw-rotrow");
        row.appendChild(el("span", "ltk-mw-topic-ordinal", label));
        row.appendChild(
          timeCell(this.draft.weekTimes[i] ?? "", (v) => {
            while (this.draft.weekTimes.length <= i) this.draft.weekTimes.push("");
            this.draft.weekTimes[i] = v;
          })
        );
        const input = el("input", "ltk-mw-input") as HTMLInputElement;
        input.type = "text";
        input.value = this.draft.weekTopics[i] ?? "";
        input.placeholder = i === 4 ? "Only when the month has a 5th" : "e.g. Safety focus";
        input.disabled = this.readOnly;
        input.addEventListener("change", () => {
          this.typeTopic(() => {
            while (this.draft.weekTopics.length <= i) this.draft.weekTopics.push("");
            this.draft.weekTopics[i] = input.value.trim();
          });
        });
        row.appendChild(input);
        box.appendChild(row);
      });
      body.appendChild(
        helpName("board.setup.byweek", this.row(
          "By week of month — time · topic",
          box,
          "Optional — the 1st to 5th occurrence each month; a day's own time (above) wins over a week's. Shown on every scheduler row."
        ))
      );
    }
    if (hasDayRows(d.category)) {
      body.appendChild(this.topicNotes);
      this.paintTopicNotes();
    }
  }

  /**
   * The single roster pick on the Cadence page: rostered cadences choose
   * one of the SITE's configured rosters (no custom entry). Picking one
   * applies its pattern, crews and anchor date to the draft.
   */
  private renderRosterPick(body: HTMLElement): void {
    const d = this.draft;
    const sitePatterns = this.rosterPatterns[d.org.site] ?? [];
    // a TEAM's own board takes its roster from the team (2026-12-15):
    // nothing to pick, and it runs on that team's shifts only
    const own = this.ownTeam();
    const ownPattern = own && own.pattern !== "" ? sitePatterns.find((sp) => (sp.id ?? "") === own.pattern) : undefined;
    if (own && ownPattern) {
      if (d.rosterPatternId !== (ownPattern.id ?? "") || d.rosterPattern !== ownPattern.pattern) {
        d.rosterPattern = ownPattern.pattern;
        d.rosterPatternId = ownPattern.id ?? "";
        if (ownPattern.crews && ownPattern.crews.length > 0) d.crewList = csvJoin(ownPattern.crews);
        if (ownPattern.baseDate) d.baseStartDate = ownPattern.baseDate;
        this.commit();
      }
      body.appendChild(
        helpName("board.setup.roster", this.row(
          "Shift roster",
          el("div", "ltk-mw-fixed", `${ownPattern.name} \u00b7 ${own.place}`),
          `${own.team}\u2019s own board: it runs on the team\u2019s shifts, and follows the team if its roster changes.`
        ))
      );
      return;
    }
    if (sitePatterns.length === 0) {
      body.appendChild(
        this.row(
          "Shift roster",
          el(
            "div",
            "ltk-mw-error",
            `No shift rosters are set up for ${d.org.site || "this site"} yet — ` +
              "a site admin can add one under Settings → Organisation → Shift roster patterns."
          )
        )
      );
      return;
    }
    const pick = el("select", "ltk-mw-input") as HTMLSelectElement;
    const mk = (value: string, label: string) => {
      const o = el("option", "", label) as HTMLOptionElement;
      o.value = value;
      pick.appendChild(o);
    };
    mk("", "Select a roster…");
    sitePatterns.forEach((sp, i) => mk(String(i), `${sp.name} (${sp.pattern})`));
    // the pattern the meeting FOLLOWS: by its identity; by its text for a
    // meeting from before patterns had one
    const byId = d.rosterPatternId !== "" ? sitePatterns.findIndex((sp) => (sp.id ?? "") === d.rosterPatternId) : -1;
    const matchIdx = byId >= 0 ? byId : sitePatterns.findIndex((sp) => sp.pattern === d.rosterPattern);
    if (matchIdx >= 0) {
      pick.value = String(matchIdx);
    } else if (d.rosterPattern !== "") {
      // an older meeting saved a pattern the site no longer offers —
      // keep it visible until a real roster is picked
      mk("__current__", `Its own (${d.rosterPattern})`);
      pick.value = "__current__";
    }
    pick.disabled = this.readOnly;
    pick.addEventListener("change", () => {
      const sp = sitePatterns[Number(pick.value)];
      if (!sp) return;
      d.rosterPattern = sp.pattern;
      d.rosterPatternId = sp.id ?? "";
      if (sp.crews && sp.crews.length > 0) d.crewList = csvJoin(sp.crews);
      if (sp.baseDate) d.baseStartDate = sp.baseDate;
      this.commit();
      this.render();
    });
    body.appendChild(
      helpName("board.setup.roster", this.row(
        "Shift roster",
        pick,
        "The meeting follows this roster: a change to it in Settings reaches the meeting."
      ))
    );
    this.renderCovers(body);
  }

  /** What the meeting covers: the teams on its roster under its own
   *  organisation, place by place, and where a place has no team (Ben,
   *  2026-12-15: an area may have four teams on one roster and two on
   *  another — the meeting should say which it is for). */
  private renderCovers(body: HTMLElement): void {
    const sp = this.followedPattern();
    if (!sp || !sp.crews || sp.crews.length === 0) return;
    if ((this.teams[this.draft.org.site] ?? []).length === 0) return; // a site with no teams yet: nothing to say
    const line = el("div", "ltk-mw-covers");
    for (const c of coverByPlace(this.covered(), sp.crews)) {
      const cell = el("span", c.teams.length === 0 ? "ltk-mw-cover ltk-mw-cover-gap" : "ltk-mw-cover");
      cell.append(el("b", "", c.place), document.createTextNode(c.teams.length === 0 ? " no team" : ` ${c.teams.join(", ")}`));
      line.appendChild(cell);
    }
    body.appendChild(helpName("board.setup.covers", this.row("Covers", line)));
  }

  /** The directory as a type-ahead's slow source, null when the host
   *  offers none: people already on the roster matched above by name, so
   *  only the others are listed, marked "new to the app". */
  private directoryRemote(taken: () => string[], pick: (p: Person) => void): TypeAheadRemote | null {
    const dir = this.directorySearch;
    if (dir === null) return null;
    return {
      heading: "In the directory",
      failed: "The directory search failed. Check the connection and type again.",
      search: async (q) => {
        const ql = q.toLowerCase();
        const off = new Set([...taken(), ...this.people.filter((p) => matchesWho(ql, p)).map((p) => p.whoId)]);
        return (await dir(q))
          .filter((h) => !off.has(h.whoId))
          .map((h) => ({
            label: h.who,
            tag: this.people.some((x) => x.whoId === h.whoId) ? "" : "new to the app",
            run: () => pick(h),
          }));
      },
    };
  }

  /**
   * Participants: the chosen people pinned on top (place, tick + remove),
   * one type-ahead under them for the roster and the directory.
   */
  private renderPeople(body: HTMLElement): void {
    const d = this.draft;
    const crews = csvItems(d.crewList);

    const selectedBox = el("div", "ltk-mw-people");

    const refreshSelected = () => {
      clear(selectedBox);
      if (d.participants.length === 0) {
        selectedBox.appendChild(
          el("div", "ltk-mw-help", "No one selected yet.")
        );
        return;
      }
      for (const p of d.participants) {
        const row = el("div", "ltk-mw-person");
        row.appendChild(el("span", "ltk-mw-person-name", p.who));
        if (crews.length > 0) {
          // a person's place on the roster comes from their TEAM, set
          // once in Settings — not picked here (2026-12-15). The one
          // thing a meeting says for itself: this person comes to every
          // occurrence, whatever their team's roster.
          if (p.crew !== "" && p.always !== true) {
            const place = helpName("board.setup.people.place", el("span", "ltk-mw-person-place", p.crew));
            place.title = "Their team's place on this roster: they attend when it is on shift";
            row.appendChild(place);
          }
          const tick = helpName("board.setup.people.always", el("label", "ltk-mw-person-always"));
          const box = el("input") as HTMLInputElement;
          box.type = "checkbox";
          box.checked = p.always === true;
          box.disabled = this.readOnly;
          box.addEventListener("change", () => {
            if (box.checked) p.always = true;
            else delete p.always;
            this.commit();
            refreshSelected();
          });
          tick.append(box, el("span", "", "Every occurrence"));
          tick.title = "Attends every occurrence, whatever their team's roster";
          row.appendChild(tick);
        }
        if (!this.readOnly) {
          const remove = el("button", "ltk-mw-person-x", "×") as HTMLButtonElement;
          remove.type = "button";
          remove.title = "Remove";
          remove.addEventListener("click", () => {
            d.participants = d.participants.filter((x) => x.whoId !== p.whoId);
            this.commit();
            refreshSelected();
          });
          row.appendChild(remove);
        }
        selectedBox.appendChild(row);
      }
    };

    // THE TEAMS ATTEND (2026-12-15): one tick brings every member of the
    // teams the meeting covers, each on their own team's shifts — worked
    // out as the meeting is read, so a person who joins or leaves a team
    // is picked up with nothing done here. The box below is for people
    // OUTSIDE those teams.
    const covered = this.covered();
    if (crews.length > 0 && (covered.length > 0 || d.teamsAttend)) {
      const sp = this.followedPattern();
      const whose = (d.org.team ?? "") !== "" ? (d.org.team as string) : `${d.org.area || d.org.department || d.org.site}\u2019s teams on ${sp?.name ?? "this roster"}`;
      const tick = el("label", "ltk-mw-teamsattend");
      const box = el("input") as HTMLInputElement;
      box.type = "checkbox";
      box.checked = d.teamsAttend;
      box.disabled = this.readOnly;
      box.addEventListener("change", () => {
        d.teamsAttend = box.checked;
        this.commit();
      });
      tick.append(box, el("span", "", `Everyone in ${whose} attends`));
      tick.title = covered.length > 0 ? covered.map((t) => `${t.team} (${t.place})`).join(", ") : "No team is on this roster here yet";
      body.appendChild(helpName("board.setup.teams", this.row("Teams", tick)));
    }
    body.appendChild(helpName("board.setup.people", this.row(covered.length > 0 || d.teamsAttend ? "Other participants" : "Participants", selectedBox)));

    // ONE box for the roster and the directory (tranche 5, F3): the
    // roster matches at once, the directory follows under its own
    // heading, and the cursor stays for the next person. Someone from
    // the directory may not be an app user yet — the host registers them
    // via onDirectoryAdd
    if (!this.readOnly && (this.people.length > 0 || this.directorySearch !== null)) {
      const taken = () => d.participants.map((x) => x.whoId);
      const add = (p: Person, fromDirectory: boolean) => {
        if (d.participants.some((x) => x.whoId === p.whoId)) return;
        // no place yet: it is worked out from their team once the meeting is saved and read
        d.participants.push({ whoId: p.whoId, who: p.who, crew: "" });
        if (fromDirectory) this.cb.onDirectoryAdd?.(p);
        this.commit();
        refreshSelected();
      };
      const search = buildTypeAhead({
        placeholder: this.directorySearch !== null ? "Search the roster or directory…" : `Search ${this.people.length} people…`,
        label: "Add a participant: search people",
        inputClass: "ltk-mw-input",
        noneWords: "No one matches.",
        local: (ql) =>
          this.people
            .filter((p) => !taken().includes(p.whoId) && matchesWho(ql, p))
            .map((p) => ({ label: p.who, sub: p.team ?? "", run: () => add(p, false) })),
        remote: this.directoryRemote(taken, (p) => add(p, true)),
      });
      body.appendChild(helpName("board.setup.add", this.row("Add a person", search.el)));
    }

    if (!this.readOnly) {
      const adder = el("input", "ltk-mw-input") as HTMLInputElement;
      adder.type = "text";
      adder.placeholder = "Someone outside the roster…";
      adder.addEventListener("change", () => {
        const name = adder.value.trim();
        if (name === "") return;
        const whoId = name.toLowerCase().replace(/\s+/g, "-");
        if (!d.participants.some((x) => x.whoId === whoId)) {
          d.participants.push({ whoId, who: name, crew: "" });
          this.commit();
          refreshSelected();
        }
        adder.value = "";
      });
      body.appendChild(helpName("board.setup.byname", this.row("Add by name", adder)));
    }
    if (crews.length > 0) {
      body.appendChild(
        el(
          "div",
          "ltk-mw-help",
          "People attend when their team is on shift. Tick anyone who comes to every occurrence."
        )
      );
    }

    refreshSelected();
  }

  private renderRecords(body: HTMLElement): void {
    body.appendChild(
      this.row(
        "Row columns",
        this.columnsInput(),
        "Text boxes on each meeting's row in the schedule. Press a name to change it."
      )
    );

    body.appendChild(
      helpName("board.setup.adjust", this.checkRow(
        "Participants can adjust single meetings",
        "Lets a meeting add ad-hoc cards to its own board without changing the ritual.",
        this.draft.instancesAdjustable,
        (v) => {
          this.draft.instancesAdjustable = v;
          this.commit();
        }
      ))
    );
  }

  private renderReview(body: HTMLElement): void {
    const d = this.draft;
    const dl = helpName("board.setup.review", el("div", "ltk-mw-review"));
    const add = (label: string, value: string) => {
      if (value === "") return;
      const line = el("div", "ltk-mw-review-line");
      line.append(el("span", "ltk-mw-review-k", label), el("span", "ltk-mw-review-v", value));
      dl.appendChild(line);
    };
    add("Title", d.title);
    add("Purpose", d.purpose);
    add("Owner", d.owner?.who ?? "");
    add(
      "Organisation",
      [d.org.site, d.org.department, d.org.area, d.org.team ?? ""].filter((v) => v !== "").join(" / ")
    );
    if (d.alsoOrgs.length > 0) add("Also shown in", d.alsoOrgs.map((o) => [o.site, o.department, o.area].filter((v) => v !== "").join(" / ")).join(" · "));
    if (d.processNodeId !== "") add("Process", processPathLabel(this.processTree, d.processNodeId, d.org.site) || d.processNodeId);
    add("Cadence", d.category === "fortnightly" ? cadenceLabel(d.category, d.intervalWeeks) : (CADENCES.find((c) => c.value === d.category)?.label ?? d.category));
    if (hasWeekdays(d.category)) {
      add(
        isSingleDay(d.category) ? "Day" : "Days",
        d.daysOfWeek || (isSingleDay(d.category) ? "" : "Every day")
      );
    }
    if (isAnchored(d.category)) add("First occurrence", d.baseStartDate);
    {
      const dayBits = WEEKDAYS.filter((day) => d.dayTimes[day]).map((day) => `${day} ${d.dayTimes[day]}`);
      const ords = ["1st", "2nd", "3rd", "4th", "5th"];
      const weekBits = d.category === "weekly" ? d.weekTimes.map((t, i) => (t ? `${ords[i]} wk ${t}` : "")).filter((v) => v !== "") : [];
      const extra = [...dayBits, ...weekBits];
      add("Time", extra.length > 0 ? `${d.timeOfDay} (${extra.join(" · ")})` : d.timeOfDay);
      if (d.category === "daily" && d.timeLabel.trim() !== "") add("Default time label", d.timeLabel.trim());
      const checkins = d.category === "daily" ? d.checkIns.filter((c) => c.time.trim() !== "") : [];
      if (checkins.length > 0) add("Check-ins", checkins.map((c) => (c.label !== "" ? `${c.time} ${c.label}` : c.time)).join(" · "));
    }
    if (isRostered(d.category)) {
      add("Places", d.crewList);
      add("Roster", d.rosterPattern);
      add("First day shift", d.baseStartDate);
    }
    if (d.category === "weekly" && d.weekTopics.some((t) => t.trim() !== "")) {
      const ords = ["1st", "2nd", "3rd", "4th", "5th"];
      add(
        "Topic rotation",
        d.weekTopics
          .map((t, i) => (t.trim() !== "" ? `${ords[i]}: ${t.trim()}` : ""))
          .filter((v) => v !== "")
          .join(" · ")
      );
    }
    if (hasDayRows(d.category) && Object.keys(d.dayTopics).length > 0) {
      add(
        "Topics by day",
        WEEKDAYS.filter((day) => d.dayTopics[day])
          .map((day) => `${day}: ${d.dayTopics[day]}`)
          .join(" · ")
      );
    }
    add("Row columns", parseColumns(d.columns).map((c) => c.label).join(", "));
    add(
      "Participants",
      d.participants
        .map((p) => (p.crew !== "" ? `${p.who} (${p.crew})` : p.who))
        .join(", ")
    );
    body.appendChild(dl);
    body.appendChild(
      el(
        "div",
        "ltk-mw-help",
        this.boardStepMount !== null ? "Going on to the Meeting board step saves a new meeting. Changes to one you already have are saved by Save now or Done." : "Nothing is saved until you press the button below."
      )
    );
  }
}

// Standard Documents — lifecycle command execution (Phase 5B).
//
// One dialog and one write sequence for all four commands. The sequence
// is the cookbook's, verbatim: check-out → connector term object for
// the status column → check-in carrying the command's comment (approve
// is the one MAJOR check-in — the version an auditor reads). Loaded on
// demand: commands are rare next to reads, so their bytes are in
// nobody's chunk until a stage button is pressed.

import { clear, el } from "../../../shared/ui/dom";
import { requiredMark, stillNeeded } from "./fieldEditors";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { helpPopup } from "../../../shared/ui/helpName";
import { openDialog } from "../../../shared/ui/dialog";
import { reviewerPeopleSource } from "./accessGates";
import { docPeopleBox } from "./peopleField";
import {
  DEFAULT_CADENCE_MONTHS,
  DocLink,
  LifecycleCommandDef,
  addMonthsYmd,
  formatDateForLocale,
  parseDocLinks,
  serializeDocLinks,
  spErrorText,
  todayYmd,
  validateItemErrors,
} from "./model";
import { DocLibrary } from "./docsStore";
import { buildRenderViewXml } from "./rows";
import { renderListPage, versionStates } from "./data";
import { buildDocSearch } from "./docSearch";
import { NotifyContext, handsOver, notToldWords } from "./notifyModel";
import { attachNotifyPanel } from "./notifyPanel";
import { DocRow, formatDayMonthYear } from "./rows";
import { publishAgainBlock } from "./publishAgain";
import { READER_FACING_STAGES } from "./publishState";
import { PublishResult, publishForReaders } from "./publishStep";
import { newBracket, refused, takeCheckOut } from "./bracket";
import { Timed, timed } from "./late";
import { OfferedDoc, readLive, stillAsOffered } from "./liveCheck";
import { NOT_READ_WORDS } from "./liveCheckModel";
import { unmailedWords } from "./unmailed";
import { CancelPlan, VersionState, cancelPlan, planWords } from "./cancelRevisionModel";
import { NO_SEATS, SeatOutcome, seatWords, waitingEmails } from "./reviewerSeatsModel";
import { ApprovalStep, Person, behalfBase, behalfCard } from "./onBehalfModel";
import { buildBehalf } from "./behalfSection";
import {
  connectorPatchItem,
  fetchListItem,
  fetchRegionalSettings,
  restoreFileVersion,
  undoCheckOut,
  validateUpdateListItem,
} from "./sp";
import { checkInStamped, contentApproval } from "./versionStamp";

export interface LifecycleRunOpts {
  site: string;
  listId: string;
  row: DocRow;
  /** What the person was offered this step on. The document is asked
   *  again just before the check-out (liveCheck.ts, 2026-12-31). */
  asked: OfferedDoc;
  command: LifecycleCommandDef;
  /** The term the command writes — resolved by the SCREEN from the
   *  lifecycle mapping, so this module never guesses. */
  targetTerm: { id: string; label: string };
  /** The status column's internal name. */
  statusInternal: string;
  /** The date model's stamps for the owner's Approve (Ben,
   *  2026-08-10) — absent = no mapped date columns, nothing stamped. */
  dates?: DateStamps;
  /** The regulator gate (Ben, 2026-08-14): flagged regulator-approved
   *  with NO regulator-copy link. Approve warns and requires an
   *  explicit confirmation — publish-first is the expected workflow,
   *  silence is not. */
  regulatorGap?: boolean;
  /** Who is acting — approve's comment names them. */
  actorName: string;
  /** The actor's standing comes from an edit-access GRANT (5G3) — an
   *  Access-denied check-out then gets the propagation explanation
   *  instead of a bare refusal (Ben's first grantee run, 2026-08-06). */
  actingAsEditor?: boolean;
  /** Styled dialog host (.app-dlghost). */
  host: HTMLElement;
  /** Submit-for-review only: lets the submitter add reviewers via
   *  people search (Ben, 2026-08-04); additions are WRITTEN to the
   *  reviewers column before the status moves, so the circulation and
   *  the column always agree. */
  reviewersPicker?: {
    internal: string;
    existing: { email: string; name: string }[];
    /** Reviewers SharePoint gives no address for: the column cannot be
     *  written whole, so nobody can be added to it from here. */
    unmailed: string[];
  };
  /** 5G3, the owner's Approve only: every edit-access grant on the
   *  document ends with the cycle it was granted for. The Revision
   *  editors column clears under the same check-out (before the major);
   *  after the check-in the memberships/ledger release — best effort,
   *  warned, never fatal to an approve that already landed. */
  grantRelease?: {
    internal: string;
    emails: string[];
  };
  /** Called after the command lands, so the screen can re-read the row
   *  and the tasks badge. */
  onDone: () => void;
  /** N2: the notify plan the screen derived — who the next step is and
   *  what to say. Present = the done-state offers the panel; sending is
   *  never required and never automatic. */
  notify?: NotifyContext;
  /** Supersede names its successor (UAT DOC-041): the picker searches
   *  these libraries, the link lands in this column with the status. */
  successor?: { libraries: DocLibrary[]; linksInternal: string; docIdInternal: string };
  /** Submit for review: who owns the document and who is acting, so a
   *  reviewer from outside the Owners & Approvers group can be let in
   *  to the draft — or the owner asked to (reviewerSeats.ts). */
  seatCtx?: { owners: { name: string; email: string }[]; by: { name: string; email: string } };
  /** Approve by a controller who is NOT named at this step (report 12,
   *  2026-11-27): who they may approve for. The dialog requires a
   *  choice, names both in the comment, takes evidence, and tells the
   *  person approved for. */
  onBehalf?: { step: ApprovalStep; people: Person[]; actorId: string; link: string };
  /** Opened from the Document tasks list, where the document itself
   *  has not been looked at (report 10): the dialog says so and offers
   *  the way to look. `wordUrl` = a Word file's viewing address, for
   *  the tracked-changes line. */
  unseen?: { open: () => void; wordUrl: string };
}

export function openLifecycleCommand(opts: LifecycleRunOpts): void {
  const { site, row, command } = opts;
  let running = false;

  // a step that asks for a comment alone, and tells nobody, has no help
  const several = opts.notify !== undefined || opts.reviewersPicker !== undefined || opts.regulatorGap === true || opts.successor !== undefined || (opts.onBehalf?.people.length ?? 0) > 0;
  const dlg = openDialog({
    host: opts.host,
    title: `${command.label} — ${row.name}`,
    help: several ? helpPopup("doc.step") : undefined,
    buttons: [
      { label: "Cancel", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
      {
        label: command.label,
        kind: "primary",
        onClick: () => void run(),
      },
    ],
  });
  const goBtn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;

  dlg.body.appendChild(
    el(
      "div",
      "app-field-hint",
      command.staysCheckedOut === true
        ? `Checks the document out to you and sets it to “${opts.targetTerm.label}”. ` +
            "Everyone else keeps seeing the approved version until you submit; " +
            "Discard check-out abandons the revision entirely."
        : command.key === "reviewComplete"
          ? "Records that your review is complete — a minor version with your name in the comment. The status stays “In review”; Submit for approval warns while any reviewer has not done this."
          : `Sets the status to “${opts.targetTerm.label}”` +
            (command.major ? " and records a MAJOR version." : ".")
    )
  );

  // the regulator gate (Ben, 2026-08-14): warn-and-confirm, never a
  // hard block — the expected workflow publishes first and the
  // regulator's stamped copy is linked when it lands. The confirmation
  // writes itself into the check-in comment, so the audit view shows
  // exactly what was decided.
  let regConfirm: HTMLInputElement | null = null;
  if (opts.regulatorGap === true) {
    const warn = helpName("doc.step.regulator", el("div", "app-docs-regwarn"));
    warn.append(
      el(
        "div",
        "",
        "This document is marked regulator-approved, but no regulator approved copy is " +
          "linked yet."
      )
    );
    const lab = el("label", "app-docs-regconfirm");
    regConfirm = el("input", "") as HTMLInputElement;
    regConfirm.type = "checkbox";
    regConfirm.addEventListener("change", () => sync());
    lab.append(
      regConfirm,
      el(
        "span",
        "",
        "Publish now — the regulator's copy will be linked when it arrives"
      )
    );
    warn.appendChild(lab);
    dlg.body.appendChild(warn);
  }

  // additional reviewers (submit-for-review): the app's one people
  // pattern — debounced search, chips to remove. 5G1: reviewers are a
  // POOL role, so the search is the owners & approvers group's members
  // when the pool is readable, all of Entra (with a hint) otherwise.
  const added: { email: string; name: string }[] = [];
  if (opts.reviewersPicker !== undefined) {
    const source = reviewerPeopleSource();
    const existing = opts.reviewersPicker.existing;
    if (existing.length > 0) {
      dlg.body.appendChild(
        el("div", "app-field-hint", `Reviewers: ${existing.map((p) => p.name).join(", ")}`)
      );
    }
    const chips = el("div", "app-docs-pplchips");
    // the standing type-ahead (peopleField.ts, tranche 5): the group and
    // the controllers match at once, the directory under its own
    // heading; the cursor stays for the next reviewer
    const search = docPeopleBox({
      placeholder: "Add reviewers…",
      source,
      taken: () => [...existing, ...added].map((p) => p.email.toLowerCase()),
      onPick: (h) => {
        added.push({ email: h.mail, name: h.displayName });
        paintChips();
      },
    });
    void source.then((s) => {
      if (s.restricted) search.input.placeholder = "Add reviewers from the owners & approvers group…";
      else if (s.hint !== "") dlg.body.appendChild(el("div", "app-field-hint", s.hint));
    });
    const paintChips = () => {
      clear(chips);
      for (const p of added) {
        const chip = el("span", "app-docs-pplchip");
        chip.appendChild(el("span", "", p.name));
        const off = el("button", "app-docs-pplchipx", "✕") as HTMLButtonElement;
        off.setAttribute("aria-label", `Remove ${p.name}`);
        off.addEventListener("click", () => {
          added.splice(added.indexOf(p), 1);
          paintChips();
        });
        chip.appendChild(off);
        chips.appendChild(chip);
      }
      chips.style.display = added.length > 0 ? "" : "none";
    };
    paintChips();
    dlg.body.append(chips, helpName("doc.step.reviewers", search.el));
  }

  const reason = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
  reason.rows = 2;
  reason.placeholder = command.needsReason
    ? (command.reasonPrompt ?? "Why?")
    : "Comment (optional)";
  // the successor, picked not typed (UAT DOC-041): required for Supersede
  let picked: DocLink | null = null;
  const needSuccessor = command.key === "markSuperseded" && opts.successor !== undefined;
  if (needSuccessor && opts.successor !== undefined) {
    const succ = opts.successor;
    const label = el("div", "app-field-label", "Superseded by");
    label.appendChild(requiredMark());
    const pickedBox = el("div", "app-docs-pplchips");
    // the standing type-ahead (docSearch.ts, 2026-11-23): the same
    // search the links editor uses
    const search = buildDocSearch({
      site: opts.site,
      libraries: succ.libraries,
      docIdInternal: succ.docIdInternal,
      excludeUniqueId: row.uniqueId,
      placeholder: "Search the standards by name…",
      noneWords: "No standards match",
      onPick: (hit) => {
        picked = {
          uid: hit.uniqueId,
          rel: "supersededBy",
          site: (hit.lib.siteUrl ?? "") !== "" ? hit.lib.siteUrl : opts.site,
          listId: hit.lib.listId,
          name: hit.name,
          docId: hit.docId,
        };
        paintPicked();
        sync();
      },
    });
    const paintPicked = () => {
      clear(pickedBox);
      if (picked === null) {
        pickedBox.style.display = "none";
        search.el.style.display = "";
        return;
      }
      const chip = el("span", "app-docs-pplchip");
      chip.appendChild(el("span", "", `${picked.name}${picked.docId !== "" ? ` · ${picked.docId}` : ""}`));
      const off = el("button", "app-docs-pplchipx", "✕") as HTMLButtonElement;
      off.type = "button";
      off.addEventListener("click", () => {
        picked = null;
        paintPicked();
        sync();
      });
      chip.appendChild(off);
      pickedBox.appendChild(chip);
      pickedBox.style.display = "";
      search.el.style.display = "none";
    };
    paintPicked();
    dlg.body.append(label, pickedBox, helpName("doc.step.successor", search.el));
  }
  // opened from the task list: what has not been seen, and the way to
  // look (report 10 — an approval can be made without opening it)
  if (opts.unseen !== undefined && (command.key === "approve" || command.key === "reviewComplete")) {
    const unseen = opts.unseen;
    const note = el("div", "app-docs-unseen");
    note.appendChild(el("span", "", "You have not opened this document here. "));
    const openBtn = el("button", "app-link", "Open document") as HTMLButtonElement;
    openBtn.type = "button";
    openBtn.addEventListener("click", () => {
      if (running) return;
      dlg.close();
      unseen.open();
    });
    note.appendChild(openBtn);
    if (unseen.wordUrl !== "") {
      const line = el("div", "");
      line.appendChild(el("span", "", "Tracked changes do not show in the preview. "));
      const a = el("a", "app-link", "Open in Word ↗") as HTMLAnchorElement;
      a.href = unseen.wordUrl;
      a.target = "_blank";
      a.rel = "noopener";
      line.appendChild(a);
      note.appendChild(line);
    }
    dlg.body.appendChild(note);
  }
  // on behalf of (report 12): a controller who is not named at this
  // step says for whom, and may attach the proof
  const behalf = command.key === "approve" && opts.onBehalf !== undefined && opts.onBehalf.people.length > 0 ? opts.onBehalf : undefined;
  const standIn = behalf === undefined ? null : buildBehalf({ people: behalf.people, onChange: () => sync() });
  if (standIn !== null) dlg.body.append(...standIn.els);
  const reasonLabel = el("div", "app-field-label", "Comment");
  if (command.needsReason) reasonLabel.appendChild(requiredMark());
  // starting a revision checks nothing in, so there is no version a comment
  // could be kept with: it was asked for and lost until 2026-12-31 (Ben:
  // "Remove it"). The submit asks, and keeps it
  if (command.staysCheckedOut !== true) dlg.body.append(reasonLabel, helpName("doc.step.comment", reason));
  const status = el("div", "app-docs-addstatus");
  dlg.body.appendChild(status);

  const sync = () => {
    const still = [...(standIn !== null && standIn.chosen().length === 0 ? ["On behalf of"] : []), ...(command.needsReason && reason.value.trim() === "" ? ["Comment"] : []), ...(needSuccessor && picked === null ? ["Superseded by"] : [])];
    goBtn.disabled = running || still.length > 0 || (regConfirm !== null && !regConfirm.checked);
    goBtn.title = stillNeeded(still);
  };
  reason.addEventListener("input", sync);
  sync();
  reason.focus();

  /**
   * The notify panel (N2): shown in the done-state when the screen
   * derived a plan. Returns false when there is nothing to offer (the
   * dialog then closes as before). Recipients added as reviewers in
   * THIS dialog join the prefill — they are exactly who should hear.
   */
  /** Reviewers let in to the draft at submit, and those waiting. */
  let seats: SeatOutcome = NO_SEATS;
  // ---- telling people (issue review 2026-12-17, issue 17) ---------------
  // The app never messages by itself. A step that HANDS WORK OVER ends
  // on its panel and must be answered — Send on Teams, Send by email, or
  // "Don't tell them" — and the dialog's Close is held until it is; a
  // notice nobody waits on is offered and free to be left. The two
  // messages this dialog also used to send by itself (asking the owner
  // to let a reviewer in; telling the people an approval was made for)
  // are offered the same way, each as a panel of its own.
  /** Messages the step would once have sent by itself, to be offered. */
  const offered: { heading: string; context: NotifyContext; noTellWords: string }[] = [];
  /** Panels still waiting for an answer. */
  let toChoose = 0;
  const closeButton = (): HTMLButtonElement | null => dlg.root.querySelector(".ltk-btn-secondary");
  const holdClose = (): void => {
    const closeBtn = closeButton();
    if (closeBtn === null) return;
    closeBtn.disabled = toChoose > 0;
    closeBtn.title = toChoose > 0 ? "First choose how to tell them, or press “Don't tell them”" : "";
  };
  const chosen = (): void => {
    toChoose = Math.max(0, toChoose - 1);
    holdClose();
  };
  /** Attach the offered messages; true when any was. */
  const attachOffered = (): boolean => {
    let any = false;
    for (const o of offered.splice(0)) {
      if (attachNotifyPanel({ body: dlg.body, context: o.context, heading: o.heading, mustChoose: { noTellWords: o.noTellWords, onChosen: chosen } })) {
        toChoose++;
        any = true;
      }
    }
    holdClose();
    return any;
  };
  /** The dialog's own buttons once the command is done. */
  const doneButtons = (): void => {
    const closeBtn = closeButton();
    if (closeBtn !== null) closeBtn.textContent = "Close";
    goBtn.style.display = "none";
    running = false;
    holdClose();
  };
  const showNotifyPanel = (): boolean => {
    const n = opts.notify;
    // the done line says what happened and what comes next (issue 4:
    // "no clear confirmation that it had gone anywhere")
    const doneLine = (sent: string) =>
      command.key === "submitReview"
        ? `✓ Submitted for review — status is now “${opts.targetTerm.label}”. Each reviewer marks “Review complete”; Submit for approval warns while any has not. ${sent}`
        : command.key === "reviewComplete"
          ? `✓ Your review is recorded. ${sent}`
          : `✓ ${command.label} — status is now “${opts.targetTerm.label}”. ${sent}`;
    const hand = handsOver(command.key, command.to);
    let any = false;
    if (n !== undefined) {
      const attached = attachNotifyPanel({
        body: dlg.body,
        context: n,
        extra: command.key === "submitReview" ? added : [],
        reason: reason.value,
        reasonLabel: command.needsReason ? "Reason given" : "Comment",
        exclude: waitingEmails(seats),
        mustChoose: hand ? { noTellWords: notToldWords(command.key, command.to), onChosen: chosen } : undefined,
        onSent: (line, ok) => {
          const sentWords = line.replace(/^✓ /, "");
          // a failed send is told ONCE, in the panel's own line beside the
          // buttons; here it is only pointed at (issue review 2026-11-29:
          // the same failure was printed twice)
          status.textContent = doneLine(ok ? sentWords : "The message was not sent: see below.");
          status.classList.toggle("app-docs-addstatus-warn", !ok);
        },
      });
      if (attached) {
        any = true;
        if (hand) toChoose++;
        status.textContent = doneLine(hand ? "Nobody has been told yet: choose below." : "Not yet notified — send below, or close.");
      } else if (hand && command.key !== "submitReview") {
        // nobody but the person acting: said, not left to be guessed
        // (submit for review has its own words for "no reviewer named")
        any = true;
        status.textContent = doneLine("Nobody else to tell.");
      }
    }
    const extras = attachOffered();
    if (!any && !extras) return false;
    if (!any) status.textContent = `✓ ${command.label} — status is now “${opts.targetTerm.label}”. ${seatWords(seats)}`.trim();
    // the command is DONE — the dialog's own buttons say so
    doneButtons();
    return true;
  };

  // a refusal INSIDE the check-out: a check-out this step took is given
  // back, so the step is all or nothing (bracket.ts)
  const bracket = newBracket(site, row.serverUrl);
  const failIn = async (what: string, why: string, inBracket = true, late?: Timed["late"] | "notLanded" | "unsure") => {
    status.textContent = "Putting it back as it was…";
    status.textContent = await refused(bracket, what, why, inBracket, late);
    status.classList.add("app-docs-addstatus-warn");
    running = false;
    sync();
    if (bracket.unsure) stopHere();
  };
  /** Nothing more can be done from this dialog: the document is not what
   *  it was opened on, or what became of the step is not known. */
  const stopHere = () => {
    const closeBtn = closeButton();
    if (closeBtn !== null) closeBtn.textContent = "Close";
    goBtn.style.display = "none";
    running = false;
    opts.asked.refresh();
  };
  const stopped = (words: string, over = true) => {
    status.textContent = words;
    status.classList.add("app-docs-addstatus-warn");
    running = false;
    sync();
    if (over) stopHere();
  };

  const run = async () => {
    if (running || (command.needsReason && reason.value.trim() === "")) return;
    if (regConfirm !== null && !regConfirm.checked) return;
    if (standIn !== null && standIn.chosen().length === 0) return;
    running = true;
    sync();
    status.classList.remove("app-docs-addstatus-warn");

    // approve's comment names the approver — the version history is the
    // audit trail, and "Approved" without a who explains nothing
    // approve's and review-complete's comments name the person — the
    // version history is the audit trail, and the submit gate reads
    // "Review complete by X" (issue 4)
    const approvedFor = standIn === null ? [] : standIn.chosen();
    const base =
      approvedFor.length > 0
        ? behalfBase(command.comment, opts.actorName, approvedFor)
        : (command.key === "approve" || command.key === "reviewComplete") && opts.actorName !== ""
          ? `${command.comment} by ${opts.actorName}`
          : command.comment;
    const note = reason.value.trim();
    let comment = note !== "" ? `${base} — ${note}` : base;
    if (picked !== null) comment = `Superseded by “${picked.name}”${note !== "" ? ` — ${note}` : ""}`;
    if (regConfirm !== null && regConfirm.checked) {
      comment += " — regulator copy to follow";
    }

    const rp = opts.reviewersPicker;
    if (rp !== undefined && added.length > 0 && rp.unmailed.length > 0) {
      return stopped(`Nothing was changed. ${unmailedWords("The reviewers", rp.unmailed)}`, false);
    }

    status.textContent = "Looking at the document as it is now…";
    const still = await stillAsOffered(opts.asked, { reviewing: command.key === "reviewComplete", anyVersion: command.key === "revise" });
    if (!still.ok) return stopped(still.words, still.words !== NOT_READ_WORDS);

    status.textContent = "Taking the check-out…";
    const out = await takeCheckOut(bracket, { ask: opts.asked, held: still.live.held, idle: () => !running && dlg.root.isConnected, say: (w) => (status.textContent = w), refresh: opts.asked.refresh });
    if (!out.ok) {
      // a freshly granted editor hitting Access denied is almost
      // always GROUP PROPAGATION, not a broken grant — say so
      const denied = /access denied|unauthorized/i.test(spErrorText(out.why));
      const what =
        opts.actingAsEditor === true && denied
          ? "Could not check out — your editor access was granted but SharePoint may " +
            "still be propagating the group membership (try again in a few minutes; " +
            "if it persists, an admin should confirm the editors group has edit " +
            "rights on this library)"
          : "Could not check out";
      return failIn(what, out.why, false, out.late);
    }

    // additions to the reviewers column go in FIRST, under the same
    // check-out, claims-key format (the cookbook's person rule)
    if (rp !== undefined && added.length > 0) {
      status.textContent = "Adding reviewers…";
      const everyone = [...rp.existing, ...added];
      const res = await timed(
        validateUpdateListItem(
          site,
          opts.listId,
          row.id,
          [
            {
              FieldName: rp.internal,
              FieldValue: JSON.stringify(
                everyone.map((p) => ({ Key: `i:0#.f|membership|${p.email.trim().toLowerCase()}` }))
              ),
            },
          ],
          false
        ),
        "The reviewers write"
      );
      const errs = validateItemErrors(res.data);
      if (!res.ok || errs.length > 0) {
        return failIn(
          "Adding reviewers was refused",
          errs.map((e) => `${e.field}: ${e.message}`).join("; ") || res.status,
          true,
          res.late
        );
      }
    }

    status.textContent = "Writing the status…";
    const patch = await timed(
      connectorPatchItem(site, opts.listId, row.id, {
        [opts.statusInternal]: {
          Value: opts.targetTerm.label,
          TermGuid: opts.targetTerm.id,
          WssId: -1,
        },
      }),
      "The status write"
    );
    if (!patch.ok) {
      return failIn("The status write was refused", patch.status, true, patch.late);
    }

    // the successor link, in the same check-out as the status (DOC-041)
    // — the column's FULL value is read over REST (the feed clips)
    if (picked !== null && opts.successor !== undefined) {
      status.textContent = "Linking the successor…";
      const item = await timed(fetchListItem(site, opts.listId, row.id), "The links read");
      // not read is not "none": the links it has would be written over
      if (!item.ok) return failIn("The document's links could not be read", item.status);
      const raw = String(((item.data ?? {}) as Record<string, unknown>)[opts.successor.linksInternal] ?? "");
      const existing = parseDocLinks(raw) ?? [];
      const next = serializeDocLinks([...existing.filter((l) => l.rel !== "supersededBy"), picked]);
      const lw = await timed(
        validateUpdateListItem(site, opts.listId, row.id, [{ FieldName: opts.successor.linksInternal, FieldValue: next }], false),
        "The successor link"
      );
      const lerrs = validateItemErrors(lw.data);
      if (!lw.ok || lerrs.length > 0) {
        return failIn("The successor link was refused", lerrs.map((e) => `${e.field}: ${e.message}`).join("; ") || lw.status, true, lw.late);
      }
    }

    // the grant dies with the cycle (5G3): clear the Revision editors
    // column inside the same check-out, so the approved major carries
    // no live grant. An empty claims array is the forms engine's
    // "nobody" for a person field.
    const gr = opts.grantRelease;
    const releasing =
      gr !== undefined && command.key === "approve" && command.to === "approved" && gr.emails.length > 0;
    if (releasing) {
      status.textContent = "Ending edit-access grants…";
      const cleared = await timed(
        validateUpdateListItem(
          site,
          opts.listId,
          row.id,
          [{ FieldName: gr.internal, FieldValue: "[]" }],
          false
        ),
        "The grant clear"
      );
      const errs = validateItemErrors(cleared.data);
      if (!cleared.ok || errs.length > 0) {
        return failIn(
          "Ending edit access was refused",
          errs.map((e) => `${e.field}: ${e.message}`).join("; ") || cleared.status,
          true,
          cleared.late
        );
      }
    }

    // the date model (Ben, 2026-08-10): the owner's Approve is a new
    // major revision, so it stamps effective = TODAY, cadence from the
    // importance mapping, review = effective + cadence — inside the
    // bracket, so a refused stamp aborts cleanly before the check-in
    if (command.key === "approve" && command.to === "approved" && opts.dates !== undefined) {
      const d = opts.dates;
      const months = d.cadenceMonths ?? DEFAULT_CADENCE_MONTHS;
      const effectiveYmd = todayYmd();
      const stamps: { FieldName: string; FieldValue: string }[] = [];
      if (d.effectiveInternal !== "" || d.reviewInternal !== "") {
        status.textContent = "Reading the site's date format…";
        const regional = await timed(fetchRegionalSettings(site), "The regional settings read");
        // not read is not "American": the day and the month would change places
        if (!regional.ok) return failIn("The site's date format could not be read", regional.status);
        const localeId =
          Number(((regional.data ?? {}) as { LocaleId?: unknown }).LocaleId ?? 0) || 1033;
        if (d.effectiveInternal !== "") {
          stamps.push({
            FieldName: d.effectiveInternal,
            FieldValue: formatDateForLocale(effectiveYmd, localeId),
          });
        }
        if (d.reviewInternal !== "") {
          stamps.push({
            FieldName: d.reviewInternal,
            FieldValue: formatDateForLocale(addMonthsYmd(effectiveYmd, months), localeId),
          });
        }
      }
      if (d.cadenceInternal !== "") {
        stamps.push({ FieldName: d.cadenceInternal, FieldValue: String(months) });
      }
      if (stamps.length > 0) {
        status.textContent = "Stamping the dates…";
        const st = await timed(
          validateUpdateListItem(site, opts.listId, row.id, stamps, false),
          "The date stamp"
        );
        const stErrs = validateItemErrors(st.data);
        if (!st.ok || stErrs.length > 0) {
          return failIn(
            "The date stamp was refused",
            stErrs.map((e) => `${e.field}: ${e.message}`).join("; ") || st.status,
            true,
            st.late
          );
        }
      }
    }

    // Start revision ENDS here: the draft status and everything after
    // it live inside the check-out — nothing is published until a
    // submit checks in
    if (command.staysCheckedOut === true) {
      bracket.took = false; // kept on purpose
      dlg.close();
      opts.onDone();
      return;
    }

    status.textContent = "Checking in…";
    const readerFacing = READER_FACING_STAGES.has(command.to);
    // its own time limit, and what became of one with no answer, are
    // checkInStamped's
    const cin = await checkInStamped({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment, words: note, major: command.major, publishes: readerFacing });
    if (!cin.ok && (cin.late !== undefined || !/not checked out/i.test(spErrorText(cin.status)))) {
      return failIn("Check-in was refused", cin.status, true, cin.late);
    }

    bracket.took = false; // checked in: nothing left to give back
    // the step has LANDED: what was asked for it — reviewers, comment,
    // the picker — is done with, and must not sit there looking as if
    // it still took input (Ben, 2026-11-26). The result line stays, and
    // the message panel is added beneath it.
    for (const c of Array.from(dlg.body.children) as HTMLElement[]) if (c !== status) c.style.display = "none";
    // a reviewer from outside the Owners & Approvers group cannot open
    // a draft: seat them for the cycle, or ask the owner to (R1 walk)
    if (command.key === "submitReview" && opts.seatCtx !== undefined && opts.reviewersPicker !== undefined) {
      status.textContent = "Letting the reviewers in…";
      const everyone = [...opts.reviewersPicker.existing, ...added];
      const { seatReviewers } = await import("./reviewerSeats");
      seats = await seatReviewers({
        doc: { listId: opts.listId, itemId: row.id, uniqueId: row.uniqueId, name: row.name },
        reviewers: everyone,
        owners: opts.seatCtx.owners.map((o) => o.email),
        by: opts.seatCtx.by,
      });
      // the owner is asked by a card of their own (a hand-over to them)
      if (seats.requested.length > 0) {
        const me = opts.seatCtx.by.email.trim().toLowerCase();
        const owners = opts.seatCtx.owners.filter((o) => o.email.trim() !== "" && o.email.trim().toLowerCase() !== me);
        if (owners.length > 0 && opts.notify !== undefined) {
          const names = seats.requested.map((p) => p.name).join(", ");
          // offered with the step's own panel — never sent by itself
          offered.push({
            heading: "Ask the owner to let them in",
            context: {
              recipients: owners.map((o) => ({ name: o.name, email: o.email })),
              subject: `Let a reviewer in — ${row.name}`,
              message: `Hi — ${opts.seatCtx?.by.name ?? "A colleague"} has submitted “${row.name}” for review and named ${names} as ${seats.requested.length === 1 ? "a reviewer" : "reviewers"}. ` +
                `They are outside the Owners & Approvers group, so they cannot open the draft until you let them in — it is waiting in your Document tasks in LeanBoard.`,
              link: opts.notify?.link ?? "",
            },
            noTellWords: "The owner was not told. The request is in their Document tasks.",
          });
        }
      }
    }
    // the command LANDED — everything below is follow-through, warned
    // but never fatal. When a warning holds the dialog open, its
    // buttons must say so: "Cancel" becomes "Close" and the primary
    // action hides (Ben, 2026-08-06).
    const warnings: string[] = [];
    // an approval on behalf: its evidence is kept against the version
    // it has just made (which did not exist before the check-in), and
    // the person approved for is told (report 12)
    let againBtn: HTMLButtonElement | null = null;
    if (behalf !== undefined && standIn !== null && approvedFor.length > 0) {
      let saved = 0;
      if (standIn.waiting() > 0) {
        status.textContent = "Saving the evidence…";
        const { fetchVersionLabel } = await import("./sp");
        const caption = behalfBase(command.comment, opts.actorName, approvedFor);
        const label = await fetchVersionLabel(site, row.serverUrl).catch(() => "");
        const save = async (): Promise<string[]> => {
          const r = await standIn.save({ uid: row.uniqueId, label, caption, whoId: behalf.actorId, who: opts.actorName });
          saved += r.saved;
          return r.failed;
        };
        const failed = await save();
        if (failed.length > 0) {
          warnings.push(`The approval stands, but ${failed.length === 1 ? "a file of evidence was" : `${failed.length} files of evidence were`} not saved (${failed.join("; ")}).`);
          againBtn = el("button", "app-btn", "Attach again") as HTMLButtonElement;
          againBtn.type = "button";
          const btn = againBtn;
          btn.addEventListener("click", () => {
            btn.disabled = true;
            status.textContent = "Saving the evidence…";
            void save().then((still) => {
              btn.disabled = false;
              status.textContent = still.length === 0 ? "✓ The evidence is saved with this version." : `Still not saved: ${still.join("; ")}`;
              status.classList.toggle("app-docs-addstatus-warn", still.length > 0);
              if (still.length === 0) btn.remove();
            });
          });
        }
      }
      const card = behalfCard(row.name, opts.actorName, behalf.step, reason.value, saved);
      // offered with the step's own panel — never sent by itself
      offered.push({
        heading: approvedFor.length === 1 ? "Tell the person it was approved for" : "Tell the people it was approved for",
        context: { recipients: approvedFor.map((p) => ({ name: p.name, email: p.email })), subject: card.subject, message: card.text, link: behalf.link },
        noTellWords: "They were not told it was approved on their behalf.",
      });
    }
    const warnState = () => {
      const closeBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
      if (closeBtn !== null) closeBtn.textContent = "Close";
      goBtn.style.display = "none";
      running = false;
    };

    // CA1 (Ben's trial, 2026-08-08): on a moderated library a check-in
    // lands PENDING — readers keep seeing the old content behind the
    // new status until someone with Approve Items publishes it. A
    // lifecycle transition into a READER-FACING stage means the whole
    // readership, so the command publishes as part of the act: the SP
    // UI's own road (VULI _ModerationStatus = 0). Draft-bound
    // transitions (submit for review/approval) must NOT publish — a
    // published draft would undo the moderation wall mid-circulation.
    let pub: PublishResult | null = null;
    if (readerFacing) {
      status.textContent = "Publishing (content approval)…";
      // the step's comment rides onto the published version
      pub = await publishForReaders({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment });
      // SharePoint's reason is KEPT and shown, with a way to try again
      // (issue 3, 2026-12-21: the reason was thrown away and the step
      // could not be retried)
      if (pub.words !== "") warnings.push(pub.words);
    }

    if (releasing && gr !== undefined) {
      status.textContent = "Releasing editor access…";
      try {
        const { releaseGrants } = await import("./accessRequests");
        const warn = await releaseGrants(row.uniqueId, gr.emails);
        if (warn !== "") warnings.push(warn);
      } catch (e) {
        warnings.push(
          `Editor membership was not released: ${spErrorText(
            e instanceof Error ? e.message : String(e)
          ).slice(0, 200)} — Access diagnostics will flag it.`
        );
      }
    }

    if (command.key === "approve" && command.to === "approved") {
      try {
        const { releaseReviewerSeats } = await import("./reviewerSeats");
        const warn = await releaseReviewerSeats(row.uniqueId);
        if (warn !== "") warnings.push(warn);
      } catch {
        /* Access diagnostics flags a seat with no grant behind it */
      }
    }

    if (warnings.length > 0) {
      status.textContent = `${command.key === "approve" ? "Approved" : "Done"}. ${warnings.join(" ")}`;
      status.classList.add("app-docs-addstatus-warn");
      if (againBtn !== null) status.insertAdjacentElement("afterend", againBtn);
      if (pub !== null && pub.words !== "") status.insertAdjacentElement("afterend", publishAgainBlock({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment }, pub.reason, opts.onDone));
      warnState();
      attachOffered();
      opts.onDone();
      return; // leave the dialog open so the warning is read
    }

    opts.onDone();
    // the notify panel keeps the dialog open when there is someone to
    // tell — otherwise close as always. Submit-for-review with nobody to
    // tell stays open to SAY so (C5, feedback round 1: "no clear
    // confirmation that it had gone somewhere").
    if (!showNotifyPanel()) {
      if (command.key === "submitReview") {
        const closeBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
        if (closeBtn !== null) closeBtn.textContent = "Close";
        goBtn.style.display = "none";
        running = false;
        status.textContent =
          seatWords(seats) !== ""
            ? `✓ Sent for review — the status has moved. ${seatWords(seats)}`
            : [...(opts.reviewersPicker?.existing ?? []), ...added].length > 0
              ? "✓ Sent for review — the status has moved. You are the only reviewer named, so there is nobody else to tell."
              : "✓ Sent for review — the status has moved. No reviewer is named on this document, so nobody was messaged: add reviewers, or tell them yourself.";
        return;
      }
      // (an approval on behalf has its own panel above; this stays for
      // one with nobody left to tell)
      if (approvedFor.length > 0) {
        const closeBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
        if (closeBtn !== null) closeBtn.textContent = "Close";
        goBtn.style.display = "none";
        running = false;
        status.textContent = `✓ ${command.label} — status is now “${opts.targetTerm.label}”.`;
        return;
      }
      dlg.close();
    }
  };
}

// ---- Cancel revision ---------------------------------------------------
// Abandoning a revision AFTER circulation began: minor drafts are
// checked in and cannot be un-published by a discard, so the last
// version READERS WERE GIVEN is restored instead — content and status
// together, with the abandoned drafts left in history where an audit
// can read them (Ben, 2026-08-04). Which one that is, is
// cancelRevisionModel.ts: until 2026-12-31 it was the highest X.0,
// approved or not.

export interface CancelRevisionOpts {
  site: string;
  listId: string;
  row: DocRow;
  asked: OfferedDoc;
  host: HTMLElement;
  /** 5G3: grants die with the cycle they were granted for. The restore
   *  itself reverts the Revision editors column (the approved major
   *  predates the grant); memberships/ledger release afterwards. */
  grantRelease?: { emails: string[] };
  onDone: () => void;
}

export function openCancelRevision(opts: CancelRevisionOpts): void {
  const { site, row, asked } = opts;
  let running = false;

  const dlg = openDialog({
    host: opts.host,
    title: `Cancel revision — ${row.name}`,
    buttons: [
      { label: "Keep revising", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
      { label: "Cancel revision", kind: "danger", onClick: () => void run() },
    ],
  });
  const goBtn = dlg.root.querySelector(".ltk-btn-danger") as HTMLButtonElement;
  const keepBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement;
  goBtn.disabled = true;
  const what = el("div", "app-field-hint", "Finding the last version readers were given…");
  const status = el("div", "app-docs-addstatus");
  dlg.body.append(what, status);

  /** Nothing left to cancel, or to keep revising. */
  const over = () => {
    keepBtn.textContent = "Close";
    goBtn.style.display = "none";
    running = false;
  };
  const stop = (words: string, last = true) => {
    status.textContent = words;
    status.classList.add("app-docs-addstatus-warn");
    running = false;
    goBtn.disabled = false;
    if (last) {
      over();
      asked.refresh();
    }
  };

  /** The versions as SharePoint has them, and what a cancel does. */
  const plan = async (held: boolean): Promise<{ plan: CancelPlan; why: string }> => {
    const none = { kind: "none" } as const;
    const [approval, read] = await Promise.all([contentApproval(site, opts.listId), versionStates(site, opts.listId, row.id, asked.statusInternal)]);
    if (approval.on === null) return { plan: none, why: approval.why };
    if (read.error !== "") return { plan: none, why: read.error };
    const versions: VersionState[] = read.versions.map((v) => ({ label: v.label, current: v.current, modStatus: v.modStatus, stage: v.term === null ? null : asked.stageOfTerm(v.term.id, v.term.label) }));
    // the present version's status is known from the document itself,
    // unless what is read is the person's own check-out
    const now = versions.find((v) => v.current);
    if (!held && now !== undefined && now.stage === null) {
      const { live, why } = await readLive(asked);
      if (live === null) return { plan: none, why };
      now.stage = live.stage;
    }
    return { plan: cancelPlan(versions, approval.on, held), why: "" };
  };
  let shown: CancelPlan | null = null;
  const look = async () => {
    const p = await plan(asked.offered.held);
    if (!dlg.root.isConnected) return;
    if (p.why !== "") {
      what.textContent = "The document's versions could not be read, so nothing can be brought back yet. Close this and try again in a moment.";
      return;
    }
    shown = p.plan;
    what.textContent = planWords(p.plan, asked.offered.held);
    goBtn.disabled = p.plan.kind === "none" || (p.plan.kind === "nothing" && !asked.offered.held);
  };
  void look().catch(() => {
    what.textContent = "The document's versions could not be read. Close this and try again in a moment.";
  });

  const bracket = newBracket(site, row.serverUrl);
  const failIn = async (step: string, why: string, inBracket = true, late?: Timed["late"] | "notLanded" | "unsure") => {
    status.textContent = "Putting it back as it was…";
    stop(await refused(bracket, step, why, inBracket, late), bracket.unsure);
  };

  const run = async () => {
    if (running || shown === null || goBtn.disabled) return;
    const said = shown;
    running = true;
    goBtn.disabled = true;
    status.classList.remove("app-docs-addstatus-warn");

    status.textContent = "Looking at the document as it is now…";
    const still = await stillAsOffered(asked);
    if (!still.ok) return stop(still.words, still.words !== NOT_READ_WORDS);
    const live = still.live;
    if (live.holder !== "" && live.held !== true) {
      return stop(`${live.holder} holds this document checked out. The revision can be cancelled once it is checked in or discarded.`);
    }
    // taken since this was opened: what they are doing in it is not said
    // above, and would be lost
    if (live.held === true && !asked.offered.held) return stop("You have checked this document out since you opened this. Check it in or discard the check-out first, then open this again.");
    if (live.held === true) {
      status.textContent = "Discarding your check-out…";
      const undo = await timed(undoCheckOut(site, row.serverUrl), "Discard");
      if (!undo.ok && !/not checked out/i.test(spErrorText(undo.status))) {
        const now = undo.late === true ? (await readLive(asked)).live : null;
        if (now === null || now.held !== false) return stop(undo.late === true ? "SharePoint did not answer in time. Your check-out may still be there: open the document again and look." : `Your check-out could not be discarded: ${spErrorText(undo.status).slice(0, 300)}`, undo.late === true);
      }
    }

    // read again: only now is what the person held out of the way
    status.textContent = "Finding the last version readers were given…";
    const p = await plan(false);
    const undone = live.held === true ? " Your check-out was discarded." : "";
    if (p.why !== "") return stop(`The document's versions could not be read, so nothing was brought back.${undone} Close this and try again.`);
    if (p.plan.kind === "none") return stop(`${planWords(p.plan, false)}${undone}`);
    if (p.plan.kind === "restore" && (said.kind !== "restore" || said.label !== p.plan.label)) return stop(`This document has changed since you opened this, so nothing was brought back.${undone} Close this and open it again.`);

    let pub: PublishResult = { words: "", reason: "" };
    const target = p.plan.label;
    const comment = `Revision cancelled — restored v${target}`;
    if (p.plan.kind === "restore") {
      // SharePoint restores a version only on a CHECKED-OUT file (residual
      // issue 2, 2026-10-20: "You must first check out this document") —
      // the bracket every other write uses: check out → restore → check in
      // as a major → publish where content approval is on
      status.textContent = "Checking out…";
      const out = await takeCheckOut(bracket, { ask: asked, held: false, idle: () => !running && dlg.root.isConnected, say: (w) => (status.textContent = w), refresh: asked.refresh });
      if (!out.ok) return failIn("Could not check out for the restore", out.why, false, out.late);
      status.textContent = `Restoring version ${target}…`;
      const restored = await timed(restoreFileVersion(site, row.serverUrl, target), "The restore");
      if (!restored.ok) return failIn("The restore was refused", restored.status, true, restored.late);
      status.textContent = "Checking in…";
      // the restore brought the old number back with the old content:
      // the version it becomes is a new one, and is stamped as such
      const cin = await checkInStamped({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment, words: "", major: true });
      if (!cin.ok) return failIn("The check-in was refused", cin.status, true, cin.late);
      bracket.took = false;
      status.textContent = "Publishing (content approval)…";
      pub = await publishForReaders({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment });
    }

    // the cycle is over: reviewers let in for it are let out
    try {
      const { releaseReviewerSeats } = await import("./reviewerSeats");
      await releaseReviewerSeats(row.uniqueId);
    } catch {
      /* Access diagnostics flags a seat with no grant behind it */
    }
    // the restore reverted the grant COLUMN (the approved major
    // predates it); memberships and ledger entries release here
    let warn = "";
    if (opts.grantRelease !== undefined && opts.grantRelease.emails.length > 0) {
      status.textContent = "Releasing editor access…";
      try {
        const { releaseGrants } = await import("./accessRequests");
        warn = await releaseGrants(row.uniqueId, opts.grantRelease.emails);
      } catch {
        /* the orphaned-editors health check is the net */
      }
    }

    // what is left to know keeps the dialog open: until 2026-12-31 it
    // closed over its own "not published" warning
    if (pub.words !== "" || warn !== "") {
      status.textContent = [`Version ${target} is restored.`, pub.words, warn].filter((x) => x !== "").join(" ");
      status.classList.add("app-docs-addstatus-warn");
      if (pub.words !== "") status.insertAdjacentElement("afterend", publishAgainBlock({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment }, pub.reason, opts.onDone));
      what.style.display = "none";
      over();
      opts.onDone();
      return;
    }
    dlg.close();
    opts.onDone();
  };
}

// ---- Mark reviewed (Phase 5C) ------------------------------------------
// The review-due queue's own command: a periodic review WITHOUT content
// change. Stamps the next review date (the forms engine takes dates in
// the site's regional format only — cookbook rule) and checks in with
// the comment an auditor expects to find.

/** The date model's bundle (Ben, 2026-08-10): the mapped internals
 *  this library carries ("" = unmapped/uncarried, skipped) and the
 *  cadence months resolved from the row's importance via the settings
 *  mapping — null falls back to the 12-month default. */
export interface DateStamps {
  effectiveInternal: string;
  reviewInternal: string;
  cadenceInternal: string;
  cadenceMonths: number | null;
}

export interface MarkReviewedOpts {
  site: string;
  listId: string;
  row: DocRow;
  asked: OfferedDoc;
  /** The next-review-date column's internal name. */
  reviewInternal: string;
  /** The full date bundle — effective refreshes at review too. */
  dates?: DateStamps;
  host: HTMLElement;
  onDone: () => void;
}

export function openMarkReviewed(opts: MarkReviewedOpts): void {
  const { site, row } = opts;
  let running = false;

  const dlg = openDialog({
    host: opts.host,
    title: `Mark reviewed — ${row.name}`,
    buttons: [
      { label: "Cancel", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
      { label: "Mark reviewed", kind: "primary", onClick: () => void run() },
    ],
  });
  const goBtn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;

  // the date model (Ben, 2026-08-10): nothing typed by hand — a review
  // re-affirms the document, so effective refreshes to TODAY and the
  // next review is always effective + cadence
  const months = opts.dates?.cadenceMonths ?? DEFAULT_CADENCE_MONTHS;
  const effectiveYmd = todayYmd();
  const reviewYmd = addMonthsYmd(effectiveYmd, months);
  dlg.body.appendChild(
    el(
      "div",
      "app-field-hint",
      "Records a periodic review with no content change. The effective date becomes " +
        "today and the next review follows the cadence — nothing to type."
    )
  );
  dlg.body.appendChild(
    el(
      "div",
      "app-docs-datestamp",
      `Effective ${formatDayMonthYear(effectiveYmd)} · next review ` +
        `${formatDayMonthYear(reviewYmd)} (${months} months)`
    )
  );
  const note = el("textarea", "app-input app-docs-cicomment") as HTMLTextAreaElement;
  note.rows = 2;
  note.placeholder = "Comment (optional)";
  dlg.body.append(el("div", "app-field-label", "Comment"), note);
  const status = el("div", "app-docs-addstatus");
  dlg.body.appendChild(status);

  const sync = () => {
    goBtn.disabled = running;
  };
  sync();

  const bracket = newBracket(site, row.serverUrl);
  /** Nothing more can be done from this dialog. */
  const over = () => {
    const closeBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
    if (closeBtn !== null) closeBtn.textContent = "Close";
    goBtn.style.display = "none";
    running = false;
  };
  const failIn = async (what: string, why: string, inBracket = true, late?: Timed["late"] | "notLanded" | "unsure") => {
    status.textContent = "Putting it back as it was…";
    status.textContent = await refused(bracket, what, why, inBracket, late);
    status.classList.add("app-docs-addstatus-warn");
    running = false;
    sync();
    if (bracket.unsure) {
      over();
      opts.asked.refresh();
    }
  };

  const run = async () => {
    if (running) return;
    running = true;
    sync();
    status.classList.remove("app-docs-addstatus-warn");

    status.textContent = "Looking at the document as it is now…";
    const still = await stillAsOffered(opts.asked);
    if (!still.ok) {
      status.textContent = still.words;
      status.classList.add("app-docs-addstatus-warn");
      running = false;
      sync();
      if (still.words !== NOT_READ_WORDS) over();
      return;
    }

    status.textContent = "Reading the site's date format…";
    const regional = await timed(fetchRegionalSettings(site), "The regional settings read");
    if (!regional.ok) return failIn("The site's date format could not be read", regional.status, false);
    const localeId = Number(((regional.data ?? {}) as { LocaleId?: unknown }).LocaleId ?? 0) || 1033;

    status.textContent = "Taking the check-out…";
    const out = await takeCheckOut(bracket, { ask: opts.asked, held: still.live.held, idle: () => !running && dlg.root.isConnected, say: (w) => (status.textContent = w), refresh: opts.asked.refresh });
    if (!out.ok) return failIn("Could not check out", out.why, false, out.late);

    status.textContent = "Setting the review dates…";
    const stamps: { FieldName: string; FieldValue: string }[] = [
      { FieldName: opts.reviewInternal, FieldValue: formatDateForLocale(reviewYmd, localeId) },
    ];
    if ((opts.dates?.effectiveInternal ?? "") !== "") {
      stamps.push({
        FieldName: opts.dates!.effectiveInternal,
        FieldValue: formatDateForLocale(effectiveYmd, localeId),
      });
    }
    if ((opts.dates?.cadenceInternal ?? "") !== "") {
      stamps.push({ FieldName: opts.dates!.cadenceInternal, FieldValue: String(months) });
    }
    const res = await timed(
      validateUpdateListItem(site, opts.listId, row.id, stamps, false),
      "The date write"
    );
    const errs = validateItemErrors(res.data);
    if (!res.ok || errs.length > 0) {
      return failIn(
        "The date write was refused",
        errs.map((e) => `${e.field}: ${e.message}`).join("; ") || res.status,
        true,
        res.late
      );
    }

    status.textContent = "Checking in…";
    const extra = note.value.trim();
    const comment = extra !== "" ? `Periodic review — no changes — ${extra}` : "Periodic review — no changes";
    const publishes = READER_FACING_STAGES.has(still.live.stage);
    const cin = await checkInStamped({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment, words: extra, major: false, publishes });
    if (!cin.ok && (cin.late !== undefined || !/not checked out/i.test(spErrorText(cin.status)))) {
      return failIn("Check-in was refused", cin.status, true, cin.late);
    }
    bracket.took = false;

    // CA1: Mark reviewed only exists on an APPROVED document, so its
    // check-in must publish on a moderated library — otherwise
    // the review stamp sits PENDING behind an approval wall nobody
    // meant to raise (same rule as the quick property edit).
    if (publishes) {
      status.textContent = "Publishing (content approval)…";
      const pub = await publishForReaders({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment });
      if (pub.words !== "") {
        // the review LANDED — pending is a warning, kept readable
        status.textContent = `Reviewed. ${pub.words}`;
        status.classList.add("app-docs-addstatus-warn");
        status.insertAdjacentElement("afterend", publishAgainBlock({ site, listId: opts.listId, itemId: row.id, serverUrl: row.serverUrl, comment }, pub.reason, opts.onDone));
        over();
        opts.onDone();
        return;
      }
    }

    dlg.close();
    opts.onDone();
  };
}

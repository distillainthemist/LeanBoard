// Issues — the Administration tab (issues plan I2, 2026-08-12).
// Superadmin-gated by the settings screen (the tab only exists for
// superadmins); everything here is Dataverse, no connectors.
//
// The triage rules this encodes (docs/leanboard-issues-plan.md):
//  - status changes write themselves into the thread, so the reporter
//    timeline is complete without admin effort;
//  - DECLINE PROMPTS for a reporter-facing message (Ben, 2026-08-12) —
//    prefilled courteously, edited before sending, never silent;
//  - MERGE closes the child as status=merged pointing at its parent,
//    the child's reporter joins the parent's watch audience, and the
//    child's thread says where the conversation continues.

import { todayIso } from "../../../shared/schema/id";
import { el, clear } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";
import { settingsSection } from "../settingsSection";
import { openDialog } from "../../../shared/ui/dialog";
import { currentViewer } from "../runtime";
import { Ben_ltkissuesService } from "../generated/services/Ben_ltkissuesService";
import { Ben_ltkissuefilesService } from "../generated/services/Ben_ltkissuefilesService";
import { Ben_ltkissuemessagesService } from "../generated/services/Ben_ltkissuemessagesService";
import { Ben_ltkissuewatchsService } from "../generated/services/Ben_ltkissuewatchsService";
import type { Ben_ltkissues } from "../generated/models/Ben_ltkissuesModel";
import { AudienceMember, audienceLine, issueAudience, sendLabel } from "./audience";
import { queueOrder } from "./queueOrder";
import { ANSWER_STATUSES, PICKABLE_STATUSES, STATUS_FILTERS, STATUS_WORDS, isOpenStatus, openFilter } from "./status";

const AREA_WORDS: Record<string, string> = {
  boards: "Boards",
  cards: "Cards",
  priorities: "Priorities",
  improvement: "Improvement",
  documents: "Documents",
  settings: "Settings",
  other: "Other",
};

/** Chunked base64 — String.fromCharCode over a whole screenshot would
 *  blow the argument limit. */
function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
  }
  return btoa(bin);
}

/** Full-size viewer: a fixed overlay, closed by any click — data: urls
 *  cannot ride window.open. */
function openLightbox(url: string, alt: string): void {
  const box = el("div", "app-issad-lightbox");
  const img = el("img", "") as HTMLImageElement;
  img.src = url;
  img.alt = alt;
  box.appendChild(img);
  box.addEventListener("click", () => box.remove());
  document.body.appendChild(box);
}

const ago = (iso: string | undefined): string => {
  const t = Date.parse(iso ?? "");
  if (Number.isNaN(t)) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  if (days < 60) return `${days} days`;
  return `${Math.round(days / 30)} months`;
};

type Issue = Ben_ltkissues;

export async function renderIssuesAdmin(body: HTMLElement): Promise<void> {
  const me = currentViewer();
  const myEmail = (me?.email ?? "").toLowerCase();
  const myName = me?.name ?? "";
  const note = (text: string) => el("div", "app-settings-note", text);
  const say = (e: unknown) => String(e instanceof Error ? e.message : e).slice(0, 200);

  body.appendChild(settingsSection("Issues"));
  body.appendChild(
    note(
      "Reports and ideas from the ⚐ Report button. Status changes write themselves into " +
        "the reporter's thread; declining, deferring and closing as not a software issue ask you for a message first."
    )
  );

  // ---- filters ----------------------------------------------------------
  const filters = el("div", "app-issad-filters");
  const statusSel = el("select", "app-input") as HTMLSelectElement;
  for (const [v, l] of STATUS_FILTERS) {
    const o = el("option", "", l) as HTMLOptionElement;
    o.value = v;
    statusSel.appendChild(o);
  }
  const kindSel = el("select", "app-input") as HTMLSelectElement;
  for (const [v, l] of [["all", "Bugs & ideas"], ["bug", "Bugs"], ["idea", "Ideas"]]) {
    const o = el("option", "", l) as HTMLOptionElement;
    o.value = v;
    kindSel.appendChild(o);
  }
  const areaSel = el("select", "app-input") as HTMLSelectElement;
  {
    const all = el("option", "", "All areas") as HTMLOptionElement;
    all.value = "all";
    areaSel.appendChild(all);
    for (const [v, l] of Object.entries(AREA_WORDS)) {
      const o = el("option", "", l) as HTMLOptionElement;
      o.value = v;
      areaSel.appendChild(o);
    }
  }
  // issues raised from a UAT run (uat-proposal decision 3): the run and
  // case ride the issue's context; this filter reads them back
  const uatSel = el("select", "app-input") as HTMLSelectElement;
  {
    const all = el("option", "", "Any origin") as HTMLOptionElement;
    all.value = "all";
    uatSel.appendChild(all);
    void import("../uat/store").then(({ listRuns }) => listRuns()).then((runs) => {
      for (const r of runs) {
        const o = el("option", "", `UAT: ${r.name}`) as HTMLOptionElement;
        o.value = r.rowId;
        uatSel.appendChild(o);
      }
    }).catch(() => undefined);
    uatSel.addEventListener("change", () => void paint());
  }
  // a refresh re-reads the list (Ben, 2026-10-12: a resolved issue
  // stayed in the Open list until the tab was left and re-entered)
  const refreshBtn = el("button", "app-btn", "↻ Refresh") as HTMLButtonElement;
  refreshBtn.type = "button";
  refreshBtn.title = "Re-read the issues";
  refreshBtn.addEventListener("click", () => void paint());
  filters.append(statusSel, kindSel, areaSel, uatSel, refreshBtn);
  body.appendChild(filters);

  // ---- selection → export to PDF (2026-10-06) ----------------------------
  // Tick reports, export one PDF with a section per issue — the hand-off
  // for fixing a deployment the fixer cannot open. Selection survives a
  // filter change; "Select all shown" takes the current list.
  const selected = new Map<string, Issue>();
  let shown: Issue[] = [];
  /** The rows the admin has opened — a repaint re-opens them (issue 34,
   *  2026-10-18 round: a status change closed the item and jumped the
   *  page to the top). */
  const openIds = new Set<string>();
  /** Does a status still belong in the list under its filter? */
  const inFilter = (status: string): boolean =>
    statusSel.value === "all" || (statusSel.value === "open" ? isOpenStatus(status) : statusSel.value === status);
  /** The scroll positions above the list, restored after a rebuild. */
  const scrollMarks = (): (() => void) => {
    const marks: { node: Element; top: number }[] = [];
    for (let n: Element | null = listHost; n; n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight && n.scrollTop > 0) marks.push({ node: n, top: n.scrollTop });
    }
    const win = window.scrollY;
    return () => {
      for (const m of marks) m.node.scrollTop = m.top;
      window.scrollTo(0, win);
    };
  };
  const selBar = el("div", "app-issad-selbar");
  const selCount = el("span", "app-issad-selcount", "");
  const selAll = el("button", "app-link", "Select all shown") as HTMLButtonElement;
  selAll.type = "button";
  const selClear = el("button", "app-link", "Clear") as HTMLButtonElement;
  selClear.type = "button";
  const exportBtn = el("button", "app-btn app-btn-primary", "Export to PDF") as HTMLButtonElement;
  exportBtn.type = "button";
  exportBtn.title = "One PDF: a section per ticked issue with its details, thread and screenshots";
  const exportStatus = el("span", "app-docs-addstatus app-issad-selstatus", "");
  // the answers round trip (2026-11-26, R3): the ticked issues out as a
  // CSV in the import's layout, and a filled-in file back in
  const csvBtn = el("button", "app-btn", "Export to CSV") as HTMLButtonElement;
  csvBtn.type = "button";
  csvBtn.title = "The ticked issues as a CSV with blank answer columns — fill it in, then Import answers";
  const importBtn = el("button", "app-btn", "Import answers…") as HTMLButtonElement;
  importBtn.type = "button";
  importBtn.title = "Read a CSV of answers into a preview: statuses, messages to reporters and duplicates, applied together";
  selBar.append(selCount, selAll, selClear, el("span", "app-bar-gap"), exportStatus, importBtn, csvBtn, exportBtn);
  body.appendChild(selBar);
  const paintSel = () => {
    const n = selected.size;
    selCount.textContent = n === 0 ? "Tick issues to export them together" : `${n} selected`;
    selClear.style.display = n === 0 ? "none" : "";
    exportBtn.disabled = n === 0;
    csvBtn.disabled = n === 0;
    listHost.querySelectorAll<HTMLInputElement>(".app-issad-check").forEach((cb) => {
      cb.checked = selected.has(cb.dataset.id ?? "");
    });
  };
  selAll.addEventListener("click", () => {
    for (const i of shown) selected.set(i.ben_ltkissueid, i);
    paintSel();
  });
  selClear.addEventListener("click", () => {
    selected.clear();
    paintSel();
  });
  /** The ticked issues in the queue's order where shown, the rest after. */
  const tickedInOrder = (): Issue[] => {
    const order = new Map(shown.map((i, n) => [i.ben_ltkissueid, n]));
    return [...selected.values()].sort((a, b) => (order.get(a.ben_ltkissueid) ?? 1e9) - (order.get(b.ben_ltkissueid) ?? 1e9));
  };
  csvBtn.addEventListener("click", () => {
    if (selected.size === 0) return;
    exportStatus.classList.remove("app-docs-addstatus-warn");
    void import("./answersCsv")
      .then(({ exportCsv }) => {
        const list = tickedInOrder();
        const text = exportCsv(
          list.map((i) => ({
            id: i.ben_ltkissueid,
            title: i.ben_name ?? "",
            kind: i.ben_kind === "idea" ? "Idea" : "Bug",
            area: AREA_WORDS[i.ben_area ?? ""] ?? i.ben_area ?? "",
            reporter: i.ben_reportername ?? "",
            raised: i.createdon ?? "",
            status: i.ben_status ?? "new",
          }))
        );
        // the byte-order mark is what makes a spreadsheet read UTF-8
        const blob = new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `leanboard-issues-${todayIso()}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        exportStatus.textContent = `Exported ${list.length} issue${list.length === 1 ? "" : "s"} to CSV.`;
      })
      .catch((e) => {
        exportStatus.textContent = `Export failed: ${say(e)}`;
        exportStatus.classList.add("app-docs-addstatus-warn");
      });
  });
  importBtn.addEventListener("click", () => {
    void import("./importAnswers").then(({ openImportAnswers }) =>
      openImportAnswers({
        host: body,
        writeMessage,
        mergeInto,
        audience: async (issue) => audienceOf(issue, await mergedInto(issue.ben_ltkissueid), await watchersOf(issue.ben_ltkissueid)).map((m) => ({ email: m.email, name: m.name })),
        sendCard: async (card, kind) => {
          const { sendNotifyTeams, sendNotifyEmail } = await import("../docs/notify");
          const { appLinkUrl } = await import("../links");
          const to = [{ email: card.email, name: card.name }];
          return (kind === "teams" ? await sendNotifyTeams(to, card.subject, card.text, appLinkUrl()) : await sendNotifyEmail(to, card.subject, card.text, appLinkUrl())).error;
        },
        refresh: () => void paint(),
      })
    );
  });
  exportBtn.addEventListener("click", () => {
    if (selected.size === 0) return;
    exportBtn.disabled = true;
    exportStatus.classList.remove("app-docs-addstatus-warn");
    const list = tickedInOrder();
    void import("./exportPdf")
      .then(({ exportIssuesPdf }) => exportIssuesPdf(list, (t) => (exportStatus.textContent = t)))
      .catch((e) => {
        exportStatus.textContent = `Export failed: ${say(e)}`;
        exportStatus.classList.add("app-docs-addstatus-warn");
      })
      .finally(() => (exportBtn.disabled = selected.size === 0));
  });

  const listHost = el("div", "app-issad-list");
  body.appendChild(listHost);

  // ---- data helpers ------------------------------------------------------
  const authorLine = () => ({ ben_authoremail: myEmail, ben_authorname: myName });

  const writeMessage = async (
    issueId: string,
    bodyText: string,
    audience: "reporter" | "internal"
  ) => {
    const r = await Ben_ltkissuemessagesService.create({
      ben_name: bodyText.slice(0, 290),
      ben_body: bodyText,
      ben_audience: audience,
      ...authorLine(),
      "ben_Issue@odata.bind": `/ben_ltkissues(${issueId})`,
    } as Parameters<typeof Ben_ltkissuemessagesService.create>[0]);
    if (r.success === false) throw new Error(r.error?.message ?? "the message was refused");
  };

  /** Deliver a reporter-facing message — the thread row stays the
   *  record, this is how the reporter hears of it. On Teams (Ben,
   *  2026-08-12: the same road as document notifications) or by email,
   *  as the person sending chooses (issue review 2026-12-17, issue 17:
   *  it is never sent by itself). Dynamic import ONLY: the notify module
   *  statically imports the docs-gated connectors. Returns "" or the
   *  honest reason it did not send. */
  const deliver = async (issue: Issue, audience: AudienceMember[], text: string, kind: "teams" | "email"): Promise<string> => {
    // ONE MESSAGE PER PERSON (issue 38, Ben 2026-10-19): each quotes that
    // person's own report (or the one they follow) — never a group chat
    // that would put every reporter in one room
    try {
      const { sendNotifyTeams, sendNotifyEmail } = await import("../docs/notify");
      const { appLinkUrl } = await import("../links");
      const failed: string[] = [];
      for (const m of audience) {
        const subject = `About your report: ${issue.ben_name ?? ""}`;
        const r =
          kind === "teams"
            ? // the person's own description rides along, so the card
              // reads on its own without opening LeanBoard (Ben, 2026-10-12)
              await sendNotifyTeams([{ email: m.email, name: m.name }], subject, text, appLinkUrl(), m.quote)
            : await sendNotifyEmail([{ email: m.email, name: m.name }], subject, m.quote ? `${text}\n\n${m.quote.label}: ${m.quote.text}` : text, appLinkUrl());
        if (r.error !== "") failed.push(`${m.name}: ${r.error}`);
      }
      return failed.length === 0 ? "" : `${failed.length} of ${audience.length} did not go — ${failed.join("; ")}`;
    } catch (e) {
      return say(e);
    }
  };
  /** After a reporter-facing message is on the thread: the three
   *  answers (tell.ts), placed after `after`. `done` runs once one of
   *  them has been taken. With nobody but the sender on the report there
   *  is nothing to ask. */
  const askToTell = async (issue: Issue, audience: AudienceMember[], text: string, after: HTMLElement, done: (told: boolean) => void): Promise<boolean> => {
    if (audience.length === 0) return false;
    const { tellChoice } = await import("../tell");
    const row = tellChoice({
      count: audience.length,
      send: (kind) => deliver(issue, audience, text, kind),
      onDone: (told) => {
        row.remove();
        done(told);
      },
    });
    after.insertAdjacentElement("afterend", row);
    return true;
  };

  /** Everyone who hears about an issue: reporter, merged-in reporters,
   *  followers — the sender left out. */
  const audienceOf = (issue: Issue, mergedIn: Issue[], watchers: { ben_email?: string; ben_watchername?: string }[]): AudienceMember[] =>
    issueAudience(
      { name: issue.ben_name ?? "", description: issue.ben_description ?? "", reporterEmail: issue.ben_reporteremail ?? "", reporterName: issue.ben_reportername ?? "" },
      mergedIn.map((c) => ({ name: c.ben_name ?? "", description: c.ben_description ?? "", reporterEmail: c.ben_reporteremail ?? "", reporterName: c.ben_reportername ?? "" })),
      watchers.map((w) => ({ email: w.ben_email ?? "", name: w.ben_watchername ?? "" })),
      myEmail
    );

  /** The issues merged into one (their reporters hear about it too). */
  const mergedInto = async (issueId: string): Promise<Issue[]> => {
    const r = await Ben_ltkissuesService.getAll({
      filter: `_ben_duplicateof_value eq '${issueId}'`,
      select: ["ben_ltkissueid", "ben_name", "ben_reportername", "ben_reporteremail", "ben_description"],
    });
    return r.success === false ? [] : ((r.data ?? []) as Issue[]);
  };

  const watchersOf = async (issueId: string) => {
    const r = await Ben_ltkissuewatchsService.getAll({ filter: `_ben_issue_value eq '${issueId}'` });
    return r.success === false ? [] : (r.data ?? []);
  };

  const ensureWatch = async (issueId: string, email: string, name: string) => {
    if (email === "") return;
    const has = await Ben_ltkissuewatchsService.getAll({
      filter: `_ben_issue_value eq '${issueId}' and ben_email eq '${email}'`,
      top: 1,
    });
    if (has.success !== false && (has.data ?? []).length > 0) return;
    await Ben_ltkissuewatchsService.create({
      ben_name: `+1 — ${email}`,
      ben_email: email,
      ben_watchername: name,
      "ben_Issue@odata.bind": `/ben_ltkissues(${issueId})`,
    } as Parameters<typeof Ben_ltkissuewatchsService.create>[0]);
  };

  // ---- the list ----------------------------------------------------------
  const paint = async () => {
    const restore = scrollMarks();
    // the old rows stay up while the fresh ones are read — an empty
    // list shrinks the page and scrolls it to the top
    if (listHost.childElementCount === 0) listHost.appendChild(el("div", "app-loading-line", "Reading issues…"));
    else listHost.prepend(el("div", "app-loading-line app-issad-reloading", "Refreshing…"));
    const parts: string[] = [];
    if (statusSel.value === "open") {
      parts.push(openFilter());
    } else if (statusSel.value !== "all") {
      parts.push(`ben_status eq '${statusSel.value}'`);
    }
    if (kindSel.value !== "all") parts.push(`ben_kind eq '${kindSel.value}'`);
    if (areaSel.value !== "all") parts.push(`ben_area eq '${areaSel.value}'`);
    if (uatSel.value !== "all") parts.push(`contains(ben_context,'"uatRun":"${uatSel.value}"')`);
    const res = await Ben_ltkissuesService.getAll({
      ...(parts.length > 0 ? { filter: parts.join(" and ") } : {}),
      top: 200,
    });
    clear(listHost);
    if (res.success === false) {
      listHost.appendChild(note(`Issues could not be read: ${res.error?.message ?? ""}`));
      return;
    }
    // priority rank first (unranked last), then NEWEST first
    // (queueOrder.ts — it was oldest first until 2026-11-18)
    const uatRun = uatSel.value;
    const fromRun = (i: Issue): boolean => {
      if (uatRun === "all") return true;
      try {
        return (JSON.parse(i.ben_context ?? "{}") as Record<string, string>).uatRun === uatRun;
      } catch {
        return false;
      }
    };
    const rows = queueOrder([...(res.data ?? [])].filter(fromRun));
    shown = rows;
    if (rows.length === 0) {
      listHost.appendChild(note("Nothing here — adjust the filters, or enjoy the silence."));
      paintSel();
      return;
    }
    for (const issue of rows) listHost.appendChild(issueRow(issue));
    paintSel();
    restore();
  };
  statusSel.addEventListener("change", () => void paint());
  kindSel.addEventListener("change", () => void paint());
  areaSel.addEventListener("change", () => void paint());

  // ---- one row + its expanding detail -------------------------------------
  const issueRow = (issue: Issue): HTMLElement => {
    const wrap = el("div", "app-issad-item");
    const head = el("div", "app-issad-head");
    const check = el("input", "app-issad-check") as HTMLInputElement;
    check.type = "checkbox";
    check.dataset.id = issue.ben_ltkissueid;
    check.title = "Tick to include in an export";
    check.checked = selected.has(issue.ben_ltkissueid);
    check.addEventListener("change", () => {
      if (check.checked) selected.set(issue.ben_ltkissueid, issue);
      else selected.delete(issue.ben_ltkissueid);
      paintSel();
    });
    const row = el("button", "app-issad-row") as HTMLButtonElement;
    const pill = el(
      "span",
      `app-issad-pill app-issad-pill-${issue.ben_kind === "idea" ? "idea" : "bug"}`,
      issue.ben_kind === "idea" ? "Idea" : "Bug"
    );
    const text = el("div", "app-issad-text");
    text.append(
      el("div", "app-issad-title", issue.ben_name ?? ""),
      el(
        "div",
        "app-issad-meta",
        [
          AREA_WORDS[issue.ben_area ?? ""] ?? issue.ben_area ?? "",
          issue.ben_reportername || issue.ben_reporteremail || "",
          ago(issue.createdon),
        ]
          .filter((s) => s !== "")
          .join(" · ")
      )
    );
    const right = el("div", "app-issad-right");
    if (issue.ben_priority !== undefined && issue.ben_priority !== null) {
      right.appendChild(el("span", "app-issad-prio", `P${issue.ben_priority}`));
    }
    right.appendChild(
      el(
        "span",
        `app-issad-status app-issad-status-${issue.ben_status ?? "new"}`,
        STATUS_WORDS[issue.ben_status ?? ""] ?? issue.ben_status ?? ""
      )
    );
    row.append(pill, text, right);
    head.append(check, row);
    wrap.appendChild(head);

    let detail: HTMLElement | null = null;
    const open = () => {
      detail = el("div", "app-issad-detail");
      wrap.appendChild(detail);
      openIds.add(issue.ben_ltkissueid);
      void paintDetail(detail, issue);
    };
    row.addEventListener("click", () => {
      if (detail !== null) {
        detail.remove();
        detail = null;
        openIds.delete(issue.ben_ltkissueid);
        return;
      }
      open();
    });
    if (openIds.has(issue.ben_ltkissueid)) open();
    return wrap;
  };

  /** A status change lands IN PLACE: the row's chip, the thread, and a
   *  dimmed row with a hint when the status left the list's filter —
   *  the list re-sorts and drops rows only on ↻ Refresh or a filter
   *  change (Ben, 2026-10-18). */
  const statusLanded = (wrap: HTMLElement, issue: Issue, to: string) => {
    issue.ben_status = to;
    const chip = wrap.querySelector<HTMLElement>(".app-issad-status");
    if (chip) {
      chip.className = `app-issad-status app-issad-status-${to}`;
      chip.textContent = STATUS_WORDS[to] ?? to;
    }
    const gone = !inFilter(to);
    wrap.classList.toggle("app-issad-item-left", gone);
    wrap.querySelector(".app-issad-lefthint")?.remove();
    if (gone) wrap.querySelector(".app-issad-head")?.appendChild(el("div", "app-issad-lefthint", `${STATUS_WORDS[to] ?? to} — leaves this list on ↻ Refresh`));
  };

  const paintDetail = async (host: HTMLElement, issue: Issue) => {
    const id = issue.ben_ltkissueid;
    host.appendChild(el("div", "app-loading-line", "Reading the details…"));
    const [files, messages, watches, children] = await Promise.all([
      Ben_ltkissuefilesService.getAll({ filter: `_ben_issue_value eq '${id}'` }),
      Ben_ltkissuemessagesService.getAll({ filter: `_ben_issue_value eq '${id}'` }),
      watchersOf(id),
      mergedInto(id),
    ]);
    clear(host);

    // description + context
    if ((issue.ben_description ?? "").trim() !== "") {
      host.appendChild(el("div", "app-issad-desc", issue.ben_description ?? ""));
    }
    try {
      const ctx = JSON.parse(issue.ben_context ?? "{}") as Record<string, string>;
      const line = ["version", "route", "viewport", "when"]
        .map((k) => (ctx[k] !== undefined ? `${k}: ${ctx[k]}` : ""))
        .filter((s) => s !== "")
        .join("  ·  ");
      const ua = ctx.userAgent ?? "";
      host.appendChild(el("div", "app-issad-ctx", `${line}${ua !== "" ? `\n${ua}` : ""}`));
    } catch {
      /* unparseable context stays unshown */
    }
    const mergedIn = children;
    if (mergedIn.length > 0) {
      host.appendChild(
        el(
          "div",
          "app-field-hint",
          `Includes ${mergedIn.length} merged report${mergedIn.length > 1 ? "s" : ""}: ` +
            mergedIn.map((c) => c.ben_name ?? "").join(" · ")
        )
      );
    }
    const watchers = watches;
    if (watchers.length > 0) {
      host.appendChild(
        el("div", "app-field-hint", `${watchers.length} following (+1) beyond the reporter`)
      );
    }
    const audience = audienceOf(issue, mergedIn, watchers);

    // attachments — bytes through the SDK's file door, painted as DATA
    // urls (the player's CSP blocks blob: images — Ben, 2026-08-12) with
    // an in-app lightbox for full size (window.open on data: is blocked
    // everywhere)
    const fileRows = files.success !== false ? (files.data ?? []) : [];
    if (fileRows.length > 0) {
      const shots = el("div", "app-issue-shots");
      host.appendChild(shots);
      void (async () => {
        const { getClient } = await import("@microsoft/power-apps/data");
        const { dataSourcesInfo } = await import("../../.power/schemas/appschemas/dataSourcesInfo");
        const client = getClient(dataSourcesInfo);
        for (const f of fileRows) {
          const down = await client.downloadFileFromRecord(
            "ben_ltkissuefiles",
            f.ben_ltkissuefileid,
            "ben_file"
          );
          if (down.success === false || !(down.data instanceof Uint8Array)) continue;
          const name = f.ben_name ?? "shot";
          const type = /\.png$/i.test(name) ? "image/png" : "image/jpeg";
          const url = `data:${type};base64,${bytesToBase64(down.data)}`;
          const cell = el("div", "app-issue-shot");
          const img = el("img", "") as HTMLImageElement;
          img.src = url;
          img.alt = name;
          img.title = "View full size";
          img.style.cursor = "zoom-in";
          img.addEventListener("click", () => openLightbox(url, name));
          cell.appendChild(img);
          shots.appendChild(cell);
        }
        if (shots.childElementCount === 0) shots.remove();
      })();
    }

    // the thread — reporter-visible and internal, marked apart
    const thread = el("div", "app-issad-thread");
    const msgs = (messages.success !== false ? (messages.data ?? []) : []).sort(
      (a, b) => Date.parse(a.createdon ?? "") - Date.parse(b.createdon ?? "")
    );
    for (const m of msgs) {
      const line = el(
        "div",
        `app-issad-msg${m.ben_audience === "internal" ? " app-issad-msg-int" : ""}`
      );
      line.append(
        el(
          "div",
          "app-issad-msghead",
          `${m.ben_authorname || m.ben_authoremail || ""} · ${ago(m.createdon)}` +
            (m.ben_audience === "internal" ? " · internal" : "")
        ),
        el("div", "app-issad-msgbody", m.ben_body ?? "")
      );
      thread.appendChild(line);
    }
    if (msgs.length > 0) host.appendChild(thread);

    // ---- controls ---------------------------------------------------------
    const controls = el("div", "app-issad-controls");
    host.appendChild(controls);
    const status = el("div", "app-docs-addstatus");
    const fail = (what: string, e: unknown) => {
      status.textContent = `${what}: ${say(e)}`;
      status.classList.add("app-docs-addstatus-warn");
    };
    const refresh = async () => {
      const fresh = await Ben_ltkissuesService.get(id);
      if (fresh.success !== false && fresh.data !== undefined) {
        Object.assign(issue, fresh.data);
      }
      clear(host);
      await paintDetail(host, issue);
    };
    const wrapOf = (): HTMLElement => host.closest<HTMLElement>(".app-issad-item") ?? host;

    // status — an ANSWER the reporter did not ask for (declined,
    // deferred, not a software issue) routes through the message prompt
    const statusPick = el("select", "app-input app-issad-ctl") as HTMLSelectElement;
    const now = issue.ben_status ?? "new";
    // merged and withdrawn are not picked here, but an issue that IS
    // one shows its own word rather than a wrong one
    for (const s of PICKABLE_STATUSES.includes(now) ? PICKABLE_STATUSES : [...PICKABLE_STATUSES, now]) {
      const o = el("option", "", STATUS_WORDS[s] ?? s) as HTMLOptionElement;
      o.value = s;
      statusPick.appendChild(o);
    }
    statusPick.value = now;
    statusPick.addEventListener("change", () => {
      const to = statusPick.value;
      if (to === issue.ben_status) return;
      if (ANSWER_STATUSES[to] !== undefined) {
        openAnswer(to, id, issue, audience, () => {
          statusLanded(wrapOf(), issue, to);
          void refresh();
        });
        statusPick.value = issue.ben_status ?? "new"; // the dialog decides
        return;
      }
      void (async () => {
        try {
          const r = await Ben_ltkissuesService.update(id, { ben_status: to });
          if (r.success === false) throw new Error(r.error?.message ?? "refused");
          await writeMessage(id, `Status → ${STATUS_WORDS[to] ?? to}`, "reporter");
          statusLanded(wrapOf(), issue, to);
          await refresh();
        } catch (e) {
          fail("The status change was refused", e);
        }
      })();
    });

    // priority — the queue rank; lower runs first
    const prio = el("input", "app-input app-issad-ctl app-issad-prioin") as HTMLInputElement;
    prio.type = "number";
    prio.min = "0";
    prio.max = "1000";
    prio.placeholder = "P";
    prio.title = "Priority rank — lower sorts first, empty is unranked";
    prio.value =
      issue.ben_priority !== undefined && issue.ben_priority !== null
        ? String(issue.ben_priority)
        : "";
    prio.addEventListener("change", () => {
      void (async () => {
        const v = prio.value.trim() === "" ? null : Number(prio.value);
        try {
          const r = await Ben_ltkissuesService.update(id, {
            ben_priority: v,
          } as Parameters<typeof Ben_ltkissuesService.update>[1]);
          if (r.success === false) throw new Error(r.error?.message ?? "refused");
          issue.ben_priority = v ?? undefined;
        } catch (e) {
          fail("The priority write was refused", e);
        }
      })();
    });

    const mergeBtn = el("button", "app-btn app-issad-ctl", "Merge into…") as HTMLButtonElement;
    mergeBtn.addEventListener("click", () => openMerge(issue, () => void paint()));

    controls.append(
      el("span", "app-field-label", "Status"),
      statusPick,
      el("span", "app-field-label", "Priority"),
      prio,
      mergeBtn
    );

    // resolution note — what shipped, or why not
    const resoBox = el("textarea", "app-input app-issad-reso") as HTMLTextAreaElement;
    resoBox.rows = 2;
    resoBox.placeholder = "Resolution — what shipped, or why not (kept on the issue)";
    resoBox.value = issue.ben_resolution ?? "";
    const resoSave = el("button", "app-btn", "Save resolution") as HTMLButtonElement;
    resoSave.addEventListener("click", () => {
      void (async () => {
        try {
          const r = await Ben_ltkissuesService.update(id, { ben_resolution: resoBox.value });
          if (r.success === false) throw new Error(r.error?.message ?? "refused");
          issue.ben_resolution = resoBox.value;
          resoSave.textContent = "Saved ✓";
          window.setTimeout(() => (resoSave.textContent = "Save resolution"), 1500);
        } catch (e) {
          fail("The resolution write was refused", e);
        }
      })();
    });
    const resoRow = el("div", "app-issad-resorow");
    resoRow.append(resoBox, resoSave);
    host.appendChild(resoRow);

    // message compose — the reporter loop's admin half
    const compose = el("textarea", "app-input app-issad-compose") as HTMLTextAreaElement;
    compose.rows = 2;
    compose.placeholder = `Message ${issue.ben_reportername || "the reporter"}…`;
    // who hears it (issue 38): chips for the reporter, merged-in
    // reporters and followers — one Teams card each
    const toRow = el("div", "app-issad-torow");
    toRow.appendChild(el("span", "app-issad-tolabel", audience.length === 0 ? audienceLine(audience) : "To:"));
    for (const m of audience) {
      const chip = el("span", "app-issad-tochip", m.name);
      chip.title = `${m.email} · ${m.reason}`;
      toRow.appendChild(chip);
    }
    host.appendChild(toRow);
    const sendRep = el("button", "app-btn", sendLabel(audience.length)) as HTMLButtonElement;
    sendRep.disabled = audience.length === 0;
    const sendInt = el("button", "app-btn", "Internal note") as HTMLButtonElement;
    const sendIt = (kind: "reporter" | "internal") => {
      const text = compose.value.trim();
      if (text === "") return;
      void (async () => {
        sendRep.disabled = sendInt.disabled = true;
        try {
          await writeMessage(id, text, kind);
          // reporter messages also go out as a Teams chat — the thread
          // is the record, Teams is the doorbell
          compose.value = "";
          if (kind === "reporter") {
            // on the thread; telling them is asked, never done by itself.
            // The refresh waits for the answer (it would wipe the row).
            status.textContent = "Saved to the thread. Nobody has been told yet.";
            const asked = await askToTell(issue, audience, text, status, (told) => {
              status.textContent = told ? "Saved to the thread, and sent." : "Saved to the thread. Nobody was told.";
              void refresh();
            });
            if (asked) return;
            status.textContent = "Saved to the thread. You are the only person on this report.";
          }
          await refresh();
        } catch (e) {
          fail("The message was refused", e);
          sendRep.disabled = sendInt.disabled = false;
        }
      })();
    };
    sendRep.addEventListener("click", () => sendIt("reporter"));
    sendInt.addEventListener("click", () => sendIt("internal"));
    const composeRow = el("div", "app-issad-composerow");
    composeRow.append(compose, sendRep, sendInt);
    host.appendChild(composeRow);
    host.appendChild(status);
  };

  // ---- decline, defer, not a software issue: the message IS the act --------
  // One dialog for the three statuses that are an answer the reporter
  // did not ask for (status.ts ANSWER_STATUSES): each has its own
  // prefilled message, edited before it goes; never silent.
  const openAnswer = (to: string, id: string, issue: Issue, audience: AudienceMember[], onDone: () => void) => {
    const words = ANSWER_STATUSES[to];
    const dlgHost = el("div", "app-dlghost");
    body.appendChild(dlgHost);
    let running = false;
    const dlg = openDialog({
      host: dlgHost,
      title: `${words.title} — ${issue.ben_name ?? ""}`,
      maxWidth: 480,
      onClose: () => dlgHost.remove(),
      buttons: [
        { label: "Cancel", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
        { label: words.button, kind: "primary", onClick: () => void go() },
      ],
    });
    dlg.body.appendChild(el("div", "app-field-hint", words.hint));
    const msg = el("textarea", "app-input") as HTMLTextAreaElement;
    msg.rows = 4;
    msg.value = words.prefill;
    dlg.body.append(el("div", "app-field-label", audience.length > 1 ? `Message to the reporters (${audience.length})` : "Message to the reporter"), msg);
    if (audience.length > 0) dlg.body.appendChild(el("div", "app-field-hint", audienceLine(audience, 6)));
    const st = el("div", "app-docs-addstatus");
    dlg.body.appendChild(st);
    const go = async () => {
      if (running || msg.value.trim() === "") return;
      if (words.mustAdd !== undefined && msg.value.trim() === words.prefill.trim()) {
        st.textContent = words.mustAdd;
        st.classList.add("app-docs-addstatus-warn");
        msg.focus();
        return;
      }
      st.classList.remove("app-docs-addstatus-warn");
      running = true;
      st.textContent = words.doing;
      try {
        const r = await Ben_ltkissuesService.update(id, { ben_status: to });
        if (r.success === false) throw new Error(r.error?.message ?? "refused");
        await writeMessage(id, `Status → ${STATUS_WORDS[to] ?? to}`, "reporter");
        await writeMessage(id, msg.value.trim(), "reporter");
        // the status has moved and the words are on the thread; telling
        // the reporter is asked here, and the dialog waits for the answer
        st.textContent = `${words.landed} and saved to the thread. Nobody has been told yet.`;
        const cancel = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
        (dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement).style.display = "none";
        const asked = await askToTell(issue, audience, msg.value.trim(), st, () => {
          dlg.close();
          onDone();
        });
        if (asked) {
          if (cancel !== null) {
            cancel.textContent = "Close";
            cancel.disabled = true;
            cancel.title = "First choose how to tell them, or press “Don't tell them”";
          }
          running = false;
          return;
        }
        dlg.close();
        onDone();
      } catch (e) {
        st.textContent = `${words.failed}: ${say(e)}`;
        st.classList.add("app-docs-addstatus-warn");
        running = false;
      }
    };
  };

  // ---- merge: the child closes, its people follow the parent --------------
  /** The merge itself — the dialog's act and the answers import's
   *  (a "Duplicate" row): the child closes as merged pointing at its
   *  parent, its reporter and followers follow the parent, reports
   *  already merged into the child move across, and both threads say
   *  so. The parent may be of any status. */
  const mergeInto = async (child: Issue, parent: Issue): Promise<void> => {
    const r = await Ben_ltkissuesService.update(child.ben_ltkissueid, {
      ben_status: "merged",
      "ben_DuplicateOf@odata.bind": `/ben_ltkissues(${parent.ben_ltkissueid})`,
    } as Parameters<typeof Ben_ltkissuesService.update>[1]);
    if (r.success === false) throw new Error(r.error?.message ?? "refused");
    await ensureWatch(
      parent.ben_ltkissueid,
      (child.ben_reporteremail ?? "").toLowerCase(),
      child.ben_reportername ?? ""
    );
    // the child's followers come along (issue 38) …
    for (const w of await watchersOf(child.ben_ltkissueid)) {
      await ensureWatch(parent.ben_ltkissueid, (w.ben_email ?? "").toLowerCase(), w.ben_watchername ?? "");
    }
    // … and reports already merged into the child now point at the
    // parent, so their reporters hear about it from there
    for (const g of await mergedInto(child.ben_ltkissueid)) {
      const rr = await Ben_ltkissuesService.update(g.ben_ltkissueid, {
        "ben_DuplicateOf@odata.bind": `/ben_ltkissues(${parent.ben_ltkissueid})`,
      } as Parameters<typeof Ben_ltkissuesService.update>[1]);
      if (rr.success === false) throw new Error(rr.error?.message ?? "refused");
      await ensureWatch(parent.ben_ltkissueid, (g.ben_reporteremail ?? "").toLowerCase(), g.ben_reportername ?? "");
    }
    await writeMessage(
      child.ben_ltkissueid,
      `Merged into "${parent.ben_name ?? ""}" — updates continue there.`,
      "reporter"
    );
    await writeMessage(
      parent.ben_ltkissueid,
      `Merged in: "${child.ben_name ?? ""}" (${child.ben_reportername || child.ben_reporteremail || "unknown"})`,
      "internal"
    );
  };

  const openMerge = (child: Issue, onDone: () => void) => {
    const dlgHost = el("div", "app-dlghost");
    body.appendChild(dlgHost);
    let running = false;
    let picked: Issue | null = null;
    const dlg = openDialog({
      host: dlgHost,
      title: `Merge — ${child.ben_name ?? ""}`,
      maxWidth: 520,
      onClose: () => dlgHost.remove(),
      buttons: [
        { label: "Cancel", kind: "secondary", onClick: () => { if (!running) dlg.close(); } },
        { label: "Merge", kind: "primary", onClick: () => void go() },
      ],
    });
    const goBtn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;
    goBtn.disabled = true;
    dlg.body.appendChild(
      el(
        "div",
        "app-field-hint",
        "This report closes as merged; its reporter and followers follow the issue it merges into and " +
          "get that issue's updates from here on. Reports already merged into this one move across too."
      )
    );
    // the standing type-ahead (tranche 5, F5): one call for what is in
    // the box once the typing pauses, a stale answer dropped
    const into = el("div", "app-issad-mergeinto");
    const paintInto = () => {
      clear(into);
      goBtn.disabled = picked === null;
      if (picked === null) return;
      into.append(el("span", "app-field-hint", "Merging into"), el("span", "app-issad-mergename", `${picked.ben_name ?? ""} · ${STATUS_WORDS[picked.ben_status ?? ""] ?? ""}`));
    };
    const search = buildTypeAhead({
      placeholder: "Search open issues to merge into…",
      inputClass: "app-input",
      noneWords: "No open issues match.",
      remote: {
        minChars: 2,
        pauseMs: 300,
        failed: "The search failed. Check the connection and type again.",
        search: async (typed) => {
          const q = typed.replace(/'/g, "''");
          const res = await Ben_ltkissuesService.getAll({
            filter: `contains(ben_name,'${q}') and ben_ltkissueid ne '${child.ben_ltkissueid}' and ` + openFilter(),
            select: ["ben_ltkissueid", "ben_name", "ben_status", "ben_reportername"],
            top: 8,
          });
          if (res.success === false) throw new Error("search failed");
          return (res.data ?? []).map((r) => ({
            label: r.ben_name ?? "",
            sub: [STATUS_WORDS[r.ben_status ?? ""] ?? "", r.ben_reportername ?? ""].filter((x) => x !== "").join(" · "),
            run: () => {
              picked = r as Issue;
              paintInto();
            },
          }));
        },
      },
    });
    dlg.body.append(search.el, into);
    const st = el("div", "app-docs-addstatus");
    dlg.body.appendChild(st);
    const go = async () => {
      if (running || picked === null) return;
      running = true;
      st.textContent = "Merging…";
      try {
        await mergeInto(child, picked);
        dlg.close();
        onDone();
      } catch (e) {
        st.textContent = `Could not merge: ${say(e)}`;
        st.classList.add("app-docs-addstatus-warn");
        running = false;
      }
    };
  };

  await paint();
}

// Document control health — the CONTROLLERS' report (backlog item 3,
// Ben 2026-08-08). Settings → Documents → Health answers "is the
// configuration consistent?"; this answers "are the documents
// themselves in a state the control system can work with?" — which is a
// document controller's job, and controllers cannot open Settings (the
// documents settings tab is super-admin only), so it lives in the
// register's kebab.
//
// The scan covers EVERY standards library on the site, not the nav's
// current selection: a corpus report that quietly inherited a folder
// filter would be a lie about the corpus. Capped, and the cap is
// reported.

import { todayIso } from "../../../shared/schema/id";
import { accessOnlyOf } from "./publishRead";
import { unpublishedRow } from "./publishState";
import type { DocAsk } from "./liveCheck";
import { unmailedIn } from "./unmailed";
import { clear, el } from "../../../shared/ui/dom";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { helpPopup } from "../../../shared/ui/helpName";
import { openDialog } from "../../../shared/ui/dialog";
import {
  ControlIssue,
  ControlDoc,
  ControlHealthReport,
  ControlRoles,
  controlHealth,
  isYesValue,
  parseDocLinks,
  tallyByOwner,
  libRoleInternal,
  parseSiteDate,
} from "./model";
import { DocLibrary } from "./docsStore";
import { renderListPage } from "./data";
import { fetchRegionalSettings } from "./sp";
import { fileKindOf, DocRow, buildRenderViewXml, formatDayMonthYear, VERSION_FIELD } from "./rows";
import { toCsv } from "./views";

export interface ControlHealthOpts {
  site: string;
  /** Every library the report scans — all of them except templates
   *  (Ben, 2026-08-08). Lifecycle checks apply only to the controlled
   *  (standards) ones; see ControlDoc.controlled. */
  libraries: DocLibrary[];
  /** Mapped internal names ("" = the role is not mapped here). */
  roles: {
    owner: string;
    status: string;
    org: string[];
    docType: string;
    documentId: string;
    review: string;
    /** The linked-documents column ("" = unmapped). */
    links: string;
    /** The regulator-approved flag column ("" = unmapped). */
    regulator: string;
  };
  /** The screen's stage reading — one status vocabulary for the app. */
  stageOf: (row: DocRow) => ControlDoc["stage"];
  stageOfTerm: DocAsk["stageOfTerm"];
  host: HTMLElement;
  /** Open a document from the report (the dialog closes first). */
  onOpenDoc: (row: DocRow) => void;
  /** A controller's own site (2026-11-23): rows this returns false for
   *  are not scanned. Absent = every row. */
  keepRow?: (row: DocRow) => boolean;
  /** Said under the scan line when the report is scoped. */
  scopeNote?: string;
  /** C1 (feedback round 1): offer "Replace a person…" (document admins). */
  canReassign?: boolean;
  /** After a replace run touched documents — the register re-reads. */
  onReassigned?: () => void;
  /** Open flags per document (issue 23): the count for a list + item
   *  (0 = none). Absent = flags are not checked. */
  flagsOf?: (listId: string, itemId: number) => number;
}

/** Rows read per library before the report admits it is showing a
 *  sample. Ids and a handful of fields, so this is a cheap read — but a
 *  corpus past it must not be described as if it were whole. */
const SCAN_CAP = 2000;
/** Directory lookups per scan (issue 11: raised from 300). */
const PEOPLE_CAP = 600;
/** Documents listed under one finding before it collapses to a count. */
const LIST_CAP = 25;

export function openControlHealth(opts: ControlHealthOpts): void {
  let report: ControlHealthReport | null = null;
  let truncated = false;
  const errors: string[] = [];
  const rowsById = new Map<string, DocRow>();
  /** Each scanned library's status column, where it has one. */
  const statusCols = new Map<string, string>();

  const dlg = openDialog({
    host: opts.host,
    title: "Document control health",
    help: helpPopup("doc.health"),
    maxWidth: 620,
    buttons: [
      { label: "Export CSV", kind: "secondary", onClick: () => exportCsv() },
      { label: "Close", kind: "primary", onClick: () => dlg.close() },
    ],
  });
  const exportBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
  if (exportBtn) helpName("doc.health.export", exportBtn).disabled = true;
  const body = dlg.body;
  body.appendChild(el("div", "app-loading-line", "Reading the controlled corpus…"));

  const exportCsv = () => {
    if (report === null) return;
    const rows: string[][] = [];
    for (const issue of report.issues) {
      for (const d of issue.docs) {
        rows.push([
          issue.level === "warn" ? "Warning" : "Information",
          issue.title,
          d.name,
          fileKindOf(d.name),
          d.libName,
          d.owner,
          d.documentId,
          d.reviewIso === "" ? "" : formatDayMonthYear(d.reviewIso),
          d.reviewSource === "twin" ? "feed" : d.reviewSource === "parsed" ? `text “${d.reviewText ?? ""}” read as ${d.reviewIso}` : (d.reviewText ?? "") !== "" ? `unreadable “${d.reviewText}”` : "",
          (flaggedPeople.get(`${issue.key}|${docKey(d)}`) ?? []).join("; "),
        ]);
      }
    }
    const csv = toCsv(
      ["Level", "Finding", "Document", "File type", "Library", "Owner", "Document ID", "Next review", "Review source", "People"],
      rows
    );
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = el("a", "") as HTMLAnchorElement;
    a.href = URL.createObjectURL(blob);
    a.download = `document-control-health-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const scan = async (): Promise<ControlDoc[]> => {
    const out: ControlDoc[] = [];
    // the site's date order, for a review column whose feed carries no
    // ISO twin (residual issue 3: production, every approved document)
    const regional = await fetchRegionalSettings(opts.site).catch(() => ({ ok: false, data: null }));
    const localeId = Number(((regional.data ?? {}) as { LocaleId?: unknown }).LocaleId ?? 0) || 1033;
    for (const lib of opts.libraries) {
      const carried = new Set(lib.config.columns.map((c) => c.internal));
      const orgCol = opts.roles.org.find((c) => carried.has(c)) ?? "";
      // A8 (feedback round 1): a library's own column mapping comes
      // first — a review column under another internal name read as
      // "no next review date" when only the site-level name was tried
      const libRole = (role: string, fallback: string): string => libRoleInternal(lib.config.columns, role, fallback);
      const roles = {
        ...opts.roles,
        owner: libRole("owner", opts.roles.owner),
        status: libRole("status", opts.roles.status),
        docType: libRole("docType", opts.roles.docType),
        documentId: libRole("documentId", opts.roles.documentId),
        review: libRole("nextReviewDate", opts.roles.review),
        links: libRole("linkedDocuments", opts.roles.links),
        regulator: libRole("regulatorApproved", opts.roles.regulator),
      };
      const stampCol = libRole("dmsVersion", "");
      // the column `stageOf` reads, where the library carries it
      statusCols.set(lib.listId.toLowerCase(), carried.has(opts.roles.status) ? opts.roles.status : "");
      const approversCol = libRole("approvers", "");
      const reviewersCol = libRole("reviewers", "");
      const wanted = [
        roles.owner,
        roles.status,
        orgCol,
        roles.docType,
        roles.documentId,
        roles.review,
        roles.links,
        roles.regulator,
        approversCol,
        reviewersCol,
        stampCol,
      ].filter((f) => f !== "" && carried.has(f));
      /** The review date: the ISO twin first, else the display text read
       *  in the site's locale, else nothing — and which it was. */
      const reviewOf = (row: DocRow, col: string, localeId: number): Pick<ControlDoc, "reviewIso" | "reviewText" | "reviewSource"> => {
        if (col === "") return { reviewIso: "", reviewText: "", reviewSource: "" };
        const twin = row.values[`${col}.`] ?? "";
        const text = row.values[col] ?? "";
        if (twin !== "") return { reviewIso: twin, reviewText: text, reviewSource: "twin" };
        const parsed = parseSiteDate(text, localeId);
        return { reviewIso: parsed, reviewText: text, reviewSource: parsed !== "" ? "parsed" : "" };
      };
      const peopleOf = (row: DocRow, role: "owner" | "approvers" | "reviewers", col: string) => {
        if (col === "" || !carried.has(col)) return null;
        const names = (row.values[col] ?? "").split(";").map((x) => x.trim()).filter((x) => x !== "");
        const emails = (row.values[`${col}#email`] ?? "").split(";").map((x) => x.trim().toLowerCase()).filter((x) => x !== "");
        const unmailed = unmailedIn(row.values, col);
        return names.length === 0 && emails.length === 0 ? null : { role, col, names, emails, ...(unmailed.length > 0 ? { unmailed } : {}) };
      };
      const viewXml = buildRenderViewXml({
        fields: [...wanted, "CheckoutUser", VERSION_FIELD],
        rowLimit: 100,
      });
      let next = "";
      const libName = lib.config.title !== "" ? lib.config.title : lib.name;
      for (;;) {
        const page = await renderListPage(opts.site, lib.listId, viewXml, next);
        if (page.error !== "") {
          errors.push(`${libName}: ${page.error.slice(0, 140)}`);
          break;
        }
        for (const row of page.rows) {
          if (out.length >= SCAN_CAP) {
            truncated = true;
            break;
          }
          if (opts.keepRow !== undefined && !opts.keepRow(row)) continue;
          rowsById.set(`${row.listId.toLowerCase()}:${row.id}`, row);
          out.push({
            listId: row.listId,
            itemId: row.id,
            name: row.name,
            libName,
            controlled: lib.libType === "standard",
            owner: roles.owner !== "" ? (row.values[roles.owner] ?? "") : "",
            people: [
              peopleOf(row, "owner", roles.owner),
              peopleOf(row, "approvers", approversCol),
              peopleOf(row, "reviewers", reviewersCol),
            ].filter((p): p is NonNullable<typeof p> => p !== null),
            stage: opts.stageOf(row),
            org: orgCol !== "" ? (row.values[orgCol] ?? "") : "",
            docType: roles.docType !== "" ? (row.values[roles.docType] ?? "") : "",
            documentId: roles.documentId !== "" ? (row.values[roles.documentId] ?? "") : "",
            // the ISO twin is the real value; the display text is a
            // site-locale rendering we never re-parse (the R6 lesson)
            ...reviewOf(row, roles.review, localeId),
            checkedOutTo: row.checkoutName ?? "",
            unpublished: unpublishedRow(opts.stageOf(row), row.values["_ModerationStatus"] ?? ""),
            version: row.values[VERSION_FIELD] ?? "",
            ...(stampCol !== "" ? { stamp: row.values[stampCol] ?? "" } : {}),
            uniqueId: row.uniqueId ?? "",
            // a feed-clipped JSON parses to null → [] — checks may
            // MISS on huge link lists, never false-positive
            links:
              roles.links !== "" ? (parseDocLinks(row.values[roles.links] ?? "") ?? []) : [],
            regulatorApproved:
              roles.regulator !== "" && isYesValue(row.values[roles.regulator] ?? ""),
          });
        }
        next = page.next;
        if (next === "" || truncated) break;
      }
      if (truncated) break;
    }
    // those that look unpublished because who may edit them changed are
    // published: readers have every word there is
    const doubt = out.filter((d) => d.unpublished === true);
    if (doubt.length > 0) for (const d of await accessOnlyOf(opts.site, doubt)) d.unpublished = false;
    return out;
  };

  /** C1: which people a flagged document carries, per finding key —
   *  painted on the row ("owner Jane Doe not in the group"). */
  const flaggedPeople = new Map<string, string[]>();
  /** The same people with their emails — the per-row fixes (issue 8)
   *  and the digest (issue 11) need the address, not the display line. */
  const flaggedPersons = new Map<string, { role: string; name: string; email: string }[]>();
  const docKey = (d: ControlDoc) => `${d.listId.toLowerCase()}:${d.itemId}`;

  /** C1 (feedback round 1): the roles checks that need the directory —
   *  named people outside the owners & approvers group, and named
   *  people the directory no longer has (left, or disabled). Async,
   *  appended to the pure report; a lookup that fails skips its check
   *  and says so. */
  const peopleIssues = async (docs: ControlDoc[]): Promise<{ issues: ControlIssue[]; skipped: string[] }> => {
    const issues: ControlIssue[] = [];
    const skipped: string[] = [];
    const withPeople = docs.filter((d) => d.people.length > 0);
    if (withPeople.length === 0) return { issues, skipped };
    // the pool: owners and approvers must be in the group (reviewers may be anyone — C2)
    try {
      const { poolState } = await import("./accessGates");
      const pool = await poolState();
      if (pool.configured && pool.members !== null) {
        const inPool = new Set(pool.members.map((m) => m.email.toLowerCase()).filter((e) => e !== ""));
        const hits: ControlDoc[] = [];
        for (const d of withPeople) {
          const names: string[] = [];
          const persons: { role: string; name: string; email: string }[] = [];
          for (const p of d.people) {
            if (p.role === "reviewers") continue;
            p.emails.forEach((e, i) => {
              if (!inPool.has(e)) {
                names.push(`${p.role === "owner" ? "owner" : "approver"} ${p.names[i] ?? e}`);
                persons.push({ role: p.role, name: p.names[i] ?? e, email: e });
              }
            });
          }
          if (names.length > 0) {
            hits.push(d);
            flaggedPeople.set(`notInPool|${docKey(d)}`, names);
            flaggedPersons.set(`notInPool|${docKey(d)}`, persons);
          }
        }
        if (hits.length > 0) {
          issues.push({
            key: "notInPool",
            level: "warn",
            title: "Named owner or approver is not in the owners & approvers group",
            detail:
              "The person is named on the document but not in the group that grants the right to approve — " +
              "their approvals will be refused. Add them to the group, or replace them (Replace a person…).",
            docs: hits,
          });
        }
      } else if (pool.configured) skipped.push("The owners & approvers group could not be read — the group check did not run.");
    } catch {
      skipped.push("The owners & approvers group could not be read — the group check did not run.");
    }
    // the directory: every named email, looked up once (capped)
    try {
      const { directoryProfile, searchEntra } = await import("../store/people");
      const emails = [...new Set(withPeople.flatMap((d) => d.people.flatMap((p) => p.emails)))].slice(0, PEOPLE_CAP);
      const gone = new Set<string>();
      const unchecked: string[] = [];
      let at = 0;
      const worker = async () => {
        while (at < emails.length) {
          const e = emails[at++];
          const prof = await directoryProfile(e);
          if (prof.state === "found") {
            if (!prof.accountEnabled) gone.add(e);
            continue;
          }
          if (prof.state === "absent") {
            gone.add(e);
            continue;
          }
          // the lookup failed: try the directory search by email before
          // giving up on the person — found there means present
          try {
            const hits = await searchEntra(e);
            if (hits.some((h) => h.mail.toLowerCase() === e.toLowerCase())) continue;
          } catch {
            /* the search failed too */
          }
          unchecked.push(e);
        }
      };
      await Promise.all(Array.from({ length: Math.min(6, emails.length) }, worker));
      if (unchecked.length > 0) skipped.push(`Not checked: ${unchecked.length} directory lookup${unchecked.length === 1 ? "" : "s"} failed (${unchecked.slice(0, 3).join(", ")}${unchecked.length > 3 ? ", …" : ""}) — a throttle or an email that is not the account's sign-in name; run the report again later.`);
      const hits: ControlDoc[] = [];
      for (const d of withPeople) {
        const names: string[] = [];
        const persons: { role: string; name: string; email: string }[] = [];
        for (const p of d.people)
          p.emails.forEach((e, i) => {
            if (!gone.has(e)) return;
            names.push(`${p.role === "owner" ? "owner" : p.role === "approvers" ? "approver" : "reviewer"} ${p.names[i] ?? e}`);
            persons.push({ role: p.role, name: p.names[i] ?? e, email: e });
          });
        if (names.length > 0) {
          hits.push(d);
          flaggedPeople.set(`leftDirectory|${docKey(d)}`, names);
          flaggedPersons.set(`leftDirectory|${docKey(d)}`, persons);
        }
      }
      if (hits.length > 0) {
        issues.push({
          key: "leftDirectory",
          level: "warn",
          title: "Named person is no longer in the directory",
          detail:
            "The account has left or is disabled, so nobody holds that role in practice. " +
            "Replace them (Replace a person…) — the document keeps its history.",
          docs: hits,
        });
      }
      if (emails.length === PEOPLE_CAP) skipped.push(`Directory check capped at ${PEOPLE_CAP} people.`);
    } catch {
      skipped.push("The directory could not be read — the left-the-business check did not run.");
    }
    return { issues, skipped };
  };

  /** Documents carrying an open flag (issue 23) — someone asked for a
   *  review and nobody has closed it. */
  const flagIssues = (docs: ControlDoc[]): ControlIssue[] => {
    if (opts.flagsOf === undefined) return [];
    const hits = docs.filter((d) => (opts.flagsOf?.(d.listId, d.itemId) ?? 0) > 0);
    if (hits.length === 0) return [];
    return [
      {
        key: "flagged",
        level: "warn",
        title: "Flagged for review",
        detail: "Someone flagged these documents for review and the flag is still open. Open the document to read the flag; Mark reviewed or Close flag records what was done.",
        docs: hits,
      },
    ];
  };

  const paint = (docs: ControlDoc[], extra?: { issues: ControlIssue[]; skipped: string[] }) => {
    const r = controlHealth(docs, roleFlags(opts.roles), Date.now(), opts.site);
    r.issues.push(...flagIssues(docs));
    if (extra !== undefined) {
      r.issues.push(...extra.issues);
      r.skipped.push(...extra.skipped);
    }
    {
      const warned = new Set(r.issues.filter((i) => i.level === "warn").flatMap((i) => i.docs.map(docKey)));
      r.clean = r.scanned - warned.size;
    }
    report = r;
    if (exportBtn) exportBtn.disabled = r.issues.length === 0;
    clear(body);

    const controlledDocs = docs.filter((d) => d.controlled).length;
    body.appendChild(
      el(
        "div",
        "app-settings-note",
        `Scanned ${r.scanned} document${r.scanned === 1 ? "" : "s"} across ` +
          `${opts.libraries.length} ${opts.libraries.length === 1 ? "library" : "libraries"} ` +
          `(every library except templates)` +
          `${truncated ? ` — capped at ${SCAN_CAP}, so this is a sample` : ""}.` +
          `${(opts.scopeNote ?? "") !== "" ? ` ${opts.scopeNote}` : ""}`
      )
    );
    // the scope of the lifecycle half, stated: a working document owes
    // no approval status, so its silence is not a finding
    body.appendChild(
      el(
        "div",
        "app-field-hint",
        controlledDocs > 0
          ? `Approval-status and review checks apply to the ${controlledDocs} controlled ` +
            "document(s) only; owner, tagging and identification checks apply to all."
          : "No controlled documents in scope — approval-status and review checks did not apply."
      )
    );
    if (errors.length > 0) {
      body.appendChild(
        el("div", "app-field-hint", `Some libraries could not be read — ${errors.join(" · ")}`)
      );
    }
    for (const s of r.skipped) body.appendChild(el("div", "app-field-hint", `Not checked: ${s}`));
    /** Replace a person across the scanned documents, optionally
     *  prefilled with the person a finding named (issue 11). */
    const openReplace = (from = "") => {
      void import("./roleReassign").then(({ openReplacePerson }) => {
        openReplacePerson({
          host: opts.host,
          site: opts.site,
          from,
          docs: docs
            .filter((d) => d.people.length > 0)
            .map((d) => {
              const live = rowsById.get(docKey(d));
              return { listId: d.listId, itemId: d.itemId, name: d.name, libName: d.libName, serverUrl: live?.serverUrl ?? "", people: d.people, asked: {
                site: opts.site,
                listId: d.listId,
                itemId: d.itemId,
                statusInternal: statusCols.get(d.listId.toLowerCase()) ?? "",
                stageOfTerm: opts.stageOfTerm,
                offered: { stage: d.stage, version: d.version ?? "", held: false },
                refresh: () => undefined,
              } };
            })
            .filter((d) => d.serverUrl !== ""),
          onDone: (changed) => {
            if (changed > 0) {
              opts.onReassigned?.();
              dlg.close();
            }
          },
        });
      });
    };
    if (opts.canReassign === true) {
      const tools = el("div", "app-docs-hrtools");
      const rep = el("button", "app-btn", "Replace a person…") as HTMLButtonElement;
      rep.title = "Swap one named owner, approver or reviewer for another across the scanned documents";
      rep.addEventListener("click", () => openReplace());
      tools.appendChild(helpName("doc.health.replace", rep));
      // the leavers digest (issue 11): the people findings, as one Teams
      // card to every document controller, sent on demand — the app has
      // no scheduler, so "periodic" is a controller's click
      const digest = el("button", "app-btn", "Teams digest to controllers") as HTMLButtonElement;
      digest.title = "Send the people findings (left the directory, not in the group) to the document controllers as a Teams card";
      digest.addEventListener("click", () => {
        void (async () => {
          digest.disabled = true;
          const people = r.issues.filter((i) => i.key === "leftDirectory" || i.key === "notInPool");
          if (people.length === 0) {
            digest.textContent = "Nothing to send";
            return;
          }
          const { controllerMembers } = await import("./accessGates");
          const { sendNotifyTeams } = await import("./notify");
          const { docsViewUrl } = await import("../links");
          const { encodeDocView, emptyDocView } = await import("./views");
          const members = await controllerMembers().catch(() => []);
          const recipients = members.filter((m) => m.email !== "").map((m) => ({ email: m.email, name: m.name }));
          if (recipients.length === 0) {
            digest.textContent = "No controllers group";
            return;
          }
          const lines = people.map((i) => {
            const who = [...new Set(i.docs.flatMap((d) => flaggedPeople.get(`${i.key}|${docKey(d)}`) ?? []))];
            return `${i.title}: ${i.docs.length} document${i.docs.length === 1 ? "" : "s"} — ${who.slice(0, 6).join(", ")}${who.length > 6 ? ", …" : ""}`;
          });
          const out = await sendNotifyTeams(recipients, "Document control: people findings", lines.join("\n"), docsViewUrl(encodeDocView(emptyDocView())));
          digest.textContent = out.error === "" ? `Sent to ${recipients.length} controller${recipients.length === 1 ? "" : "s"} ✓` : `Not sent: ${out.error.slice(0, 80)}`;
        })();
      });
      tools.appendChild(helpName("doc.health.digest", digest));
      body.appendChild(tools);
    }

    if (r.issues.length === 0) {
      body.appendChild(
        el(
          "div",
          "app-settings-note",
          r.scanned === 0
            ? "No controlled documents found to check."
            : "✓ Nothing to report — every document has what the control system needs."
        )
      );
      return;
    }
    body.appendChild(
      el(
        "div",
        "app-field-hint",
        `${r.clean} of ${r.scanned} documents have no warnings. Open a finding to see which ` +
          "documents, and click one to go and fix it."
      )
    );

    for (const issue of r.issues) {
      const box = helpName("doc.health.finding", el("div", `app-docs-hrissue app-docs-health-${issue.level}`));
      const bar = el("button", "app-docs-hrhead") as HTMLButtonElement;
      bar.setAttribute("aria-expanded", "false");
      bar.append(
        el("span", "app-docs-healthmark", issue.level === "warn" ? "⚠" : "•"),
        el("span", "app-docs-hrtitle", issue.title),
        el("span", "app-docs-hrcount", String(issue.docs.length)),
        el("span", "app-docs-hrcaret", "▸")
      );
      box.appendChild(bar);
      const detail = el("div", "app-docs-hrbody");
      detail.style.display = "none";
      detail.appendChild(el("div", "app-field-hint", issue.detail));
      // "whose reviews are late?" answered without leaving the report
      if (issue.key === "reviewOverdue" || issue.key === "reviewMissing") {
        const byOwner = tallyByOwner(issue.docs)
          .slice(0, 6)
          .map((o) => `${o.owner} (${o.count})`)
          .join(" · ");
        if (byOwner !== "") {
          detail.appendChild(el("div", "app-field-hint", `By owner: ${byOwner}`));
        }
      }
      const list = el("div", "app-docs-hrdocs");
      for (const d of issue.docs.slice(0, LIST_CAP)) {
        const row = el("button", "app-docs-hrdoc") as HTMLButtonElement;
        const meta = [d.libName, d.owner.trim() === "" ? "no owner" : d.owner.split(";")[0].trim()];
        if (issue.key === "reviewOverdue" && d.reviewIso !== "") {
          meta.push(`due ${formatDayMonthYear(d.reviewIso)}`);
        }
        if (issue.key === "inRevision" && d.checkedOutTo !== "") {
          meta.push(`held by ${d.checkedOutTo}`);
        }
        const flagged = flaggedPeople.get(`${issue.key}|${docKey(d)}`);
        if (flagged !== undefined) meta.push(flagged.join(", "));
        row.append(
          el("span", "app-docs-hrdocname", d.name),
          el("span", "app-field-hint", meta.join(" · "))
        );
        const live = rowsById.get(`${d.listId.toLowerCase()}:${d.itemId}`);
        if (live !== undefined) {
          row.addEventListener("click", () => {
            dlg.close();
            opts.onOpenDoc(live);
          });
        } else {
          row.disabled = true;
        }
        list.appendChild(row);
        // the fixes on the row (issue 8 / 11): add to the group, or
        // replace the person — one click from the finding itself
        const persons = flaggedPersons.get(`${issue.key}|${docKey(d)}`) ?? [];
        if (opts.canReassign === true && persons.length > 0) {
          const fixes = helpName("doc.health.finding.fix", el("div", "app-docs-hrfixes"));
          for (const p of persons) {
            if (issue.key === "notInPool") {
              const add = el("button", "app-link", `Add ${p.name} to the group`) as HTMLButtonElement;
              add.title = "Add this person to the owners & approvers group (you must own the group)";
              add.addEventListener("click", () => {
                void (async () => {
                  add.disabled = true;
                  add.textContent = `Adding ${p.name}…`;
                  try {
                    const [{ appDocsConfig }, { searchEntra }, { addMember }, { invalidateAccessGates }] = await Promise.all([
                      import("./docsStore"),
                      import("../store/people"),
                      import("../store/accessGroup"),
                      import("./accessGates"),
                    ]);
                    const cfg = await appDocsConfig();
                    if (cfg.ownersGroupId === "") throw new Error("no owners & approvers group is linked");
                    const hit = (await searchEntra(p.email)).find((h) => h.mail.toLowerCase() === p.email.toLowerCase());
                    if (!hit) throw new Error("the person was not found in the directory");
                    await addMember(cfg.ownersGroupId, hit.objectId);
                    invalidateAccessGates();
                    add.textContent = `${p.name} added ✓`;
                  } catch (e) {
                    add.disabled = false;
                    add.textContent = `Could not add ${p.name}: ${(e instanceof Error ? e.message : String(e)).slice(0, 100)}`;
                  }
                })();
              });
              fixes.appendChild(add);
            }
            const rep = el("button", "app-link", `Replace ${p.name}…`) as HTMLButtonElement;
            rep.addEventListener("click", () => openReplace(p.email));
            fixes.appendChild(rep);
          }
          list.appendChild(fixes);
        }
      }
      if (issue.docs.length > LIST_CAP) {
        list.appendChild(
          el(
            "div",
            "app-field-hint",
            `… and ${issue.docs.length - LIST_CAP} more — Export CSV for the full list.`
          )
        );
      }
      detail.appendChild(list);
      box.appendChild(detail);
      bar.addEventListener("click", () => {
        const open = detail.style.display !== "none";
        detail.style.display = open ? "none" : "";
        bar.setAttribute("aria-expanded", String(!open));
        const caret = bar.querySelector(".app-docs-hrcaret");
        if (caret) caret.textContent = open ? "▸" : "▾";
      });
      body.appendChild(box);
    }
  };

  void scan().then(
    (docs) => {
      if (!body.isConnected) return;
      paint(docs);
      // C1: the directory-backed checks arrive after the pure report
      void peopleIssues(docs).then((extra) => {
        if (!body.isConnected) return;
        paint(docs, extra);
      });
    },
    (e: unknown) => {
      if (!body.isConnected) return;
      clear(body);
      body.appendChild(
        el(
          "div",
          "app-settings-note",
          `The scan failed: ${e instanceof Error ? e.message : String(e)}`
        )
      );
    }
  );
}

const roleFlags = (r: ControlHealthOpts["roles"]): ControlRoles => ({
  owner: r.owner !== "",
  status: r.status !== "",
  org: r.org.length > 0,
  docType: r.docType !== "",
  documentId: r.documentId !== "",
  review: r.review !== "",
  links: r.links !== "",
  regulator: r.regulator !== "",
});

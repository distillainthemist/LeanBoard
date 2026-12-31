// Replace a person across documents (C1, feedback round 1 — "owners /
// roles leave the business": a bulk find-and-replace of document
// ownership). Opened from the health report by a document admin. One
// person out, one in, on the roles chosen, over the scanned documents
// that name them; each write rides the edit-properties bracket (check-out
// → ValidateUpdateListItem with claims → minor check-in, published on a
// moderated library when the document is reader-facing). Progress and
// failures are said per document; nothing is silent.

import { clear, el } from "../../../shared/ui/dom";
import { openDialog } from "../../../shared/ui/dialog";
import { poolPeopleSource, reviewerPeopleSource } from "./accessGates";
import { docPeopleBox, landed } from "./peopleField";
import { cannotPublishYet, publishForReaders } from "./publishStep";
import { READER_FACING_STAGES } from "./publishState";
import { newBracket, refused, takeCheckOut } from "./bracket";
import { timed } from "./late";
import { OfferedDoc, stillAsOffered } from "./liveCheck";
import { unmailedWords } from "./unmailed";
import { validateUpdateListItem } from "./sp";
import { checkInStamped, notStampedWords } from "./versionStamp";
import { spErrorText, validateItemErrors } from "./model";

export interface ReassignDoc {
  listId: string;
  itemId: number;
  name: string;
  libName: string;
  serverUrl: string;
  /** What the scan read of it: asked of SharePoint again before it is
   *  changed (2026-12-31). */
  asked: OfferedDoc;
  people: { role: "owner" | "approvers" | "reviewers"; col: string; names: string[]; emails: string[]; unmailed?: string[] }[];
}

const ROLE_WORDS: Record<ReassignDoc["people"][number]["role"], string> = { owner: "Owner", approvers: "Approvers", reviewers: "Reviewers" };

export function openReplacePerson(opts: {
  host: HTMLElement;
  site: string;
  docs: ReassignDoc[];
  /** The person to replace, prefilled (a finding's row, issue 11). */
  from?: string;
  /** How many documents were changed. */
  onDone: (changed: number) => void;
}): void {
  // everyone named anywhere, by email
  const named = new Map<string, string>();
  for (const d of opts.docs) for (const p of d.people) p.emails.forEach((e, i) => named.set(e, p.names[i] ?? e));
  let changed = 0;
  let running = false;
  const dlg = openDialog({
    host: opts.host,
    title: "Replace a person",
    maxWidth: 560,
    buttons: [
      { label: "Close", kind: "secondary", onClick: () => dlg.close() },
      { label: "Replace", kind: "primary", onClick: () => void run() },
    ],
    onClose: () => opts.onDone(changed),
  });
  const goBtn = dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement;
  const body = dlg.body;
  body.appendChild(
    el(
      "div",
      "app-field-hint",
      "Every scanned document that names the first person in the ticked roles gets the second person instead. Each write is a minor version with a check-in comment; approved documents on a moderated library publish as part of it."
    )
  );
  // from
  const fromSel = el("select", "app-input") as HTMLSelectElement;
  const none = el("option", "", "Choose who is leaving…") as HTMLOptionElement;
  none.value = "";
  fromSel.appendChild(none);
  for (const [email, name] of [...named.entries()].sort((a, b) => a[1].localeCompare(b[1]))) {
    const o = el("option", "", `${name} <${email}>`) as HTMLOptionElement;
    o.value = email;
    fromSel.appendChild(o);
  }
  if (opts.from !== undefined && named.has(opts.from)) fromSel.value = opts.from;
  body.appendChild(fieldRow("Replace", fromSel));
  const roles = new Set<ReassignDoc["people"][number]["role"]>(["owner", "approvers", "reviewers"]);
  // to — the pool (owners & approvers group), searched; the reviewer
  // source when only reviewers are ticked
  let to: { email: string; name: string } | null = null;
  const toBox = el("div", "app-docs-ppl");
  const toChip = el("div", "app-docs-pplchips");
  // the standing type-ahead (peopleField.ts, tranche 5). A reviewer may
  // be anyone (C2): when only reviewers are ticked the replacement comes
  // from the reviewer source (issue 9), otherwise from the pool
  const poolLoad = poolPeopleSource();
  const reviewerLoad = reviewerPeopleSource();
  const poolSrc = landed(poolLoad);
  const reviewerSrc = landed(reviewerLoad);
  const toSearch = docPeopleBox({
    placeholder: "Search the owners & approvers group (anyone, for reviewers only)…",
    label: "With: search people",
    source: () => (roles.size === 1 && roles.has("reviewers") ? reviewerSrc() : poolSrc()),
    ready: Promise.all([poolLoad, reviewerLoad]),
    listOnFocus: true,
    onPick: (h) => {
      to = { email: h.mail.toLowerCase(), name: h.displayName };
      paintTo();
      paintPreview();
    },
  });
  toBox.append(toChip, toSearch.el);
  const paintTo = () => {
    clear(toChip);
    if (to === null) {
      toChip.style.display = "none";
      return;
    }
    toChip.style.display = "";
    const chip = el("span", "app-docs-pplchip");
    chip.appendChild(el("span", "", to.name));
    const off = el("button", "app-docs-pplchipx", "✕") as HTMLButtonElement;
    off.setAttribute("aria-label", `Remove ${to.name}`);
    off.addEventListener("click", () => {
      to = null;
      paintTo();
      paintPreview();
    });
    chip.appendChild(off);
    toChip.appendChild(chip);
  };
  paintTo();
  body.appendChild(fieldRow("With", toBox));
  // roles (declared above the search handler that reads them)
  const rolesRow = el("div", "app-docs-fpills");
  for (const r of ["owner", "approvers", "reviewers"] as const) {
    const lab = el("label", "app-docs-check") as HTMLLabelElement;
    const box = el("input", "") as HTMLInputElement;
    box.type = "checkbox";
    box.checked = true;
    box.addEventListener("change", () => {
      if (box.checked) roles.add(r);
      else roles.delete(r);
      paintPreview();
    });
    lab.append(box, document.createTextNode(` ${ROLE_WORDS[r]}`));
    rolesRow.appendChild(lab);
  }
  body.appendChild(fieldRow("Roles", rolesRow));
  const preview = el("div", "app-field-hint");
  body.appendChild(preview);
  const status = el("div", "app-docs-addstatus");
  body.appendChild(status);
  const log = el("div", "app-docs-hrdocs");
  body.appendChild(log);

  const affected = (): ReassignDoc[] => {
    const from = fromSel.value;
    if (from === "") return [];
    return opts.docs.filter((d) => d.people.some((p) => roles.has(p.role) && p.emails.includes(from)));
  };
  const paintPreview = () => {
    const n = affected().length;
    preview.textContent = fromSel.value === "" ? "" : n === 0 ? "No scanned document names this person in the ticked roles." : `${n} document${n === 1 ? "" : "s"} will change.`;
    goBtn.disabled = running || n === 0 || to === null;
  };
  fromSel.addEventListener("change", paintPreview);
  paintPreview();

  const claims = (emails: string[]) => JSON.stringify(emails.map((e) => ({ Key: `i:0#.f|membership|${e}` })));
  const run = async () => {
    if (running || to === null) return;
    const from = fromSel.value;
    const dest = to;
    const docs = affected();
    if (from === "" || docs.length === 0) return;
    running = true;
    goBtn.disabled = true;
    fromSel.disabled = true;
    clear(log);
    // never a guess whether the new versions reach readers: asked for
    // every library before the first document (2026-12-31)
    status.textContent = "Looking at the libraries…";
    const facing = new Map(docs.filter((d) => READER_FACING_STAGES.has(d.asked.offered.stage ?? "")).map((d) => [d.listId.toLowerCase(), d.libName]));
    const cannot = await cannotPublishYet(opts.site, [...facing].map(([listId, name]) => ({ listId, name })));
    if (cannot !== "") {
      status.textContent = cannot;
      status.classList.add("app-docs-addstatus-warn");
      running = false;
      fromSel.disabled = false;
      paintPreview();
      return;
    }
    status.classList.remove("app-docs-addstatus-warn");
    let failed = 0;
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      status.textContent = `Replacing on ${i + 1} of ${docs.length}: ${d.name}…`;
      const row = el("div", "app-docs-hrdoc");
      row.append(el("span", "app-docs-hrdocname", d.name), el("span", "app-field-hint", d.libName));
      log.appendChild(row);
      const err = await replaceOn(d, from, dest);
      if (err === "") {
        changed++;
        row.appendChild(el("span", "app-field-hint", ` · ✓ replaced${stampNote !== "" ? `. ${stampNote}` : ""}`));
      } else {
        failed++;
        row.appendChild(el("span", "app-field-hint app-docs-addstatus-warn", ` · ${err}`));
      }
    }
    status.textContent = `Done: ${changed} replaced${failed > 0 ? `, ${failed} refused — see the list` : ""}.`;
    status.classList.toggle("app-docs-addstatus-warn", failed > 0);
    running = false;
    goBtn.style.display = "none";
  };

  /** Said beside the document just replaced on; "" = nothing to say. */
  let stampNote = "";
  const replaceOn = async (d: ReassignDoc, from: string, dest: { email: string; name: string }): Promise<string> => {
    stampNote = "";
    const formValues: { FieldName: string; FieldValue: string }[] = [];
    for (const p of d.people) {
      if (!roles.has(p.role) || !p.emails.includes(from)) continue;
      if ((p.unmailed ?? []).length > 0) return unmailedWords(ROLE_WORDS[p.role], p.unmailed ?? []);
      const next = [...new Set(p.emails.map((e) => (e === from ? dest.email : e)))];
      formValues.push({ FieldName: p.col, FieldValue: claims(next) });
    }
    if (formValues.length === 0) return "";
    const still = await stillAsOffered(d.asked);
    if (!still.ok) return still.words.replace(/ Close this and open it again\.$/, " It was left alone.");
    const b = newBracket(opts.site, d.serverUrl);
    const out = await takeCheckOut(b, { ask: d.asked, held: false, idle: () => dlg.root.isConnected });
    if (!out.ok) return out.late === "unsure" ? out.why : /checked out/i.test(spErrorText(out.why)) ? "checked out by someone else — skipped" : `check-out refused: ${spErrorText(out.why).slice(0, 160)}`;
    const res = await timed(validateUpdateListItem(opts.site, d.listId, d.itemId, formValues, false), "The write");
    const errs = validateItemErrors(res.data);
    if (!res.ok || errs.length > 0) {
      // given back, as every step's check-out is: over many documents the
      // refused ones were a trail of locks nobody was told how to clear
      return refused(b, "The write was refused", errs.map((x) => `${x.field}: ${x.message}`).join("; ") || res.status, true, res.late);
    }
    const comment = `Role reassigned: ${from} → ${dest.email}`;
    const publishes = READER_FACING_STAGES.has(still.live.stage);
    const cin = await checkInStamped({ site: opts.site, listId: d.listId, itemId: d.itemId, serverUrl: d.serverUrl, comment, words: "", major: false, publishes, quiet: true });
    if (cin.late === "unsure") return cin.status;
    if (!cin.ok && (cin.late !== undefined || !/not checked out/i.test(spErrorText(cin.status)))) return refused(b, "Check-in was refused", cin.status, true, cin.late);
    if (publishes) {
      const pub = await publishForReaders({ site: opts.site, listId: d.listId, itemId: d.itemId, serverUrl: d.serverUrl, comment });
      if (pub.words !== "") return `replaced. ${pub.words} Open the document to publish it.${pub.reason !== "" ? ` (${pub.reason.slice(0, 160)})` : ""}`;
    }
    stampNote = cin.stamp !== "" ? notStampedWords(cin.stamp) : "";
    return "";
  };
}

function fieldRow(label: string, control: HTMLElement): HTMLElement {
  const row = el("div", "app-field");
  row.appendChild(el("span", "app-field-label", label));
  row.appendChild(control);
  return row;
}

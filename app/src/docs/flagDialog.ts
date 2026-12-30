// "Flag this document…" (issue 23): the reader's dialog — a review level
// from the site's list, a comment, one optional screenshot (paste, drop
// or pick) — then the row is written and the document's owners get a
// Teams card. No check-out, no SharePoint write: reading is enough.

import { el } from "../../../shared/ui/dom";
// help callouts (docs/help-callouts-plan-2026-12-17.md): the words are in docs/help/documents.md
import { helpName } from "../help/help";
import { helpPopup } from "../../../shared/ui/helpName";
import { openDialog } from "../../../shared/ui/dialog";
import { shrinkImage, fileToDataUrl } from "../../../shared/ui/imageIngest";
import { FlagDoc, raiseFlag } from "./docFlags";
import { flagNotice } from "./docFlagsModel";
import { IMAGE_ACCEPT, imageVerdict, typedImage } from "../imagePick";

export interface FlagDialogOpts {
  host: HTMLElement;
  doc: FlagDoc;
  levels: string[];
  source: "register" | "ingestion";
  /** Who hears: the document's owners, else the controllers. */
  recipients: { name: string; email: string }[];
  recipientsLabel: string;
  /** The link the card opens. */
  link: string;
  /** After the flag is written (the Teams card may still be on its way). */
  onRaised: (flagId: string) => void;
}

export function openFlagDialog(o: FlagDialogOpts): void {
  const dlg = openDialog({
    host: o.host,
    title: `Flag “${o.doc.name}” for review`,
    help: helpPopup("doc.flag"),
    maxWidth: 520,
    buttons: [
      { label: "Cancel", kind: "secondary", onClick: () => dlg.close() },
      { label: "Flag it", kind: "primary", onClick: () => void send() },
    ],
  });
  const level = el("select", "app-input") as HTMLSelectElement;
  for (const l of o.levels) level.appendChild(new Option(l, l));
  const comment = el("textarea", "app-input") as HTMLTextAreaElement;
  comment.rows = 4;
  comment.placeholder = "What needs attention — the owners read this on Teams";
  let shot: File | null = null;
  const shotBox = el("div", "app-issue-shots");
  const zone = el("div", "app-issue-paste", "Paste a screenshot (Ctrl/Cmd+V), drop an image, or");
  const pick = el("input", "") as HTMLInputElement;
  pick.type = "file";
  pick.accept = IMAGE_ACCEPT;
  pick.style.display = "none";
  const pickBtn = el("button", "app-btn app-issue-pick", "choose an image") as HTMLButtonElement;
  pickBtn.type = "button";
  pickBtn.addEventListener("click", () => pick.click());
  zone.appendChild(pickBtn);
  const setShot = (f: File | null) => {
    shot = f;
    shotBox.replaceChildren();
    if (f === null) return;
    const cell = el("div", "app-issue-shot");
    const img = el("img", "") as HTMLImageElement;
    void fileToDataUrl(f).then((u) => (img.src = u));
    img.alt = f.name;
    const rm = el("button", "app-issue-shotrm", "✕") as HTMLButtonElement;
    rm.type = "button";
    rm.title = "Remove";
    rm.addEventListener("click", () => setShot(null));
    cell.append(img, rm);
    shotBox.appendChild(cell);
  };
  // a file that is not taken says why (2026-11-23: a HEIC photo was
  // dropped without a word)
  const shotWhy = el("div", "app-field-hint");
  shotWhy.style.display = "none";
  const take = (f: File | null | undefined) => {
    if (!f) return;
    const v = imageVerdict(f.name, f.type);
    shotWhy.textContent = v.ok ? "" : `⚠ ${v.why}`;
    shotWhy.style.display = v.ok ? "none" : "";
    if (v.ok) setShot(typedImage(f, v.type));
  };
  dlg.root.addEventListener("paste", ((e: ClipboardEvent) => {
    for (const item of e.clipboardData?.items ?? []) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f !== null) take(new File([f], `pasted-${Date.now()}.png`, { type: f.type }));
        e.preventDefault();
      }
    }
  }) as EventListener);
  zone.addEventListener("dragover", (e) => e.preventDefault());
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    take(e.dataTransfer?.files?.[0]);
  });
  pick.addEventListener("change", () => {
    take(pick.files?.[0]);
    pick.value = "";
  });
  const st = el("div", "app-field-hint", o.recipients.length > 0 ? `${o.recipientsLabel} hear about it on Teams.` : "No owner is named on this document — the flag still shows for the controllers.");
  const lab = (t: string) => el("div", "app-field-label", t);
  dlg.body.append(lab("Review level"), helpName("doc.flag.level", level), lab("Comment"), helpName("doc.flag.comment", comment), lab("Screenshot (optional)"), zone, shotWhy, shotBox, pick, st);
  comment.focus();

  let running = false;
  const send = async () => {
    if (running) return;
    if (comment.value.trim() === "") {
      st.textContent = "A comment is needed — say what should be looked at.";
      comment.focus();
      return;
    }
    running = true;
    st.textContent = "Flagging…";
    const file = shot !== null ? await shrinkImage(shot).catch(() => shot!) : null;
    const r = await raiseFlag(o.doc, level.value, comment.value, o.source, file);
    if (r.error !== "") {
      st.textContent = `⚠ ${r.error}`;
      running = false;
      return;
    }
    o.onRaised(r.id);
    if (o.recipients.length === 0) {
      dlg.close();
      return;
    }
    const { currentViewer } = await import("../runtime");
    const me = (currentViewer()?.email ?? "").toLowerCase();
    const others = o.recipients.filter((p) => p.email.toLowerCase() !== me);
    if (others.length === 0) {
      // Teams refuses a chat with yourself (2026-10-26, Kat): the flag
      // is raised and already sits in your own tasks — say so, no error
      st.textContent = "Flagged — it is in your Document tasks under Flags. Teams cannot message you about your own flag.";
      const cancel = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
      if (cancel !== null) cancel.textContent = "Close";
      (dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement | null)?.remove();
      return;
    }
    // The flag is raised. Telling the owners is a HAND-OVER (they now
    // have something to look at), so it is offered and must be answered
    // — on Teams, by email, or "Don't tell them" — and never sent by
    // itself (issue review 2026-12-17, issue 17).
    const n = flagNotice({ level: level.value, docName: o.doc.name, flaggerName: "", comment: comment.value });
    const who = currentViewer()?.name ?? "";
    const closeBtn = dlg.root.querySelector(".ltk-btn-secondary") as HTMLButtonElement | null;
    (dlg.root.querySelector(".ltk-btn-primary") as HTMLButtonElement | null)?.remove();
    for (const c of Array.from(dlg.body.children) as HTMLElement[]) if (c !== st) c.style.display = "none";
    st.textContent = `Flagged${r.warn !== "" ? ` (${r.warn})` : ""}. The owners have not been told yet: choose below.`;
    const { attachNotifyPanel } = await import("./notifyPanel");
    const attached = attachNotifyPanel({
      body: dlg.body,
      heading: "Tell the owners",
      context: {
        recipients: others,
        subject: n.subject,
        message: `${n.message.replace(/^Someone/, who || "Someone")}\n\n${n.quote.label}: ${n.quote.text}`,
        link: o.link,
      },
      mustChoose: {
        noTellWords: "The owners were not told. The flag is in their Document tasks under Flags.",
        onChosen: () => {
          if (closeBtn !== null) {
            closeBtn.disabled = false;
            closeBtn.title = "";
          }
        },
      },
      onSent: (line, ok) => {
        st.textContent = ok ? `Flagged. ${line.replace(/^✓ /, "")}` : "Flagged. The message was not sent: see below.";
      },
    });
    if (closeBtn !== null) {
      closeBtn.textContent = "Close";
      closeBtn.disabled = attached;
      closeBtn.title = attached ? "First choose how to tell them, or press “Don't tell them”" : "";
    }
    if (!attached) dlg.close();
  };
}

// Who is told what, when documents move to a new template. OFFERED every
// time, never sent by itself (../tell.ts).
import { appLinkUrl, docLinkUrlWork } from "../links";
import { offerToTell } from "../tell";
import type { Named, TemplateDoc, TemplateTask } from "./templateTaskModel";

/** What an owner is told of the documents waiting for them. */
export function ownerWords(task: TemplateTask, docs: TemplateDoc[], by: string): { subject: string; text: string } {
  const one = docs.length === 1;
  const names = docs.slice(0, 10).map((d) => `• ${d.name}`).join("\n");
  return {
    subject: one ? `Ready on the new template: ${docs[0].name}` : `${docs.length} documents ready on the new template`,
    text: `Hi — ${by || "A document controller"} has moved ${one ? `“${docs[0].name}”` : `${docs.length} of your documents`} to the template ${task.template.name}. The wording has not changed. Please look at the old and the new side by side and accept ${one ? "it" : "each one"}: Documents, then Document tasks.${one ? "" : `\n\n${names}${docs.length > 10 ? `\n…and ${docs.length - 10} more` : ""}`}`,
  };
}

/** One message an owner, each with their own documents. "" or why not. */
export async function tellOwners(task: TemplateTask, docs: TemplateDoc[], by: string, kind: "teams" | "email"): Promise<string> {
  const { sendNotifyEmail, sendNotifyTeams } = await import("./notify");
  const failed: string[] = [];
  for (const { who, theirs } of byOwner(docs)) {
    const w = ownerWords(task, theirs, by);
    const r = await (kind === "teams" ? sendNotifyTeams([who], w.subject, w.text, appLinkUrl()) : sendNotifyEmail([who], w.subject, w.text, appLinkUrl()));
    if (r.error !== "") failed.push(`${who.name}: ${r.error}`);
  }
  return failed.join("; ");
}

export function byOwner(docs: TemplateDoc[]): { who: Named; theirs: TemplateDoc[] }[] {
  const out = new Map<string, { who: Named; theirs: TemplateDoc[] }>();
  for (const d of docs)
    for (const who of d.owners) {
      const k = who.email.trim().toLowerCase();
      if (k === "") continue;
      const hit = out.get(k) ?? { who, theirs: [] };
      hit.theirs.push(d);
      out.set(k, hit);
    }
  return [...out.values()];
}

/** The owner sent one back: the controller who made the task is offered
 *  the news. */
export const tellRejected = (task: TemplateTask, doc: TemplateDoc, me: Named): Promise<boolean> =>
  offerToTell({
    title: "Rejected. Tell the document controller?",
    to: [{ name: task.createdByName, email: task.createdByEmail }],
    subject: `Not accepted on the new template: ${doc.name}`,
    body: `Hi — I have not accepted “${doc.name}” on the new template (${task.no}).\n\n${doc.comments.filter((c) => c.round === doc.round).map((c) => `• ${c.where !== "" ? `${c.where}: ` : ""}${c.text}`).join("\n")}\n\n${me.name}`,
    link: appLinkUrl(),
  });

export const tellStoodInFor = (task: TemplateTask, doc: TemplateDoc, forWhom: Named[], me: Named, evidence: number): Promise<boolean> =>
  offerToTell({
    title: forWhom.length === 1 ? "Tell the person it was accepted for?" : "Tell the people it was accepted for?",
    to: forWhom,
    subject: `Accepted on your behalf: ${doc.name}`,
    body: `Hi — ${me.name || "A document controller"} accepted “${doc.name}” on the template ${task.template.name} on your behalf in LeanBoard. Its wording has not changed.${evidence > 0 ? " The evidence is on that version in the document's history." : ""} If this was not agreed with you, tell them or a document controller.`,
    link: docLinkUrlWork(doc.listId, doc.itemId),
  });

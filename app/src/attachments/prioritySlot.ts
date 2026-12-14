// A priority's attachments & links, in its popup (issue review
// 2026-12-13, report 1). A priority was the one thing of the three —
// priority, initiative, action — that took no attachment. The same list
// (list.ts): whoever may edit the priority adds, and removes anyone's;
// anyone else who sees it opens, and removes only their own. An org that
// holds the priority as written sees the same list, since it is the
// same priority; a customised copy starts with none.

import { mountAttachments, AttachmentsHandle } from "./list";

export function mountPriorityAttachments(
  host: HTMLElement,
  priorityId: string,
  actor: { whoId: string; who: string },
  /** May edit the priority (manages its org). */
  can: boolean,
  onCount?: (n: number) => void
): AttachmentsHandle {
  return mountAttachments({
    host,
    parent: { kind: "priority", id: priorityId },
    actor,
    canAdd: can && actor.whoId !== "",
    managesParent: can,
    heading: "Attachments & links",
    onCount,
  });
}

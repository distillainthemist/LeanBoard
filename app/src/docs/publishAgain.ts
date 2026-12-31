// Trying a refused publish again (issue review 2026-12-21, issue 3):
// the block a step's dialog shows under its result when SharePoint did
// not publish, and the one road every retry takes. The rules are
// publishState.ts (pure).

import { el } from "../../../shared/ui/dom";
import { spErrorText } from "./model";
import { publishReaderFacing } from "./publish";
import { isPublished } from "./publishRead";
import { MAYBE_PUBLISHED_WORDS, NOT_PUBLISHED_WORDS, oneSentence, refusalLine } from "./publishState";
import type { PublishTarget } from "./publishStep";

export { isPublished };

/** Publish, unless it already is. A publish that ran out of time may
 *  have landed after its dialog gave up on it, and the forms road would
 *  then record a second, empty major version: so the state is read
 *  first. `reason` is SharePoint's, in words. */
export async function publishAgain(t: PublishTarget): Promise<{ ok: boolean; reason: string; already: boolean }> {
  if ((await isPublished(t.site, t.serverUrl)) === true) return { ok: true, reason: "", already: true };
  const pub = await publishReaderFacing(t.site, t.listId, t.itemId, t.serverUrl, t.comment).catch((e: unknown) => ({ ok: false, status: e instanceof Error ? e.message : String(e) }));
  return { ok: pub.ok, reason: pub.ok ? "" : spErrorText(pub.status), already: false };
}

/** Under a step's result line when its publish was refused: SharePoint's
 *  reason, and "Publish again". `reason`: the refusal's raw status. */
export function publishAgainBlock(t: PublishTarget, reason: string, onPublished?: () => void): HTMLElement {
  const box = el("div", "app-docs-pubagain");
  const why = el("div", "app-field-hint app-docs-pubwhy", refusalLine(spErrorText(reason)));
  const again = el("button", "app-btn", "Publish again") as HTMLButtonElement;
  again.type = "button";
  const line = el("span", "app-docs-publine");
  again.addEventListener("click", () => {
    again.disabled = true;
    line.textContent = "Publishing…";
    void publishAgain(t).then((r) => {
      if (r.ok) {
        line.textContent = r.already ? "✓ It is published. Readers see this version." : "✓ Published. Readers now see this version.";
        again.remove();
        why.remove();
        // the line above said it was NOT published: it no longer is so
        const said = box.previousElementSibling;
        const doubt = [NOT_PUBLISHED_WORDS, MAYBE_PUBLISHED_WORDS].find((w) => said instanceof HTMLElement && (said.textContent ?? "").includes(w));
        if (said instanceof HTMLElement && doubt !== undefined) {
          said.textContent = (said.textContent ?? "").replace(doubt, "").replace(/\s+/g, " ").trim();
          if (oneSentence(said.textContent)) said.classList.remove("app-docs-addstatus-warn");
        }
        onPublished?.();
        return;
      }
      again.disabled = false;
      line.textContent = "Still not published.";
      why.textContent = refusalLine(r.reason);
    });
  });
  box.append(why, again, line);
  return box;
}

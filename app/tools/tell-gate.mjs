// Tell gate (issue review 2026-12-17, issue 17). THE RULE, for the whole
// app: a message is never sent as a side effect of doing something else.
// It is OFFERED — on Teams first, by email beside it — and the person
// decides, "Don't tell them" included. Until that round eleven places
// sent a Teams card by themselves: the document hand-overs, the request
// to let a reviewer in, the reviewer let in, an approval on behalf, a
// flag, a tag proposal's answer, an ingestion task, a UAT run, the
// Issues desk's reply and its imported answers.
//
// A message leaves the app through two functions, `sendNotifyTeams` and
// `sendNotifyEmail` (docs/notify.ts). This gate lists the files that
// may call them — each is a place where a person presses a button that
// says it sends, or chooses how people are told — and refuses a call
// anywhere else. A NEW sender does not go on this list by default: it
// offers through `offerToTell` or `tellChoice` (src/tell.ts) or through
// a dialog's own panel (docs/notifyPanel.ts).
//
// Run from app/: node tools/tell-gate.mjs
// Exit 1 on any hit, with the file and line printed.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const SRC = resolve(process.cwd(), "src");

/** Who may send, and why each is a deliberate act. */
const MAY_SEND = new Map([
  ["docs/notify.ts", "the two senders themselves"],
  ["docs/notifyPanel.ts", "a document step's panel: Send on Teams · Send by email · Don't tell them"],
  ["actions/message.ts", "the app's message panel: Send on Teams · Send by email"],
  ["improvement/escalate.ts", "flagging to a sponsor: the channel is chosen in its dialog"],
  ["improvement/revertDialog.ts", "reverting a stage: the channel is chosen in its dialog"],
  ["issues/adminTab.ts", "the Issues desk: sent only from the three answers (tellChoice) and the import's chosen channel"],
  ["docs/ingestionScreen.ts", "“Message assignees…”: a dialog whose one button sends"],
  ["docs/templateTell.ts", "documents sent to their owners: sent only from the three answers (tellChoice)"],
  ["docs/healthReport.ts", "“Teams digest to controllers”: a button that says it sends"],
  ["actions/commentTell.ts", "“Tell the others”: a tick beside the comment"],
]);

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "__tests__" || name === "generated") continue;
      walk(p);
    } else if (p.endsWith(".ts")) files.push(p);
  }
})(SRC);

const CALL = /\b(sendNotifyTeams|sendNotifyEmail)\s*\(/;
const hits = [];
const seen = new Set();
for (const file of files) {
  const rel = relative(SRC, file).split(sep).join("/");
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (!CALL.test(line)) return;
    // the declaration of a sender is not a call
    if (/export\s+(async\s+)?function\s+sendNotify/.test(line)) return;
    seen.add(rel);
    if (!MAY_SEND.has(rel)) hits.push(`${rel}:${i + 1}  ${line.trim().slice(0, 110)}`);
  });
}
// a file on the list that no longer sends is a stale permission
const stale = [...MAY_SEND.keys()].filter((f) => f !== "docs/notify.ts" && !seen.has(f));

if (hits.length > 0 || stale.length > 0) {
  if (hits.length > 0) {
    console.error("tell-gate: a message is sent from a place that is not on the list.\n");
    for (const h of hits) console.error(`  ${h}`);
    console.error(
      "\nA message is never sent as a side effect of another act. Offer it instead:\n" +
        "  · after an act with no dialog of its own  → offerToTell(…)            (src/tell.ts)\n" +
        "  · one message a person, never a group     → tellChoice(…)             (src/tell.ts)\n" +
        "  · inside a dialog, after its step         → attachNotifyPanel(…)      (src/docs/notifyPanel.ts;\n" +
        "                                              mustChoose where work is handed to someone)\n" +
        "Only a place where the person presses a button that SAYS it sends belongs in MAY_SEND (tools/tell-gate.mjs)."
    );
  }
  for (const f of stale) console.error(`tell-gate: ${f} is on the list and sends nothing — take it off (tools/tell-gate.mjs).`);
  process.exit(1);
}
console.log(`tell-gate: OK — ${files.length} files, a message leaves from ${seen.size} places, each a deliberate act`);

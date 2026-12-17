// Settings → Help (help callouts, stage 3), on the in-memory Dataverse:
// the real editor and the real stores, with a save bar of the app's
// shape.
//   ?seed=1   the app already has its own words: one current, one written
//             over shipped words that have since changed, one that breaks
//             the writing rules; a link for one screen and one for every
//             other; three people who have opened help here and there
import "../src/style.css";
import { detectHost } from "../src/runtime";
import { renderHelpSettings } from "../src/help/settingsTab";
import { helpWordsJson, markHelpSeen, saveHelpWordsJson } from "../src/store/config";

const q = new URLSearchParams(location.search);
const host = document.getElementById("host")!;
const msg = document.getElementById("msg")!;
let save: (() => Promise<void>) | null = null;
const ctx = {
  markDirty: () => (msg.textContent = "You have unsaved changes."),
  markClean: () => (msg.textContent = ""),
  registerSave: (fn: () => Promise<void>) => (save = fn),
};
const mount = (): Promise<void> => {
  msg.textContent = "";
  return renderHelpSettings(host, ctx);
};

void (async () => {
  await detectHost();
  if (q.get("seed") === "1") {
    await saveHelpWordsJson(
      JSON.stringify({
        words: {
          "pri.matrix.org": { title: "Whose plan this is", text: "Press it to move to another part of the business.", was: "" },
          "pri.matrix.year": { text: "The year you are looking at.", was: "0ld0ld00" },
          "pri.matrix.more": { text: "Click here to see the goals in a different way, and then pick the one that you want, and then press save, which is done by the system." },
        },
        links: { "pri.matrix": "https://example.com/training/priorities", "": "https://example.com/training" },
      })
    );
    await markHelpSeen("u1", "pri.matrix", "aa:26");
    await markHelpSeen("u1", "pri.popup", "bb:60");
    await markHelpSeen("u2", "pri.matrix", "aa:26");
    await markHelpSeen("u3", "imp.list", "cc:28");
  }
  await mount();
  document.getElementById("save")!.addEventListener("click", () => void save?.());
  document.getElementById("discard")!.addEventListener("click", () => void mount());
  (window as unknown as Record<string, unknown>).__kept = () => helpWordsJson();
})();

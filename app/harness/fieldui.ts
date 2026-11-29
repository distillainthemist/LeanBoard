// The field document interface on made-up data
// (field-interface-plan-2026-11-29.md, stage 2): the real page, a fake
// source (fieldFake.ts). Hash routes as in the app.
import "../src/style.css";
import { mountFieldPage } from "../src/docs/fieldUi/page";
import { deviceStore } from "../src/docs/fieldUi/cache";
import { log, q, source } from "./fieldFake";

const host = document.getElementById("host")!;
let cleanup: (() => void) | null = null;
const mount = () => {
  cleanup?.();
  cleanup = mountFieldPage(host, {
    hash: location.hash === "" ? "#/find/bellbay" : location.hash,
    source,
    navigate: (h) => {
      location.hash = h;
    },
    openApp: () => log.push("open app"),
    // a stand-in logo, so the bar is seen as the app draws it
    logo: () => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 26"><rect width="26" height="26" rx="6" fill="#2563eb"/><text x="34" y="19" font-family="Segoe UI,sans-serif" font-size="15" font-weight="700" fill="#26241f">Pechey</text></svg>'),
    store: q.get("nostore") === "1" ? null : deviceStore(),
  });
};
window.addEventListener("hashchange", mount);
mount();

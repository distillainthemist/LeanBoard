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
    store: q.get("nostore") === "1" ? null : deviceStore(),
  });
};
window.addEventListener("hashchange", mount);
mount();

// The field interface's route (#/find/<interface>/<pick>/…): the page,
// on the live source. Each step is its own hash, so Back — and a
// phone's Back key — goes up one step.

import { deviceStore } from "./cache";
import { mountFieldPage } from "./page";
import { liveSource } from "./source";

export function mountFieldRoute(parent: HTMLElement, hash: string): () => void {
  return mountFieldPage(parent, {
    hash,
    source: liveSource(),
    navigate: (h) => {
      window.location.hash = h;
    },
    // the app's own logo, as the shell's bar holds it once branding has
    // been read (no second read of it here)
    logo: () => document.querySelector<HTMLImageElement>(".app-bar .app-logo")?.src ?? "",
    // "Open full app": the hub, fronting its Documents tab
    openApp: () => {
      window.location.hash = "#/docs";
    },
    store: deviceStore(),
  });
}

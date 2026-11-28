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
    // "Open LeanBoard": the hub, fronting its Documents tab
    openApp: () => {
      window.location.hash = "#/docs";
    },
    store: deviceStore(),
  });
}

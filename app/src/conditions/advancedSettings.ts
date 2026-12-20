// The Advanced winning conditions card's settings builder — a stub while
// the card itself is being seen; the builder follows.
import type { AdvConfig } from "../../../controls/AdvancedConditions/types";

export interface AdvSettingsMount {
  host: HTMLElement;
  boardId: string;
  config: AdvConfig;
  onChanged: (next: AdvConfig) => void;
}

export function mountAdvancedSettings(o: AdvSettingsMount): void {
  o.host.textContent = "";
}

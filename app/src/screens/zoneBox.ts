// The Time zone of a site (Settings → Site cadence), chosen from the
// browser's own list (Ben, 2027-01-01). It was a box any words could be
// typed into, and since a site's zone decides which meeting is today's, a
// word that names none has to be seen: it is said here, and the site's
// meetings go by each person's own clock until one is chosen.

import { isZone, nowAt } from "../../../shared/schema/siteClock";
import { el } from "../../../shared/ui/dom";
import { buildTypeAhead } from "../../../shared/ui/typeAhead";

const two = (v: number): string => String(v).padStart(2, "0");

/** "18:05 Fri" there, now. */
function clockThere(zone: string): string {
  const d = nowAt(zone);
  return `${two(d.getHours())}:${two(d.getMinutes())} ${d.toLocaleDateString(undefined, { weekday: "short" })}`;
}

/** What the line under the box says of what is chosen. */
export function zoneLine(zone: string): string {
  if (zone === "") return "None chosen: meetings go by each person's own clock.";
  return isZone(zone) ? `Now ${clockThere(zone)}` : `“${zone}” is not in the list: meetings go by each person's own clock. Choose one.`;
}

/** The zones a search finds: every word typed is in the name, in any order. */
export function zonesFor(ql: string, all: readonly string[]): string[] {
  const words = ql.replace(/[_/]/g, " ").split(" ").filter((w) => w !== "");
  return all.filter((z) => {
    const name = z.replace(/[_/]/g, " ").toLowerCase();
    return words.every((w) => name.includes(w));
  });
}

export function zoneBox(stored: string, canEdit: boolean, changed: () => void): { el: HTMLElement; value: () => string } {
  let chosen = stored.trim();
  const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone").filter(isZone) : [];
  const line = el("span", "app-field-hint");
  const say = (): void => void (line.textContent = zoneLine(chosen));
  const ta = buildTypeAhead({
    placeholder: "Search time zones, e.g. Hobart",
    label: "Time zone",
    inputClass: "app-input",
    listOnFocus: true,
    keepText: true,
    maxLocal: 50,
    noneWords: "No time zone matches.",
    local: (ql) =>
      // the box holds the chosen one: clicking in lists them all
      zonesFor(ql === chosen.toLowerCase() ? "" : ql, all).map((z) => ({
        label: z,
        sub: clockThere(z),
        run: () => {
          ta.input.value = z;
          if (z === chosen) return;
          chosen = z;
          say();
          changed();
        },
      })),
  });
  ta.input.value = chosen;
  ta.input.disabled = !canEdit;
  // emptied: none. Words left unpicked are no choice, and the box goes
  // back to what will be saved
  ta.input.addEventListener("blur", () => {
    if (ta.input.value.trim() === "" && chosen !== "") {
      chosen = "";
      say();
      changed();
    }
    ta.input.value = chosen;
  });
  const box = el("div", "app-zonebox");
  box.append(ta.el, line);
  say();
  return { el: box, value: () => chosen };
}

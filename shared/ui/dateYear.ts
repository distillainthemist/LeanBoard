// A date box takes a four-digit year and no more (issue review
// 2026-12-02, issue 3; Ben, test walk 2026-12-06). A browser lets the
// year of a date box with no upper limit run to SIX digits — 01/01/202501
// — which no list can filter by and no row can store. Given a limit of
// 9999-12-31 the year field holds four.
//
// One rule for every date box, in the app's own screens and in the
// cards alike: the limit is given as the box takes the cursor, so no
// screen has to remember it. A box that already has a limit keeps it.

/** The limit for a box of this type, or null when it is not a date box. */
export function dateYearLimit(type: string): string | null {
  if (type === "date") return "9999-12-31";
  if (type === "datetime-local") return "9999-12-31T23:59";
  return null;
}

let on = false;

/** Call once as the app starts. */
export function capDateYears(): void {
  if (on) return;
  on = true;
  document.addEventListener(
    "focusin",
    (e) => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement) || t.max !== "") return;
      const limit = dateYearLimit(t.type);
      if (limit !== null) t.max = limit;
    },
    true
  );
}

// Pure (no store import — vitest reaches it): what the viewer is looking
// at, from the route. Quick add's default link and the home of an action
// raised on a card.

const parts = (hash: string): string[] => hash.replace(/^#\/?/, "").split("/");

/** The board on screen ("#/board/<id>/…", "#/edit/<id>/<instance>/<card>"),
 *  or null on the hub, settings and the other screens. */
export function openBoardId(hash: string): string | null {
  const p = parts(hash);
  return (p[0] === "board" || p[0] === "edit") && (p[1] ?? "") !== "" ? decodeURIComponent(p[1]) : null;
}

/** The card on screen as an instance key ("board:card"), "" off the
 *  focused card view. */
export function openCardKey(hash: string): string {
  const p = parts(hash);
  return p[0] === "edit" && (p[1] ?? "") !== "" && (p[3] ?? "") !== "" ? `${decodeURIComponent(p[1])}:${decodeURIComponent(p[3])}` : "";
}

/** The meeting on screen: its planned minute from a board's address, its
 *  record's id from a card's. Both "" where the address names none. */
export function openMeeting(hash: string): { when: string; id: string } {
  const p = parts(hash);
  const at = decodeURIComponent(p[2] ?? "");
  if (p[0] === "board" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(at)) return { when: at.slice(0, 16), id: "" };
  return { when: "", id: p[0] === "edit" && at !== "live" ? at : "" };
}

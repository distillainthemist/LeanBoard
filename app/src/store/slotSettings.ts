// A card writing its OWN settings (a trend card's link to a value driver),
// where the card IS: in a meeting whose layout was adjusted, that meeting's
// layout; anywhere else, the board's (2026-12-31: always the board's, where
// a card added to one meeting is not).

import { getBoard, patchedSlot, saveManifest } from "./boards";
import { bumpChange } from "./changes";
import { getInstance, saveInstanceManifest } from "./instances";
import { parseManifest, serializeManifest } from "./mappers";

/** Merge `patch` into the card's settings. A key set to undefined goes.
 *  `meeting`: the open meeting's record, "" or "live" for none. */
export async function patchCardSettings(meeting: string, boardId: string, cardId: string, patch: Record<string, unknown>): Promise<void> {
  if (meeting !== "" && meeting !== "live") {
    const m = await getInstance(meeting);
    if (!m) throw new Error("This meeting could not be read");
    if (m.manifestRaw.trim().startsWith("{")) return saveInstanceManifest(meeting, serializeManifest(patchedSlot(parseManifest(m.manifestRaw), cardId, patch)), boardId);
  }
  bumpChange("boards"); // laid over the layout as it stands, not a minute old
  const board = await getBoard(boardId);
  if (!board) throw new Error("This board could not be read");
  await saveManifest(board.id, patchedSlot(parseManifest(board.manifestRaw), cardId, patch));
}

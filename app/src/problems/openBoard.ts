// A problem that is an INITIATIVE now opens its BOARD, wherever its row
// is pressed — the card, or "Past problems" (Ben, 2026-12-16: a past
// problem that was an initiative opened the problem's own popup, and
// not the closed initiative's board). One place does the going.

/** Go to an initiative's board, remembering where from for its crumb. */
export function openInitiativeBoard(boardId: string): void {
  if (boardId === "") return;
  void Promise.all([import("../links"), import("../improvement/boardOrigin")]).then(([l, b]) => {
    b.rememberBoardOrigin(window.location.hash);
    window.location.hash = l.boardHash(boardId);
  });
}

// A number against its target: ONE rule, wherever the app colours a figure
// (the values grid, a metric's tile, a number on the Advanced winning
// conditions card). Pure.

export type NumberRag = "green" | "amber" | "red";

/** Direction from the limits themselves (the metric rule: lower only →
 *  higher is better; upper only → lower; both → within). `plan` is the
 *  target. Past a limit is red; the target met is green; between them,
 *  amber. null = nothing to judge by. */
export function ragFor(actual: number | null, plan: number | null, lsl: number | null, usl: number | null): NumberRag | null {
  if (actual === null) return null;
  if ((usl !== null && actual > usl) || (lsl !== null && actual < lsl)) return "red";
  if (plan === null) return null;
  if (lsl !== null && usl !== null) return "green";
  if (usl !== null && lsl === null) return actual <= plan ? "green" : "amber";
  return actual >= plan ? "green" : "amber";
}

/** The site palette's key each paints with: never a colour of its own. */
export const RAG_PALETTE: Record<NumberRag, string> = { green: "good", amber: "atrisk", red: "issue" };

// People SharePoint names in a column without an e-mail address (a group,
// an account with no mailbox). The app writes people by address, so a
// list holding one cannot be written whole: it was written without them
// (Ben, 2026-12-31, "Fix the 35"). Bulk change already left such a
// document alone. Pure.

/** The names in a row's column that came without an address (rows.ts). */
export function unmailedIn(values: Record<string, string>, internal: string): string[] {
  return (values[`${internal}#nomail`] ?? "").split(";").map((s) => s.trim()).filter((s) => s !== "");
}

/** Why a list of people is not saved: "Approvers: Sam Old has no …". */
export function unmailedWords(column: string, names: string[]): string {
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${column}: ${who} ${names.length === 1 ? "has" : "have"} no e-mail address in SharePoint, and saving this list from here would take them off it. Change it on the SharePoint site.`;
}

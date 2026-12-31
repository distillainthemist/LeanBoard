// May this name be given to a company, a site, a department, an area or a
// team? Names are compared without case, accents or outer spaces: that is
// how Dataverse finds a site's row, so "weipa" IS Weipa to a save. Until
// 2026-12-31 only a live name in the same letters was refused, and adding a
// site under an archived one's name wrote an empty tree over it. Pure.

const plain = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
export const sameName = (a: string, b: string): boolean => plain(a) === plain(b);

/** "" when it may, else why not, in words for a person. `from`: the name
 *  it has now (a rename), which may take other capitals. */
export function nameProblem(o: { kind: "company" | "site" | "department" | "area" | "team"; name: string; live: readonly string[]; archived: boolean; from?: string }): string {
  const name = o.name.trim();
  const a = o.kind === "area" ? "An" : "A";
  if (name.includes("|")) return `${a} ${o.kind}'s name cannot contain “|”.`;
  if (o.from !== undefined && sameName(name, o.from)) return "";
  const taken = o.live.find((x) => sameName(x, name));
  if (taken !== undefined) return `There is already ${a.toLowerCase()} ${o.kind} called “${taken}”.`;
  if (o.archived) return `“${name}” is archived. Restore it at the foot of this page, or choose another name.`;
  return "";
}

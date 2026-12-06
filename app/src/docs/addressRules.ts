// The candidate ways of making text safe in the ADDRESS of a SharePoint
// request — the measuring step of the 2026-12-06 issue round (report 1).
//
// The fault, proven on dev: a comment or a name is written into the
// address with only its apostrophes doubled, so a `#` ends the address
// and a `?` starts its query. Which cure works cannot be reasoned out,
// because the connector may or may not encode the address a second
// time. So the Settings write probe tries each candidate below against
// SharePoint and says which carried the text exactly as typed.
//
// Pure: no SharePoint, no generated services — the probe that sends the
// requests is `addressProbe.ts`. Once the rule is chosen the losers
// leave this file.

/** One of every character that could break an address, plus the ones
 *  that work today and must keep working. `%2B` is deliberate: it is a
 *  percent followed by two hex digits, so anything that decodes the
 *  address twice turns it into a `+` and the read-back shows it. No `?`
 *  here, because SharePoint forbids one in a file name. */
export const AWKWARD = "#2 100%2B R&D + it's café";

/** The same, with the `?` a comment may hold. */
export const AWKWARD_COMMENT = `Is this ok? ${AWKWARD}`;

export interface AddressRule {
  /** Short, and what the summary line prints. */
  key: string;
  /** In words, for the result row. */
  name: string;
  make: (value: string) => string;
}

/** What every rule does first, and all that today's rule does. */
const doubled = (s: string): string => s.replace(/'/g, "''");

/** The candidates, in the order agreed in the walk (2026-12-06): the
 *  first that carries every name and comment as typed is the rule.
 *  "today" is the control — it must fail, or the measure measures
 *  nothing. "1b" is candidate 1 for a value that is a path. */
export const ADDRESS_RULES: AddressRule[] = [
  { key: "today", name: "as today", make: doubled },
  { key: "1", name: "every character coded", make: (v) => encodeURIComponent(doubled(v)) },
  {
    key: "1b",
    name: "every character coded, slashes kept",
    make: (v) => encodeURIComponent(doubled(v)).replace(/%2F/g, "/"),
  },
  {
    key: "2",
    name: "only % # ? coded",
    make: (v) =>
      doubled(v).replace(/[%#?]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`),
  },
];

export const ruleByKey = (key: string): AddressRule => {
  const r = ADDRESS_RULES.find((x) => x.key === key);
  if (r === undefined) throw new Error(`no address rule "${key}"`);
  return r;
};

/** One measured attempt: which road, which rule, and whether the text
 *  arrived as typed. */
export interface AddressOutcome {
  road: string;
  rule: string;
  ok: boolean;
}

/** Every outcome on one line, road by road, in the order they ran:
 *  "open today✗ 1✓ 1b✓ 2✓ | add today✗ 1✗ 2✗". The line Ben reads back. */
export function summariseOutcomes(outcomes: AddressOutcome[]): string {
  const roads: string[] = [];
  for (const o of outcomes) if (!roads.includes(o.road)) roads.push(o.road);
  return roads
    .map(
      (road) =>
        `${road} ` +
        outcomes
          .filter((o) => o.road === road)
          .map((o) => `${o.rule}${o.ok ? "✓" : "✗"}`)
          .join(" ")
    )
    .join(" | ");
}

/** What to say about a name that was meant to exist. `found` is every
 *  name the folder really holds; `tag` is the prefix only this attempt
 *  used, so a name that arrived changed can still be attributed. */
export function nameVerdict(
  wanted: string,
  tag: string,
  found: string[]
): { ok: boolean; detail: string } {
  if (found.includes(wanted)) return { ok: true, detail: "arrived as typed" };
  // the space keeps "a-1" from claiming a name that "a-1b" made
  const near = found.find((n) => n.startsWith(`${tag} `) || n === tag);
  return near !== undefined
    ? { ok: false, detail: `arrived changed, as “${near}”` }
    : { ok: false, detail: "accepted, but nothing by that name was made" };
}

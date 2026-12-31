// A length of time as people write it in a value stream map ("45 s",
// "10 min", "1.5 h", "2 days", "1 h 30 min"), so that waiting and
// processing can be added (2026-12-31). A day is 24 hours: what waits,
// waits around the clock (Ben). Pure.

const UNITS: [RegExp, number][] = [
  [/^(s|secs?|seconds?)$/, 1],
  [/^(m|mins?|minutes?)$/, 60],
  [/^(h|hrs?|hours?)$/, 3600],
  [/^(d|days?)$/, 86_400],
  [/^(w|wks?|weeks?)$/, 604_800],
];

/** The seconds it says, or null when it is not a time: no unit, a count
 *  ("200 pcs"), a range. */
export function parseSpan(raw: string | undefined): number | null {
  // "45 s/pc", "45 s per box", "2 days (200 pcs)": what follows says of what
  const text = (raw ?? "").toLowerCase().trim().replace(/^[~≈]\s*/, "").replace(/\s*(\/|\(|\bper\b|\beach\b).*$/, "");
  if (text === "") return null;
  let total = 0;
  let rest = text;
  while (rest !== "") {
    const m = /^(\d+(?:,\d{3})*(?:[.,]\d+)?)\s*([a-z]+)\.?[\s,]*/.exec(rest);
    const unit = m ? UNITS.find(([is]) => is.test(m[2])) : undefined;
    if (!m || !unit) return null;
    total += Number(m[1].replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".")) * unit[1];
    rest = rest.slice(m[0].length);
  }
  return Number.isFinite(total) ? total : null;
}

/** Seconds as people say them, in the two largest units that count. */
export function spanWords(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`;
  const parts: string[] = [];
  let left = Math.round(seconds);
  for (const [size, name] of [[86_400, "day"], [3600, "h"], [60, "min"], [1, "s"]] as const) {
    const n = Math.floor(left / size);
    left -= n * size;
    if (n > 0) parts.push(name === "day" ? `${n} day${n === 1 ? "" : "s"}` : `${n} ${name}`);
  }
  return parts.slice(0, 2).join(" ");
}

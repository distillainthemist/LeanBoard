// Where the time goes when a screen opens (issue review 2026-12-08,
// report 16; Priorities first, the hub and the boards since 2026-12-29).
// The screen marks every read it makes — its name, how long it took, how
// many rows came back, whether the 60-second memory served it — and a
// super admin reads the list behind one small figure (`loadReadout.ts`),
// and copies it. Production's 6 to 12 seconds could not be
// pinned on a read from the browser's tools: every Dataverse read
// travels as "$batch" and the address never names the table.
//
// SDK-free and DOM-free on purpose, so the summary carries tests.

export interface LoadMark {
  /** What was read, in words ("Saved cards on initiative boards"). */
  name: string;
  /** From the moment it was asked for to the moment it came back. With
   *  the reads started together this includes time spent queued. */
  ms: number;
  /** Rows (or entries) returned; null where a count means nothing. */
  rows: number | null;
  /** Served from the screen's 60-second memory: no request was made. */
  remembered: boolean;
  /** The read refused or broke; the screen carried on without it. */
  failed?: boolean;
}

export const now = (): number => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());

/** A default row count: a list's length, a map's size, else nothing. */
export function rowsOf(v: unknown): number | null {
  if (Array.isArray(v)) return v.length;
  if (v instanceof Map || v instanceof Set) return v.size;
  return null;
}

/** "6.2 s" — one decimal, never a negative. */
export function seconds(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
}

/** Slowest first; reads of equal time keep the order they were asked in. */
export function slowestFirst(marks: LoadMark[]): LoadMark[] {
  return marks.map((m, i) => ({ m, i })).sort((a, b) => b.m.ms - a.m.ms || a.i - b.i).map((x) => x.m);
}

/** The words after a read's figures: "remembered", "failed", or none. */
export function markNote(m: LoadMark): string {
  return m.failed ? "failed" : m.remembered ? "remembered" : "";
}

/**
 * The copyable text: a head line (version, moment, total), then one line
 * a read, slowest first. Tab-separated, so it pastes into a sheet as
 * columns and reads as columns in a message.
 */
export function loadTimingText(meta: { screen: string; version: string; when: string; totalMs: number }, marks: LoadMark[]): string {
  const lines = [`LeanBoard ${meta.version} · ${meta.screen} load · ${meta.when} · ${seconds(meta.totalMs)} to first paint`, ["Read", "Seconds", "Rows", ""].join("\t")];
  for (const m of slowestFirst(marks)) lines.push([m.name, (Math.max(0, m.ms) / 1000).toFixed(1), m.rows === null ? "" : String(m.rows), markNote(m)].join("\t"));
  return lines.join("\n");
}

/** One opening of one screen, being timed. */
export interface LoadClock {
  /** Run a read and mark it: its name, its time, its rows. */
  timed: <T>(name: string, run: () => Promise<T>, o?: { remembered?: boolean; rows?: (v: T) => number | null }) => Promise<T>;
  marks: LoadMark[];
  /** The screen is drawn. Said again, the later moment stands. */
  drawn: () => void;
  /** null until it is drawn. */
  total: () => number | null;
}

export function loadClock(): LoadClock {
  const start = now();
  const marks: LoadMark[] = [];
  let total: number | null = null;
  return {
    timed: (name, run, o = {}) => {
      const at = now();
      const remembered = o.remembered ?? false;
      const read = run();
      // a handler on BOTH sides: a read that fails is marked, and is
      // never an unhandled rejection while it waits to be collected
      read.then(
        (v) => marks.push({ name, ms: now() - at, rows: (o.rows ?? rowsOf)(v), remembered }),
        () => marks.push({ name, ms: now() - at, rows: null, remembered, failed: true })
      );
      return read;
    },
    marks,
    drawn: () => void (total = now() - start),
    total: () => total,
  };
}

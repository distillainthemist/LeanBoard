export interface ParsedHelpCallout {
  id: string;
  title: string;
  text: string;
  /** "", or the edge the marker sits on: left, right, top, bottom. */
  at: string;
  /** "", or the callout this one is a part of where its name does not say. */
  in: string;
  /** "", or the callout whose title and words this one takes. */
  same: string;
  use?: undefined;
}
/** "### use shared.x": that shared callout and every part of it. */
export interface ParsedHelpUse {
  use: string;
}
export interface ParsedHelpSurface {
  id: string;
  title: string;
  allow?: string[];
  covers: string[];
  callouts: (ParsedHelpCallout | ParsedHelpUse)[];
}
export interface ParsedHelp {
  prefix: string;
  /** Avoided words this file may use: names on its own screens. */
  allow?: string[];
  surfaces: ParsedHelpSurface[];
  errors: string[];
}
export interface ResolvedHelpCallout {
  id: string;
  title: string;
  text: string;
  at: string;
  in: string;
}
export interface ResolvedHelpSurface {
  id: string;
  title: string;
  covers: string[];
  callouts: ResolvedHelpCallout[];
}
export interface StyleFault {
  rule: string;
  firm: boolean;
  detail: string;
}
export const SHARED: string;
export function parseHelpMarkdown(text: string, file?: string): ParsedHelp;
export function resolveHelp(files: ParsedHelp[]): { files: { prefix: string; surfaces: ResolvedHelpSurface[] }[]; errors: string[] };
export function helpRev(surface: { title: string; callouts: { id: string; title: string; text: string; at?: string; in?: string }[] }): string;
export function helpShape(surface: { callouts: { id: string }[] }): string;
export const COMMAND_WORDS: string[];
export const AVOID_WORDS: Record<string, string>;
export const LIMITS: { sentences: number; titleWords: number; instructionWords: number; descriptionWords: number; share: number };
export function sentencesOf(text: string): string[];
export function wordsOf(sentence: string): string[];
export function isInstruction(sentence: string): boolean;
export function styleFaults(callout: { title: string; text: string }, allow?: string[]): StyleFault[];
export function styleReport(surfaces: ParsedHelpSurface[]): { total: number; passing: number; share: number; faults: (StyleFault & { id: string })[] };

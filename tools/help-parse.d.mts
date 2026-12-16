export interface ParsedHelpCallout {
  id: string;
  title: string;
  text: string;
  /** "", or the edge the marker sits on: left, right, top, bottom. */
  at: string;
}
export interface ParsedHelpSurface {
  id: string;
  title: string;
  covers: string[];
  callouts: ParsedHelpCallout[];
}
export interface ParsedHelp {
  prefix: string;
  surfaces: ParsedHelpSurface[];
  errors: string[];
}
export interface StyleFault {
  rule: string;
  firm: boolean;
  detail: string;
}
export function parseHelpMarkdown(text: string, file?: string): ParsedHelp;
export function helpRev(surface: Pick<ParsedHelpSurface, "title" | "callouts">): string;
export const COMMAND_WORDS: string[];
export const AVOID_WORDS: Record<string, string>;
export const LIMITS: { sentences: number; titleWords: number; instructionWords: number; descriptionWords: number; share: number };
export function sentencesOf(text: string): string[];
export function wordsOf(sentence: string): string[];
export function isInstruction(sentence: string): boolean;
export function styleFaults(callout: Pick<ParsedHelpCallout, "title" | "text">): StyleFault[];
export function styleReport(surfaces: ParsedHelpSurface[]): { total: number; passing: number; share: number; faults: (StyleFault & { id: string })[] };

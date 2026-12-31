import type { Passage, Proof } from './types.js';

const MIN_OVERLAP = 12;
const MAX_OVERLAP = 120;
const HEADING_LINE = /^(#.*)\n/gm;
const LINE_BREAK = /(?<=[.!?])(?<!(?:^|\n)\s*\d+\.)\s+|\n{2,}|\n(?=\s*(?:[-*+•#|]|\d+[.)]\s))/;

function overlapOf(before: string, after: string): number {
  for (let length = Math.min(MAX_OVERLAP, before.length, after.length); length >= MIN_OVERLAP; length--) {
    if (before.endsWith(after.slice(0, length))) return length;
  }
  return 0;
}

export function joinPassages(texts: string[]): string {
  return texts.reduce((document, text) => {
    if (!document) return text;
    const overlap = overlapOf(document, text);
    return overlap > 0 ? document + text.slice(overlap) : `${document}\n\n${text}`;
  }, '');
}

export function linesOf(passages: Passage[]): Proof[] {
  return passages.flatMap(({ number, text }) =>
    text
      .replace(HEADING_LINE, '$1\n\n')
      .split(LINE_BREAK)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((quote) => ({ passage: number, quote })),
  );
}

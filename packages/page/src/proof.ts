import { CELL_SEPARATOR } from './parse.js';
import type { Check, Passage, Proof, Sentence } from './types.js';

const MIN_OVERLAP = 0.6;
const MAX_JOINED_SENTENCES = 3;
const MIN_NEW_WORDS = 2;
const MIN_QUOTE_LENGTH = 3;
const NUMBER = /\d+(?:[.,:]\d+)*/g;
const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
];
const SMALL_WORDS = new Set(
  'a an and are as at be but by can do for from get has have in is it its of on or that the their then this to was when will with you your we our they'.split(' '),
);

export type Span = { start: number; end: number };
export type CriticFinding = {
  sentence: number;
  verdict: Check['verdict'];
  proofs: Proof[];
  note: string;
};

function plainCharacter(character: string): string {
  if (/[‐‑‒–—−]/.test(character)) return '-';
  if (/[‘’]/.test(character)) return "'";
  if (/[“”]/.test(character)) return '"';
  return character.toLowerCase();
}

function flatten(text: string): { flat: string; positions: number[] } {
  let flat = '';
  const positions: number[] = [];
  for (let index = 0; index < text.length; index++) {
    const character = text[index] ?? '';
    if (/\s/.test(character)) {
      if (flat.endsWith(' ') || flat === '') continue;
      flat += ' ';
      positions.push(index);
      continue;
    }
    for (const plain of plainCharacter(character)) {
      flat += plain;
      positions.push(index);
    }
  }
  return { flat, positions };
}

export function findQuote(text: string, quote: string): Span | null {
  const haystack = flatten(text);
  const needle = flatten(quote).flat.replace(/^["'.\s]+|["'.\s]+$/g, '');
  if (needle.length < MIN_QUOTE_LENGTH) return null;
  const at = haystack.flat.indexOf(needle);
  if (at === -1) return null;
  const start = haystack.positions[at];
  const last = haystack.positions[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  return { start, end: last + 1 };
}

function wordsOf(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\d]+(?:[.,:]\d+)?/gu) ?? [];
  return words
    .filter((word) => !SMALL_WORDS.has(word))
    .map((word) => {
      const value = NUMBER_WORDS.indexOf(word);
      if (value !== -1) return String(value);
      return word.length > 3 ? word.replace(/(?:es|s)$/, '') : word;
    });
}

function matchingSentences(claim: string, passage: Passage): Proof[] {
  const wanted = new Set(wordsOf(claim));
  if (wanted.size === 0) return [];
  const candidates = passage.text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((candidate) => candidate.replace(/^#+\s*/, '').trim())
    .map((quote) => ({ quote, shared: new Set(wordsOf(quote).filter((word) => wanted.has(word))) }));

  const covered = new Set<string>();
  const proofs: Proof[] = [];
  while (proofs.length < MAX_JOINED_SENTENCES) {
    const gains = candidates.map(({ shared }) => [...shared].filter((word) => !covered.has(word)).length);
    const gain = Math.max(0, ...gains);
    const best = candidates[gains.indexOf(gain)];
    if (!best || gain < Math.min(MIN_NEW_WORDS, wanted.size)) break;
    best.shared.forEach((word) => covered.add(word));
    proofs.push({ passage: passage.number, quote: best.quote });
  }
  return covered.size / wanted.size >= MIN_OVERLAP ? proofs : [];
}

function cellWithoutSource(row: string, proofs: Proof[]): string | null {
  const known = new Set(wordsOf(proofs.map(({ quote }) => quote).join(' ')));
  const [, ...cells] = row.split(CELL_SEPARATOR);
  const isMissing = (cell: string): boolean => {
    const words = [...new Set(wordsOf(cell))];
    return words.length > 0 && words.filter((word) => known.has(word)).length / words.length < MIN_OVERLAP;
  };
  return cells.find(isMissing) ?? null;
}

function confirmProof(proof: Proof, passages: Passage[]): Proof[] {
  const ordered = [...passages].sort(
    (a, b) => Number(b.number === proof.passage) - Number(a.number === proof.passage),
  );
  for (const passage of ordered) {
    const span = findQuote(passage.text, proof.quote);
    if (span) return [{ passage: passage.number, quote: passage.text.slice(span.start, span.end) }];
  }
  const named = passages.find((passage) => passage.number === proof.passage);
  return named ? matchingSentences(proof.quote, named) : [];
}

function normalNumber(value: string): string {
  return value.replace(',', '.').replace(/^0+(?=\d)/, '');
}

function numbersIn(text: string): Set<string> {
  const digits = (text.match(NUMBER) ?? []).map(normalNumber);
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const spelled = words.map((word) => NUMBER_WORDS.indexOf(word)).filter((value) => value !== -1);
  return new Set([...digits, ...spelled.map(String)]);
}

function unknownNumber(claim: string, sources: string[]): string | null {
  const known = numbersIn(sources.join(' '));
  return (claim.match(NUMBER) ?? []).find((value) => !known.has(normalNumber(value))) ?? null;
}

function uniqueProofs(proofs: Proof[]): Proof[] {
  const seen = new Set<string>();
  return proofs.filter((proof) => {
    const key = `${proof.passage}:${proof.quote}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function checkSentence(
  sentence: Sentence,
  finding: CriticFinding | undefined,
  passages: Passage[],
  task: string,
): Check {
  const result = (verdict: Check['verdict'], proofs: Proof[], note: string): Check => ({
    sentence: sentence.id,
    verdict,
    proofs,
    note,
  });

  if (finding?.verdict === 'unsupported') {
    return result('unsupported', [], finding.note || 'The documents do not say this.');
  }

  const confirmed = uniqueProofs(
    (finding?.proofs ?? []).flatMap((proof) => confirmProof(proof, passages)),
  );
  const cited = passages.filter((passage) => sentence.cites.includes(passage.number));
  const proofs =
    confirmed.length > 0
      ? confirmed
      : cited.flatMap((passage) => matchingSentences(sentence.text, passage));

  const evidence = passages
    .filter((passage) => proofs.some((proof) => proof.passage === passage.number))
    .map((passage) => passage.text);
  const stray = unknownNumber(sentence.text, [...evidence, task]);
  if (stray) return result('unsupported', proofs, `The number ${stray} is not in the source.`);

  if (confirmed.length > 0) return result('proved', confirmed, '');
  const missing = cellWithoutSource(sentence.text, proofs);
  if (proofs.length > 0 && missing) return result('unsupported', proofs, `“${missing}” was not found in the source.`);
  if (proofs.length > 0) return result('unchecked', proofs, 'The critic did not check this. The words only look alike.');
  if (finding?.verdict === 'plain') return result('plain', [], '');
  return result('unsupported', [], 'No matching words were found in the documents.');
}

export function checkSentences(
  sentences: Sentence[],
  findings: CriticFinding[],
  passages: Passage[],
  task: string,
): Check[] {
  const bySentence = new Map(findings.map((finding) => [finding.sentence, finding]));
  return sentences.map((sentence) => checkSentence(sentence, bySentence.get(sentence.id), passages, task));
}

export type Passage = {
  number: number;
  documentId: string;
  documentTitle: string;
  text: string;
};

export type Proof = { passage: number; quote: string };

export type Verdict = 'proved' | 'unchecked' | 'unsupported' | 'plain';

export type Check = {
  sentence: number;
  verdict: Verdict;
  proofs: Proof[];
  note: string;
};

export type Sentence = { id: number; text: string; cites: number[] };

export type Block =
  | { kind: 'title' | 'heading' | 'subheading'; text: string }
  | { kind: 'paragraph'; sentences: Sentence[] }
  | { kind: 'list'; ordered: boolean; items: Sentence[][] }
  | { kind: 'table'; head: string[]; rows: Sentence[] };

export type Page = Block[];

export type CheckedText = { markdown: string; checks: Check[] };

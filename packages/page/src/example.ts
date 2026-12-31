import data from './example.json';
import type { Check, Passage } from './types.js';

export type ExampleDraft = {
  version: number;
  markdown: string;
  checks: Check[];
  score: number | null;
  feedback: string | null;
  request: string | null;
};

export type ExamplePage = {
  prompt: string;
  status: 'complete' | 'review';
  result: string | null;
  recalled: { rules: string[]; pages: string[] };
  learned: string[];
  research: { queries: string[]; passages: Passage[] };
  drafts: ExampleDraft[];
};

export type Example = {
  documents: { title: string; text: string }[];
  pages: ExamplePage[];
  rules: { rule: string; learnedFrom: string | null }[];
  memories: string[];
};

export const example = data as Example;

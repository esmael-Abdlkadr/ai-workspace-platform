import { example, type ExampleDraft, type ExamplePage } from '@workspace/page/example';
import { parsePage, sentencesOf, type Check, type Passage } from '@workspace/page';
import { inksOf } from '@/lib/inks';
import type { Source } from '@/components/desk/types';

export type ExampleText = Source & { text: string };
export type ExampleSheet = { markdown: string; checks: Check[]; passages: Passage[] };

export function exampleTexts(): ExampleText[] {
  const inks = inksOf(example.documents.map(({ title }) => title));
  return example.documents.map(({ title, text }) => ({ id: title, title, text, ink: inks.get(title) ?? '' }));
}

export function examplePage(): { page: ExamplePage; first: ExampleDraft; last: ExampleDraft } {
  const [page] = example.pages;
  const first = page?.drafts[0];
  const last = page?.drafts.at(-1);
  if (!page || !first || !last) throw new Error('The example has no page');
  return { page, first, last };
}

export function sectionOf(draft: ExampleDraft, heading: string, passages: Passage[]): ExampleSheet {
  const parts = draft.markdown.split(/(?=^## )/m);
  const index = parts.findIndex((part) => part.startsWith(`## ${heading}`));
  const markdown = parts[index] ?? '';
  const before = sentencesOf(parsePage(parts.slice(0, index).join(''))).length;
  const size = sentencesOf(parsePage(markdown)).length;
  const checks = draft.checks
    .filter(({ sentence }) => sentence > before && sentence <= before + size)
    .map((check) => ({ ...check, sentence: check.sentence - before }));
  return { markdown, checks, passages };
}

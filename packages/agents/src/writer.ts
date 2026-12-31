import type { Recalled } from '@workspace/db';
import type { Passage } from '@workspace/page';
import { askModel } from './base.js';
import { describePassages } from './researcher.js';

const SYSTEM_PROMPT = `You write clear pages from numbered passages of a company's documents. Return markdown only.

Facts:
- Use only facts that the passages state. Never add tips, options, channels, reasons or promises
- End every sentence, list item and table row with the number of the passage it comes from, like this: The label is free [2].
- Keep the conditions of a fact, for example the order size it is for
- Do not calculate new numbers and do not join facts in a way the passages do not
- Write only what answers the task. Leave every other fact out, even when it is true
- If the passages do not answer a part of the task, leave that part out

Form:
- Start with one # title, use ## sections, and stay under 350 words
- Write short, plain sentences with one fact each. No sales language, no bold text, no introduction about the page
- When the task asks to compare things, use one table. Do not use tables for anything else. Fill a cell only with what a passage says about that column, and leave a row out when a cell would be a guess`;

export type WriterInput = {
  task: string;
  passages: Passage[];
  recalled: Recalled;
  previous?: { markdown: string; corrections: string[] };
  onText?: (textSoFar: string) => void;
};

function describeMemory({ rules, pages }: Recalled): string {
  const parts = [
    rules.length > 0 ? `Style rules this team asked for before. Follow them:\n${rules.map((rule) => `- ${rule}`).join('\n')}` : '',
    pages.length > 0
      ? `Earlier pages of this team. Use the same words for the same things, but take no facts from them:\n${pages.join('\n')}`
      : '',
  ];
  return parts.filter(Boolean).join('\n\n');
}

function describePrevious(previous: WriterInput['previous']): string {
  if (!previous) return '';
  return `Your previous draft:\n${previous.markdown}\n\nChange this, and keep everything else:\n${previous.corrections.map((item) => `- ${item}`).join('\n')}`;
}

export async function write({ task, passages, recalled, previous, onText }: WriterInput): Promise<string> {
  const user = [
    `Task: ${task}`,
    `Passages:\n${describePassages(passages)}`,
    describeMemory(recalled),
    describePrevious(previous),
    'Write the page now.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const answer = await askModel({
    tier: 'strong',
    maxTokens: 2500,
    system: SYSTEM_PROMPT,
    user,
    ...(onText ? { onText } : {}),
  });
  return answer.replace(/^```(?:markdown|md)?\n|\n```$/g, '').trim();
}

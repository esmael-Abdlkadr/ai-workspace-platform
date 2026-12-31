import { z } from 'zod';
import {
  listStyleRules,
  logger,
  savePageMemory,
  saveStyleRule,
  searchPageMemories,
  type Recalled,
} from '@workspace/db';
import { parsePage, sentencesOf, titleOf } from '@workspace/page';
import { embedQuery, embedTexts } from '@workspace/rag';
import { askModel, readJson } from './base.js';

const MAX_RULES = 12;
const MAX_PAGES = 2;
const MIN_SIMILARITY = 0.6;
const PAGE_MEMORY_LENGTH = 600;

const SYSTEM_PROMPT = `A person read a draft and asked for changes. Find what they will want on every future page: length, tone, words, layout. Leave out wishes about the content of this one page.
Return a JSON array with 0 to 2 short rules, each a complete instruction, for example ["Keep sentences under 15 words"]. Return [] when nothing is about style.`;

const RulesSchema = z.array(z.string().trim().min(3).max(160)).max(4);

export async function recall(task: string, workspaceId: string): Promise<Recalled> {
  const [rules, pages] = await Promise.all([
    listStyleRules(workspaceId),
    embedQuery(task).then((embedding) => searchPageMemories(embedding, workspaceId, MAX_PAGES, MIN_SIMILARITY)),
  ]);
  return {
    rules: rules.slice(0, MAX_RULES).map(({ rule }) => rule),
    pages: pages.map(({ content }) => content),
  };
}

async function findRules(requests: string[]): Promise<string[]> {
  if (requests.length === 0) return [];
  const answer = await askModel({
    tier: 'fast',
    maxTokens: 400,
    system: SYSTEM_PROMPT,
    user: `Changes the person asked for:\n${requests.map((request) => `- ${request}`).join('\n')}`,
  });
  return RulesSchema.parse(readJson(answer)).slice(0, 2);
}

function shorten(text: string): string {
  if (text.length <= PAGE_MEMORY_LENGTH) return text;
  const lastSentence = text.lastIndexOf('. ', PAGE_MEMORY_LENGTH - 1);
  return text.slice(0, lastSentence > 0 ? lastSentence + 1 : PAGE_MEMORY_LENGTH);
}

async function rememberPage(task: string, markdown: string, workspaceId: string): Promise<void> {
  const page = parsePage(markdown);
  const text = sentencesOf(page)
    .map((sentence) => sentence.text)
    .join(' ');
  const content = shorten(`${titleOf(page) ?? task}: ${text}`);
  const [embedding] = await embedTexts([content]);
  if (embedding) await savePageMemory({ workspaceId, content, embedding });
}

export async function remember(
  input: { task: string; markdown: string; requests: string[] },
  workspaceId: string,
): Promise<string[]> {
  const [rules] = await Promise.all([
    findRules(input.requests).catch((error: unknown) => {
      logger.warn({ err: error }, 'No style rules were learned');
      return [];
    }),
    rememberPage(input.task, input.markdown, workspaceId).catch((error: unknown) => {
      logger.warn({ err: error }, 'The page was not saved to memory');
    }),
  ]);
  for (const rule of rules) await saveStyleRule(workspaceId, rule, input.task);
  return rules;
}

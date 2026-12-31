import { z } from 'zod';
import { logger, type Research } from '@workspace/db';
import type { Passage } from '@workspace/page';
import { retrieve } from '@workspace/rag';
import { askModel, readJson } from './base.js';

const MAX_QUERIES = 3;
const PASSAGES_PER_QUERY = 4;
const MAX_PASSAGES = 10;

const SYSTEM_PROMPT = `You plan the research for a page that is written from a company's own documents.
Split the task into 2 or 3 short search questions that together cover everything the page needs.
Return a JSON array of strings only.`;

const QueriesSchema = z.array(z.string().trim().min(3).max(200)).min(1);

async function planQueries(task: string): Promise<string[]> {
  try {
    const answer = await askModel({ tier: 'fast', maxTokens: 400, system: SYSTEM_PROMPT, user: `Task: ${task}` });
    return QueriesSchema.parse(readJson(answer)).slice(0, MAX_QUERIES);
  } catch (error) {
    logger.warn({ err: error }, 'Planning the research failed, searching for the task itself');
    return [];
  }
}

async function addPassages(known: Passage[], queries: string[], workspaceId: string): Promise<Passage[]> {
  const results = await Promise.all(queries.map((query) => retrieve(query, workspaceId, PASSAGES_PER_QUERY)));
  const passages = [...known];
  const limit = Math.max(MAX_PASSAGES, known.length + PASSAGES_PER_QUERY);

  for (let rank = 0; rank < PASSAGES_PER_QUERY; rank++) {
    for (const { chunks } of results) {
      const chunk = chunks[rank];
      if (!chunk || passages.length >= limit) continue;
      if (passages.some((passage) => passage.text === chunk.content)) continue;
      passages.push({
        number: passages.length + 1,
        documentId: chunk.documentId,
        documentTitle: chunk.source,
        text: chunk.content,
      });
    }
  }
  return passages;
}

export async function research(task: string, workspaceId: string): Promise<Research> {
  const queries = [task, ...(await planQueries(task))];
  return { queries, passages: await addPassages([], queries, workspaceId) };
}

export async function researchMore(known: Research, request: string, workspaceId: string): Promise<Research> {
  return {
    queries: known.queries,
    passages: await addPassages(known.passages, [request], workspaceId),
  };
}

export function describePassages(passages: Passage[]): string {
  return passages.map((passage) => `[${passage.number}] ${passage.documentTitle}\n${passage.text}`).join('\n\n');
}

import { logger } from '@workspace/db';
import { complete, type ChatMessage } from './llm.js';
import type { RetrievedChunk } from './retrieval/types.js';

const MAX_TITLE_LENGTH = 60;

type HistoryMessage = { role: 'user' | 'assistant'; content: string };

export async function rewriteQuery(userMessage: string, history: HistoryMessage[]): Promise<string> {
  if (history.length === 0) return userMessage;

  const conversation = history
    .slice(-6)
    .map((message) => `${message.role === 'user' ? 'User' : 'Assistant'}: ${message.content}`)
    .join('\n');

  const rewritten = await complete({
    tier: 'fast',
    temperature: 0,
    maxTokens: 400,
    messages: [
      {
        role: 'system',
        content:
          'Rewrite the new message as one standalone search query. Use the conversation only to fill in what the message refers to. Return only the query.',
      },
      {
        role: 'user',
        content: `Conversation:\n${conversation}\n\nNew message: ${userMessage}\n\nQuery:`,
      },
    ],
  });

  logger.info({ original: userMessage, rewritten }, 'Query rewritten for retrieval');
  return rewritten;
}

export function buildChatMessages(
  userMessage: string,
  chunks: RetrievedChunk[],
  history: HistoryMessage[],
): ChatMessage[] {
  const context =
    chunks.length > 0
      ? chunks.map((chunk, index) => `[${index + 1}] Source: ${chunk.source}\n${chunk.content}`).join('\n\n---\n\n')
      : 'No relevant documents found.';

  const system = `You answer questions about the documents in the user's workspace.

DOCUMENTS:
${context}

RULES:
- Use only the documents above.
- When they hold the answer, answer briefly and cite the passages as [1], [2].
- When they do not hold the answer, reply exactly: "I could not find this in your documents."
- Never add facts or sources that are not in the documents.`;

  return [{ role: 'system', content: system }, ...history.slice(-10), { role: 'user', content: userMessage }];
}

export async function generateConversationTitle(firstUserMessage: string): Promise<string> {
  const title = await complete({
    tier: 'fast',
    temperature: 0.3,
    maxTokens: 300,
    messages: [
      {
        role: 'system',
        content: 'Write a title of at most six words for a conversation that starts with this message. Return only the title.',
      },
      { role: 'user', content: firstUserMessage },
    ],
  });
  return title.replace(/^["']|["']$/g, '').slice(0, MAX_TITLE_LENGTH);
}

export function normalizeCitations(answer: string): string {
  return answer.replace(/【(\d+)[^】]*】/g, '[$1]');
}

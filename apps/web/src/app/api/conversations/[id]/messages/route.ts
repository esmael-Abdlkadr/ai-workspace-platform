import { z } from 'zod';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { auth } from '@/lib/auth';
import { limitMessage } from '@/lib/limits';
import {
  getConversationByIdAndUser,
  listMessages,
  createMessage,
  updateConversationTitle,
  touchConversation,
} from '@workspace/db';
import { complete, normalizeCitations, retrieve, rewriteQuery, buildChatMessages, generateConversationTitle } from '@workspace/rag';
import { ok, unauthorized, forbidden, failure, invalid, limitReached } from '@/lib/api-response';

export const maxDuration = 300;

const SendMessageSchema = z.object({
  content: z.string().min(1).max(4000),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return unauthorized();

    const { id } = await params;
    const conversation = await getConversationByIdAndUser(id, session.user.id);
    if (!conversation) return forbidden('Conversation not found or access denied');

    const msgs = await listMessages(id);
    return ok({ messages: msgs });
  } catch (err) {
    return failure(err, 'Failed to load messages');
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return unauthorized();

    const { id } = await params;
    const conversation = await getConversationByIdAndUser(id, session.user.id);
    if (!conversation) return forbidden('Conversation not found or access denied');

    let body: unknown;
    try { body = await request.json(); } catch {
      return invalid('Invalid JSON');
    }

    const parsed = SendMessageSchema.safeParse(body);
    if (!parsed.success) return invalid('Validation failed');

    const userContent = parsed.data.content;

    const limited = await limitMessage('chat');
    if (limited) return limitReached(limited);

    await createMessage({ conversationId: id, role: 'user', content: userContent });

    const history = await listMessages(id, 12);
    const historyForContext = history
      .slice(0, -1)
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    if (!conversation.workspaceId) return forbidden('RAG chat requires a workspace');

    const rewrittenQuery = await rewriteQuery(userContent, historyForContext);
    const retrieval = await retrieve(rewrittenQuery, conversation.workspaceId, 6);
    const chatMessages = buildChatMessages(userContent, retrieval.chunks, historyForContext);

    const answer = await complete({
      tier: 'fast',
      temperature: 0.2,
      maxTokens: 1500,
      messages: chatMessages,
    });
    const content = normalizeCitations(answer);

    const sources = retrieval.chunks
      .map((chunk, index) => ({
        number: index + 1,
        documentTitle: chunk.source,
        chunkText: chunk.content,
        source: chunk.source,
        score: chunk.finalScore,
      }))
      .filter((source) => content.includes(`[${source.number}]`));

    const assistantMessage = await createMessage({
      conversationId: id,
      role: 'assistant',
      content,
      sources,
    });

    await touchConversation(id);

    const isFirstExchange = historyForContext.length === 0;
    if (isFirstExchange && conversation.title === 'New conversation') {
      after(async () => updateConversationTitle(id, await generateConversationTitle(userContent)));
    }

    return ok({ message: assistantMessage, sources });
  } catch (err) {
    return failure(err, 'Failed to process message');
  }
}

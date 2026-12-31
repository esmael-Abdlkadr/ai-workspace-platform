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
import { complete, generateConversationTitle } from '@workspace/rag';
import { ok, unauthorized, forbidden, failure, invalid, limitReached } from '@/lib/api-response';

export const maxDuration = 120;

function systemPrompt(): string {
  return `You are a helpful assistant. Answer clearly and briefly, and use markdown when it helps. If you are not sure, say so. Today's date is ${new Date().toDateString()}.`;
}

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
    const conv = await getConversationByIdAndUser(id, session.user.id);
    if (!conv) return forbidden('Conversation not found');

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
    const conv = await getConversationByIdAndUser(id, session.user.id);
    if (!conv) return forbidden('Conversation not found');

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
    const historyMessages = history.slice(0, -1).map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    const content = await complete({
      tier: 'fast',
      temperature: 0.6,
      maxTokens: 1800,
      messages: [
        { role: 'system', content: systemPrompt() },
        ...historyMessages,
        { role: 'user', content: userContent },
      ],
    });

    const assistantMessage = await createMessage({
      conversationId: id,
      role: 'assistant',
      content,
    });

    await touchConversation(id);

    const isFirstExchange = historyMessages.length === 0;
    if (isFirstExchange && conv.title === 'New conversation') {
      after(async () => updateConversationTitle(id, await generateConversationTitle(userContent)));
    }

    return ok({ message: assistantMessage });
  } catch (err) {
    return failure(err, 'Failed to process message');
  }
}

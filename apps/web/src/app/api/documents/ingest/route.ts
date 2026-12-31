import { z } from 'zod';
import { headers } from 'next/headers';
import { getWorkspaceByIdAndUser } from '@workspace/db';
import { ingest } from '@workspace/rag';
import { auth } from '@/lib/auth';
import { limitMessage } from '@/lib/limits';
import { ok, badRequest, unauthorized, forbidden, failure, invalid, limitReached } from '@/lib/api-response';

export const maxDuration = 120;

const IngestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    content: z.string().trim().min(1).max(60_000),
    workspaceId: z.string().uuid(),
    title: z.string().trim().max(200).optional(),
  }),
  z.object({
    type: z.literal('url'),
    url: z.string().url(),
    workspaceId: z.string().uuid(),
    title: z.string().trim().max(200).optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return unauthorized();

    const body = await request.json();
    const parsed = IngestSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues);

    const data = parsed.data;

    const workspace = await getWorkspaceByIdAndUser(data.workspaceId, session.user.id);
    if (!workspace) return forbidden('Workspace not found or access denied');

    const limited = await limitMessage('documents');
    if (limited) return limitReached(limited);

    const title = data.title ?? (data.type === 'url' ? data.url : data.content.slice(0, 80));
    const input =
      data.type === 'text'
        ? { workspaceId: data.workspaceId, title, type: 'text' as const, content: data.content }
        : { workspaceId: data.workspaceId, title, type: 'url' as const, url: data.url };

    const result = await ingest(input);
    if (result.status === 'error') return invalid(result.errorMessage ?? 'This document could not be read.');
    return ok({ documentId: result.documentId, chunkCount: result.chunkCount, status: result.status });
  } catch (err) {
    return failure(err, 'Something went wrong. Please try again.');
  }
}

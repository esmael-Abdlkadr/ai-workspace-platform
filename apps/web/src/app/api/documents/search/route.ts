import { z } from 'zod';
import { headers } from 'next/headers';
import { getWorkspaceByIdAndUser } from '@workspace/db';
import { retrieve } from '@workspace/rag';
import { auth } from '@/lib/auth';
import { limitMessage } from '@/lib/limits';
import { ok, badRequest, unauthorized, forbidden, limitReached, failure } from '@/lib/api-response';

const SearchSchema = z.object({
  query: z.string().trim().min(1).max(500),
  workspaceId: z.string().uuid(),
  topK: z.number().int().min(1).max(20).optional().default(5),
});

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return unauthorized();

    const parsed = SearchSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest(parsed.error.issues);

    const { query, workspaceId, topK } = parsed.data;
    const workspace = await getWorkspaceByIdAndUser(workspaceId, session.user.id);
    if (!workspace) return forbidden('Workspace not found or access denied');

    const limited = await limitMessage('search');
    if (limited) return limitReached(limited);

    const result = await retrieve(query, workspaceId, topK);
    return ok({
      context: result.context,
      chunks: result.chunks.map((c) => ({
        text: c.content,
        source: c.source,
        semanticScore: c.semanticScore,
      })),
    });
  } catch (err) {
    return failure(err, 'Something went wrong. Please try again.');
  }
}

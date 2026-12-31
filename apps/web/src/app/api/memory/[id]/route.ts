import { z } from 'zod';
import { forget } from '@workspace/db';
import { workspaceAccess } from '@/lib/access';
import { failure, notFound, ok } from '@/lib/api-response';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted, denied } = await workspaceAccess(new URL(request.url).searchParams.get('workspaceId') ?? '');
    if (denied) return denied;
    const { id } = await params;
    const deleted = z.string().uuid().safeParse(id).success && (await forget(granted.workspaceId, id));
    return deleted ? ok({ deleted: id }) : notFound('This memory is already gone.');
  } catch (err) {
    return failure(err, 'The memory could not be deleted. Please try again.');
  }
}

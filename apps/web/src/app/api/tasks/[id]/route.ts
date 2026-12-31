import { getRun } from '@workspace/db';
import { taskAccess } from '@/lib/access';
import { failure, ok } from '@/lib/api-response';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted: task, denied } = await taskAccess((await params).id);
    if (denied) return denied;
    return ok(await getRun(task.id));
  } catch (err) {
    return failure(err, 'This page could not be loaded. Please try again.');
  }
}

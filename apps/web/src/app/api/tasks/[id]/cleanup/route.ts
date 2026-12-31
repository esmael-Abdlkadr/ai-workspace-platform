import { removeUnsupportedSentences } from '@workspace/agents';
import { claimReview, getRun } from '@workspace/db';
import { taskAccess } from '@/lib/access';
import { conflict, failure, ok } from '@/lib/api-response';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted: task, denied } = await taskAccess((await params).id);
    if (denied) return denied;
    if (!(await claimReview(task.id))) return conflict('This page is not waiting for you right now.');

    await removeUnsupportedSentences(task.id);
    return ok(await getRun(task.id));
  } catch (err) {
    return failure(err, 'The sentences could not be removed. Please try again.');
  }
}

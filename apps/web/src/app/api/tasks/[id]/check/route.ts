import { checkAgain } from '@workspace/agents';
import { claimReview, getRun } from '@workspace/db';
import { taskAccess } from '@/lib/access';
import { conflict, failure, limitReached, ok, serviceUnavailable } from '@/lib/api-response';
import { limitMessage } from '@/lib/limits';

export const maxDuration = 300;

const NOT_WAITING = 'This page is not waiting for you right now.';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted: task, denied } = await taskAccess((await params).id);
    if (denied) return denied;
    if (task.status !== 'review') return conflict(NOT_WAITING);

    const limited = await limitMessage('checks');
    if (limited) return limitReached(limited);
    if (!(await claimReview(task.id))) return conflict(NOT_WAITING);

    if (!(await checkAgain(task.id))) return serviceUnavailable('The critic is still busy. Please try again in a few minutes.');
    return ok(await getRun(task.id));
  } catch (err) {
    return failure(err, 'The page could not be checked. Please try again.');
  }
}

import { after } from 'next/server';
import { z } from 'zod';
import { changeRun } from '@workspace/agents';
import { claimReview } from '@workspace/db';
import { taskAccess } from '@/lib/access';
import { conflict, failure, invalid, limitReached, ok } from '@/lib/api-response';
import { limitMessage } from '@/lib/limits';

export const maxDuration = 300;

const ChangeSchema = z.object({ request: z.string().trim().min(3).max(500) });
const NOT_WAITING = 'This page is not waiting for you right now.';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted: task, denied } = await taskAccess((await params).id);
    if (denied) return denied;

    const parsed = ChangeSchema.safeParse(await request.json());
    if (!parsed.success) return invalid('Say in 3 to 500 characters what to change.');
    if (task.status !== 'review') return conflict(NOT_WAITING);

    const limited = await limitMessage('changes');
    if (limited) return limitReached(limited);
    if (!(await claimReview(task.id))) return conflict(NOT_WAITING);

    after(() => changeRun(task.id, parsed.data.request));
    return ok({ status: 'running' });
  } catch (err) {
    return failure(err, 'The change could not be sent. Please try again.');
  }
}

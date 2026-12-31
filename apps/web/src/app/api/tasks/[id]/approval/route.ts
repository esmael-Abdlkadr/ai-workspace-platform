import { after } from 'next/server';
import { approveRun } from '@workspace/agents';
import { claimReview } from '@workspace/db';
import { taskAccess } from '@/lib/access';
import { conflict, failure, ok } from '@/lib/api-response';

export const maxDuration = 300;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted: task, denied } = await taskAccess((await params).id);
    if (denied) return denied;
    if (!(await claimReview(task.id))) return conflict('This page is not waiting for you right now.');

    after(() => approveRun(task.id));
    return ok({ status: 'running' });
  } catch (err) {
    return failure(err, 'The page could not be approved. Please try again.');
  }
}

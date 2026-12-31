import { z } from 'zod';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { createTask, listTasks, getWorkspaceByIdAndUser } from '@workspace/db';
import { WorkflowRunner } from '@workspace/agents';
import { auth } from '@/lib/auth';
import { limitMessage } from '@/lib/limits';
import { ok, created, badRequest, unauthorized, forbidden, failure, limitReached } from '@/lib/api-response';

export const maxDuration = 300;

const CreateTaskSchema = z.object({
  prompt: z.string().trim().min(1).max(1000),
  workspaceId: z.string().uuid(),
});

const ListTasksSchema = z.object({
  workspaceId: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return unauthorized();

    const body = await request.json();
    const parsed = CreateTaskSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues);

    const { prompt, workspaceId } = parsed.data;

    const workspace = await getWorkspaceByIdAndUser(workspaceId, session.user.id);
    if (!workspace) return forbidden('Workspace not found or access denied');

    const limited = await limitMessage('agents');
    if (limited) return limitReached(limited);

    const task = await createTask({ prompt, workspaceId });
    after(() => new WorkflowRunner().run(prompt, workspaceId, task.id));

    return created({ taskId: task.id, status: task.status });
  } catch (err) {
    return failure(err, 'Something went wrong. Please try again.');
  }
}

export async function GET(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return unauthorized();

    const { searchParams } = new URL(request.url);
    const parsed = ListTasksSchema.safeParse({
      workspaceId: searchParams.get('workspaceId'),
      limit: searchParams.get('limit') ?? 20,
    });
    if (!parsed.success) return badRequest(parsed.error.issues);

    const workspace = await getWorkspaceByIdAndUser(parsed.data.workspaceId, session.user.id);
    if (!workspace) return forbidden('Workspace not found or access denied');

    const tasks = await listTasks(parsed.data.workspaceId, parsed.data.limit);
    return ok({ tasks });
  } catch (err) {
    return failure(err, 'Something went wrong. Please try again.');
  }
}

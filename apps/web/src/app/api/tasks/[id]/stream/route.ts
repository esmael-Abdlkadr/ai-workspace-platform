import { getRun } from '@workspace/db';
import { taskAccess } from '@/lib/access';

export const maxDuration = 300;

const LOOK_EVERY_MS = 700;
const WORKING = new Set(['pending', 'running']);

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { granted: task, denied } = await taskAccess((await params).id);
  if (denied) return denied;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = '';
      try {
        while (!request.signal.aborted) {
          const run = await getRun(task.id);
          if (!run) break;
          const snapshot = JSON.stringify(run);
          if (snapshot !== sent) {
            sent = snapshot;
            controller.enqueue(encoder.encode(`data: ${snapshot}\n\n`));
          }
          if (!WORKING.has(run.task.status)) break;
          await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
        }
        controller.close();
      } catch (error) {
        if (!request.signal.aborted) controller.error(error);
      }
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform' },
  });
}

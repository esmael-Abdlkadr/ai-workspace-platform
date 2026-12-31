import {
  addDraft,
  deleteDraft,
  failTask,
  getRun,
  logger,
  saveNotionReference,
  updateDraft,
  updateTask,
  type Draft,
  type Run,
} from '@workspace/db';
import { isNotionConfigured, NotionPublisher } from '@workspace/notion';
import { removeUnsupported } from '@workspace/page';
import { ModelsBusyError } from '@workspace/rag';
import { RunProblem } from '../base.js';
import { review } from '../critic.js';
import { workflow } from './graph.js';
import type { Entry, WorkflowState } from './state.js';

const NOTHING_RECALLED = { rules: [], pages: [] };
const NOTHING_FOUND = { queries: [], passages: [] };
const CLEANED = 'The sentences without a source were removed.';

async function loadRun(taskId: string): Promise<Run> {
  const run = await getRun(taskId);
  if (!run) throw new Error(`Task ${taskId} not found`);
  return run;
}

function checkedDraft(drafts: Draft[]): Draft | null {
  return drafts.filter((draft) => draft.checks !== null).at(-1) ?? null;
}

function explain(error: unknown): string {
  if (error instanceof RunProblem) return error.message;
  if (error instanceof ModelsBusyError) return 'The free AI models are busy right now. Please try again in a few minutes.';
  return 'The agents stopped because of a problem. Please try again.';
}

async function recover(taskId: string, error: unknown): Promise<void> {
  logger.error({ taskId, err: error }, 'The run stopped');
  const { drafts } = await loadRun(taskId);
  const unfinished = drafts.filter((draft) => draft.checks === null);
  await Promise.all(unfinished.map((draft) => deleteDraft(draft.id)));

  if (checkedDraft(drafts)) {
    await updateTask(taskId, { status: 'review', currentStep: null, errorMessage: explain(error) });
  } else {
    await failTask(taskId, explain(error));
  }
}

async function publish(taskId: string): Promise<void> {
  if (!isNotionConfigured()) return;
  const { task } = await loadRun(taskId);
  if (task.status !== 'complete' || !task.result) return;
  try {
    const { pageId, pageUrl } = await new NotionPublisher().publish(task.prompt, task.result);
    await saveNotionReference({ taskId, notionPageId: pageId, notionPageUrl: pageUrl });
    await updateTask(taskId, { notionPageUrl: pageUrl });
  } catch (error) {
    logger.warn({ taskId, err: error }, 'Publishing to Notion failed');
  }
}

async function run(taskId: string, entry: Entry, request: string | null = null): Promise<void> {
  try {
    const { task, drafts } = await loadRun(taskId);
    const latest = checkedDraft(drafts);
    await updateTask(taskId, { status: 'running', errorMessage: null });

    const state: WorkflowState = {
      entry,
      taskId,
      request,
      workspaceId: task.workspaceId,
      prompt: task.prompt,
      recalled: task.recalled ?? NOTHING_RECALLED,
      research: task.research ?? NOTHING_FOUND,
      draft: latest && { id: latest.id, markdown: latest.markdown },
      corrections: request ? [request] : [],
      score: null,
      attempts: 0,
    };
    await workflow.invoke(state);
  } catch (error) {
    await recover(taskId, error);
  }
}

export function startRun(taskId: string): Promise<void> {
  return run(taskId, 'start');
}

export function changeRun(taskId: string, request: string): Promise<void> {
  return run(taskId, 'change', request);
}

export async function approveRun(taskId: string): Promise<void> {
  await run(taskId, 'approve');
  await publish(taskId);
}

export async function removeUnsupportedSentences(taskId: string): Promise<void> {
  const latest = checkedDraft((await loadRun(taskId)).drafts);
  if (latest?.checks) {
    const { markdown, checks } = removeUnsupported({ markdown: latest.markdown, checks: latest.checks });
    await addDraft({
      taskId,
      markdown,
      checks,
      score: null,
      feedback: CLEANED,
    });
  }
  await updateTask(taskId, { status: 'review' });
}

export async function checkAgain(taskId: string): Promise<boolean> {
  try {
    const { task, drafts } = await loadRun(taskId);
    const latest = checkedDraft(drafts);
    if (!latest) return false;
    const { checks, score, feedback } = await review({
      task: task.prompt,
      markdown: latest.markdown,
      passages: (task.research ?? NOTHING_FOUND).passages,
      request: latest.request,
    });
    if (score === null) return false;
    await updateDraft(latest.id, latest.feedback === CLEANED ? { checks } : { checks, score, feedback });
    return true;
  } finally {
    await updateTask(taskId, { status: 'review' });
  }
}

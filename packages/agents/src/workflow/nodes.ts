import {
  addDraft,
  completeTask,
  listDrafts,
  updateDraft,
  updateTask,
  type Research,
} from '@workspace/db';
import { parsePage, writePage } from '@workspace/page';
import { RunProblem } from '../base.js';
import { PASS_SCORE, review } from '../critic.js';
import { recall, remember } from '../memory.js';
import { research, researchMore } from '../researcher.js';
import { write } from '../writer.js';
import type { WorkflowState } from './state.js';

const MAX_ATTEMPTS = 3;
const LIVE_TEXT_EVERY_MS = 400;

type Update = Partial<WorkflowState>;

export async function recallNode({ taskId, prompt, workspaceId }: WorkflowState): Promise<Update> {
  await updateTask(taskId, { currentStep: 'recall' });
  const recalled = await recall(prompt, workspaceId);
  await updateTask(taskId, { recalled });
  return { recalled };
}

export async function researcherNode(state: WorkflowState): Promise<Update> {
  await updateTask(state.taskId, { currentStep: 'researcher' });
  const found: Research = state.request
    ? await researchMore(state.research, state.request, state.workspaceId)
    : await research(state.prompt, state.workspaceId);
  if (found.passages.length === 0) {
    throw new RunProblem('Your documents hold nothing about this. Add a document, or ask for another page.');
  }
  await updateTask(state.taskId, { research: found });
  return { research: found };
}

export async function writerNode(state: WorkflowState): Promise<Update> {
  await updateTask(state.taskId, { currentStep: 'writer' });
  const { id } = await addDraft({
    taskId: state.taskId,
    request: state.attempts === 0 ? state.request : null,
  });

  let saving = Promise.resolve();
  let savedAt = 0;
  const markdown = await write({
    task: state.prompt,
    passages: state.research.passages,
    recalled: state.recalled,
    ...(state.draft ? { previous: { markdown: state.draft.markdown, corrections: state.corrections } } : {}),
    onText: (text) => {
      if (Date.now() - savedAt < LIVE_TEXT_EVERY_MS) return;
      savedAt = Date.now();
      saving = saving.then(() => updateDraft(id, { markdown: text })).catch(() => undefined);
    },
  });
  await saving;
  await updateDraft(id, { markdown });
  return { draft: { id, markdown } };
}

export async function criticNode(state: WorkflowState): Promise<Update> {
  const { draft } = state;
  if (!draft) throw new Error('The critic has no draft to check');
  await updateTask(state.taskId, { currentStep: 'critic' });
  const { checks, score, feedback, corrections } = await review({
    task: state.prompt,
    markdown: draft.markdown,
    passages: state.research.passages,
    request: state.request,
  });
  await updateDraft(draft.id, { checks, score, feedback });
  return { score, corrections, attempts: state.attempts + 1 };
}

export async function waitNode({ taskId }: WorkflowState): Promise<Update> {
  await updateTask(taskId, { status: 'review', currentStep: null });
  return {};
}

export async function memoryNode({ taskId, prompt, workspaceId, draft }: WorkflowState): Promise<Update> {
  if (!draft) throw new Error('There is no draft to approve');
  await updateTask(taskId, { currentStep: 'memory' });
  const requests = (await listDrafts(taskId)).flatMap(({ request }) => request ?? []);
  const learned = await remember({ task: prompt, markdown: draft.markdown, requests }, workspaceId);
  await updateTask(taskId, { learned, currentStep: null });
  await completeTask(taskId, writePage(parsePage(draft.markdown)));
  return {};
}

export function routeFromStart({ entry }: WorkflowState): 'recall' | 'researcher' | 'memory' {
  if (entry === 'approve') return 'memory';
  return entry === 'change' ? 'researcher' : 'recall';
}

export function routeAfterCritic({ score, attempts }: WorkflowState): 'writer' | 'wait' {
  return score !== null && score < PASS_SCORE && attempts < MAX_ATTEMPTS ? 'writer' : 'wait';
}

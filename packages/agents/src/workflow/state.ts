import { Annotation } from '@langchain/langgraph';
import type { Recalled, Research } from '@workspace/db';

export type Entry = 'start' | 'change' | 'approve';
export type WrittenDraft = { id: string; markdown: string };

export const WorkflowAnnotation = Annotation.Root({
  entry: Annotation<Entry>(),
  taskId: Annotation<string>(),
  workspaceId: Annotation<string>(),
  prompt: Annotation<string>(),
  request: Annotation<string | null>(),
  recalled: Annotation<Recalled>(),
  research: Annotation<Research>(),
  draft: Annotation<WrittenDraft | null>(),
  corrections: Annotation<string[]>(),
  score: Annotation<number | null>(),
  attempts: Annotation<number>(),
});

export type WorkflowState = typeof WorkflowAnnotation.State;

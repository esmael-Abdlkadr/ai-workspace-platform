import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db.js';
import { drafts, type Draft, type NewDraft } from '../schema/drafts.js';
import { tasks, type Task } from '../schema/tasks.js';

export type Run = { task: Task; drafts: Draft[] };

export async function listDrafts(taskId: string): Promise<Draft[]> {
  return db.select().from(drafts).where(eq(drafts.taskId, taskId)).orderBy(drafts.version);
}

export async function getLatestDraft(taskId: string): Promise<Draft | null> {
  const [draft] = await db
    .select()
    .from(drafts)
    .where(eq(drafts.taskId, taskId))
    .orderBy(desc(drafts.version))
    .limit(1);
  return draft ?? null;
}

export async function addDraft(input: Omit<NewDraft, 'version'>): Promise<Draft> {
  const latest = await getLatestDraft(input.taskId);
  const [draft] = await db
    .insert(drafts)
    .values({ ...input, version: (latest?.version ?? 0) + 1 })
    .returning();
  if (!draft) throw new Error('Failed to create draft');
  return draft;
}

export async function updateDraft(id: string, input: Partial<NewDraft>): Promise<void> {
  await db.update(drafts).set(input).where(eq(drafts.id, id));
}

export async function deleteDraft(id: string): Promise<void> {
  await db.delete(drafts).where(eq(drafts.id, id));
}

export async function getRun(taskId: string): Promise<Run | null> {
  const [[task], versions] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1),
    listDrafts(taskId),
  ]);
  return task ? { task, drafts: versions } : null;
}

export async function claimReview(taskId: string): Promise<boolean> {
  const claimed = await db
    .update(tasks)
    .set({ status: 'running', errorMessage: null })
    .where(and(eq(tasks.id, taskId), eq(tasks.status, 'review')))
    .returning({ id: tasks.id });
  return claimed.length > 0;
}

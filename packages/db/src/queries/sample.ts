import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import { db } from '../db.js';
import { user } from '../schema/auth.js';
import { chunks } from '../schema/chunks.js';
import { documents } from '../schema/documents.js';
import { drafts } from '../schema/drafts.js';
import { longTermMemories } from '../schema/long_term_memories.js';
import { structuredMemory } from '../schema/structured_memory.js';
import { tasks } from '../schema/tasks.js';
import { workspaces, type Workspace } from '../schema/workspaces.js';

export const SAMPLE_OWNER_ID = 'sample-owner';
export const SAMPLE_WORKSPACE_ID = '00000000-0000-4000-8000-000000000001';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function resetSampleWorkspace(name: string): Promise<Workspace> {
  const now = new Date();
  await db
    .insert(user)
    .values({
      id: SAMPLE_OWNER_ID,
      name: 'Sample data',
      email: 'sample@example.com',
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();
  await db.delete(workspaces).where(eq(workspaces.id, SAMPLE_WORKSPACE_ID));
  const [workspace] = await db
    .insert(workspaces)
    .values({ id: SAMPLE_WORKSPACE_ID, name, userId: SAMPLE_OWNER_ID })
    .returning();
  if (!workspace) throw new Error('Failed to create the sample workspace');
  return workspace;
}

export async function copySampleWorkspace(userId: string): Promise<Workspace | null> {
  return db.transaction(async (tx) => {
    const [sample] = await tx
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, SAMPLE_WORKSPACE_ID))
      .limit(1);
    if (!sample) return null;

    const [workspace] = await tx
      .insert(workspaces)
      .values({ name: sample.name, userId })
      .returning();
    if (!workspace) return null;

    const sampleDocuments = await tx
      .select()
      .from(documents)
      .where(and(eq(documents.workspaceId, SAMPLE_WORKSPACE_ID), eq(documents.status, 'complete')));

    const documentIds = new Map<string, string>();
    for (const source of sampleDocuments) {
      const [copy] = await tx
        .insert(documents)
        .values({
          workspaceId: workspace.id,
          title: source.title,
          sourceUrl: source.sourceUrl,
          sourceType: source.sourceType,
          status: source.status,
        })
        .returning();
      if (!copy) continue;
      documentIds.set(source.id, copy.id);

      const sourceChunks = await tx.select().from(chunks).where(eq(chunks.documentId, source.id));
      if (sourceChunks.length === 0) continue;

      await tx.insert(chunks).values(
        sourceChunks.map((chunk) => ({
          documentId: copy.id,
          content: chunk.content,
          embedding: chunk.embedding,
          chunkIndex: chunk.chunkIndex,
          metadata: chunk.metadata,
        })),
      );
    }

    await copySamplePages(tx, workspace.id, documentIds);
    await copySampleMemory(tx, workspace.id);
    return workspace;
  });
}

async function copySamplePages(
  tx: Transaction,
  workspaceId: string,
  documentIds: Map<string, string>,
): Promise<void> {
  const samples = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.workspaceId, SAMPLE_WORKSPACE_ID), inArray(tasks.status, ['complete', 'review'])));

  for (const { id, ...sample } of samples) {
    const research = sample.research && {
      ...sample.research,
      passages: sample.research.passages.map((passage) => ({
        ...passage,
        documentId: documentIds.get(passage.documentId) ?? passage.documentId,
      })),
    };
    const [copy] = await tx.insert(tasks).values({ ...sample, research, workspaceId }).returning({ id: tasks.id });
    if (!copy) continue;

    const versions = await tx.select().from(drafts).where(eq(drafts.taskId, id)).orderBy(asc(drafts.version));
    if (versions.length === 0) continue;
    await tx.insert(drafts).values(versions.map(({ id: _id, ...version }) => ({ ...version, taskId: copy.id })));
  }
}

async function copySampleMemory(tx: Transaction, workspaceId: string): Promise<void> {
  const [pages, rules] = await Promise.all([
    tx.select().from(longTermMemories).where(eq(longTermMemories.workspaceId, SAMPLE_WORKSPACE_ID)),
    tx.select().from(structuredMemory).where(eq(structuredMemory.workspaceId, SAMPLE_WORKSPACE_ID)),
  ]);
  if (pages.length > 0) {
    await tx.insert(longTermMemories).values(pages.map(({ id: _id, ...page }) => ({ ...page, workspaceId })));
  }
  if (rules.length > 0) {
    await tx.insert(structuredMemory).values(rules.map(({ id: _id, ...rule }) => ({ ...rule, workspaceId })));
  }
}

export async function deleteGuestsCreatedBefore(before: Date): Promise<number> {
  const removed = await db
    .delete(user)
    .where(and(eq(user.isAnonymous, true), lt(user.createdAt, before)))
    .returning({ id: user.id });
  return removed.length;
}

import { and, eq, lt } from 'drizzle-orm';
import { db } from '../db.js';
import { user } from '../schema/auth.js';
import { chunks } from '../schema/chunks.js';
import { documents } from '../schema/documents.js';
import { workspaces, type Workspace } from '../schema/workspaces.js';

export const SAMPLE_OWNER_ID = 'sample-owner';
export const SAMPLE_WORKSPACE_ID = '00000000-0000-4000-8000-000000000001';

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

    return workspace;
  });
}

export async function deleteGuestsCreatedBefore(before: Date): Promise<number> {
  const removed = await db
    .delete(user)
    .where(and(eq(user.isAnonymous, true), lt(user.createdAt, before)))
    .returning({ id: user.id });
  return removed.length;
}

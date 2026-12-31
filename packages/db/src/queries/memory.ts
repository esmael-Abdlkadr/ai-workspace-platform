import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db.js';
import { longTermMemories, type LongTermMemory, type NewLongTermMemory } from '../schema/long_term_memories.js';
import { structuredMemory } from '../schema/structured_memory.js';

const STYLE_RULE = 'style_rule';

export type StyleRule = { id: string; rule: string; learnedFrom: string | null; createdAt: Date };
export type PageMemory = Pick<LongTermMemory, 'id' | 'content' | 'createdAt'>;
export type SimilarMemory = PageMemory & { similarity: number };

export async function savePageMemory(input: NewLongTermMemory): Promise<void> {
  await db.insert(longTermMemories).values(input);
}

export async function listPageMemories(workspaceId: string): Promise<PageMemory[]> {
  return db
    .select({
      id: longTermMemories.id,
      content: longTermMemories.content,
      createdAt: longTermMemories.createdAt,
    })
    .from(longTermMemories)
    .where(eq(longTermMemories.workspaceId, workspaceId))
    .orderBy(desc(longTermMemories.createdAt));
}

export async function searchPageMemories(
  embedding: number[],
  workspaceId: string,
  topK: number,
  minSimilarity: number,
): Promise<SimilarMemory[]> {
  const vector = `[${embedding.join(',')}]`;
  const similarity = sql<number>`1 - (${longTermMemories.embedding} <=> ${vector}::vector)`;
  return db
    .select({
      id: longTermMemories.id,
      content: longTermMemories.content,
      createdAt: longTermMemories.createdAt,
      similarity,
    })
    .from(longTermMemories)
    .where(and(eq(longTermMemories.workspaceId, workspaceId), sql`${similarity} >= ${minSimilarity}`))
    .orderBy(desc(similarity))
    .limit(topK);
}

function ruleKey(rule: string): string {
  return `style:${rule.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim()}`;
}

export async function saveStyleRule(
  workspaceId: string,
  rule: string,
  learnedFrom: string | null,
): Promise<void> {
  await db
    .insert(structuredMemory)
    .values({ workspaceId, key: ruleKey(rule), value: { rule, learnedFrom }, category: STYLE_RULE })
    .onConflictDoNothing();
}

export async function listStyleRules(workspaceId: string): Promise<StyleRule[]> {
  const rows = await db
    .select()
    .from(structuredMemory)
    .where(and(eq(structuredMemory.workspaceId, workspaceId), eq(structuredMemory.category, STYLE_RULE)))
    .orderBy(desc(structuredMemory.createdAt));
  return rows.map((row) => {
    const value = row.value as Pick<StyleRule, 'rule' | 'learnedFrom'>;
    return { id: row.id, rule: value.rule, learnedFrom: value.learnedFrom, createdAt: row.createdAt };
  });
}

export async function forget(workspaceId: string, id: string): Promise<boolean> {
  const [rules, pages] = await Promise.all([
    db
      .delete(structuredMemory)
      .where(
        and(
          eq(structuredMemory.workspaceId, workspaceId),
          eq(structuredMemory.id, id),
          eq(structuredMemory.category, STYLE_RULE),
        ),
      )
      .returning({ id: structuredMemory.id }),
    db
      .delete(longTermMemories)
      .where(and(eq(longTermMemories.workspaceId, workspaceId), eq(longTermMemories.id, id)))
      .returning({ id: longTermMemories.id }),
  ]);
  return rules.length + pages.length > 0;
}

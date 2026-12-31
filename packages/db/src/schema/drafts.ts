import { pgTable, uuid, text, integer, real, jsonb, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import type { Check } from '@workspace/page';
import { tasks } from './tasks.js';

export const drafts = pgTable(
  'drafts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    markdown: text('markdown').default('').notNull(),
    checks: jsonb('checks').$type<Check[]>(),
    score: real('score'),
    feedback: text('feedback'),
    request: text('request'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('drafts_task_version_idx').on(table.taskId, table.version)],
);

export type Draft = typeof drafts.$inferSelect;
export type NewDraft = typeof drafts.$inferInsert;

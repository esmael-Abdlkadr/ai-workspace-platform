import { pgTable, uuid, text, timestamp, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import type { Passage } from '@workspace/page';
import { workspaces } from './workspaces.js';

export const taskStatusEnum = pgEnum('task_status', [
  'pending',
  'running',
  'review',
  'complete',
  'error',
]);

export type Review = { score: number; feedback: string };
export type Research = { queries: string[]; passages: Passage[] };
export type Recalled = { rules: string[]; pages: string[] };

export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  prompt: text('prompt').notNull(),
  status: taskStatusEnum('status').default('pending').notNull(),
  result: text('result'),
  langgraphRunId: text('langgraph_run_id'),
  currentStep: text('current_step'),
  reviews: jsonb('reviews').$type<Review[]>().default([]).notNull(),
  research: jsonb('research').$type<Research>(),
  recalled: jsonb('recalled').$type<Recalled>(),
  learned: jsonb('learned').$type<string[]>().default([]).notNull(),
  notionPageUrl: text('notion_page_url'),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;

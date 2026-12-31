import { pgTable, date, text, integer, primaryKey } from 'drizzle-orm/pg-core';

export const usageCounters = pgTable(
  'usage_counters',
  {
    day: date('day').notNull(),
    scope: text('scope').notNull(),
    kind: text('kind').notNull(),
    count: integer('count').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.scope, table.kind] })],
);

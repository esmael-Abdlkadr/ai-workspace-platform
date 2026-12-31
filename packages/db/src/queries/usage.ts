import { lt, sql } from 'drizzle-orm';
import { db } from '../db.js';
import { usageCounters } from '../schema/usage.js';

export type QuotaLimits = { perVisitor: number; perDay: number };
export type QuotaResult = 'ok' | 'visitor-limit' | 'daily-limit';

class QuotaExceeded extends Error {
  constructor(readonly result: Exclude<QuotaResult, 'ok'>) {
    super(result);
  }
}

export async function consumeQuota(
  kind: string,
  visitor: string,
  limits: QuotaLimits,
): Promise<QuotaResult> {
  const day = new Date().toISOString().slice(0, 10);

  try {
    await db.transaction(async (tx) => {
      const take = async (scope: string, limit: number): Promise<boolean> => {
        const rows = await tx
          .insert(usageCounters)
          .values({ day, scope, kind, count: 1 })
          .onConflictDoUpdate({
            target: [usageCounters.day, usageCounters.scope, usageCounters.kind],
            set: { count: sql`${usageCounters.count} + 1` },
            setWhere: sql`${usageCounters.count} < ${limit}`,
          })
          .returning({ count: usageCounters.count });
        return rows.length > 0;
      };

      if (!(await take(`visitor:${visitor}`, limits.perVisitor))) {
        throw new QuotaExceeded('visitor-limit');
      }
      if (!(await take('everyone', limits.perDay))) {
        throw new QuotaExceeded('daily-limit');
      }
    });
    return 'ok';
  } catch (error) {
    if (error instanceof QuotaExceeded) return error.result;
    throw error;
  }
}

export async function deleteOldUsage(before: Date): Promise<void> {
  await db.delete(usageCounters).where(lt(usageCounters.day, before.toISOString().slice(0, 10)));
}

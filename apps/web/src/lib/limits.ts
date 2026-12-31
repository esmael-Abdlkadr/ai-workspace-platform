import { createHash } from 'crypto';
import { headers } from 'next/headers';
import { consumeQuota, type QuotaLimits } from '@workspace/db';

const LIMITS = {
  account: { perVisitor: 8, perDay: 300 },
  agents: { perVisitor: 3, perDay: 20 },
  changes: { perVisitor: 4, perDay: 25 },
  checks: { perVisitor: 6, perDay: 30 },
  chat: { perVisitor: 20, perDay: 120 },
  documents: { perVisitor: 5, perDay: 60 },
} satisfies Record<string, QuotaLimits>;

export type LimitKind = keyof typeof LIMITS;

const VISITOR_MESSAGES: Record<LimitKind, string> = {
  account: 'Too many new accounts from your network today. Please come back tomorrow.',
  agents: 'You used your 3 free agent runs for today. Please come back tomorrow.',
  changes: 'You used your 4 free change requests for today. You can still approve the page.',
  checks: 'You used your 6 free checks for today. You can still approve the page.',
  chat: 'You used your 20 free messages for today. Please come back tomorrow.',
  documents: 'You added your 5 free documents for today. Please come back tomorrow.',
};

const DAILY_MESSAGE = 'This free demo reached its limit for today. Please come back tomorrow.';

function visitorId(requestHeaders: Headers): string {
  const ip =
    requestHeaders.get('x-real-ip') ??
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local';
  return createHash('sha256')
    .update(`${process.env.BETTER_AUTH_SECRET ?? ''}:${ip}`)
    .digest('hex')
    .slice(0, 32);
}

export async function limitMessage(kind: LimitKind, requestHeaders?: Headers): Promise<string | null> {
  if (process.env.DEMO_LIMITS === 'off') return null;
  const visitor = visitorId(requestHeaders ?? (await headers()));
  const result = await consumeQuota(kind, visitor, LIMITS[kind]);
  if (result === 'ok') return null;
  return result === 'visitor-limit' ? VISITOR_MESSAGES[kind] : DAILY_MESSAGE;
}

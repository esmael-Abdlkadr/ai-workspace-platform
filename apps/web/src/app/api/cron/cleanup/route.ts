import { NextResponse, type NextRequest } from 'next/server';
import { deleteGuestsCreatedBefore, deleteOldUsage } from '@workspace/db';

const GUEST_LIFETIME_MS = 2 * 24 * 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - GUEST_LIFETIME_MS);
  const guests = await deleteGuestsCreatedBefore(cutoff);
  await deleteOldUsage(cutoff);
  return NextResponse.json({ guests });
}

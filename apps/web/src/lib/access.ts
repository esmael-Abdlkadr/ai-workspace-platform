import { headers } from 'next/headers';
import type { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDocument, getTask, getWorkspaceByIdAndUser, type Document, type Task } from '@workspace/db';
import { forbidden, notFound, unauthorized } from './api-response';
import { auth } from './auth';

type Access<T> = { granted: T; denied?: never } | { granted?: never; denied: NextResponse };

const isId = (id: string) => z.string().uuid().safeParse(id).success;

export async function workspaceAccess(workspaceId: string): Promise<Access<{ workspaceId: string }>> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { denied: unauthorized() };
  const workspace = isId(workspaceId) ? await getWorkspaceByIdAndUser(workspaceId, session.user.id) : null;
  return workspace ? { granted: { workspaceId: workspace.id } } : { denied: forbidden('Workspace not found') };
}

async function ownedBy<T extends { workspaceId: string }>(found: T | null, name: string): Promise<Access<T>> {
  if (!found) return { denied: notFound(`${name} not found`) };
  const { denied } = await workspaceAccess(found.workspaceId);
  return denied ? { denied } : { granted: found };
}

export async function taskAccess(id: string): Promise<Access<Task>> {
  return ownedBy(isId(id) ? await getTask(id) : null, 'Page');
}

export async function documentAccess(id: string): Promise<Access<Document>> {
  return ownedBy(isId(id) ? await getDocument(id) : null, 'Document');
}

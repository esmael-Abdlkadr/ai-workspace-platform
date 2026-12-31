import type { Check, Passage } from '@workspace/page';

export type TaskStatus = 'pending' | 'running' | 'review' | 'complete' | 'error';

export type Workspace = {
  id: string;
  name: string;
  createdAt: string;
};

export type Task = {
  id: string;
  workspaceId: string;
  prompt: string;
  status: TaskStatus;
  result: string | null;
  currentStep: string | null;
  notionPageUrl: string | null;
  research: { queries: string[]; passages: Passage[] } | null;
  recalled: { rules: string[]; pages: string[] } | null;
  learned: string[];
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
};

export type Draft = {
  id: string;
  version: number;
  markdown: string;
  checks: Check[] | null;
  score: number | null;
  feedback: string | null;
  request: string | null;
  createdAt: string;
};

export type Run = { task: Task; drafts: Draft[] };

export type Document = {
  id: string;
  workspaceId: string;
  title: string;
  sourceUrl: string | null;
  sourceType: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
};

export type Conversation = {
  id: string;
  workspaceId: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type MessageSource = {
  number: number;
  documentTitle: string;
  chunkText: string;
  source: string;
  score: number;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources: MessageSource[];
  createdAt: string;
};

export type StyleRule = { id: string; rule: string; learnedFrom: string | null; createdAt: string };
export type PageMemory = { id: string; content: string; createdAt: string };

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

function send<T>(url: string, body: unknown = {}): Promise<T> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => json<T>(r));
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export const api = {
  workspaces: {
    list: () =>
      fetch('/api/workspaces').then((r) => json<{ workspaces: Workspace[] }>(r)),
    create: (body: { name: string }) =>
      fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then((r) => json<{ workspace: Workspace }>(r)),
  },
  tasks: {
    create: (body: { prompt: string; workspaceId: string }) =>
      fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then((r) => json<{ taskId: string; status: TaskStatus }>(r)),

    list: (workspaceId: string, limit = 50) =>
      fetch(`/api/tasks?workspaceId=${workspaceId}&limit=${limit}`).then(
        (r) => json<{ tasks: Task[] }>(r),
      ),

    get: (id: string) =>
      fetch(`/api/tasks/${id}`).then((r) => json<Run>(r)),

    change: (id: string, request: string) => send<{ status: TaskStatus }>(`/api/tasks/${id}/changes`, { request }),
    approve: (id: string) => send<{ status: TaskStatus }>(`/api/tasks/${id}/approval`),
    check: (id: string) => send<Run>(`/api/tasks/${id}/check`),
    cleanUp: (id: string) => send<Run>(`/api/tasks/${id}/cleanup`),
  },

  documents: {
    ingest: (body: { type: 'text' | 'url'; content?: string; url?: string; workspaceId: string; title?: string }) =>
      fetch('/api/documents/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then((r) => json<{ documentId: string; chunkCount: number; status: string }>(r)),

    list: (workspaceId: string) =>
      fetch(`/api/documents?workspaceId=${workspaceId}`).then(
        (r) => json<{ documents: Document[] }>(r),
      ),

    read: (id: string) =>
      fetch(`/api/documents/${id}`).then((r) => json<{ document: Document; text: string }>(r)),
  },

  memory: {
    list: (workspaceId: string) =>
      fetch(`/api/memory?workspaceId=${workspaceId}`).then(
        (r) => json<{ rules: StyleRule[]; pages: PageMemory[] }>(r),
      ),
    addRule: (workspaceId: string, rule: string) => send<{ rules: StyleRule[] }>('/api/memory', { workspaceId, rule }),
    forget: (workspaceId: string, id: string) =>
      edit<{ deleted: string }>(`/api/memory/${id}?workspaceId=${workspaceId}`, 'DELETE'),
  },
};

function edit<T>(url: string, method: 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  return fetch(url, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).then((r) => json<T>(r));
}

export function conversationsAt(url: string) {
  return {
    list: (workspaceId?: string) =>
      fetch(workspaceId ? `${url}?workspaceId=${workspaceId}` : url).then(
        (r) => json<{ conversations: Conversation[] }>(r),
      ),
    create: (workspaceId?: string) => send<{ conversation: Conversation }>(url, workspaceId ? { workspaceId } : {}),
    rename: (id: string, title: string) => edit<unknown>(`${url}/${id}`, 'PATCH', { title }),
    remove: (id: string) => edit<unknown>(`${url}/${id}`, 'DELETE'),
    messages: (id: string) =>
      fetch(`${url}/${id}/messages`).then((r) => json<{ messages: ChatMessage[] }>(r)),
    ask: (id: string, content: string) => send<{ message: ChatMessage }>(`${url}/${id}/messages`, { content }),
  };
}

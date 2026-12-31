'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { api, messageOf, type Task } from '@/lib/api';
import { inksOf } from '@/lib/inks';
import { cn } from '@/lib/utils';

const STATUS: Record<Task['status'], { label: string; className: string }> = {
  pending: { label: 'Starting', className: 'text-soft' },
  running: { label: 'Agents at work', className: 'text-soft' },
  review: { label: 'Waiting for you', className: 'bg-action px-2 py-0.5 rounded-md text-ink' },
  complete: { label: 'Approved', className: 'text-soft' },
  error: { label: 'Stopped', className: 'text-critic' },
};

function titleFor(task: Task): string {
  return task.result?.match(/^# (.+)$/m)?.[1] ?? task.prompt;
}

type Loaded = { tasks: Task[]; inks: Map<string, string> };

export function PageLibrary({ limit, className }: { limit?: number; className?: string }) {
  const { workspace, loading } = useWorkspace();
  const [loaded, setLoaded] = useState<(Loaded & { workspaceId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const workspaceId = workspace?.id;

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([api.tasks.list(workspaceId, limit ?? 50), api.documents.list(workspaceId)])
      .then(([{ tasks }, { documents }]) => {
        if (!active) return;
        setLoaded({ workspaceId, tasks, inks: inksOf(documents.map(({ id }) => id)) });
        setError(null);
      })
      .catch((problem: unknown) => active && setError(messageOf(problem)));
    return () => {
      active = false;
    };
  }, [workspaceId, limit]);

  const current = loaded?.workspaceId === workspaceId ? loaded : null;
  if (error) {
    return (
      <p role="alert" className={cn('text-sm text-critic', className)}>
        {error}
      </p>
    );
  }
  if (!current) {
    return loading || workspaceId ? <div className={cn('h-48 animate-pulse bg-paper/60', className)} /> : null;
  }
  if (current.tasks.length === 0) {
    return (
      <p className={cn('border-t border-line py-8 text-soft', className)}>
        No pages yet.{' '}
        <Link href="/agents" className="font-medium text-ink underline underline-offset-4">
          Write the first one
        </Link>
      </p>
    );
  }
  return (
    <ul className={cn('border-t border-line', className)}>
      {current.tasks.map((task) => (
        <PageRow key={task.id} task={task} inks={current.inks} />
      ))}
    </ul>
  );
}

function PageRow({ task, inks }: { task: Task; inks: Map<string, string> }) {
  const used = useMemo(
    () => [...new Set((task.research?.passages ?? []).map(({ documentId }) => inks.get(documentId)).filter(Boolean))],
    [task, inks],
  );
  const { label, className } = STATUS[task.status];
  const title = titleFor(task);

  return (
    <li className="border-b border-line">
      <Link
        href={`/pages/${task.id}`}
        className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5 py-4 transition-colors hover:bg-paper/70 sm:grid-cols-[minmax(0,1fr)_5rem_9rem_6rem_1rem] sm:px-3"
      >
        <span className="min-w-0">
          <span className="block font-page text-xl font-semibold leading-snug">{title}</span>
          {title !== task.prompt && <span className="block truncate text-sm text-soft">{task.prompt}</span>}
        </span>
        <span className="flex gap-1" aria-label={`${used.length} sources`}>
          {used.map((ink) => (
            <span key={ink} className="h-5 w-1.5 rounded-[1px]" style={{ background: ink }} />
          ))}
        </span>
        <span className="text-sm">
          <span className={cn('font-medium', className)}>{label}</span>
        </span>
        <span className="text-right text-sm tabular-nums text-soft sm:text-left">
          {new Date(task.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </span>
        <ArrowRight className="hidden size-4 text-soft transition-transform group-hover:translate-x-0.5 sm:block" />
      </Link>
    </li>
  );
}

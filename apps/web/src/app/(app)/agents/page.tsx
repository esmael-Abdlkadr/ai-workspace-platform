'use client';

import { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { ReviewTimeline } from '@/components/agents/ReviewTimeline';
import { ChatInput } from '@/components/chat/ChatInput';
import { ResultCard } from '@/components/chat/ResultCard';
import { WorkflowVisualizer } from '@/components/chat/WorkflowVisualizer';
import { WorkspaceSelector } from '@/components/workspace/WorkspaceSelector';
import { api, type Task, type Workspace } from '@/lib/api';
import { useSSE } from '@/lib/use-sse';

const EXAMPLES = [
  'Write a one-page guide for a new cafe that wants to buy wholesale from us',
  'Write a short help page about late parcels, refunds and damaged bags',
  'Compare what a cafe gets at 20 kilos and at 50 kilos a month',
];

export default function AgentsPage() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [task, setTask] = useState<Task | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const progress = useSSE(taskId ? `/api/tasks/${taskId}/stream` : null);
  const finished = progress.status === 'complete' || progress.status === 'error';
  const running = starting || (taskId !== null && !finished);

  useEffect(() => {
    if (!taskId || !finished) return;
    api.tasks
      .get(taskId)
      .then(({ task: loaded }) => setTask(loaded))
      .catch(() => setError('The result could not be loaded. Please open it from the Tasks page.'));
  }, [taskId, finished]);

  const run = async (nextPrompt: string) => {
    if (!workspace || running) return;
    setStarting(true);
    setError(null);
    setTask(null);
    setTaskId(null);
    setPrompt(nextPrompt);
    try {
      const { taskId: id } = await api.tasks.create({ prompt: nextPrompt, workspaceId: workspace.id });
      setTaskId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The agents could not start.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="flex flex-col">
      <header
        className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ background: 'var(--accent-dim)' }}
        >
          <Bot className="h-4 w-4" style={{ color: 'var(--accent)' }} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Agents
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Four agents read your documents, write a page, and review it.
          </p>
        </div>
        <div className="w-full sm:w-60">
          <WorkspaceSelector value={workspace?.id ?? null} onChange={setWorkspace} />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
        <ChatInput onSubmit={(text) => void run(text)} isLoading={running} disabled={!workspace} />

        {!taskId && !starting && (
          <div className="grid gap-2 sm:grid-cols-3">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={!workspace}
                onClick={() => void run(example)}
                className="rounded-xl px-4 py-3 text-left text-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                }}
              >
                {example}
              </button>
            ))}
          </div>
        )}

        {prompt && (taskId || starting) && (
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
            {prompt}
          </p>
        )}

        {(taskId || starting) && (
          <WorkflowVisualizer
            currentStep={progress.currentStep ?? 'researcher'}
            status={progress.status ?? 'running'}
          />
        )}

        <ReviewTimeline reviews={progress.reviews} finished={finished} />

        {(error || task?.errorMessage || (progress.error && !finished)) && (
          <div
            role="alert"
            className="rounded-xl px-4 py-3 text-sm"
            style={{ background: 'var(--danger-dim)', color: 'var(--danger)', border: '1px solid var(--danger)' }}
          >
            {error ?? task?.errorMessage ?? progress.error}
          </div>
        )}

        {task?.result && <ResultCard result={task.result} notionPageUrl={task.notionPageUrl} title={task.prompt} />}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, Plus } from 'lucide-react';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { api, messageOf, type Document } from '@/lib/api';
import { inkAt } from '@/lib/inks';

const EXAMPLES = [
  'A one-page guide for a new cafe that wants to buy wholesale from us',
  'A short help page about late parcels, refunds and damaged bags',
  'What a cafe gets at 20 kilos and at 50 kilos a month, side by side',
];

const MAX_LENGTH = 1000;

export function StartForm() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const [prompt, setPrompt] = useState('');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<Document[] | null>(null);
  const workspaceId = workspace?.id;
  const ready = documents?.filter(({ status }) => status === 'complete') ?? [];
  const canStart = prompt.trim().length > 0 && ready.length > 0 && !starting;

  useEffect(() => {
    if (!workspaceId) return;
    api.documents
      .list(workspaceId)
      .then((loaded) => setDocuments(loaded.documents))
      .catch((problem: unknown) => setError(messageOf(problem)));
  }, [workspaceId]);

  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!workspaceId || !canStart) return;
    setStarting(true);
    setError(null);
    try {
      const { taskId } = await api.tasks.create({ prompt: prompt.trim(), workspaceId });
      router.push(`/pages/${taskId}`);
    } catch (problem) {
      setError(messageOf(problem));
      setStarting(false);
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-16">
      <form onSubmit={(event) => void start(event)}>
        <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          What should the agents write?
        </h1>
        <div className="mt-7 border border-line bg-paper transition-colors focus-within:border-accent">
          <textarea
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void start(event);
            }}
            maxLength={MAX_LENGTH}
            rows={4}
            aria-label="What should the agents write?"
            placeholder="A help page about returns, for people who buy online"
            className="block w-full resize-none bg-transparent px-5 pt-5 font-page text-xl leading-relaxed outline-none sm:text-2xl sm:leading-relaxed"
          />
          <div className="flex items-center justify-end p-3">
            <button
              type="submit"
              disabled={!canStart}
              className="flex h-11 items-center gap-2 rounded-lg bg-action px-5 text-sm font-semibold transition-colors hover:bg-action-hover disabled:bg-shell disabled:text-soft"
            >
              Start the agents
              {starting ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-critic">
            {error}
          </p>
        )}
        <ul className="mt-5">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                onClick={() => setPrompt(example)}
                className="group flex w-full items-start gap-3 py-2 text-left text-soft hover:text-ink"
              >
                <Plus className="mt-1 size-4 shrink-0" />
                <span className="underline decoration-line underline-offset-4 group-hover:decoration-ink">{example}</span>
              </button>
            </li>
          ))}
        </ul>
      </form>

      <section className="lg:pt-3">
        <h2 className="text-lg font-semibold tracking-tight">They read these documents</h2>
        <p className="mt-1 text-sm leading-relaxed text-soft">
          Each document has its own ink. You will see it under every sentence.
        </p>
        <ul className="mt-5 border-t border-line">
          {documents?.map(({ id, title, status }, index) => (
            <li key={id} className="flex items-center gap-3 border-b border-line py-3">
              <span className="h-6 w-1.5 rounded-[1px]" style={{ background: inkAt(index) }} />
              <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
              {status !== 'complete' && <span className="text-sm text-soft">Not ready</span>}
            </li>
          ))}
          {documents?.length === 0 && <li className="border-b border-line py-4 text-soft">No documents yet.</li>}
          {!documents && !error && <li className="h-36 animate-pulse bg-paper/60" />}
        </ul>
        <Link href="/documents" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4">
          Add a document
        </Link>
      </section>
    </div>
  );
}

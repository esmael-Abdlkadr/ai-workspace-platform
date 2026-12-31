'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { api, messageOf, type PageMemory, type StyleRule } from '@/lib/api';

type Loaded = { workspaceId: string; rules: StyleRule[]; pages: PageMemory[] };

function splitPage(content: string): { title: string; text: string } {
  const at = content.indexOf(': ');
  return at === -1 ? { title: content, text: '' } : { title: content.slice(0, at), text: content.slice(at + 2) };
}

export function Notebook() {
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [rule, setRule] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    api.memory
      .list(workspaceId)
      .then((memory) => active && setLoaded({ workspaceId, ...memory }))
      .catch((problem: unknown) => active && setError(messageOf(problem)));
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const memory = loaded?.workspaceId === workspaceId ? loaded : null;

  const addRule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!memory || rule.trim().length < 3) return;
    try {
      const { rules } = await api.memory.addRule(memory.workspaceId, rule.trim());
      setLoaded({ ...memory, rules });
      setRule('');
      setError(null);
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const forget = async (id: string) => {
    if (!memory) return;
    try {
      await api.memory.forget(memory.workspaceId, id);
      setLoaded({
        ...memory,
        rules: memory.rules.filter((item) => item.id !== id),
        pages: memory.pages.filter((item) => item.id !== id),
      });
      setError(null);
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 text-sm text-critic">
          {error}
        </p>
      )}
      <div className="mt-10 grid gap-14 lg:grid-cols-2 lg:gap-16">
        <section>
          <h2 className="text-xl font-semibold tracking-tight">Style rules</h2>
          <p className="mt-1 text-sm leading-relaxed text-soft">
            Learned from the changes you asked for, or written by you.
          </p>
          <form onSubmit={(event) => void addRule(event)} className="mt-5 flex gap-2">
            <input
              value={rule}
              onChange={(event) => setRule(event.target.value)}
              maxLength={160}
              aria-label="New style rule"
              placeholder="Use short sentences"
              className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-4 text-base outline-none focus:border-accent sm:text-sm"
            />
            <button
              type="submit"
              disabled={!memory || rule.trim().length < 3}
              className="flex h-11 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white disabled:opacity-30"
            >
              <Plus className="size-4" />
              Add rule
            </button>
          </form>
          <Lines empty="No rules yet. Ask for a change on a page and the agents will learn from it." loading={!memory}>
            {memory?.rules.map(({ id, rule: text, learnedFrom }) => (
              <Line key={id} label={text} onForget={() => void forget(id)}>
                <p className="font-page text-lg leading-snug">{text}</p>
                <p className="mt-1 text-sm text-soft">
                  {learnedFrom ? `Learned from “${learnedFrom}”` : 'Written by you'}
                </p>
              </Line>
            ))}
          </Lines>
        </section>

        <section>
          <h2 className="text-xl font-semibold tracking-tight">Earlier pages</h2>
          <p className="mt-1 text-sm leading-relaxed text-soft">
            The writer uses the same words for the same things. Facts still come from your documents only.
          </p>
          <Lines empty="No pages yet. A page is saved here when you approve it." loading={!memory}>
            {memory?.pages.map(({ id, content }) => {
              const { title, text } = splitPage(content);
              return (
                <Line key={id} label={title} onForget={() => void forget(id)}>
                  <p className="font-page text-lg font-semibold leading-snug">{title}</p>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-soft">{text}</p>
                </Line>
              );
            })}
          </Lines>
        </section>
      </div>
    </>
  );
}

function Lines({ children, empty, loading }: { children?: React.ReactNode[]; empty: string; loading: boolean }) {
  if (loading) return <div className="mt-6 h-36 animate-pulse bg-paper/60" />;
  if (!children?.length) return <p className="mt-6 border-t border-line py-6 text-soft">{empty}</p>;
  return <ul className="mt-6 border-t border-line">{children}</ul>;
}

function Line({ children, label, onForget }: { children: React.ReactNode; label: string; onForget: () => void }) {
  return (
    <li className="flex items-start gap-4 border-b border-line py-4">
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        onClick={onForget}
        aria-label={`Forget: ${label}`}
        title="Forget this"
        className="grid size-10 shrink-0 place-items-center rounded-lg text-soft hover:bg-critic/10 hover:text-critic"
      >
        <Trash2 className="size-4" />
      </button>
    </li>
  );
}

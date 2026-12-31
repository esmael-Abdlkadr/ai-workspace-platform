'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { Check } from '@workspace/page';
import { api, messageOf } from '@/lib/api';
import { inksOf, NO_INK } from '@/lib/inks';
import { useDocumentTexts } from '@/lib/use-document-texts';
import { isWorking, useRun } from '@/lib/use-run';
import { cn } from '@/lib/utils';
import { Activity } from './Activity';
import { Comparison } from './Comparison';
import { Decision } from './Decision';
import { ExportMenu } from './ExportMenu';
import { Manuscript } from './Manuscript';
import { Overview } from './Overview';
import { SourcePanel } from './SourcePanel';
import { SourceSheet } from './SourceSheet';
import { provenOf, storyOf } from './story';
import { Thread } from './Thread';
import type { Source } from './types';

type Tab = 'page' | 'activity';

const SHEET_TITLES: Record<Check['verdict'], string> = {
  proved: 'Where this comes from',
  unchecked: 'Not checked',
  unsupported: 'No source',
  plain: 'No source needed',
};
const WIDE_SCREEN = '(min-width: 1024px)';

function useSources(workspaceId: string | undefined): Source[] | null {
  const [sources, setSources] = useState<Source[] | null>(null);
  useEffect(() => {
    if (!workspaceId) return;
    api.documents
      .list(workspaceId)
      .then(({ documents }) => {
        const inks = inksOf(documents.map(({ id }) => id));
        setSources(documents.map(({ id, title }) => ({ id, title, ink: inks.get(id) ?? NO_INK })));
      })
      .catch(() => setSources([]));
  }, [workspaceId]);
  return sources;
}

export function Desk({ taskId }: { taskId: string }) {
  const { run, error, follow, show } = useRun(taskId);
  const known = useSources(run?.task.workspaceId);
  const desk = useRef<HTMLDivElement>(null);
  const activity = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [chosenVersion, setChosenVersion] = useState<number | null>(null);
  const [comparing, setComparing] = useState(false);
  const [tab, setTab] = useState<Tab>('page');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState('');

  const [opened, setOpened] = useState(false);
  if (run && !opened) {
    setOpened(true);
    const first = isWorking(run) ? undefined : run.drafts.at(-1)?.checks?.find(({ verdict }) => verdict !== 'plain');
    if (first && window.matchMedia(WIDE_SCREEN).matches) setSelected(first.sentence);
  }

  const task = run?.task ?? null;
  const drafts = useMemo(() => run?.drafts ?? [], [run]);
  const latest = drafts.at(-1) ?? null;
  const draft = drafts.find(({ version }) => version === chosenVersion) ?? latest;
  const previous = drafts.find(({ version }) => version === (draft?.version ?? 0) - 1) ?? null;
  const passages = useMemo(() => task?.research?.passages ?? [], [task]);

  const sources = useMemo(() => {
    const used = [...new Set(passages.map(({ documentId }) => documentId))];
    const missing = inksOf([...(known ?? []).map(({ id }) => id), ...used]);
    return used.map(
      (id): Source =>
        known?.find((source) => source.id === id) ?? {
          id,
          title: passages.find(({ documentId }) => documentId === id)?.documentTitle ?? 'Document',
          ink: missing.get(id) ?? NO_INK,
        },
    );
  }, [passages, known]);
  const texts = useDocumentTexts(sources.map(({ id }) => id));

  const inkOf = useMemo(() => {
    const byPassage = new Map(
      passages.map(({ number, documentId }) => [number, sources.find(({ id }) => id === documentId)?.ink ?? NO_INK]),
    );
    return (passage: number) => byPassage.get(passage) ?? NO_INK;
  }, [passages, sources]);

  const moments = useMemo(() => (run ? storyOf(run) : []), [run]);
  const isActive = isWorking(run) || run?.task.status === 'review';
  useEffect(() => {
    if (isActive) activity.current?.scrollTo({ top: activity.current.scrollHeight, behavior: 'smooth' });
  }, [isActive, moments.length, tab]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);

  if (error && !run) return <Problem message={error} />;
  if (!run || !task) return <Loading />;

  const working = isWorking(run);
  const waiting = task.status === 'review';
  const now = moments.findLast(({ state }) => state === 'working' || state === 'waiting');
  const canDecide = waiting && draft?.id === latest?.id && !comparing;

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await action();
      setSelected(null);
      setChosenVersion(null);
      setComparing(false);
    } catch (caught) {
      setProblem(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };
  const continueRun = (send: () => Promise<unknown>) =>
    act(async () => {
      await send();
      show({ ...run, task: { ...task, status: 'running', errorMessage: null } });
      follow();
    });
  const openVersion = (version: number | null) => {
    setChosenVersion(version);
    setSelected(null);
    setComparing(false);
    setTab('page');
  };

  const view = draft && { markdown: draft.markdown, checks: draft.checks, passages, inkOf };
  const chosenCheck = draft?.checks?.find(({ sentence }) => sentence === selected);
  const threadInk = chosenCheck?.proofs[0] ? inkOf(chosenCheck.proofs[0].passage) : 'var(--critic)';
  const sourcePanel = view && selected !== null && (
    <SourcePanel {...view} sources={sources} sentence={selected} textOf={(id) => texts.get(id)} />
  );

  return (
    <div
      ref={desk}
      className="relative flex h-full flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_minmax(0,1fr)] desk:grid-cols-[15.5rem_minmax(0,1fr)_23rem] desk:grid-rows-[minmax(0,1fr)] wide:grid-cols-[17.5rem_minmax(0,1fr)_25rem]"
    >
      <div className="screen-only flex shrink-0 border-b border-line bg-shell px-4 lg:col-span-2 desk:hidden" role="tablist">
        {(['page', 'activity'] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={cn(
              'h-11 border-b-2 px-3 text-sm font-medium',
              tab === name ? 'border-accent' : 'border-transparent text-soft',
            )}
          >
            {name === 'page' ? 'Page' : 'Agents'}
          </button>
        ))}
        {now && (
          <span className="ml-auto flex min-w-0 items-center gap-2 pl-3 text-xs text-soft">
            <span className="size-2 shrink-0 rounded-full bg-action working-dot" />
            <span className="truncate">{now.state === 'waiting' ? 'Your turn' : now.actor}</span>
          </span>
        )}
      </div>

      <section
        ref={activity}
        aria-label="Agents"
        className={cn(
          'screen-only min-h-0 overflow-y-auto border-line p-5 lg:p-6 desk:block desk:border-r',
          tab === 'activity' ? 'flex-1' : 'hidden',
        )}
      >
        <h1 className="text-lg font-semibold leading-snug tracking-tight">{task.prompt}</h1>
        <div className="mt-6">
          <Activity moments={moments} shownVersion={draft?.version ?? null} onShowVersion={openVersion} />
        </div>
      </section>

      <section
        aria-label="Page"
        className={cn('min-h-0 flex-1 flex-col desk:flex', tab === 'page' ? 'flex' : 'hidden')}
      >
        <div data-panel="page" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[47rem] px-0 pb-12 sm:px-6 lg:pt-5">
            <div className="screen-only flex min-h-12 flex-wrap items-center gap-x-1 px-4 py-1.5 sm:px-0">
              <Versions drafts={drafts} shown={draft?.version ?? null} onOpen={openVersion} />
              {previous && draft?.checks && (
                <button
                  type="button"
                  aria-pressed={comparing}
                  onClick={() => {
                    setComparing((value) => !value);
                    setSelected(null);
                  }}
                  className={cn(
                    'h-9 rounded-lg px-3 text-sm font-medium',
                    comparing ? 'bg-accent text-white' : 'text-soft hover:bg-rail hover:text-ink',
                  )}
                >
                  <span className="sm:hidden">Changes</span>
                  <span className="hidden sm:inline">What changed</span>
                </button>
              )}
              {draft?.checks && (
                <div className="ml-auto">
                  <ExportMenu draft={draft} passages={passages} />
                </div>
              )}
            </div>

            {task.errorMessage && !working && (
              <p role="alert" className="screen-only mx-4 mb-4 bg-critic/8 p-4 text-sm leading-relaxed sm:mx-0">
                <span className="font-semibold text-critic">The agents stopped.</span> {task.errorMessage}{' '}
                {task.status === 'error' && (
                  <Link href="/agents" className="font-medium underline underline-offset-4">
                    Start a new page
                  </Link>
                )}
              </p>
            )}

            {comparing && previous && draft ? (
              <Comparison before={previous} after={draft} />
            ) : view && view.markdown ? (
              <Manuscript
                {...view}
                writing={working && !draft.checks && task.currentStep === 'writer'}
                selected={selected}
                onSelect={setSelected}
                className="border-line sm:border"
              />
            ) : task.result && !draft ? (
              <Manuscript markdown={task.result} checks={null} passages={[]} inkOf={inkOf} selected={null} onSelect={setSelected} />
            ) : (
              task.status !== 'error' && <EmptyPaper task={task.prompt} step={now?.title ?? ''} />
            )}
          </div>
        </div>
        {waiting && draft && latest && draft.id !== latest.id && (
          <div className="screen-only flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-paper px-4 py-3 text-sm sm:px-6">
            <p>You are looking at version {draft.version}. The newest one is waiting for you.</p>
            <button
              type="button"
              onClick={() => openVersion(null)}
              className="h-11 rounded-lg bg-action px-5 font-semibold hover:bg-action-hover"
            >
              Open version {latest.version}
            </button>
          </div>
        )}
        {canDecide && draft && (
          <Decision
            unsupported={provenOf(draft).unsupported}
            unchecked={provenOf(draft).unchecked}
            busy={busy}
            error={problem}
            onApprove={() => void continueRun(() => api.tasks.approve(taskId))}
            firstRequest={task.errorMessage ? lastRequest : ''}
            onChange={(request) => {
              setLastRequest(request);
              void continueRun(() => api.tasks.change(taskId, request));
            }}
            onCheck={() => act(async () => show(await api.tasks.check(taskId)))}
            onCleanUp={() => void act(async () => show(await api.tasks.cleanUp(taskId)))}
          />
        )}
      </section>

      <aside
        aria-label="Source"
        data-panel="source"
        className="screen-only hidden min-h-0 overflow-y-auto border-l border-line bg-paper p-7 lg:block"
      >
        {sourcePanel || <Overview task={task} draft={draft} sources={sources} />}
      </aside>

      {sourcePanel && (
        <SourceSheet
          title={SHEET_TITLES[chosenCheck?.verdict ?? 'unsupported']}
          onClose={() => setSelected(null)}
        >
          {sourcePanel}
        </SourceSheet>
      )}

      <div className="hidden lg:contents">
        <Thread desk={desk} sentence={comparing ? null : selected} ink={threadInk} />
      </div>
    </div>
  );
}

function Versions({
  drafts,
  shown,
  onOpen,
}: {
  drafts: { version: number }[];
  shown: number | null;
  onOpen: (version: number) => void;
}) {
  if (drafts.length === 0) return null;
  return (
    <div className="flex items-center" role="group" aria-label="Versions">
      <span className="mr-1.5 hidden text-sm text-soft sm:inline">Version</span>
      {drafts.map(({ version }) => (
        <button
          key={version}
          type="button"
          aria-pressed={version === shown}
          onClick={() => onOpen(version)}
          className={cn(
            'flex size-9 items-center justify-center rounded-lg text-sm font-medium tabular-nums',
            version === shown ? 'bg-rail text-ink' : 'text-soft hover:bg-rail/60 hover:text-ink',
          )}
        >
          <span className="sm:hidden">v</span>
          {version}
        </button>
      ))}
    </div>
  );
}

function EmptyPaper({ task, step }: { task: string; step: string }) {
  return (
    <div className="relative min-h-[60vh] border-line bg-paper px-5 py-7 sm:border sm:px-12 sm:py-12">
      <p className="font-page text-3xl font-semibold leading-tight text-ink/25">{task}</p>
      <p role="status" className="mt-6 flex items-center gap-2.5 text-sm text-soft">
        <span className="working-dot size-2 rounded-full bg-action" />
        {step}
      </p>
    </div>
  );
}

function Loading() {
  return (
    <div className="mx-auto max-w-[47rem] p-6">
      <div className="h-[70vh] animate-pulse bg-paper" />
    </div>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 leading-relaxed text-soft">{message}</p>
      <Link href="/pages" className="mt-6 inline-block font-medium underline underline-offset-4">
        See all pages
      </Link>
    </div>
  );
}

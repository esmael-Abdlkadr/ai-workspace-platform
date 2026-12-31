'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { SourceText } from '@/components/desk/SourceText';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { api, messageOf, type Document } from '@/lib/api';
import { inkAt } from '@/lib/inks';
import { useDocumentTexts } from '@/lib/use-document-texts';
import { cn } from '@/lib/utils';
import { AddDocument } from './AddDocument';

type Open = { kind: 'document'; id: string } | { kind: 'add' } | null;

export function DocumentLibrary() {
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id;
  const [documents, setDocuments] = useState<Document[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    try {
      setDocuments((await api.documents.list(workspaceId)).documents);
      setError(null);
    } catch (problem) {
      setError(messageOf(problem));
    }
  }, [workspaceId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setOpen(null);
      void load();
    });
    return () => clearTimeout(timer);
  }, [load]);

  const first = documents?.find(({ status }) => status === 'complete');
  const shownId = open?.kind === 'document' ? open.id : open === null ? first?.id : undefined;
  const shown = documents?.find(({ id }) => id === shownId);
  const ink = inkAt(documents?.findIndex(({ id }) => id === shownId) ?? -1);

  return (
    <div className="h-full lg:grid lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)]">
      <section className={cn('overflow-y-auto border-line px-4 py-8 sm:px-8 lg:block lg:border-r lg:py-12', open && 'hidden')}>
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">Documents</h1>
          <button
            type="button"
            onClick={() => setOpen({ kind: 'add' })}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-action px-4 text-sm font-semibold hover:bg-action-hover"
          >
            <Plus className="size-4" />
            Add
          </button>
        </div>
        <p className="mt-1.5 text-soft">The agents can only use what is written here.</p>
        {error && (
          <p role="alert" className="mt-6 text-sm text-critic">
            {error}
          </p>
        )}
        <ul className="mt-8 border-t border-line">
          {documents?.map((document, index) => (
            <li key={document.id} className="border-b border-line">
              <button
                type="button"
                aria-current={document.id === shownId || undefined}
                onClick={() => setOpen({ kind: 'document', id: document.id })}
                className={cn(
                  'flex w-full items-center gap-4 py-4 pr-3 text-left transition-colors hover:bg-paper/70',
                  document.id === shownId && 'lg:bg-paper',
                )}
              >
                <span className="h-10 w-1.5 shrink-0 rounded-[1px]" style={{ background: inkAt(index) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{document.title}</span>
                  <DocumentNote document={document} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        {documents?.length === 0 && <p className="py-8 text-soft">No documents yet. Add a text, a web page or a PDF.</p>}
        {!documents && !error && <div className="h-48 animate-pulse bg-paper/60" />}
      </section>

      <section className={cn('h-full overflow-y-auto bg-paper lg:block', !open && 'hidden')}>
        <div className="mx-auto max-w-[44rem] px-5 py-6 sm:px-10 lg:py-14">
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="mb-5 flex h-10 items-center gap-2 text-sm font-medium lg:hidden"
          >
            <ArrowLeft className="size-4" />
            All documents
          </button>
          {open?.kind === 'add' && workspaceId ? (
            <AddDocument
              workspaceId={workspaceId}
              onAdded={async (id) => {
                await load();
                setOpen({ kind: 'document', id });
              }}
              onProblem={() => void load()}
            />
          ) : (
            shown && <Reader document={shown} ink={ink} />
          )}
        </div>
      </section>
    </div>
  );
}

function DocumentNote({ document }: { document: Document }) {
  if (document.status === 'error') {
    return <span className="block text-sm text-critic">{document.errorMessage ?? 'It could not be read.'}</span>;
  }
  if (document.status !== 'complete') return <span className="block text-sm text-soft">Being read</span>;
  const kind = { url: 'Web page', pdf: 'PDF', text: 'Text' }[document.sourceType] ?? 'Document';
  const added = new Date(document.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <span className="block text-sm text-soft">
      {kind}, added {added}
    </span>
  );
}

function Reader({ document, ink }: { document: Document; ink: string }) {
  const text = useDocumentTexts([document.id]).get(document.id);

  return (
    <article key={document.id}>
      <h2 className="border-l-[6px] pl-4 text-balance font-page text-4xl font-semibold leading-tight" style={{ borderColor: ink }}>
        {document.title}
      </h2>
      {document.sourceUrl && (
        <a
          href={document.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 block truncate text-sm text-soft underline underline-offset-4"
        >
          {document.sourceUrl}
        </a>
      )}
      <div className="mt-7">
        {text === undefined && <div className="h-72 animate-pulse bg-shell" />}
        {text === null && <p className="text-critic">This document could not be opened. Please try again.</p>}
        {text && <SourceText title={document.title} text={text} quotes={[]} ink={ink} />}
      </div>
    </article>
  );
}

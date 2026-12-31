'use client';

import { useRef, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import { api, messageOf } from '@/lib/api';
import { cn } from '@/lib/utils';

type Kind = 'text' | 'url' | 'pdf';
type Props = { workspaceId: string; onAdded: (id: string) => Promise<void>; onProblem: () => void };

const KINDS: { id: Kind; label: string }[] = [
  { id: 'text', label: 'Text' },
  { id: 'url', label: 'Web page' },
  { id: 'pdf', label: 'PDF' },
];
const MIN_TEXT = 100;
const FIELD = 'w-full rounded-lg border border-line bg-paper px-4 text-base outline-none focus:border-accent';

async function sendPdf(file: File, workspaceId: string, title: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('workspaceId', workspaceId);
  if (title) form.append('title', title);
  const response = await fetch('/api/documents/ingest/pdf', { method: 'POST', body: form });
  const answer = (await response.json()) as { documentId?: string; error?: string };
  if (!response.ok || !answer.documentId) throw new Error(answer.error ?? 'The PDF could not be added.');
  return answer.documentId;
}

export function AddDocument({ workspaceId, onAdded, onProblem }: Props) {
  const [kind, setKind] = useState<Kind>('text');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const missing = MIN_TEXT - text.trim().length;
  const ready = { text: missing <= 0, url: url.trim().length > 0, pdf: file !== null }[kind];

  const chooseFile = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!chosen.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files can be added here.');
      return;
    }
    setError(null);
    setFile(chosen);
    setTitle((current) => current || chosen.name.replace(/\.pdf$/i, ''));
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const name = title.trim();
    try {
      const id =
        kind === 'pdf' && file
          ? await sendPdf(file, workspaceId, name)
          : (
              await api.documents.ingest({
                workspaceId,
                ...(name ? { title: name } : {}),
                ...(kind === 'url' ? { type: 'url' as const, url: url.trim() } : { type: 'text' as const, content: text }),
              })
            ).documentId;
      await onAdded(id);
    } catch (problem) {
      setError(messageOf(problem));
      onProblem();
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void add(event)}>
      <h2 className="text-3xl font-semibold tracking-tight">Add a document</h2>
      <div className="mt-6 flex gap-1 rounded-lg bg-shell p-1" role="tablist">
        {KINDS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={kind === id}
            onClick={() => {
              setKind(id);
              setError(null);
            }}
            className={cn('h-10 flex-1 rounded-md text-sm font-medium', kind === id ? 'bg-paper' : 'text-soft hover:text-ink')}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="mt-6 block text-sm font-medium">
        Name
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          placeholder="Returns and refunds"
          className={cn(FIELD, 'mt-1.5 h-11 font-normal')}
        />
      </label>

      {kind === 'text' && (
        <label className="mt-5 block text-sm font-medium">
          Text
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={12}
            placeholder="Paste the text here"
            className={cn(FIELD, 'mt-1.5 resize-y py-3 font-page text-lg font-normal leading-relaxed')}
          />
          {text.trim().length > 0 && missing > 0 && (
            <span className="mt-1 block font-normal text-soft">{missing} more characters needed</span>
          )}
        </label>
      )}
      {kind === 'url' && (
        <label className="mt-5 block text-sm font-medium">
          Address
          <input
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://"
            className={cn(FIELD, 'mt-1.5 h-11 font-normal')}
          />
        </label>
      )}
      {kind === 'pdf' && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => picker.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              chooseFile(event.dataTransfer.files[0]);
            }}
            className={cn(
              'flex h-48 w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-soft px-4 text-center',
              dragging && 'bg-action/30',
            )}
          >
            <FileUp className="size-6 text-soft" />
            <span className="font-medium">{file ? file.name : 'Choose a PDF or drop it here'}</span>
          </button>
          <input
            ref={picker}
            type="file"
            accept=".pdf,application/pdf"
            aria-label="PDF file"
            onChange={(event) => chooseFile(event.target.files?.[0])}
            className="sr-only"
            tabIndex={-1}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-critic">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!ready || busy}
        className="mt-6 flex h-11 items-center gap-2 rounded-lg bg-action px-6 text-sm font-semibold hover:bg-action-hover disabled:bg-shell disabled:text-soft"
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        {busy ? 'Reading it' : 'Add document'}
      </button>
    </form>
  );
}

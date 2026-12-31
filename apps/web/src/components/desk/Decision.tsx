'use client';

import { useState } from 'react';
import { ArrowUp, Check, Loader2 } from 'lucide-react';

type Props = {
  unsupported: number;
  unchecked: number;
  busy: boolean;
  error: string | null;
  onApprove: () => void;
  firstRequest: string;
  onChange: (request: string) => void;
  onCheck: () => Promise<void>;
  onCleanUp: () => void;
};

export function Decision({
  unsupported,
  unchecked,
  busy,
  error,
  firstRequest,
  onApprove,
  onChange,
  onCheck,
  onCleanUp,
}: Props) {
  const [request, setRequest] = useState(firstRequest);
  const [checking, setChecking] = useState(false);
  const check = async () => {
    setChecking(true);
    await onCheck();
    setChecking(false);
  };
  const canSend = request.trim().length >= 3 && !busy;

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    if (canSend) onChange(request.trim());
  };

  return (
    <div className="screen-only shrink-0 border-t border-line bg-paper px-4 py-3 shadow-[0_-10px_30px_-18px_rgba(23,32,27,0.35)] sm:px-6">
      {error && (
        <p role="alert" className="mb-2 text-sm text-critic">
          {error}
        </p>
      )}
      {unsupported > 0 && (
        <p className="mb-2.5 text-sm">
          <span className="font-medium text-critic">
            {unsupported} {unsupported === 1 ? 'sentence has' : 'sentences have'} no source.
          </span>{' '}
          <button
            type="button"
            disabled={busy}
            onClick={onCleanUp}
            className="font-medium underline underline-offset-4 disabled:opacity-50"
          >
            Remove {unsupported === 1 ? 'it' : 'them'}
          </button>
        </p>
      )}
      {unchecked > 0 && (
        <p className="mb-2.5 text-sm">
          <span className="font-medium">
            {unchecked} {unchecked === 1 ? 'sentence is' : 'sentences are'} not checked.
          </span>{' '}
          <button
            type="button"
            disabled={busy}
            onClick={() => void check()}
            className="font-medium underline underline-offset-4 disabled:opacity-50"
          >
            {checking ? 'Checking' : 'Check again'}
          </button>
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <form onSubmit={send} className="relative min-w-0 flex-1">
          <input
            value={request}
            onChange={(event) => setRequest(event.target.value)}
            maxLength={500}
            disabled={busy}
            aria-label="What should change?"
            placeholder="Ask for a change, like “make it shorter”"
            className="h-11 w-full rounded-lg border border-line bg-paper pl-4 pr-12 text-base outline-none focus:border-accent sm:text-sm"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send the change to the writer"
            className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md bg-accent text-white transition-opacity disabled:opacity-25"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
        <button
          type="button"
          onClick={onApprove}
          disabled={busy}
          className="flex h-11 items-center justify-center gap-2 rounded-lg bg-action px-6 text-sm font-semibold transition-colors hover:bg-action-hover disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Approve page
        </button>
      </div>
    </div>
  );
}

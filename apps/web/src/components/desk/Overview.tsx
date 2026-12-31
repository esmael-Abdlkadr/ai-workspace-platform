import type { Draft, Task } from '@/lib/api';
import { provenOf } from './story';
import type { Source } from './types';

type Props = { task: Task; draft: Draft | null; sources: Source[] };

function sentencesFrom(source: Source, draft: Draft | null, task: Task): number {
  const passages = new Set(
    (task.research?.passages ?? []).filter(({ documentId }) => documentId === source.id).map(({ number }) => number),
  );
  return (draft?.checks ?? []).filter(({ proofs }) => proofs.some(({ passage }) => passages.has(passage))).length;
}

export function Overview({ task, draft, sources }: Props) {
  const checked = draft?.checks ? provenOf(draft) : null;
  const passages = task.research?.passages ?? [];

  return (
    <div>
      {checked ? (
        <>
          <p className="text-2xl font-semibold leading-tight tracking-tight">
            {checked.unsupported === 0
              ? checked.unchecked === 0
                ? 'Every sentence has a source.'
                : 'Not fully checked.'
              : `${checked.unsupported} of ${checked.total} sentences ${checked.unsupported === 1 ? 'has' : 'have'} no source.`}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-soft">
            {checked.unchecked === 0
              ? 'Click a sentence to see the words it came from.'
              : `The critic did not check ${checked.unchecked} of ${checked.total} sentences. The app only found similar words. Click a sentence to see them, or check again.`}
          </p>
        </>
      ) : (
        <p className="text-2xl font-semibold leading-tight tracking-tight">
          {passages.length > 0 ? 'The agents read this' : 'Reading your documents'}
        </p>
      )}

      {sources.length > 0 && (
        <ul className="mt-6 border-t border-line">
          {sources.map((source) => {
            const amount = sentencesFrom(source, draft, task);
            return (
              <li key={source.id} className="flex items-center gap-3 border-b border-line py-3 text-sm">
                <span className="size-3 shrink-0 rounded-[2px]" style={{ background: source.ink }} />
                <span className="min-w-0 flex-1 truncate font-medium">{source.title}</span>
                {checked && (
                  <span className="tabular-nums text-soft">
                    {amount === 0 ? 'Not used' : `${amount} ${amount === 1 ? 'sentence' : 'sentences'}`}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!checked && passages.length > 0 && (
        <ul className="mt-6 space-y-5">
          {passages.map(({ number, documentId, text }) => (
            <li key={number} className="line-clamp-4 font-page text-[0.9375rem] leading-relaxed text-ink/85">
              <span
                className="mr-2 inline-block size-2 rounded-[2px]"
                style={{ background: sources.find(({ id }) => id === documentId)?.ink }}
              />
              {text.replace(/^#+\s.*\n+/, '')}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

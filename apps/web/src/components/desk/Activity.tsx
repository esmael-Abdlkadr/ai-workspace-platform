import { cn } from '@/lib/utils';
import type { Moment } from './story';

type Props = { moments: Moment[]; shownVersion?: number | null; onShowVersion?: (version: number) => void };

const DOTS: Record<Moment['state'], string> = {
  done: 'bg-accent',
  working: 'bg-action ring-4 ring-action/35 working-dot',
  waiting: 'bg-action ring-4 ring-action/35',
  problem: 'bg-critic',
};

export function Activity({ moments, shownVersion, onShowVersion }: Props) {
  return (
    <ol aria-label="What the agents did" className="relative">
      {moments.map(({ key, actor, title, details, state, version }, index) => {
        const { length } = moments;
        const canOpen = onShowVersion && version !== undefined && actor === 'Writer' && state === 'done';
        return (
          <li key={key} className="relative grid grid-cols-[0.625rem_1fr] gap-x-4 pb-6 last:pb-0">
            {index < length - 1 && <span className="absolute bottom-0 left-[0.28rem] top-2 w-px bg-line" />}
            <span className={cn('relative mt-1.5 size-2.5 rounded-full', DOTS[state])} />
            <div className="min-w-0">
              <p className="text-xs text-soft">{actor}</p>
              {canOpen ? (
                <button
                  type="button"
                  onClick={() => onShowVersion(version)}
                  className="text-left text-sm font-medium leading-snug underline decoration-line underline-offset-4 hover:decoration-ink"
                >
                  {title}
                  {shownVersion === version && <span className="font-normal text-soft"> (open)</span>}
                </button>
              ) : (
                <p className="text-sm font-medium leading-snug">{title}</p>
              )}
              {details.map((detail) => (
                <p key={detail} className="mt-1 text-[0.8125rem] leading-relaxed text-soft first-letter:uppercase">
                  {detail}
                </p>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

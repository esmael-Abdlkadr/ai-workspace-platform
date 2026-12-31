import type { Review } from '@/lib/api';

const PASS_SCORE = 7;

function outcome(review: Review, isLast: boolean, finished: boolean) {
  if (review.score >= PASS_SCORE) return { label: 'Accepted', color: 'var(--success)' };
  if (isLast && finished) return { label: 'Kept after the last rewrite', color: 'var(--warning)' };
  return { label: 'Sent back to the writer', color: 'var(--warning)' };
}

export function ReviewTimeline({ reviews, finished }: { reviews: Review[]; finished: boolean }) {
  if (reviews.length === 0) return null;

  return (
    <section
      className="rounded-xl p-4"
      style={{ background: 'var(--surface)', border: '1px solid var(--border-subtle)' }}
    >
      <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        What the critic said
      </h2>
      <ol className="flex flex-col gap-3">
        {reviews.map((review, index) => {
          const result = outcome(review, index === reviews.length - 1, finished);
          return (
            <li key={index} className="flex gap-3">
              <span
                className="flex h-9 w-14 shrink-0 items-center justify-center rounded-lg text-sm font-semibold tabular-nums"
                style={{ background: 'var(--surface-3)', color: result.color }}
              >
                {review.score}/10
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium" style={{ color: result.color }}>
                  Draft {index + 1}: {result.label}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {review.feedback}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

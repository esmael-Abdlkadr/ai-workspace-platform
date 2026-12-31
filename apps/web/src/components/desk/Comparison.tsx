import { useMemo } from 'react';
import { compareVersions } from '@workspace/page';
import type { Draft } from '@/lib/api';

export function Comparison({ before, after }: { before: Draft; after: Draft }) {
  const changes = useMemo(() => compareVersions(before.markdown, after.markdown), [before, after]);
  const changed = changes.some(({ kind }) => kind !== 'same');

  return (
    <article className="bg-paper px-5 py-7 sm:px-12 sm:py-12">
      <h2 className="text-xl font-semibold tracking-tight">
        Version {before.version} to version {after.version}
      </h2>
      {!changed && <p className="mt-2 text-sm text-soft">The sentences are the same.</p>}
      <div className="mt-6 space-y-2 font-page text-[1.0625rem] leading-relaxed">
        {changes.map(({ kind, text }, index) => {
          if (kind === 'removed') {
            return (
              <p key={index}>
                <del className="bg-critic/10 px-1 py-0.5 decoration-critic/70">{text}</del>
              </p>
            );
          }
          if (kind === 'added') {
            return (
              <p key={index}>
                <ins className="bg-action/45 px-1 py-0.5 no-underline">{text}</ins>
              </p>
            );
          }
          return (
            <p key={index} className="text-soft">
              {text}
            </p>
          );
        })}
      </div>
    </article>
  );
}

'use client';

import { useMemo } from 'react';
import { Manuscript } from '@/components/desk/Manuscript';
import type { ExampleSheet, ExampleText } from '@/lib/example';
import { NO_INK } from '@/lib/inks';

export function CaughtByCritic({ markdown, checks, passages, texts }: ExampleSheet & { texts: ExampleText[] }) {
  const inkOf = useMemo(() => {
    const inks = new Map(passages.map(({ number, documentId }) => [number, texts.find(({ id }) => id === documentId)?.ink]));
    return (passage: number) => inks.get(passage) ?? NO_INK;
  }, [passages, texts]);
  const caught = checks.find(({ verdict }) => verdict === 'unsupported');

  return (
    <figure>
      <Manuscript
        markdown={markdown}
        checks={checks}
        passages={passages}
        inkOf={inkOf}
        selected={caught?.sentence ?? null}
        onSelect={() => undefined}
        className="border border-line"
      />
      {caught && (
        <figcaption className="mt-4 text-soft">
          The critic’s note: <span className="font-medium text-critic">“{caught.note}”</span>
        </figcaption>
      )}
    </figure>
  );
}

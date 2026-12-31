'use client';

import { useMemo } from 'react';
import { parsePage, sentencesOf } from '@workspace/page';
import { SourceText } from './SourceText';
import type { SheetView, Source } from './types';

type Props = SheetView & {
  sources: Source[];
  sentence: number;
  textOf: (documentId: string) => string | null | undefined;
};

export function SourcePanel({ markdown, checks, passages, inkOf, sources, sentence, textOf }: Props) {
  const check = checks?.find((item) => item.sentence === sentence);
  const text = useMemo(
    () => sentencesOf(parsePage(markdown)).find(({ id }) => id === sentence)?.text,
    [markdown, sentence],
  );

  const proofs = (check?.proofs ?? []).flatMap((proof) => {
    const passage = passages.find(({ number }) => number === proof.passage);
    return passage ? [{ ...proof, source: passage }] : [];
  });
  const documentIds = [...new Set(proofs.map(({ source }) => source.documentId))];

  if (!check || !text) return null;

  return (
    <div>
      <p className="mb-5 font-page text-lg leading-snug lg:hidden">{text}</p>

      {check.verdict === 'unsupported' && (
        <div role="status" className="bg-critic/8 p-4">
          <p className="font-semibold text-critic">This sentence has no source</p>
          <p className="mt-1 text-sm leading-relaxed first-letter:uppercase">{check.note}</p>
        </div>
      )}

      {check.verdict === 'unchecked' && (
        <div role="status" className="bg-shell p-4">
          <p className="font-semibold">Not checked</p>
          <p className="mt-1 text-sm leading-relaxed">{check.note}</p>
        </div>
      )}

      {documentIds.map((id, index) => {
        const found = proofs.filter(({ source }) => source.documentId === id);
        const first = found[0];
        if (!first) return null;
        const ink = inkOf(first.passage);
        const stillExists = sources.some((source) => source.id === id);
        const whole = textOf(id);
        return (
          <section key={id} data-source={id} className={index > 0 || check.verdict !== 'proved' ? 'mt-6 border-t border-line pt-5' : ''}>
            <h2 className="flex items-center gap-2.5 text-sm font-semibold" style={{ color: ink }}>
              <span className="size-3 shrink-0 rounded-[2px]" style={{ background: ink }} />
              {first.source.documentTitle}
            </h2>
            {!stillExists && whole === null && (
              <p className="mt-1 text-xs text-soft">This document is gone. Here is the part the agents read.</p>
            )}
            <div className="mt-4">
              {whole === undefined ? (
                <div className="h-40 animate-pulse bg-shell" />
              ) : (
                <SourceText
                  title={first.source.documentTitle}
                  text={whole ?? first.source.text}
                  quotes={found.map(({ quote }) => quote)}
                  ink={ink}
                  follow={id === documentIds[0]}
                />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

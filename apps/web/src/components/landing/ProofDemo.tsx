'use client';

import { useMemo, useRef, useState } from 'react';
import { Manuscript } from '@/components/desk/Manuscript';
import { SourcePanel } from '@/components/desk/SourcePanel';
import { SourceSheet } from '@/components/desk/SourceSheet';
import { Thread } from '@/components/desk/Thread';
import type { ExampleSheet, ExampleText } from '@/lib/example';
import { NO_INK } from '@/lib/inks';

type Props = ExampleSheet & { texts: ExampleText[]; opened: number };

export function ProofDemo({ markdown, checks, passages, texts, opened }: Props) {
  const desk = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(opened);
  const [touched, setTouched] = useState(false);

  const inkOf = useMemo(() => {
    const inks = new Map(passages.map(({ number, documentId }) => [number, texts.find(({ id }) => id === documentId)?.ink]));
    return (passage: number) => inks.get(passage) ?? NO_INK;
  }, [passages, texts]);

  const choose = (sentence: number | null) => {
    if (sentence !== null) setSelected(sentence);
    setTouched(sentence !== null || !touched);
  };

  const proof = checks.find(({ sentence }) => sentence === selected)?.proofs[0];
  const panel = (
    <SourcePanel
      markdown={markdown}
      checks={checks}
      passages={passages}
      inkOf={inkOf}
      sources={texts}
      sentence={selected}
      textOf={(id) => texts.find((text) => text.id === id)?.text}
    />
  );

  return (
    <div ref={desk} className="relative lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-[clamp(3rem,7vw,9rem)]">
      <div data-panel="page">
        <Manuscript
          markdown={markdown}
          checks={checks}
          passages={passages}
          inkOf={inkOf}
          selected={selected}
          onSelect={choose}
          className="border border-line"
        />
      </div>
      <div className="relative hidden lg:block">
        <div data-panel="source" className="absolute inset-0 overflow-y-auto border border-line bg-paper p-8">
          {panel}
        </div>
      </div>
      <div className="hidden lg:contents">
        <Thread desk={desk} sentence={selected} ink={proof ? inkOf(proof.passage) : 'var(--critic)'} />
      </div>
      {touched && (
        <SourceSheet title="Where this comes from" onClose={() => setTouched(false)}>
          {panel}
        </SourceSheet>
      )}
    </div>
  );
}

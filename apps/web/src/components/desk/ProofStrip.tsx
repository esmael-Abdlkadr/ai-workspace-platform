'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { Check } from '@workspace/page';
import type { SheetView } from './types';

type Props = {
  markdown: string;
  checks: Map<number, Check> | null;
  inkOf: SheetView['inkOf'];
  selected: number | null;
  onSelect: (sentence: number | null) => void;
};

type Segment = { id: number; top: number; height: number };

const GAP = 2;

function measure(paper: HTMLElement): Segment[] {
  const frame = paper.getBoundingClientRect();
  return [...paper.querySelectorAll<HTMLElement>('[data-sentence]')].map((element) => {
    const lines = [...element.getClientRects()];
    const first = lines[0];
    const last = lines.at(-1);
    const block = element.closest('p, li, tr')?.getBoundingClientRect();
    if (!first || !last || !block) return { id: 0, top: 0, height: 0 };
    const along = (x: number) => (element.tagName === 'TR' ? 0 : (x - block.left) / Math.max(block.width, 1));
    const top = first.top + first.height * along(first.left);
    const bottom = element.tagName === 'TR' ? last.bottom : last.top + last.height * along(last.right);
    return {
      id: Number(element.dataset['sentence']),
      top: top - frame.top,
      height: Math.max(bottom - top - GAP, 4),
    };
  });
}

const NOT_CHECKED = 'repeating-linear-gradient(var(--soft) 0 3px, transparent 3px 6px)';

export function ProofStrip({ markdown, checks, inkOf, selected, onSelect }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const [segments, setSegments] = useState<Segment[]>([]);

  useLayoutEffect(() => {
    const paper = strip.current?.parentElement;
    if (!paper) return;
    const update = () => setSegments(measure(paper));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(paper);
    void document.fonts.ready.then(update);
    return () => observer.disconnect();
  }, [markdown]);

  return (
    <div ref={strip} className="screen-only absolute inset-y-0 right-0 w-[5px]" aria-hidden="true">
      {segments.map(({ id, top, height }) => {
        const check = checks?.get(id);
        const inks = [...new Set((check?.proofs ?? []).map((proof) => inkOf(proof.passage)))];
        const color =
          check?.verdict === 'unsupported'
            ? 'var(--critic)'
            : check?.verdict === 'unchecked'
              ? NOT_CHECKED
              : check?.verdict === 'proved'
                ? inks[0]
                : 'var(--line)';
        const second = check?.verdict === 'proved' ? inks[1] : undefined;
        return (
          <span
            key={id}
            data-strip={id}
            onClick={() => check && check.verdict !== 'plain' && onSelect(id === selected ? null : id)}
            className="absolute right-0 cursor-pointer transition-[width,background-color] duration-200"
            style={{
              top,
              height,
              width: id === selected ? 9 : 5,
              background: second ? `linear-gradient(${color} 50%, ${second} 50%)` : color,
            }}
          />
        );
      })}
    </div>
  );
}

'use client';

import { useEffect, useMemo, useRef } from 'react';
import { findQuote, type Span } from '@workspace/page';

type Props = { title: string; text: string; quotes: string[]; ink: string; follow?: boolean };

type Paragraph = { start: number; end: number; heading: boolean };

const TOP_SPACE = 96;

function paragraphsOf(text: string): Paragraph[] {
  return [...text.matchAll(/[^\n]+(?:\n(?!\n)[^\n]+)*/g)].map((match) => {
    const marker = match[0].match(/^#{1,6}\s+/)?.[0].length ?? 0;
    return { start: match.index + marker, end: match.index + match[0].length, heading: marker > 0 };
  });
}

function mergeSpans(spans: Span[]): Span[] {
  return [...spans]
    .sort((a, b) => a.start - b.start)
    .reduce<Span[]>((merged, span) => {
      const last = merged.at(-1);
      if (last && span.start <= last.end) last.end = Math.max(last.end, span.end);
      else merged.push({ ...span });
      return merged;
    }, []);
}

function scrollParent(element: HTMLElement): HTMLElement | null {
  let parent = element.parentElement;
  while (parent && !/(auto|scroll)/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement;
  return parent;
}

export function SourceText({ title, text, quotes, ink, follow = false }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(quotes);
  const spans = useMemo(
    () => mergeSpans((JSON.parse(key) as string[]).flatMap((quote) => findQuote(text, quote) ?? [])),
    [text, key],
  );

  useEffect(() => {
    if (!follow) return;
    const mark = root.current?.querySelector<HTMLElement>('[data-proof]');
    const panel = mark && scrollParent(mark);
    if (!mark || !panel) return;
    const top = mark.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
    panel.scrollTo({ top: Math.max(0, top - TOP_SPACE), behavior: 'smooth' });
  }, [follow, spans]);

  const paragraphs = paragraphsOf(text).filter(
    ({ start, end, heading }) => !heading || text.slice(start, end).trim() !== title,
  );

  return (
    <div ref={root} className="space-y-3 font-page text-[1.0625rem] leading-relaxed" style={{ '--doc': ink } as React.CSSProperties}>
      {paragraphs.map(({ start, end, heading }) => {
        const pieces: React.ReactNode[] = [];
        let at = start;
        for (const span of spans) {
          if (span.end <= start || span.start >= end) continue;
          const from = Math.max(span.start, start);
          const to = Math.min(span.end, end);
          pieces.push(
            text.slice(at, from),
            <mark key={from} data-proof className="proof-mark">
              {text.slice(from, to)}
            </mark>,
          );
          at = to;
        }
        pieces.push(text.slice(at, end));
        return heading ? (
          <p key={start} className="text-xl font-semibold">
            {pieces}
          </p>
        ) : (
          <p key={start}>{pieces}</p>
        );
      })}
    </div>
  );
}

'use client';

import { useEffect, useState, type RefObject } from 'react';

type Props = { desk: RefObject<HTMLElement | null>; sentence: number | null; ink: string };

const REACH = 0.55;
const MARGIN_GAP = 6;

function middle(rect: DOMRect): number {
  return rect.top + rect.height / 2;
}

function draw(desk: HTMLElement, sentence: number): string[] {
  const frame = desk.getBoundingClientRect();
  const start = desk.querySelector(`[data-strip="${sentence}"]`);
  const visible = desk.querySelector('[data-panel="page"]')?.getBoundingClientRect() ?? frame;
  if (!start) return [];
  const from = start.getBoundingClientRect();
  const fromY = middle(from);
  if (fromY < visible.top || fromY > visible.bottom) return [];

  return [...desk.querySelectorAll('[data-source]')].flatMap((source) => {
    const proof = source.querySelector('[data-proof]');
    const lines = [...(proof?.getClientRects() ?? [])];
    const mark = lines.find(({ left }) => left === Math.min(...lines.map((line) => line.left)));
    const margin = proof?.closest('p')?.getBoundingClientRect().left;
    const panel = (source.closest('[data-panel="source"]') ?? source).getBoundingClientRect();
    if (!mark || margin === undefined || middle(mark) < panel.top || middle(mark) > panel.bottom) return [];
    const x1 = from.right - frame.left;
    const x2 = margin - frame.left - MARGIN_GAP;
    const y1 = fromY - frame.top;
    const y2 = middle(mark) - frame.top;
    if (x2 <= x1) return [];
    const reach = (x2 - x1) * REACH;
    return [`M${x1} ${y1} C${x1 + reach} ${y1} ${x2 - reach} ${y2} ${x2} ${y2}`];
  });
}

export function Thread({ desk, sentence, ink }: Props) {
  const [paths, setPaths] = useState<string[]>([]);

  useEffect(() => {
    const element = desk.current;
    if (!element || sentence === null) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setPaths(draw(element, sentence)));
    };
    update();
    const resized = new ResizeObserver(update);
    resized.observe(element);
    const changed = new MutationObserver(update);
    changed.observe(element, { childList: true, subtree: true });
    element.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      changed.disconnect();
      element.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('scroll', update);
      setPaths([]);
    };
  }, [desk, sentence]);

  if (sentence === null || paths.length === 0) return null;
  return (
    <svg className="thread screen-only pointer-events-none absolute inset-0 z-20 size-full" aria-hidden="true">
      {paths.map((path, index) => (
        <path key={`${sentence}-${index}`} d={path} pathLength={1} fill="none" stroke={ink} strokeWidth={1.5} />
      ))}
    </svg>
  );
}

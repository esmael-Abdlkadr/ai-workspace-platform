'use client';

import { useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { MessageSource } from '@/lib/api';
import { NO_INK } from '@/lib/inks';

type Props = { content: string; sources: MessageSource[]; inks: Map<string, string> };

const LINK = '#source-';

export function Answer({ content, sources, inks }: Props) {
  const [openNumber, setOpenNumber] = useState<number | null>(null);
  const open = sources.find(({ number }) => number === openNumber);
  const text = useMemo(
    () => (sources.length > 0 ? content.replace(/\[(\d+)\](?!\()/g, `[$1](${LINK}$1)`) : content),
    [content, sources],
  );

  const inkOf = (number: number) =>
    inks.get(sources.find((source) => source.number === number)?.documentTitle ?? '') || NO_INK;
  const toggle = (number: number) => setOpenNumber((current) => (current === number ? null : number));

  const components: Components = {
    a: ({ href, children }) => {
      if (!href?.startsWith(LINK)) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      }
      const number = Number(href.slice(LINK.length));
      return (
        <button
          type="button"
          onClick={() => toggle(number)}
          aria-label={`Show source ${number}`}
          className="mx-0.5 inline-grid h-5 min-w-5 -translate-y-px place-items-center rounded-[3px] px-1 align-middle font-sans text-xs font-semibold text-white"
          style={{ background: inkOf(number) }}
        >
          {number}
        </button>
      );
    },
  };

  return (
    <div>
      <div className="markdown font-page text-lg text-ink">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {text}
        </ReactMarkdown>
      </div>
      {sources.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {sources.map(({ number, documentTitle }) => (
            <li key={number}>
              <button
                type="button"
                aria-expanded={openNumber === number}
                onClick={() => toggle(number)}
                className="flex h-9 items-center gap-2 rounded-md border border-line bg-paper px-3 text-sm font-medium hover:border-soft"
              >
                <span className="size-2.5 rounded-[2px]" style={{ background: inkOf(number) }} />
                {documentTitle}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <blockquote className="mt-3 whitespace-pre-line bg-paper p-5 font-page leading-relaxed">
          {open.chunkText.replace(/^#+\s*/gm, '')}
        </blockquote>
      )}
    </div>
  );
}

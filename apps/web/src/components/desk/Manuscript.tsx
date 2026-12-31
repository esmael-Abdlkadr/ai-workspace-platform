'use client';

import { Fragment, useMemo, type CSSProperties } from 'react';
import { CELL_SEPARATOR, parsePage, type Block, type Check, type Sentence } from '@workspace/page';
import { cn } from '@/lib/utils';
import { ProofStrip } from './ProofStrip';
import type { SheetView } from './types';

type Props = SheetView & {
  writing?: boolean;
  selected: number | null;
  onSelect: (sentence: number | null) => void;
  className?: string;
  children?: React.ReactNode;
};

type Look = Pick<Props, 'selected' | 'onSelect' | 'inkOf'> & { checks: Map<number, Check> | null };

const CLEAR = 'linear-gradient(transparent, transparent)';
const DASH = 14;

function marksOf(inks: string[]): string {
  if (inks.length === 0) return CLEAR;
  const stops = inks.map((ink, index) => `${ink} ${index * DASH}px ${(index + 1) * DASH}px`);
  return `repeating-linear-gradient(90deg, ${stops.join(', ')})`;
}

const ACTIONS: Partial<Record<Check['verdict'], string>> = {
  proved: 'Show the source.',
  unchecked: 'Not checked. Show the similar words.',
  unsupported: 'No source found. Show why.',
};

function sentenceProps(sentence: Sentence, { checks, inkOf, selected, onSelect }: Look) {
  const check = checks?.get(sentence.id);
  const inks = [...new Set((check?.proofs ?? []).map((proof) => inkOf(proof.passage)))];
  const verdict = check?.verdict ?? 'waiting';
  const chosen = selected === sentence.id;
  const base = {
    'data-sentence': sentence.id,
    'data-verdict': verdict,
    style: {
      '--marks': verdict === 'proved' ? marksOf(inks) : CLEAR,
      '--doc': inks[0] ?? 'var(--critic)',
      '--order': sentence.id,
    } as CSSProperties,
  };
  const action = check && ACTIONS[check.verdict];
  if (!action) return base;

  const toggle = () => onSelect(chosen ? null : sentence.id);
  return {
    ...base,
    'data-selected': chosen || undefined,
    role: 'button',
    tabIndex: 0,
    'aria-pressed': chosen,
    'aria-label': `${sentence.text} ${action}`,
    onClick: toggle,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      toggle();
    },
  };
}

function Sentences({ sentences, look }: { sentences: Sentence[]; look: Look }) {
  return sentences.map((sentence, index) => (
    <Fragment key={sentence.id}>
      {index > 0 && ' '}
      <span className="sentence" {...sentenceProps(sentence, look)}>
        {sentence.text}
      </span>
    </Fragment>
  ));
}

function TableRow({ sentence, look }: { sentence: Sentence; look: Look }) {
  const { style, ...props } = sentenceProps(sentence, look);
  return (
    <tr {...props} className="cursor-pointer" style={style}>
      {sentence.text.split(CELL_SEPARATOR).map((cell, index) => (
        <td key={index}>
          <span
            className="sentence"
            data-verdict={props['data-verdict']}
            data-selected={'data-selected' in props ? props['data-selected'] : undefined}
          >
            {cell}
          </span>
        </td>
      ))}
    </tr>
  );
}

function BlockView({ block, look }: { block: Block; look: Look }) {
  switch (block.kind) {
    case 'title':
      return <h2>{block.text}</h2>;
    case 'heading':
      return <h3>{block.text}</h3>;
    case 'subheading':
      return <h4>{block.text}</h4>;
    case 'paragraph':
      return (
        <p>
          <Sentences sentences={block.sentences} look={look} />
        </p>
      );
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul';
      return (
        <List>
          {block.items.map((item, index) => (
            <li key={index}>
              <Sentences sentences={item} look={look} />
            </li>
          ))}
        </List>
      );
    }
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {block.head.map((cell, index) => (
                  <th key={index}>{cell}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <TableRow key={row.id} sentence={row} look={look} />
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function Manuscript({
  markdown,
  checks,
  passages,
  inkOf,
  writing = false,
  selected,
  onSelect,
  className,
  children,
}: Props) {
  const page = useMemo(() => parsePage(markdown), [markdown]);
  const byId = useMemo(() => checks && new Map(checks.map((check) => [check.sentence, check])), [checks]);
  const look: Look = { checks: byId, inkOf, selected, onSelect };

  return (
    <article className={cn('printed relative bg-paper px-5 py-7 sm:px-12 sm:py-12', className)}>
      <div className={cn('manuscript', writing && 'writing-caret')}>
        {page.map((block, index) => (
          <BlockView key={index} block={block} look={look} />
        ))}
      </div>
      <ProofStrip markdown={markdown} checks={byId} inkOf={inkOf} selected={selected} onSelect={onSelect} />
      {checks && <PrintedSources checks={checks} passages={passages} />}
      {children}
    </article>
  );
}

function PrintedSources({ checks, passages }: { checks: Check[]; passages: SheetView['passages'] }) {
  const quotes = [
    ...new Set(
      checks.flatMap((check) =>
        check.proofs.map((proof) => {
          const title = passages.find((passage) => passage.number === proof.passage)?.documentTitle;
          return `${title}: “${proof.quote.replace(/\s+/g, ' ')}”${check.verdict === 'unchecked' ? ' (not checked)' : ''}`;
        }),
      ),
    ),
  ];
  return (
    <div className="print-only mt-8 text-sm" aria-hidden="true">
      <p className="font-semibold">Sources</p>
      {quotes.map((quote) => (
        <p key={quote}>{quote}</p>
      ))}
    </div>
  );
}

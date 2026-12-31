'use client';

import { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import { exportWithSources, parsePage, titleOf, writePage, type Passage } from '@workspace/page';
import type { Draft } from '@/lib/api';

function fileName(title: string): string {
  const slug = title.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60);
  return `${slug || 'page'}.md`;
}

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const BUTTON = 'grid size-9 place-items-center rounded-lg text-soft hover:bg-shell hover:text-ink';

export function ExportMenu({ draft, passages }: { draft: Draft; passages: Passage[] }) {
  const [copied, setCopied] = useState(false);
  const page = parsePage(draft.markdown);

  const copy = async () => {
    await navigator.clipboard.writeText(writePage(page));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const save = () => {
    const text = exportWithSources({ markdown: draft.markdown, checks: draft.checks ?? [] }, passages);
    download(text, fileName(titleOf(page) ?? ''));
  };

  return (
    <div className="flex">
      <button type="button" className={BUTTON} onClick={() => void copy()} title="Copy the text" aria-label="Copy the text">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
      <button type="button" className={BUTTON} onClick={save} title="Download with sources" aria-label="Download with sources">
        <Download className="size-4" />
      </button>
      <button
        type="button"
        className={`${BUTTON} hidden sm:grid`}
        onClick={() => window.print()}
        title="Print or save as PDF"
        aria-label="Print or save as PDF"
      >
        <Printer className="size-4" />
      </button>
    </div>
  );
}

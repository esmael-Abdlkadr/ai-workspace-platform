import { CELL_SEPARATOR, parsePage, sentencesOf } from './parse.js';
import type { Block, Check, CheckedText, Page, Passage, Sentence } from './types.js';

type SentenceWriter = (sentence: Sentence) => string;

function writeBlock(block: Block, write: SentenceWriter): string {
  switch (block.kind) {
    case 'title':
      return `# ${block.text}`;
    case 'heading':
      return `## ${block.text}`;
    case 'subheading':
      return `### ${block.text}`;
    case 'paragraph':
      return block.sentences.map(write).join(' ');
    case 'list':
      return block.items
        .map((item, index) => `${block.ordered ? `${index + 1}.` : '-'} ${item.map(write).join(' ')}`)
        .join('\n');
    case 'table':
      return [
        `| ${block.head.join(CELL_SEPARATOR)} |`,
        `|${block.head.map(() => ' --- |').join('')}`,
        ...block.rows.map((row) => `| ${write(row)} |`),
      ].join('\n');
  }
}

export function writePage(page: Page, write: SentenceWriter = (sentence) => sentence.text): string {
  return page.map((block) => writeBlock(block, write)).join('\n\n');
}

const withCitations: SentenceWriter = (sentence) =>
  `${sentence.text}${sentence.cites.map((cite) => ` [${cite}]`).join('')}`;

export function exportWithSources(text: CheckedText, passages: Passage[]): string {
  const notes: string[] = [];
  const checks = new Map(text.checks.map((check) => [check.sentence, check]));

  const body = writePage(parsePage(text.markdown), (sentence) => {
    const check = checks.get(sentence.id);
    const marks = (check?.proofs ?? []).map((proof) => {
      const title = passages.find((passage) => passage.number === proof.passage)?.documentTitle ?? 'Source';
      const note = `${title}: "${proof.quote.replace(/\s+/g, ' ')}"${check?.verdict === 'unchecked' ? ' (not checked)' : ''}`;
      if (!notes.includes(note)) notes.push(note);
      return `[^${notes.indexOf(note) + 1}]`;
    });
    return `${sentence.text}${[...new Set(marks)].join('')}`;
  });

  if (notes.length === 0) return body;
  return `${body}\n\n${notes.map((note, index) => `[^${index + 1}]: ${note}`).join('\n')}`;
}

function keepBlock(block: Block, keep: (sentence: Sentence) => boolean): Block | null {
  if (block.kind === 'paragraph') {
    const sentences = block.sentences.filter(keep);
    return sentences.length > 0 ? { ...block, sentences } : null;
  }
  if (block.kind === 'list') {
    const items = block.items.map((item) => item.filter(keep)).filter((item) => item.length > 0);
    return items.length > 0 ? { ...block, items } : null;
  }
  if (block.kind === 'table') {
    const rows = block.rows.filter(keep);
    return rows.length > 0 ? { ...block, rows } : null;
  }
  return block;
}

function withoutEmptySections(page: Page): Page {
  return page.filter((block, index) => {
    if (block.kind !== 'heading' && block.kind !== 'subheading') return true;
    const next = page[index + 1];
    if (!next || next.kind === 'title') return false;
    return !(next.kind === 'heading' || (block.kind === 'subheading' && next.kind === 'subheading'));
  });
}

export function removeUnsupported(text: CheckedText): CheckedText {
  const unsupported = new Set(
    text.checks.filter((check) => check.verdict === 'unsupported').map((check) => check.sentence),
  );
  const kept = withoutEmptySections(
    parsePage(text.markdown).flatMap((block) => keepBlock(block, ({ id }) => !unsupported.has(id)) ?? []),
  );
  const newIds = new Map(sentencesOf(kept).map((sentence, index) => [sentence.id, index + 1]));

  return {
    markdown: writePage(kept, withCitations),
    checks: text.checks.flatMap((check: Check) => {
      const sentence = newIds.get(check.sentence);
      return sentence === undefined ? [] : [{ ...check, sentence }];
    }),
  };
}

import type { Block, Page, Sentence } from './types.js';

export const CELL_SEPARATOR = ' | ';

const CITATION = /\s*\[(\d+(?:\s*,\s*\d+)*)\]/g;
const CITATIONS_AFTER_STOP = /([.!?]+)((?:\s*\[\d+(?:\s*,\s*\d+)*\])+)/g;
const SENTENCE_BREAK = /(?<=[.!?]["”')]?)\s+(?=["“'(]?[\p{Lu}\d])/u;
const ENDS_WITH_ABBREVIATION = /\b(?:e\.g|i\.e|etc|no|approx|vs|mr|mrs|dr)\.$/i;
const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/;
const LIST_ITEM = /^\s*(?:([-*+•])|(\d+)[.)])\s+(.+)$/;
const TABLE_ROW = /^\s*\|(.+)\|\s*((?:\[\d+(?:,\s*\d+)*\]\s*)*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const DIVIDER = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;

function tidy(markdown: string): string {
  return markdown
    .replace(/\r\n?/g, '\n')
    .replace(/【(\d+)[^】]*】/g, '[$1]')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\*\*|__|`/g, '')
    .replace(CITATIONS_AFTER_STOP, '$2$1');
}

function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  for (const part of text.split(SENTENCE_BREAK)) {
    const previous = sentences.at(-1);
    if (previous !== undefined && ENDS_WITH_ABBREVIATION.test(previous)) {
      sentences[sentences.length - 1] = `${previous} ${part}`;
    } else if (part.trim()) {
      sentences.push(part.trim());
    }
  }
  return sentences;
}

function citationsIn(text: string): number[] {
  const numbers = [...text.matchAll(CITATION)].flatMap((match) => (match[1] ?? '').split(',').map(Number));
  return [...new Set(numbers)];
}

function withoutCitations(text: string): string {
  return text.replace(CITATION, '').trim();
}

export function parsePage(markdown: string): Page {
  const blocks: Block[] = [];
  let nextId = 1;
  let paragraph: string[] = [];

  const sentence = (raw: string): Sentence => ({
    id: nextId++,
    text: withoutCitations(raw),
    cites: citationsIn(raw),
  });
  const sentences = (text: string): Sentence[] =>
    splitSentences(text)
      .filter((part) => withoutCitations(part).length > 0)
      .map(sentence);
  const closeParagraph = (): void => {
    if (paragraph.length === 0) return;
    const parsed = sentences(paragraph.join(' '));
    if (parsed.length > 0) blocks.push({ kind: 'paragraph', sentences: parsed });
    paragraph = [];
  };

  const lines = tidy(markdown).split('\n');
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? '';

    const heading = line.match(HEADING);
    if (heading) {
      closeParagraph();
      const level = heading[1]?.length ?? 1;
      const kind = level === 1 ? 'title' : level === 2 ? 'heading' : 'subheading';
      blocks.push({ kind, text: withoutCitations(heading[2] ?? '') });
      continue;
    }

    if (!line.trim() || DIVIDER.test(line)) {
      closeParagraph();
      continue;
    }

    const row = line.match(TABLE_ROW);
    if (row) {
      closeParagraph();
      const cells = (row[1] ?? '').split('|').map((cell) => cell.trim());
      const previous = blocks.at(-1);
      if (TABLE_RULE.test(line)) continue;
      if (previous?.kind === 'table' && TABLE_ROW.test(lines[index - 1] ?? '')) {
        previous.rows.push({
          id: nextId++,
          text: cells.map(withoutCitations).join(CELL_SEPARATOR),
          cites: citationsIn(`${row[1] ?? ''}${row[2] ?? ''}`),
        });
      } else {
        blocks.push({ kind: 'table', head: cells.map(withoutCitations), rows: [] });
      }
      continue;
    }

    const item = line.match(LIST_ITEM);
    if (item) {
      closeParagraph();
      const parsed = sentences(item[3] ?? '');
      if (parsed.length === 0) continue;
      const ordered = item[2] !== undefined;
      const previous = blocks.at(-1);
      if (previous?.kind === 'list' && previous.ordered === ordered) previous.items.push(parsed);
      else blocks.push({ kind: 'list', ordered, items: [parsed] });
      continue;
    }

    paragraph.push(line.trim());
  }
  closeParagraph();

  return blocks;
}

export function sentencesOf(page: Page): Sentence[] {
  return page.flatMap((block) => {
    if (block.kind === 'paragraph') return block.sentences;
    if (block.kind === 'list') return block.items.flat();
    if (block.kind === 'table') return block.rows;
    return [];
  });
}

export function titleOf(page: Page): string | null {
  const title = page.find((block) => block.kind === 'title');
  return title?.kind === 'title' ? title.text : null;
}

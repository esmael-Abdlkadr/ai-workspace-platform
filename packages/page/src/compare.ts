import { parsePage, sentencesOf } from './parse.js';

export type Change = { kind: 'same' | 'added' | 'removed'; text: string };

export function compareVersions(before: string, after: string): Change[] {
  const old = sentencesOf(parsePage(before)).map((sentence) => sentence.text);
  const next = sentencesOf(parsePage(after)).map((sentence) => sentence.text);
  const width = next.length + 1;
  const lengths = new Array<number>((old.length + 1) * width).fill(0);
  const lengthAt = (row: number, column: number): number => lengths[row * width + column] ?? 0;

  for (let row = old.length - 1; row >= 0; row--) {
    for (let column = next.length - 1; column >= 0; column--) {
      lengths[row * width + column] =
        old[row] === next[column]
          ? lengthAt(row + 1, column + 1) + 1
          : Math.max(lengthAt(row + 1, column), lengthAt(row, column + 1));
    }
  }

  const changes: Change[] = [];
  let row = 0;
  let column = 0;
  while (row < old.length || column < next.length) {
    const removed = old[row];
    const added = next[column];
    if (removed !== undefined && removed === added) {
      changes.push({ kind: 'same', text: removed });
      row++;
      column++;
    } else if (removed !== undefined && (added === undefined || lengthAt(row + 1, column) >= lengthAt(row, column + 1))) {
      changes.push({ kind: 'removed', text: removed });
      row++;
    } else if (added !== undefined) {
      changes.push({ kind: 'added', text: added });
      column++;
    }
  }
  return changes;
}

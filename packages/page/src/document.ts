const MIN_OVERLAP = 12;
const MAX_OVERLAP = 120;

function overlapOf(before: string, after: string): number {
  for (let length = Math.min(MAX_OVERLAP, before.length, after.length); length >= MIN_OVERLAP; length--) {
    if (before.endsWith(after.slice(0, length))) return length;
  }
  return 0;
}

export function joinPassages(texts: string[]): string {
  return texts.reduce((document, text) => {
    if (!document) return text;
    const overlap = overlapOf(document, text);
    return overlap > 0 ? document + text.slice(overlap) : `${document}\n\n${text}`;
  }, '');
}

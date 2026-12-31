export const INKS = ['#087f70', '#3155b7', '#8056a6', '#a06a00', '#197b9d', '#5f7424'] as const;
export const NO_INK = '#7b877f';

export function inkAt(index: number): string {
  return index < 0 ? NO_INK : (INKS[index % INKS.length] ?? NO_INK);
}

export function inksOf(documentIds: string[]): Map<string, string> {
  return new Map([...new Set(documentIds)].map((id, index) => [id, inkAt(index)]));
}

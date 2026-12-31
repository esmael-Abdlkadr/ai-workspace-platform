import type { Check, Passage } from '@workspace/page';

export type Source = { id: string; title: string; ink: string };

export type SheetView = {
  markdown: string;
  checks: Check[] | null;
  passages: Passage[];
  inkOf: (passage: number) => string;
};

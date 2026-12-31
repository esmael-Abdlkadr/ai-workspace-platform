import type { Metadata } from 'next';
import { Notebook } from '@/components/memory/Notebook';

export const metadata: Metadata = { title: 'Memory' };

export default function MemoryPage() {
  return (
    <div className="mx-auto max-w-[84rem] px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Memory</h1>
      <p className="mt-1.5 max-w-prose text-soft">
        The agents read this before every new page. Delete a line and they forget it.
      </p>
      <Notebook />
    </div>
  );
}

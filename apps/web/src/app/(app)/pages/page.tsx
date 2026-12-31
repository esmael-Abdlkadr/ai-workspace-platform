import type { Metadata } from 'next';
import { PageLibrary } from '@/components/pages/PageLibrary';

export const metadata: Metadata = { title: 'Pages' };

export default function PagesPage() {
  return (
    <div className="mx-auto max-w-[76rem] px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Pages</h1>
      <p className="mt-1.5 text-soft">Everything the agents wrote in this workspace.</p>
      <PageLibrary className="mt-8" />
    </div>
  );
}

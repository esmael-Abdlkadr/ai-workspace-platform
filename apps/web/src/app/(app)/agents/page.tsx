import type { Metadata } from 'next';
import Link from 'next/link';
import { PageLibrary } from '@/components/pages/PageLibrary';
import { StartForm } from '@/components/pages/StartForm';

export const metadata: Metadata = { title: 'New page' };

export default function NewPage() {
  return (
    <div className="mx-auto max-w-[84rem] px-4 py-8 sm:px-8 sm:py-14">
      <StartForm />
      <section className="mt-14 sm:mt-20">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold tracking-tight">Latest pages</h2>
          <Link href="/pages" className="text-sm font-medium underline underline-offset-4">
            See all
          </Link>
        </div>
        <PageLibrary limit={4} className="mt-4" />
      </section>
    </div>
  );
}

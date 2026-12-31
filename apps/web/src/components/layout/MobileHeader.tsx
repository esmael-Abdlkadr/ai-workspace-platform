import Link from 'next/link';
import { CircleUserRound } from 'lucide-react';
import { WorkspaceMenu } from '@/components/workspace/WorkspaceMenu';

export function MobileHeader() {
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-line bg-rail px-4 py-2 md:hidden">
      <WorkspaceMenu className="min-w-0 flex-1" />
      <Link href="/profile" aria-label="Your account" className="grid size-10 place-items-center text-soft">
        <CircleUserRound className="size-5" />
      </Link>
    </header>
  );
}

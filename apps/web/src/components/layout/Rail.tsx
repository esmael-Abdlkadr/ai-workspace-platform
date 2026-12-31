'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { WorkspaceMenu } from '@/components/workspace/WorkspaceMenu';
import { signOut } from '@/lib/auth-client';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { isCurrent, NAVIGATION } from './navigation';

type Props = { name: string; note: string };

export function Rail({ name, note }: Props) {
  const pathname = usePathname();
  const router = useRouter();

  const leave = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-rail p-3 md:flex">
      <Link href="/agents" className="px-2 py-2.5">
        <Logo />
      </Link>
      <WorkspaceMenu className="mt-3" />
      <nav className="mt-5 flex flex-1 flex-col gap-0.5">
        {NAVIGATION.map(({ href, label, icon: Icon }) => {
          const current = isCurrent(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                current ? 'bg-accent text-white' : 'text-ink/80 hover:bg-paper/60 hover:text-ink',
              )}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-2 border-t border-line pt-3">
        <Link href="/profile" className="min-w-0 flex-1 rounded-lg px-2 py-1.5 hover:bg-paper/60">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block text-xs leading-snug text-soft">{note}</span>
        </Link>
        <button
          type="button"
          onClick={() => void leave()}
          aria-label="Sign out"
          title="Sign out"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-soft hover:bg-paper/60 hover:text-ink"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </aside>
  );
}

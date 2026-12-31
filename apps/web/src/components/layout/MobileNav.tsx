'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isCurrent, NAVIGATION } from './navigation';

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="grid shrink-0 grid-cols-5 border-t border-line bg-rail pb-[env(safe-area-inset-bottom)] md:hidden">
      {NAVIGATION.map(({ href, label, icon: Icon }) => {
        const current = isCurrent(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className="flex h-15 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium"
          >
            <span className={cn('grid h-7 w-11 place-items-center rounded-full', current ? 'bg-accent text-white' : 'text-soft')}>
              <Icon className="size-[1.125rem]" />
            </span>
            <span className={current ? 'text-ink' : 'text-soft'}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

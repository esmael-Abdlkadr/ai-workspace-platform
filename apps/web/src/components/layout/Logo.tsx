import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5 font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
        <rect width="24" height="24" rx="5" fill="var(--accent)" />
        <path d="M5 8h9" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <path d="M5 13c6 0 5 5 14 5" stroke="var(--action)" strokeWidth="2" strokeLinecap="round" fill="none" />
        <circle cx="19" cy="18" r="1.6" fill="var(--action)" />
      </svg>
      AI Workspace
    </span>
  );
}

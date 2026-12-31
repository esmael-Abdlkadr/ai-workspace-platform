import { X } from 'lucide-react';

type Props = { title: string; onClose: () => void; children: React.ReactNode };

export function SourceSheet({ title, onClose, children }: Props) {
  return (
    <div className="screen-only sheet fixed inset-x-0 bottom-0 z-40 flex max-h-[68dvh] flex-col rounded-t-xl border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] shadow-[0_-24px_60px_-20px_rgba(23,32,27,0.45)] lg:hidden">
      <div className="flex shrink-0 items-center justify-between border-b border-line py-1.5 pl-5 pr-2">
        <p className="text-sm font-semibold">{title}</p>
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center">
          <X className="size-5" />
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain p-5">{children}</div>
    </div>
  );
}

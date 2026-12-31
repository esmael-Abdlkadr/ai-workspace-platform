'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { messageOf } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useWorkspace } from './WorkspaceProvider';

export function WorkspaceMenu({ className }: { className?: string }) {
  const { workspace, workspaces, loading, choose, create } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      await create(name.trim());
      setName('');
      setError(null);
      setOpen(false);
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  return (
    <div ref={menu} className={cn('relative', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Change workspace"
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 w-full items-center gap-2 rounded-lg border border-line bg-paper px-3 text-left text-sm font-medium transition-colors hover:border-soft"
      >
        <span className="min-w-0 flex-1 truncate">
          {workspace?.name ?? (loading ? 'Loading…' : 'No workspace yet')}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-soft" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-paper p-1.5 shadow-[0_18px_40px_-12px_rgba(23,32,27,0.35)] md:left-0 md:right-auto">
          {workspaces.map(({ id, name: label }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                choose(id);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-shell"
            >
              <span className="min-w-0 flex-1 truncate">{label}</span>
              {id === workspace?.id && <Check className="size-4 shrink-0" />}
            </button>
          ))}
          <form onSubmit={(event) => void add(event)} className="mt-1 flex gap-1.5 border-t border-line pt-1.5">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              aria-label="Name of the new workspace"
              placeholder="New workspace"
              className="h-9 min-w-0 flex-1 rounded-md px-2.5 text-sm outline-none focus:bg-shell"
            />
            <button
              type="submit"
              disabled={!name.trim()}
              aria-label="Create workspace"
              className="grid size-9 place-items-center rounded-md bg-accent text-white disabled:opacity-30"
            >
              <Plus className="size-4" />
            </button>
          </form>
          {error && (
            <p role="alert" className="px-2.5 py-1.5 text-xs text-critic">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

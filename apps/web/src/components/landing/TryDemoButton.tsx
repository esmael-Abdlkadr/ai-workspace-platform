'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export function TryDemoButton({ className }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startDemo = async () => {
    setLoading(true);
    setError(null);
    const result = await authClient.signIn.anonymous();
    if (result.error) {
      setError(result.error.message ?? 'The demo could not start. Please try again.');
      setLoading(false);
      return;
    }
    router.push('/agents');
  };

  return (
    <span className={cn('inline-flex flex-col gap-2', className)}>
      <button
        type="button"
        onClick={() => void startDemo()}
        disabled={loading}
        className="flex h-13 items-center justify-center gap-2.5 whitespace-nowrap rounded-lg bg-action px-6 text-base font-semibold transition-colors hover:bg-action-hover disabled:opacity-60"
      >
        Try it without an account
        {loading ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
      </button>
      {error && (
        <span role="alert" className="text-sm text-critic">
          {error}
        </span>
      )}
    </span>
  );
}

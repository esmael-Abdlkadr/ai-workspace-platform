'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

type Props = { label?: string; className?: string; style?: React.CSSProperties };

export function TryDemoButton({ label = 'Try it without an account', className, style }: Props) {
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
    <span className="inline-flex flex-col items-center gap-2">
      <button type="button" onClick={() => void startDemo()} disabled={loading} className={className} style={style}>
        {label}
        {loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
      </button>
      {error && (
        <span role="alert" className="text-xs" style={{ color: 'var(--danger)' }}>
          {error}
        </span>
      )}
    </span>
  );
}

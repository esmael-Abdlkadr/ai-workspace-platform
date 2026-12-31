import { useCallback, useEffect, useState } from 'react';
import type { Run } from './api';

const LOST = 'This page could not be loaded. It may be deleted, or your connection was lost.';

export function isWorking(run: Run | null): boolean {
  return run?.task.status === 'pending' || run?.task.status === 'running';
}

export function useRun(taskId: string): {
  run: Run | null;
  error: string | null;
  follow: () => void;
  show: (run: Run) => void;
} {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const source = new EventSource(`/api/tasks/${taskId}/stream`);
    source.onmessage = (event: MessageEvent<string>) => {
      const next = JSON.parse(event.data) as Run;
      setRun(next);
      setError(null);
      if (!isWorking(next)) source.close();
    };
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) setError(LOST);
    };
    return () => source.close();
  }, [taskId, attempt]);

  const follow = useCallback(() => setAttempt((count) => count + 1), []);
  return { run, error, follow, show: setRun };
}

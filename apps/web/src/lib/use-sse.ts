import { useEffect, useState } from 'react';
import type { Review, TaskStatus } from './api';

export type SSEState = {
  currentStep: string | null;
  status: TaskStatus | null;
  notionPageUrl: string | null;
  reviews: Review[];
  error: string | null;
};

const EMPTY: SSEState = {
  currentStep: null,
  status: null,
  notionPageUrl: null,
  reviews: [],
  error: null,
};

const CONNECTION_LOST =
  'The live view lost its connection. The result will be on the Tasks page.';

export function useSSE(url: string | null): SSEState {
  const [latest, setLatest] = useState({ url, state: EMPTY });

  useEffect(() => {
    if (!url) return;
    const source = new EventSource(url);
    const merge = (change: Partial<SSEState>) =>
      setLatest((previous) => ({
        url,
        state: { ...(previous.url === url ? previous.state : EMPTY), ...change },
      }));

    source.onmessage = (event: MessageEvent<string>) => {
      const change = JSON.parse(event.data) as Partial<SSEState>;
      merge(change);
      if (change.status === 'complete' || change.status === 'error') source.close();
    };
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) merge({ error: CONNECTION_LOST });
    };

    return () => source.close();
  }, [url]);

  return latest.url === url ? latest.state : EMPTY;
}

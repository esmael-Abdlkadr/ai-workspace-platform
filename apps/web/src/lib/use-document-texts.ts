import { useEffect, useState } from 'react';
import { api } from './api';

const cache = new Map<string, string | null>();

export function useDocumentTexts(ids: string[]): Map<string, string | null | undefined> {
  const [, refresh] = useState(0);
  const key = ids.join(' ');

  useEffect(() => {
    let active = true;
    const missing = key.split(' ').filter((id) => id && !cache.has(id));
    void Promise.all(
      missing.map((id) =>
        api.documents
          .read(id)
          .then(({ text }) => cache.set(id, text))
          .catch(() => cache.set(id, null)),
      ),
    ).then(() => {
      if (active && missing.length > 0) refresh((count) => count + 1);
    });
    return () => {
      active = false;
    };
  }, [key]);

  return new Map(ids.map((id) => [id, cache.get(id)]));
}

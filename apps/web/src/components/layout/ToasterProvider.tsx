'use client';

import { Toaster } from 'react-hot-toast';

export function ToasterProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3500,
        style: {
          background: 'var(--surface)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          fontSize: '13px',
          padding: '12px 16px',
          boxShadow: '0 12px 32px rgba(22,33,28,0.16)',
        },
        success: {
          iconTheme: { primary: 'var(--success)', secondary: 'var(--surface)' },
          style: {
            border: '1px solid var(--border)',
          },
        },
        error: {
          iconTheme: { primary: 'var(--danger)', secondary: 'var(--surface)' },
          style: {
            border: '1px solid var(--border)',
          },
        },
      }}
    />
  );
}

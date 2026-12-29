'use client';

import { useEffect } from 'react';

type Props = { slug: string };

export function VisitTracker({ slug }: Props) {
  useEffect(() => {
    const storageKey = `project-universe:visit:${slug}`;
    const now = Date.now();
    try {
      const previous = Number(window.sessionStorage.getItem(storageKey) || 0);
      if (previous > 0 && now - previous < 30 * 60 * 1000) return;
      window.sessionStorage.setItem(storageKey, String(now));
    } catch {
      // Tracking still works when sessionStorage is unavailable; the server cookie deduplicates it.
    }

    void fetch(`/api/universe-visits/${encodeURIComponent(slug)}`, {
      method: 'POST',
      cache: 'no-store',
      keepalive: true,
    }).then((response) => {
      if (!response.ok) {
        try { window.sessionStorage.removeItem(storageKey); } catch { /* no-op */ }
      }
    }).catch(() => {
      try {
        if (window.sessionStorage.getItem(storageKey) === String(now)) window.sessionStorage.removeItem(storageKey);
      } catch { /* no-op */ }
    });
  }, [slug]);

  return null;
}

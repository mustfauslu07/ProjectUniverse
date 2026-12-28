'use client';

import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error('Project Universe page error:', error); }, [error]);
  return (
    <main className="not-found"><div><div className="eyebrow">PROJECT UNIVERSE · RECOVERY</div><h1>Bu sahne beklenmedik şekilde durdu.</h1><p>Verilerin silinmedi. Sayfayı yeniden deneyebilir veya ana sayfaya dönebilirsin.</p><div className="hero-actions"><button type="button" className="primary-button" onClick={() => reset()}>Yeniden dene</button><a className="secondary-button" href="/">Ana sayfa</a></div></div></main>
  );
}

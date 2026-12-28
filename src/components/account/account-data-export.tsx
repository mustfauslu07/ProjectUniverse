'use client';

import { useState } from 'react';

export function AccountDataExport() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const startDownload = async () => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/account/export', { method: 'GET', credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(body?.error || 'Veri dışa aktarılamadı. Yeniden giriş yapıp tekrar dene.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `project-universe-export-${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Veri dışa aktarılamadı.'); }
    finally { setBusy(false); }
  };
  return (
    <section className="account-data-export">
      <div><span>VERİLERİN</span><h2>Bir kopyasını yanında taşı.</h2><p>Hesabındaki evrenleri, metinleri, anıları, sipariş kayıtlarını ve medya metaverisini JSON olarak indirebilirsin. Özel depodaki orijinal medya dosyaları bu dosyaya eklenmez.</p></div>
      <button type="button" className="secondary-button" onClick={() => void startDownload()} disabled={busy}>{busy ? 'Hazırlanıyor…' : 'Verilerimi dışa aktar ↗'}</button>
      {error ? <p className="auth-message" role="alert">{error}</p> : null}
    </section>
  );
}

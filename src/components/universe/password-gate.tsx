'use client';

import { useState, type FormEvent } from 'react';

type PasswordGateProps = {
  slug: string;
};

export function PasswordGate({ slug }: PasswordGateProps) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/universe-access/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ password }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(result.error || 'Şifre doğrulanamadı. Tekrar deneyin.');
        return;
      }

      window.location.reload();
    } catch {
      setError('Bağlantı kurulamadı. Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={`password-gate-shell${slug === 'demo-journal' ? ' is-rabia-edition' : ''}`}>

      <div className={`password-gate-card${slug === 'demo-journal' ? ' is-rabia-edition' : ''}`}>
        <div className="password-gate-mark" aria-hidden="true">✦</div>
        <span className="eyebrow">{slug === 'demo-journal' ? 'MUSTAFA × RABİA' : 'PRIVATE UNIVERSE'}</span>
        <h1>{slug === 'demo-journal' ? 'Bu hikâye bize özel.' : 'Bu evren özel.'}</h1>
        <p>{slug === 'demo-journal' ? 'Devam etmek için yalnızca ikimizin bildiği şifreyi gir.' : 'Hikâyeyi görüntülemek için sahibinin paylaştığı şifreyi girin.'}</p>
        <form onSubmit={submit}>
          <label htmlFor="universe-access-password">Erişim şifresi</label>
          <input
            id="universe-access-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            minLength={8}
            maxLength={72}
            required
            autoFocus
          />
          <button type="submit" disabled={busy || password.length < 8}>
            {busy ? 'Kontrol ediliyor…' : (slug === 'demo-journal' ? 'Hikâyemize gir' : 'Evrene gir')}
          </button>
        </form>
        {error ? <p className="password-gate-error" role="alert">{error}</p> : null}
        <small>Güvenlik için erişim oturumu 1 saat sonra sona erer.</small>
      </div>
    </main>
  );
}

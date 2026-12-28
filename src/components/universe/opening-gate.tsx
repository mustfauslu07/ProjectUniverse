'use client';

import { useState, type FormEvent } from 'react';

type Props = {
  slug: string;
  mode: 'sealed' | 'riddle';
  title: string;
  message: string;
  question: string;
  hint: string;
  locale: 'tr' | 'en';
};

export function OpeningGate({ slug, mode, title, message, question, hint, locale }: Props) {
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tr = locale === 'tr';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/universe-opening/${encodeURIComponent(slug)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ answer }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) { setError(result.error || (tr ? 'Açılış doğrulanamadı.' : 'The opening could not be verified.')); return; }
      window.location.reload();
    } catch {
      setError(tr ? 'Bağlantı kurulamadı. Tekrar dene.' : 'Connection failed. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <main className="pu-special-gate">
      <div className="pu-special-gate-card pu-opening-card">
        <span className="eyebrow">PROJECT UNIVERSE · {tr ? 'ÖZEL TESLİMAT' : 'PRIVATE DELIVERY'}</span>
        <div className="pu-sealed-mark" aria-hidden="true">{mode === 'riddle' ? '✧' : '✉'}</div>
        <p className="pu-special-kicker">{mode === 'riddle' ? (tr ? 'KÜÇÜK BİR İPUCU' : 'A LITTLE CLUE') : (tr ? 'SANA BIRAKILAN BİR MEKTUP' : 'A LETTER LEFT FOR YOU')}</p>
        <h1>{title || (tr ? 'Sürprizini aç' : 'Open your surprise')}</h1>
        {message ? <p className="pu-special-description">{message}</p> : null}
        {mode === 'riddle' ? (
          <form className="pu-opening-form" onSubmit={submit}>
            <label htmlFor="pu-opening-answer">{question || (tr ? 'Sana özel sorunun cevabı' : 'The answer to your special question')}</label>
            <input id="pu-opening-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={72} autoComplete="off" required />
            {hint ? <small>{tr ? 'İpucu: ' : 'Hint: '}{hint}</small> : null}
            <button type="submit" disabled={busy || answer.trim().length < 2}>{busy ? (tr ? 'Kontrol ediliyor…' : 'Checking…') : (tr ? 'Mührü aç' : 'Unlock the seal')}</button>
          </form>
        ) : (
          <form className="pu-opening-form" onSubmit={submit}>
            <p className="pu-special-description">{tr ? 'Bu mektup yalnızca senin için mühürlendi.' : 'This letter was sealed just for you.'}</p>
            <button type="submit" disabled={busy}>{busy ? (tr ? 'Açılıyor…' : 'Opening…') : (tr ? 'Zarfı aç' : 'Open the envelope')}</button>
          </form>
        )}
        {error ? <p className="pu-opening-error" role="alert">{error}</p> : null}
        <div className="pu-special-gate-foot">{tr ? 'Bu bağlantı yalnızca seninle paylaşıldı' : 'This link was shared with you'} <span>✧</span></div>
      </div>
    </main>
  );
}

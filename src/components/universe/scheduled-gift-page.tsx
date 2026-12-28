'use client';

import { useEffect, useMemo, useState } from 'react';

type Props = { title: string; releaseAt: string; locale: 'tr' | 'en' };

function getRemaining(target: number, now: number) {
  const total = Math.max(0, target - now);
  return {
    days: Math.floor(total / 86400000),
    hours: Math.floor((total % 86400000) / 3600000),
    minutes: Math.floor((total % 3600000) / 60000),
    seconds: Math.floor((total % 60000) / 1000),
    complete: total <= 0,
  };
}

export function ScheduledGiftPage({ title, releaseAt, locale }: Props) {
  const target = useMemo(() => new Date(releaseAt).getTime(), [releaseAt]);
  const [now, setNow] = useState(() => Date.now());
  const tr = locale === 'tr';
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = getRemaining(target, now);
  useEffect(() => {
    if (remaining.complete) window.location.reload();
  }, [remaining.complete]);

  return (
    <main className="pu-special-gate" aria-live="polite">
      <div className="pu-special-stars" aria-hidden="true">✦　·　✧　·　✦　·　✧</div>
      <div className="pu-special-gate-card">
        <span className="eyebrow">PROJECT UNIVERSE · {tr ? 'SANA ÖZEL' : 'MADE FOR YOU'}</span>
        <div className="pu-sealed-mark" aria-hidden="true">✉</div>
        <p className="pu-special-kicker">{tr ? 'SENİN İÇİN HAZIRLANAN BİR SÜRPRİZ' : 'A SURPRISE MADE FOR YOU'}</p>
        <h1>{title}</h1>
        <p className="pu-special-description">{tr ? 'Bu küçük evrenin kapıları belirlenen anda açılacak. O ana kadar burada senin için saklanıyor.' : 'The doors to this little universe will open at the chosen moment. Until then, it is waiting here for you.'}</p>
        <div className="pu-countdown-grid">
          {[[remaining.days, tr ? 'GÜN' : 'DAYS'], [remaining.hours, tr ? 'SAAT' : 'HOURS'], [remaining.minutes, tr ? 'DAKİKA' : 'MINUTES'], [remaining.seconds, tr ? 'SANİYE' : 'SECONDS']].map(([value, label]) => (
            <div className="pu-countdown-unit" key={String(label)}><strong>{String(value).padStart(2, '0')}</strong><span>{label}</span></div>
          ))}
        </div>
        <p className="pu-countdown-date">{new Intl.DateTimeFormat(tr ? 'tr-TR' : 'en-US', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(target))}</p>
        <div className="pu-special-gate-foot">PROJECT UNIVERSE <span>✧</span> {tr ? 'ZAMANI GELDİĞİNDE BURADAYIZ' : 'WE WILL BE HERE WHEN THE TIME COMES'}</div>
      </div>
    </main>
  );
}

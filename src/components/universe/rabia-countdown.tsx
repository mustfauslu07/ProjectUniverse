'use client';

import { useEffect, useState } from 'react';

const TARGET = new Date('2026-12-30T00:00:00+03:00').getTime();

function getParts(now: number) {
  const total = Math.max(0, TARGET - now);
  return {
    days: Math.floor(total / 86_400_000),
    hours: Math.floor((total % 86_400_000) / 3_600_000),
    minutes: Math.floor((total % 3_600_000) / 60_000),
    seconds: Math.floor((total % 60_000) / 1_000),
    complete: total <= 0,
  };
}

export function RabiaCountdown() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = getParts(now);

  return (
    <aside className="rabia-countdown-banner" aria-label="30 Aralık saat 00.00 geri sayımı">
      <span className="rabia-countdown-label">
        {remaining.complete ? 'BEKLENEN AN GELDİ' : '30 ARALIK 00.00’A KALAN'}
      </span>
      <strong className="rabia-countdown-time">
        {String(remaining.days).padStart(2, '0')}:{String(remaining.hours).padStart(2, '0')}:{String(remaining.minutes).padStart(2, '0')}:{String(remaining.seconds).padStart(2, '0')}
      </strong>
      <span className="rabia-countdown-units">GÜN · SAAT · DAKİKA · SANİYE</span>
    </aside>
  );
}

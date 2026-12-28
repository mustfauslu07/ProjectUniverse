'use client';

import { useState, type ReactNode } from 'react';

export function RabiaEntry({ children }: { children: ReactNode }) {
  const [entered, setEntered] = useState(false);

  if (entered) return <>{children}</>;

  return (
    <main className="rabia-welcome-screen">
      <section className="rabia-welcome-card" aria-labelledby="rabia-welcome-title">
        <span className="rabia-welcome-kicker">MUSTAFA’DAN RABİA’YA · 30 ARALIK</span>
        <h1 id="rabia-welcome-title">
          Merhaba,
          <em>Canımın İçi.</em>
        </h1>
        <p>Çevrimiçi Ortamımıza Hoş Geldin.</p>
        <div className="rabia-welcome-divider" aria-hidden="true">✦</div>
        <button type="button" className="rabia-welcome-button" onClick={() => setEntered(true)}>
          Hikâyemize gir <span aria-hidden="true">↗</span>
        </button>
      </section>
    </main>
  );
}

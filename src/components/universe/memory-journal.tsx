'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';

interface ExperienceProps { universe: UniverseConfig }

type ExperienceStyle = CSSProperties & {
  '--journal-accent': string;
  '--journal-bg': string;
};

export function MemoryJournalExperience({ universe }: ExperienceProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [opened, setOpened] = useState(false);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<UniverseMemory | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const memories = useMemo(
    () => [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder),
    [universe.memories],
  );
  const isTr = universe.locale === 'tr';
  const style = {
    '--journal-accent': universe.theme.accent,
    '--journal-bg': '#17130f',
  } as ExperienceStyle;

  useEffect(() => {
    if (!opened) return;
    const timers = memories.map((memory) => window.setTimeout(() => {
      setRevealedIds((current) => current.includes(memory.id) ? current : [...current, memory.id]);
    }, Math.max(0, memory.appearAt) * 1000));
    return () => timers.forEach(window.clearTimeout);
  }, [opened, memories]);

  const openJournal = async () => {
    setOpened(true);
    if (universe.musicEnabled && universe.musicUrl && audioRef.current) {
      try { await audioRef.current.play(); setSoundOn(true); } catch { setSoundOn(false); }
    }
  };

  const toggleSound = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (soundOn) { audio.pause(); setSoundOn(false); return; }
    try { await audio.play(); setSoundOn(true); } catch { setSoundOn(false); }
  };

  return (
    <main className="memory-journal" style={style} lang={universe.locale}>
      <div className="journal-paper-noise" aria-hidden="true" />
      <header className="journal-header">
        <a href="/" className="journal-brand">PROJECT UNIVERSE <span>✦</span></a>
        <div>{isTr ? 'KÜÇÜK BİR ANI DEFTERİ' : 'A LITTLE BOOK OF MEMORIES'}</div>
        {universe.musicUrl ? <button type="button" onClick={toggleSound}>{soundOn ? (isTr ? 'Sesi kapat' : 'Sound off') : (isTr ? 'Sesi aç' : 'Sound on')}</button> : <span className="journal-header-spacer" />}
      </header>

      <section className={`journal-cover ${opened ? 'is-opened' : ''}`}>
        <div className="journal-cover-shadow" />
        <div className="journal-cover-book">
          <span className="journal-cover-small">{universe.introEyebrow}</span>
          <div className="journal-cover-rule" />
          <h1>{universe.introLineOne}<br /><em>{universe.introLineTwo}</em></h1>
          <div className="journal-cover-ornament">✦</div>
          <p>{universe.meetingDate} · {universe.meetingCaption}</p>
          <button type="button" onClick={openJournal}>{isTr ? 'Defteri aç' : 'Open the journal'} <span>→</span></button>
          <small>{isTr ? 'SİZE ÖZEL HAZIRLANDI' : 'MADE JUST FOR YOU'}</small>
        </div>
      </section>

      <div className={`journal-pages ${opened ? 'is-opened' : ''}`}>
        <div className="journal-intro-note">
          <span>{isTr ? 'İLK SAYFA' : 'THE FIRST PAGE'}</span>
          <h2>{universe.title}</h2>
          <p>{isTr ? 'Bazı anılar fotoğraflardan fazlasıdır. Onlar, dönüp dönüp okumak istediğimiz küçük hikâyelerdir.' : 'Some memories are more than photographs. They are little stories we want to return to, again and again.'}</p>
        </div>

        <div className="journal-memory-grid">
          {memories.map((memory, index) => {
            const visible = revealedIds.includes(memory.id);
            return (
              <article className={`journal-memory ${index % 2 ? 'is-tilted-left' : 'is-tilted-right'} ${visible ? 'is-revealed' : 'is-pending'}`} key={memory.id}>
                <button type="button" className="journal-polaroid" onClick={() => visible && setSelectedMemory(memory)} disabled={!visible}>
                  <div className="journal-polaroid-photo">
                    {memory.photo ? <img src={memory.photo} alt={memory.photoAlt || memory.title} loading="lazy" /> : <span>✦</span>}
                    {!visible ? <span className="journal-pending">{isTr ? 'Birazdan…' : 'Coming soon…'}</span> : null}
                  </div>
                  <span className="journal-polaroid-caption">{memory.title}</span>
                </button>
                <div className="journal-memory-note">
                  <span>{memory.date}</span>
                  <p>{memory.body}</p>
                  <i>✧</i>
                </div>
              </article>
            );
          })}
        </div>

        <footer className="journal-last-page">
          <div>✦</div>
          <span>{isTr ? 'SONSUZA DEK' : 'TO INFINITY'}</span>
          <h2>{isTr ? 'Bu defterin sayfaları bitse de hikâye devam eder.' : 'Even when these pages end, the story goes on.'}</h2>
          <small>{universe.meetingDate}</small>
        </footer>
      </div>

      {selectedMemory ? (
        <section className="journal-modal" role="dialog" aria-modal="true" aria-labelledby="journal-memory-title">
          <button type="button" onClick={() => setSelectedMemory(null)} aria-label={isTr ? 'Kapat' : 'Close'}>×</button>
          {selectedMemory.photo ? <img src={selectedMemory.photo} alt={selectedMemory.photoAlt || selectedMemory.title} /> : null}
          <span>{selectedMemory.date}</span>
          <h2 id="journal-memory-title">{selectedMemory.title}</h2>
          <p>{selectedMemory.body}</p>
        </section>
      ) : null}
      {universe.musicUrl ? <audio ref={audioRef} src={universe.musicUrl} loop preload="none" /> : null}
    </main>
  );
}

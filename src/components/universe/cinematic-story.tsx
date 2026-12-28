'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';

interface ExperienceProps { universe: UniverseConfig }

type ExperienceStyle = CSSProperties & {
  '--experience-accent': string;
  '--experience-bg': string;
  '--experience-text': string;
};

export function CinematicStoryExperience({ universe }: ExperienceProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [started, setStarted] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<UniverseMemory | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const memories = useMemo(
    () => [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder),
    [universe.memories],
  );
  const style = {
    '--experience-accent': universe.theme.accent,
    '--experience-bg': '#08090d',
    '--experience-text': universe.theme.secondary,
  } as ExperienceStyle;

  useEffect(() => {
    if (!selectedMemory) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedMemory(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMemory]);

  const begin = async () => {
    if (started) return;
    setStarted(true);
    window.dispatchEvent(new Event('universe:start'));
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

  const firstPhoto = memories.find((memory) => memory.photo)?.photo;
  const isTr = universe.locale === 'tr';

  return (
    <main id="cinematic-top" className="cinematic-story" style={style} lang={universe.locale}>
      <div className="cinematic-grain" aria-hidden="true" />
      <header className="cinematic-header">
        <a href="/" className="experience-wordmark">PROJECT <span>UNIVERSE</span></a>
        <div className="cinematic-header-actions">
          <span>{isTr ? 'BİR HİKÂYE DENEYİMİ' : 'A STORY EXPERIENCE'}</span>
          {universe.musicUrl ? <button type="button" onClick={toggleSound} disabled={!started}>{soundOn ? (isTr ? 'Sesi kapat' : 'Sound off') : (isTr ? 'Sesi aç' : 'Sound on')}</button> : null}
        </div>
      </header>

      <section className={`cinematic-cover ${started ? 'is-dismissed' : ''}`}>
        <div className="cinematic-cover-image">{firstPhoto ? <img src={firstPhoto} alt="" aria-hidden="true" /> : null}</div>
        <div className="cinematic-cover-copy">
          <span className="experience-kicker">{universe.introEyebrow}</span>
          <h1>{universe.introLineOne}<br /><em>{universe.introLineTwo}</em></h1>
          <p>{isTr ? 'Bazı anlar geçip gitmez. Bir hikâyeye dönüşür.' : 'Some moments never fade. They become a story.'}</p>
          <button type="button" className="cinematic-begin" onClick={begin}>{universe.enterLabel}<span>↗</span></button>
        </div>
        <div className="cinematic-cover-index">01 <i /> {isTr ? 'HİKÂYENİN BAŞLANGICI' : 'THE BEGINNING'}</div>
      </section>

      <div className={`cinematic-story-content ${started ? 'is-started' : ''}`}>
        <section className="cinematic-story-heading">
          <span className="experience-kicker">{universe.meetingDate}</span>
          <h2>{universe.meetingCaption}</h2>
          <p>{isTr ? 'Her anı, birlikte yazdığınız hikâyenin bir parçası.' : 'Every memory is another page in the story you share.'}</p>
        </section>

        {memories.length > 1 ? (
          <nav className="cinematic-chapter-index" aria-label={isTr ? 'Hikâye bölümleri' : 'Story chapters'}>
            {memories.map((memory, index) => (
              <a href={`#cinematic-chapter-${index + 1}`} key={memory.id}>
                <span>{String(index + 1).padStart(2, '0')}</span>{memory.date || memory.title}
              </a>
            ))}
          </nav>
        ) : null}

        <div className="cinematic-chapters">
          <div className="cinematic-chapter-line" aria-hidden="true" />
          {memories.map((memory, index) => {
            return (
              <article id={`cinematic-chapter-${index + 1}`} className={`cinematic-chapter ${index % 2 ? 'is-reversed' : ''}`} key={memory.id}>
                <div className="cinematic-chapter-marker"><span>{String(index + 1).padStart(2, '0')}</span></div>
                <button type="button" className="cinematic-chapter-photo" onClick={() => setSelectedMemory(memory)} aria-label={`${memory.title} — ${isTr ? 'Anıyı aç' : 'Open memory'}`}>
                  {memory.photo ? <img src={memory.photo} alt={memory.photoAlt || memory.title} loading="lazy" /> : <div className="cinematic-photo-placeholder">✦</div>}
                  <span className="cinematic-photo-overlay">{isTr ? 'ANIYI KEŞFET' : 'EXPLORE MEMORY'} ↗</span>
                </button>
                <div className="cinematic-chapter-copy">
                  <span className="cinematic-date">{memory.date}</span>
                  <h3>{memory.title}</h3>
                  <p>{memory.body}</p>
                  <span className="cinematic-chapter-number">CHAPTER {String(index + 1).padStart(2, '0')}</span>
                </div>
              </article>
            );
          })}
        </div>

        <footer className="cinematic-ending">
          <span className="experience-kicker">{isTr ? 'HİKÂYEMİZ DEVAM EDİYOR' : 'OUR STORY CONTINUES'}</span>
          <h2>{isTr ? 'En güzel bölüm, henüz yazılmadı.' : 'The best chapter is yet to come.'}</h2>
          <p>{universe.title}</p>
          <a className="cinematic-back-to-top" href="#cinematic-top">{isTr ? 'Hikâyenin başına dön' : 'Back to the beginning'} ↑</a>
        </footer>
      </div>

      {selectedMemory ? (
        <section className="experience-lightbox" role="dialog" aria-modal="true" aria-labelledby="cinematic-memory-title">
          <button type="button" className="experience-lightbox-close" onClick={() => setSelectedMemory(null)} aria-label={isTr ? 'Kapat' : 'Close'}>×</button>
          {selectedMemory.photo ? <img src={selectedMemory.photo} alt={selectedMemory.photoAlt || selectedMemory.title} /> : null}
          <span>{selectedMemory.date}</span>
          <h2 id="cinematic-memory-title">{selectedMemory.title}</h2>
          <p>{selectedMemory.body}</p>
        </section>
      ) : null}
      {universe.musicUrl ? <audio ref={audioRef} src={universe.musicUrl} loop preload="none" /> : null}
    </main>
  );
}

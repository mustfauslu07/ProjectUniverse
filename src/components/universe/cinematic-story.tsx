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
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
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
    if (!started) return;
    const root = document.querySelector('.cinematic-story-content');
    if (!root) return;
    const targets = root.querySelectorAll<HTMLElement>('[data-memory-id]');
    if (!('IntersectionObserver' in window)) {
      setRevealedIds(memories.map((memory) => memory.id));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute('data-memory-id');
        if (id) {
          setRevealedIds((current) => current.includes(id) ? current : [...current, id]);
        }
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [started, memories]);

  const begin = async () => {
    setStarted(true);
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
    <main className="cinematic-story" style={style} lang={universe.locale}>
      <div className="cinematic-grain" aria-hidden="true" />
      <header className="cinematic-header">
        <a href="/" className="experience-wordmark">PROJECT <span>UNIVERSE</span></a>
        <div className="cinematic-header-actions">
          <span>{isTr ? 'BİR HİKÂYE DENEYİMİ' : 'A STORY EXPERIENCE'}</span>
          {universe.musicUrl ? <button type="button" onClick={toggleSound}>{soundOn ? (isTr ? 'Sesi kapat' : 'Sound off') : (isTr ? 'Sesi aç' : 'Sound on')}</button> : null}
        </div>
      </header>

      <section className={`cinematic-cover ${started ? 'is-dismissed' : ''}`}>
        <div className="cinematic-cover-image">{firstPhoto ? <img src={firstPhoto} alt="" aria-hidden="true" /> : null}</div>
        <div className="cinematic-cover-copy">
          <span className="experience-kicker">{universe.introEyebrow}</span>
          <h1>{universe.introLineOne}<br /><em>{universe.introLineTwo}</em></h1>
          <p>{isTr ? `${memories.length} anı, tek bir hikâyenin farklı zamanları.` : `${memories.length} memories, different moments in one shared story.`}</p>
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

        <div className="cinematic-chapters">
          <div className="cinematic-chapter-line" aria-hidden="true" />
          {memories.map((memory, index) => {
            const visible = revealedIds.includes(memory.id);
            return (
              <article className={`cinematic-chapter ${index % 2 ? 'is-reversed' : ''} ${index === 0 ? 'is-featured' : ''} ${visible ? 'is-revealed' : 'is-pending'}`} key={memory.id} data-memory-id={memory.id}>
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
          <h2>{isTr ? `${memories.length} anı geride kaldı; hikâyeniz burada bitmiyor.` : `${memories.length} memories so far; your story continues beyond this page.`}</h2>
          <p>{universe.title}</p>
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

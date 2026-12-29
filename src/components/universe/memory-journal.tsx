'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';
import { RecipientReplyForm } from '@/components/universe/recipient-reply-form';

interface ExperienceProps { universe: UniverseConfig }
type PageDirection = 'next' | 'previous';
type PageEffect = 'paper' | 'cinema' | 'soft' | 'ink';
interface PageTurn {
  target: number;
  direction: PageDirection;
  effect: PageEffect;
}

type ExperienceStyle = CSSProperties & {
  '--journal-accent': string;
  '--journal-bg': string;
};

const pageEffects: PageEffect[] = ['paper', 'cinema', 'soft', 'ink'];
const PAGE_TURN_DURATIONS: Record<PageEffect, number> = { paper: 960, cinema: 840, soft: 1040, ink: 980 };

function getYouTubeVideoId(value?: string): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId: string | null = null;

    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      videoId = url.searchParams.get('v')
        ?? url.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/)?.[1]
        ?? null;
    }

    return videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

const heartSparkPoints = [
  [0,-9],
  [0,-10],
  [2,-14],
  [5,-18],
  [10,-21],
  [17,-21],
  [23,-19],
  [27,-14],
  [29,-7],
  [27,0],
  [23,6],
  [17,12],
  [10,17],
  [5,22],
  [2,27],
  [0,30],
  [0,31],
  [0,30],
  [-2,27],
  [-5,22],
  [-10,17],
  [-17,12],
  [-23,6],
  [-27,0],
  [-29,-7],
  [-27,-14],
  [-23,-19],
  [-17,-21],
  [-10,-21],
  [-5,-18],
  [-2,-14],
  [0,-10],
] as const;
const letterRSparkPoints = [
  [-18,-25],[-18,-15],[-18,-5],[-18,5],[-18,15],[-18,25],
  [-8,-25],[2,-25],[12,-25],[18,-19],[18,-11],[12,-4],
  [2,-1],[-8,-1],[2,5],[9,12],[16,20],[22,27],
  [-8,-13],[2,-13],[10,-11],[10,-7],[2,-7],[-8,-7],
] as const;

export function MemoryJournalExperience({ universe }: ExperienceProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const youtubeFrameRef = useRef<HTMLIFrameElement>(null);
  const preloadedPhotosRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const pagesRef = useRef<HTMLElement>(null);
  const turnTimerRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const turnIndexRef = useRef(0);
  const [opened, setOpened] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<UniverseMemory | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [youtubeStarted, setYoutubeStarted] = useState(false);
  const [youtubeReady, setYoutubeReady] = useState(false);
  const [youtubeOrigin, setYoutubeOrigin] = useState('');
  const [bookPage, setBookPage] = useState(0);
  const [turning, setTurning] = useState<PageTurn | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [birthdayStep, setBirthdayStep] = useState<'letter' | 'wish' | 'blown' | 'fireworks' | null>(null);
  const [cakeReplaced, setCakeReplaced] = useState(false);

  const memories = useMemo(
    () => [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder),
    [universe.memories],
  );
  const isTr = universe.locale === 'tr';
  const youtubeVideoId = getYouTubeVideoId(universe.musicUrl);
  const youtubeEmbedUrl = youtubeVideoId && youtubeStarted && youtubeOrigin
    ? 'https://www.youtube-nocookie.com/embed/' + youtubeVideoId + '?' + new URLSearchParams({
        autoplay: '1',
        controls: '0',
        disablekb: '1',
        enablejsapi: '1',
        loop: '1',
        origin: youtubeOrigin,
        playlist: youtubeVideoId,
        playsinline: '1',
        rel: '0',
      }).toString()
    : null;
  const style = {
    '--journal-accent': universe.theme.accent,
    '--journal-bg': '#17130f',
  } as ExperienceStyle;

  const pageSize = isMobile ? 1 : 2;
  const memorySpreadCount = Math.ceil(memories.length / pageSize);
  const finalPage = memorySpreadCount + 1;
  const fireworksCount = Math.max(8, Math.min(100, Math.round(universe.birthdayFireworksCount ?? 32)));

  // Start warming upcoming spreads as soon as this authorized journal mounts.
  // The nearest spread gets high priority; one more spread is warmed quietly ahead.
  // All requests still pass through the existing same-origin protected media route.
  useEffect(() => {
    if (bookPage >= finalPage) return;

    for (const [distance, priority] of [[1, 'high'], [2, 'low']] as const) {
      const nextPage = Math.min(finalPage - 1, bookPage + distance);
      if (nextPage <= bookPage) continue;

      const firstMemoryIndex = (nextPage - 1) * pageSize;
      const nextMemories = memories.slice(firstMemoryIndex, firstMemoryIndex + pageSize);

      for (const memory of nextMemories) {
        const photoUrl = memory.photo;
        if (!photoUrl) continue;

        const existingImage = preloadedPhotosRef.current.get(photoUrl);
        if (existingImage) {
          if (priority === 'high') existingImage.fetchPriority = 'high';
          continue;
        }

        const image = new window.Image();
        image.decoding = 'async';
        image.fetchPriority = priority;
        preloadedPhotosRef.current.set(photoUrl, image);
        image.src = photoUrl;
      }
    }
  }, [bookPage, finalPage, pageSize, memories]);

  useEffect(() => {
    setYoutubeOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!youtubeStarted || !youtubeReady) return;
    youtubeFrameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: soundOn ? 'playVideo' : 'pauseVideo', args: [] }),
      '*',
    );
  }, [soundOn, youtubeReady, youtubeStarted]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)');
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => () => {
    if (turnTimerRef.current !== null) window.clearTimeout(turnTimerRef.current);
  }, []);

  useEffect(() => {
    setBookPage((current) => Math.min(current, finalPage));
  }, [finalPage]);

  useEffect(() => {
    if (turnTimerRef.current !== null) window.clearTimeout(turnTimerRef.current);
    turnTimerRef.current = null;
    setTurning(null);
  }, [isMobile]);

  useEffect(() => {
    if (!selectedMemory) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedMemory(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMemory]);

  useEffect(() => {
    if (birthdayStep !== 'blown') return;
    const timer = window.setTimeout(() => setBirthdayStep('fireworks'), 2000);
    return () => window.clearTimeout(timer);
  }, [birthdayStep]);


  const openJournal = async () => {
    if (opened) return;
    setOpened(true);
    window.dispatchEvent(new Event('universe:start'));
    setBookPage(0);
    window.setTimeout(() => pagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 180);
    if (universe.musicEnabled && universe.musicUrl) {
      if (youtubeVideoId) {
        setYoutubeStarted(true);
        setSoundOn(true);
      } else if (audioRef.current) {
        try { await audioRef.current.play(); setSoundOn(true); } catch { setSoundOn(false); }
      }
    }
  };

  const turnPage = (direction: PageDirection) => {
    if (turning) return;
    const target = direction === 'next'
      ? Math.min(finalPage, bookPage + 1)
      : Math.max(0, bookPage - 1);
    if (target === bookPage) return;

    const effect = pageEffects[turnIndexRef.current % pageEffects.length];
    turnIndexRef.current += 1;
    setTurning({ target, direction, effect });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    turnTimerRef.current = window.setTimeout(() => {
      setBookPage(target);
      setTurning(null);
      turnTimerRef.current = null;
    }, reducedMotion ? 20 : PAGE_TURN_DURATIONS[effect]);
  };

  const toggleSound = async () => {
    if (youtubeVideoId) {
      const nextSoundOn = !soundOn;
      setSoundOn(nextSoundOn);
      youtubeFrameRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: nextSoundOn ? 'playVideo' : 'pauseVideo', args: [] }),
        '*',
      );
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (soundOn) { audio.pause(); setSoundOn(false); return; }
    try { await audio.play(); setSoundOn(true); } catch { setSoundOn(false); }
  };

  const renderMemoryPage = (
    memory: UniverseMemory | undefined,
    side: 'left' | 'right' | 'mobile',
    interactive = true,
    photoPriority: 'high' | 'low' = interactive ? 'high' : 'low',
  ) => {
    if (!memory) {
      return (
        <article className={`journal-book-page journal-book-page-${side} is-empty`}>
          <div className="journal-empty-page-mark" aria-hidden="true">✧</div>
        </article>
      );
    }

    const photo = memory.photo ? (
      <img
        src={memory.photo}
        alt={memory.photoAlt || memory.title}
        loading="eager"
        decoding="async"
        fetchPriority={photoPriority}
        draggable={false}
      />
    ) : <span className="journal-page-photo-placeholder" aria-hidden="true">✦</span>;
    const photoFrame = interactive ? (
      <button
        type="button"
        className="journal-page-photo"
        onClick={() => setSelectedMemory(memory)}
        aria-label={`${memory.title} ${isTr ? 'anı detayını aç' : 'open memory'}`}
      >
        {photo}
        <span className="journal-photo-view">{isTr ? 'ANIYI YAKINDAN GÖR' : 'VIEW THIS MEMORY'} ↗</span>
      </button>
    ) : (
      <div className="journal-page-photo" aria-hidden="true">
        {photo}
        <span className="journal-photo-view">{isTr ? 'ANI DEFTERİ' : 'MEMORY BOOK'}</span>
      </div>
    );

    return (
      <article className={`journal-book-page journal-book-page-${side}`}>
        <div className="journal-page-topline">
          <span>{memory.date}</span>
          <i>{String(memory.sortOrder + 1).padStart(2, '0')}</i>
        </div>
        {photoFrame}
        <div className="journal-page-copy">
          <h3>{memory.title}</h3>
          <p>{memory.body}</p>
        </div>
        <span className="journal-page-number">{String(memory.sortOrder + 1).padStart(2, '0')}</span>
      </article>
    );
  };

  const renderBookPage = (
    pageNumber: number,
    side: 'left' | 'right' | 'mobile',
    interactive = true,
    photoPriority: 'high' | 'low' = interactive ? 'high' : 'low',
  ) => {
    if (pageNumber === 0) {
      if (side === 'mobile') {
        return (
          <article className="journal-book-page journal-book-page-mobile journal-frontispiece journal-frontispiece-right journal-frontispiece-mobile">
            <span className="journal-page-overline">{isTr ? 'SİZİN HİKÂYENİZ' : 'YOUR STORY'}</span>
            <div className="journal-frontispiece-seal" aria-hidden="true">✧</div>
            <h2>{universe.title}</h2>
            <p>{isTr
              ? 'Bazı anılar fotoğraflardan fazlasıdır. Onlar, dönüp dönüp okumak istediğimiz küçük hikâyelerdir.'
              : 'Some memories are more than photographs. They are little stories we want to return to, again and again.'}</p>
            <div className="journal-handwritten">{universe.meetingCaption}</div>
            <span className="journal-page-number">02</span>
          </article>
        );
      }
      if (side === 'left') {
        return (
          <article className="journal-book-page journal-book-page-left journal-frontispiece journal-frontispiece-left">
            <span className="journal-page-overline">{isTr ? 'BİRİNCİ BÖLÜM' : 'CHAPTER ONE'}</span>
            <div className="journal-frontispiece-seal" aria-hidden="true">✧</div>
            <p>{universe.meetingDate}</p>
            <span className="journal-frontispiece-note">{isTr ? 'Birlikte başlayan her şeyin hatırına.' : 'For everything that began together.'}</span>
            <span className="journal-page-number">01</span>
          </article>
        );
      }
      return (
        <article className="journal-book-page journal-book-page-right journal-frontispiece journal-frontispiece-right">
          <span className="journal-page-overline">{isTr ? 'SİZİN HİKÂYENİZ' : 'YOUR STORY'}</span>
          <h2>{universe.title}</h2>
          <p>{isTr
            ? 'Bazı anılar fotoğraflardan fazlasıdır. Onlar, dönüp dönüp okumak istediğimiz küçük hikâyelerdir.'
            : 'Some memories are more than photographs. They are little stories we want to return to, again and again.'}</p>
          <div className="journal-handwritten">{universe.meetingCaption}</div>
          <span className="journal-page-number">02</span>
        </article>
      );
    }

    if (pageNumber === finalPage) {
      if (side === 'mobile' || side === 'right') {
        return (
          <article className={`journal-book-page journal-book-page-${side} journal-closing-page journal-closing-right`}>
            <div className="journal-closing-seal" aria-hidden="true">✧</div>
            <span className="journal-page-overline">{isTr ? 'SEVGİYLE' : 'WITH LOVE'}</span>
            <h2>{universe.introLineOne} <em>{universe.introLineTwo}</em></h2>
            <p>{universe.meetingDate}</p>
            <span className="journal-closing-signature">PROJECT UNIVERSE</span>
            <span className="journal-page-number">{String(finalPage * 2 + 2).padStart(2, '0')}</span>
          </article>
        );
      }
      return (
        <article className="journal-book-page journal-book-page-left journal-closing-page journal-closing-left">
          <span className="journal-page-overline">{isTr ? 'SONSUZA DEK' : 'TO INFINITY'}</span>
          <div className="journal-closing-ornament" aria-hidden="true">✧</div>
          <h2>{isTr ? 'Her güzel hikâye, yeni bir sayfayı hak eder.' : 'Every beautiful story deserves another page.'}</h2>
          <p>{isTr
            ? 'Bu defterin sayfaları bitse de birlikte yazılacak daha çok hikâye var.'
            : 'Even when these pages end, there are more stories left to write together.'}</p>
          <span className="journal-page-number">{String(finalPage * 2 + 1).padStart(2, '0')}</span>
        </article>
      );
    }

    const memoryIndex = (pageNumber - 1) * pageSize + (side === 'right' ? 1 : 0);
    return renderMemoryPage(memories[memoryIndex], side, interactive, photoPriority);
  };

  const renderSpread = (pageNumber: number) => (
    <div className={`journal-book-spread ${isMobile ? 'is-mobile' : ''}`}>
      {isMobile ? renderBookPage(pageNumber, 'mobile') : (
        <>
          {renderBookPage(pageNumber, 'left')}
          {renderBookPage(pageNumber, 'right')}
        </>
      )}
    </div>
  );

  // Keep the destination spread underneath the turning leaf.
  // The exposed page is visible throughout the animation, not only after it ends.
  const renderTurningBaseSpread = (turn: PageTurn) => (
    <div
      className={`journal-book-spread ${isMobile ? 'is-mobile' : ''}`}
      aria-hidden="true"
    >
      {isMobile ? (
        renderBookPage(turn.target, 'mobile', false)
      ) : (
        <>
          {renderBookPage(turn.direction === 'next' ? bookPage : turn.target, 'left', false, 'high')}
          {renderBookPage(turn.direction === 'next' ? turn.target : bookPage, 'right', false, 'high')}
        </>
      )}
    </div>
  );

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartXRef.current;
    touchStartXRef.current = null;
    if (start === null || turning) return;
    const end = event.changedTouches[0]?.clientX;
    if (typeof end !== 'number') return;
    const delta = end - start;
    if (Math.abs(delta) < 52) return;
    turnPage(delta < 0 ? 'next' : 'previous');
  };

  const handleStageKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); turnPage('next'); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); turnPage('previous'); }
  };

  const leafFrontSide = isMobile ? 'mobile' : turning?.direction === 'next' ? 'right' : 'left';
  const leafBackSide = isMobile ? 'mobile' : turning?.direction === 'next' ? 'left' : 'right';

  return (
    <>
    <main className="memory-journal" style={style} lang={universe.locale}>
      <div className="journal-paper-noise" aria-hidden="true" />
      <header className="journal-header">
        <a href="/" className="journal-brand">PROJECT UNIVERSE <span>✦</span></a>
        <div>{isTr ? 'KÜÇÜK BİR ANI DEFTERİ' : 'A LITTLE BOOK OF MEMORIES'}</div>
        {universe.musicUrl ? (
          <button type="button" onClick={toggleSound} disabled={!opened} aria-label={soundOn ? 'Mute music' : 'Play music'}>
            {soundOn ? (isTr ? 'Sesi kapat' : 'Sound off') : (isTr ? 'Sesi aç' : 'Sound on')}
          </button>
        ) : <span className="journal-header-spacer" />}
      </header>

      <section className={`journal-cover ${opened ? 'is-opened' : ''}`}>
        <div className="journal-cover-shadow" aria-hidden="true" />
        <div className="journal-cover-layout">
          <div className="journal-cover-book">
            <span className="journal-cover-small">{universe.introEyebrow}</span>
            <div className="journal-cover-rule" />
            <h1>{universe.introLineOne}<br /><em>{universe.introLineTwo}</em></h1>
            <div className="journal-cover-ornament" aria-hidden="true">✧</div>
            <p>{universe.meetingDate} · {universe.meetingCaption}</p>
            <button type="button" onClick={openJournal}>{isTr ? 'Defteri aç' : 'Open the journal'} <span>→</span></button>
            <small>{isTr ? 'SİZE ÖZEL HAZIRLANDI' : 'MADE JUST FOR YOU'}</small>
          </div>

        </div>
      </section>

      <section
        ref={pagesRef}
        className={`journal-pages ${opened ? 'is-opened' : ''}`}
        aria-label={isTr ? 'Anı defteri sayfaları' : 'Memory book pages'}
      >
        <div className="journal-book-heading">
          <span>{isTr ? 'BİRLİKTE BİRİKTİRDİKLERİMİZ' : 'THE MOMENTS WE KEEP'}</span>
          <p>{isTr ? 'Sayfaları çevirdikçe hikâyeniz yeniden canlanır.' : 'Turn each page and let your story come alive again.'}</p>
        </div>

        <div
          className={`journal-book-stage ${isMobile ? 'is-mobile' : ''} ${turning ? `effect-${turning.effect} direction-${turning.direction} is-turning` : ''}`}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onKeyDown={handleStageKeyDown}
          tabIndex={0}
          aria-busy={Boolean(turning)}
          aria-label={isTr ? 'Sayfayı çevirmek için sağ veya sol ok tuşlarını kullanın' : 'Use left and right arrow keys to turn pages'}
        >
          <div className="journal-book-pages-stack" aria-hidden="true"><i /><i /><i /><i /></div>
          {turning ? renderTurningBaseSpread(turning) : renderSpread(bookPage)}

          {turning ? (
            <div
              className={`journal-flipping-leaf direction-${turning.direction} effect-${turning.effect} ${isMobile ? 'is-mobile' : ''}`}
              aria-hidden="true"
            >
              <div className="journal-leaf-face journal-leaf-front">
                {renderBookPage(bookPage, leafFrontSide, false, 'high')}
              </div>
              <div className="journal-leaf-face journal-leaf-back">
                {renderBookPage(turning.target, leafBackSide, false, 'high')}
              </div>
            </div>
          ) : null}

          <div className="journal-book-spine" aria-hidden="true" />
          <div className="journal-page-edge journal-page-edge-left" aria-hidden="true" />
          <div className="journal-page-edge journal-page-edge-right" aria-hidden="true" />
          <button
            type="button"
            className="journal-page-corner journal-page-corner-left"
            onClick={() => turnPage('previous')}
            disabled={bookPage === 0 || Boolean(turning)}
            aria-label={isTr ? 'Önceki sayfa' : 'Previous page'}
          />
          <button
            type="button"
            className="journal-page-corner journal-page-corner-right"
            onClick={() => turnPage('next')}
            disabled={bookPage === finalPage || Boolean(turning)}
            aria-label={isTr ? 'Sonraki sayfa' : 'Next page'}
          />
        </div>

        <div className="journal-book-controls">
          <button type="button" className="journal-turn-button journal-turn-previous" onClick={() => turnPage('previous')} disabled={bookPage === 0 || Boolean(turning)}>
            <span aria-hidden="true">←</span>{isTr ? 'ÖNCEKİ' : 'PREVIOUS'}
          </button>
          <div className="journal-book-progress" aria-live="polite">
            <span>{String(bookPage + 1).padStart(2, '0')}</span>
            <i><b style={{ width: `${((bookPage + 1) / (finalPage + 1)) * 100}%` }} /></i>
            <span>{String(finalPage + 1).padStart(2, '0')}</span>
          </div>
          <button type="button" className="journal-turn-button journal-turn-next" onClick={() => turnPage('next')} disabled={bookPage === finalPage || Boolean(turning)}>
            {isTr ? 'SONRAKİ' : 'NEXT'}<span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="journal-book-caption">{isTr ? 'Her sayfada saklı bir anı var.' : 'There is a memory tucked into every page.'}</div>
        {isMobile ? <p className="journal-swipe-hint">{isTr ? 'Sayfayı çevirmek için sağa veya sola kaydır' : 'Swipe left or right to turn a page'}</p> : null}
      </section>

      {bookPage === finalPage ? (
        <section className="journal-birthday-entry">
          <span>{isTr ? 'BİR KÜÇÜK SÜRPRİZ DAHA' : 'ONE LITTLE SURPRISE MORE'}</span>
          <h2>{isTr ? 'Defterin sonunda sana ait bir şey daha var.' : 'There is one more thing waiting for you.'}</h2>
          <button type="button" onClick={() => { setCakeReplaced(false); setBirthdayStep('letter'); }}>{isTr ? 'Son sayfayı aç' : 'Open the last page'} <i>→</i></button>
        </section>
      ) : null}

      {birthdayStep === 'letter' ? (
        <section className="journal-birthday-scene" aria-live="polite">
          <span className="journal-birthday-kicker">{isTr ? 'MUSTAFA’DAN RABİA’YA' : 'FROM MUSTAFA, WITH LOVE'}</span>
          <article className="journal-birthday-letter">
            <span className="journal-letter-date">30 ARALIK</span>
            <h2>{isTr ? 'Sevgili Rabia,' : 'Dear Rabia,'}</h2>
            <p>{universe.birthdayLetter?.trim() || (isTr ? 'Buraya sana söylemek istediğim her şeyi yazacağım. Bu mektubu Studio’dan dilediğin zaman düzenleyebilirsin.' : 'Your personal letter will appear here.')}</p>
            <strong>{isTr ? 'Sevgiyle, Mustafa' : 'With love, Mustafa'}</strong>
          </article>
          <button type="button" className="journal-birthday-next" onClick={() => setBirthdayStep('wish')}>{isTr ? 'Mumları üfle ve dilek tut' : 'Blow out the candles & make a wish'} <i>→</i></button>
        </section>
      ) : null}

      {birthdayStep === 'wish' || birthdayStep === 'blown' ? (
        <section className="journal-birthday-scene journal-wish-scene" aria-live="polite">
          <span className="journal-birthday-kicker">{isTr ? 'ŞİMDİ BİR DİLEK TUT' : 'MAKE A WISH'}</span>
          <h2>{birthdayStep === 'blown' ? (isTr ? 'Dileğin gökyüzüne yükseliyor…' : 'Your wish is on its way…') : (isTr ? 'Gözlerini kapat, dileğini tut…' : 'Close your eyes and make a wish…')}</h2>
          <div className={`journal-cake journal-wish-cake ${birthdayStep === 'blown' ? 'is-blown' : ''} ${universe.slug === 'demo-journal' && !cakeReplaced ? 'is-bitten' : ''}`} role="img" aria-label={isTr ? (universe.slug === 'demo-journal' && !cakeReplaced ? 'Bir lokması alınmış üç mumlu doğum günü pastası' : 'Üç mumlu taze doğum günü pastası') : (universe.slug === 'demo-journal' && !cakeReplaced ? 'Birthday cake with three candles and a bite taken out' : 'Fresh birthday cake with three candles')}>
            <div className="journal-cake-candles"><i/><i/><i/></div>
            <div className="journal-cake-top"/>
            <div className="journal-cake-icing"/>
            <div className="journal-cake-body"><span className="journal-cake-berry">●</span><span className="journal-cake-berry">●</span><span className="journal-cake-berry">●</span></div>
            <div className="journal-cake-plate"/>
          </div>
          {universe.slug === 'demo-journal' && !cakeReplaced ? <p className="journal-cake-joke">{isTr ? 'Dayanamadım, bir lokma ısırdım.' : 'I couldn’t resist taking a bite.'}</p> : null}
          {birthdayStep === 'wish' && universe.slug === 'demo-journal' && !cakeReplaced ? <button type="button" className="journal-birthday-next journal-new-cake-button" onClick={() => setCakeReplaced(true)}>{isTr ? 'Yeni pasta getir' : 'Bring a fresh cake'} <i>↻</i></button> : null}
          <p>{birthdayStep === 'blown' ? (isTr ? 'Şimdi dileğin için gökyüzüne bak…' : 'Now look up and watch your wish take flight…') : (universe.slug === 'demo-journal' && !cakeReplaced ? (isTr ? 'Önce sana yepyeni bir pasta getireyim.' : 'Let me bring you a fresh cake first.') : (isTr ? 'Hazırsan mumları üfle. Dileğin bizimle birlikte gökyüzüne karışsın.' : 'When you are ready, blow out the candles and send your wish into the sky.'))}</p>
          {birthdayStep === 'wish' ? (universe.slug === 'demo-journal' && !cakeReplaced ? null : <button type="button" className="journal-birthday-next journal-blow-button" onClick={() => setBirthdayStep('blown')}>{isTr ? 'Mumları üfle ✨' : 'Blow out the candles ✨'} <i>→</i></button>) : <p className="journal-wish-wait">{isTr ? 'Dileğin kabul olsun…' : 'May your wish come true…'}</p>}
        </section>
      ) : null}

      {birthdayStep === 'fireworks' ? (
        <section className="journal-birthday-scene journal-fireworks-scene" aria-live="polite">
          <span className="journal-birthday-kicker">{isTr ? '30 ARALIK · BİZİM GÜNÜMÜZ' : 'DECEMBER 30 · OUR DAY'}</span>
          <h2>{isTr ? 'İyi ki doğdun, Rabia.' : 'Happy birthday, Rabia.'}</h2>
          <p>{isTr ? 'Daha yazılacak çok güzel sayfamız var.' : 'We still have so many beautiful pages to write.'}</p>
          <button type="button" className="journal-birthday-next" onClick={() => setBirthdayStep(null)}>{isTr ? 'Anı defterine dön' : 'Return to the journal'} <i>↺</i></button>
          {universe.recipientRepliesEnabled && universe.slug === 'demo-journal' ? (
            <RecipientReplyForm
              slug={universe.slug}
              prompt={universe.recipientReplyPrompt ?? (isTr ? 'Peki, sürprizimi nasıl buldun?' : 'So, how did you like your surprise?')}
              locale={universe.locale}
              playfulSubmit={universe.slug === 'demo-journal'}
            />
          ) : null}
        </section>
      ) : null}

      {selectedMemory ? (
        <section className="journal-modal" role="dialog" aria-modal="true" aria-labelledby="journal-memory-title">
          <button type="button" onClick={() => setSelectedMemory(null)} aria-label={isTr ? 'Kapat' : 'Close'}>×</button>
          {selectedMemory.photo ? <img src={selectedMemory.photo} alt={selectedMemory.photoAlt || selectedMemory.title} /> : null}
          <span>{selectedMemory.date}</span>
          <h2 id="journal-memory-title">{selectedMemory.title}</h2>
          <p>{selectedMemory.body}</p>
        </section>
      ) : null}
      {youtubeEmbedUrl ? (
        <iframe
          ref={youtubeFrameRef}
          src={youtubeEmbedUrl}
          title={isTr ? 'Arka plan müziği' : 'Background music'}
          width={200}
          height={200}
          allow="autoplay; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setYoutubeReady(true)}
          aria-hidden="true"
          tabIndex={-1}
          style={{ position: 'fixed', left: -220, top: 0, width: 200, height: 200, opacity: 0, pointerEvents: 'none', border: 0 }}
        />
      ) : null}
      {universe.musicUrl && !youtubeVideoId ? <audio ref={audioRef} src={universe.musicUrl} loop preload="none" /> : null}
    </main>
    {birthdayStep === 'fireworks' && typeof document !== 'undefined' ? createPortal(
      <div className="journal-fireworks journal-fireworks-fullscreen" aria-hidden="true">
        {Array.from({ length: fireworksCount }, (_, i) => {
          const isHeart = ((i * 17 + 5) % 11) < 5;
          const points = isHeart ? heartSparkPoints : letterRSparkPoints;
          return (
            <i
              key={i}
              className={isHeart ? 'is-heart-burst' : 'is-letter-r-burst'}
              style={{
                '--firework-delay': `${i * 110}ms`,
                '--firework-x': `${6 + ((i * 0.618033988749895) % 1) * 88}%`,
                '--firework-y': `${8 + ((i * 0.4142135623730951) % 1) * 84}%`,
              } as CSSProperties}
            >
              {points.map(([x, y], particle) => (
                <b
                  key={particle}
                  style={{
                    '--particle-x': `${x * 1.55}px`,
                    '--particle-y': `${y * 1.55}px`,
                    '--particle-delay': `${(particle % 5) * 22}ms`,
                  } as CSSProperties}
                />
              ))}
            </i>
          );
        })}
      </div>,
      document.body,
    ) : null}
    </>
  );
}

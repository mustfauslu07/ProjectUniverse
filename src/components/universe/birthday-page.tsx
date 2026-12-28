'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';

interface BirthdayExperienceProps {
  universe: UniverseConfig;
}

type BirthdayStyle = CSSProperties & {
  '--birthday-accent': string;
};

const confettiPieces = Array.from({ length: 18 }, (_, index) => index);

type FireworkParticle = {
  x: number;
  y: number;
  previousX: number;
  previousY: number;
  velocityX: number;
  velocityY: number;
  life: number;
  maxLife: number;
  radius: number;
  gravity: number;
  colorIndex: number;
};

type FireworkPalette = 'soft' | 'vivid';

export function BirthdayPageExperience({ universe }: BirthdayExperienceProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fireworksCanvasRef = useRef<HTMLCanvasElement>(null);
  const [opened, setOpened] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [letterSeen, setLetterSeen] = useState(false);
  const letterSeenRef = useRef(false);
  const [wishMade, setWishMade] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<UniverseMemory | null>(null);
  const [fireworksSequence, setFireworksSequence] = useState(0);
  const [fireworksCount, setFireworksCount] = useState(24);
  const [fireworksPalette, setFireworksPalette] = useState<FireworkPalette>('soft');
  const [fireworksSettingsOpen, setFireworksSettingsOpen] = useState(false);
  const fireworksOptionsRef = useRef({ count: 24, palette: 'soft' as FireworkPalette });
  const isTr = universe.locale === 'tr';
  const memories = [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder);
  const style = { '--birthday-accent': universe.theme.accent } as BirthdayStyle;

  useEffect(() => {
    fireworksOptionsRef.current = { count: fireworksCount, palette: fireworksPalette };
  }, [fireworksCount, fireworksPalette]);

  useEffect(() => {
    // PU_BIRTHDAY_FIREWORKS_AGE_PALETTE_V3 — one scheduled burst per selected age unit.
    const canvas = fireworksCanvasRef.current;
    const context = canvas?.getContext('2d', { alpha: true, desynchronized: true });
    if (!canvas || !context || fireworksSequence === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const options = fireworksOptionsRef.current;
    const colors = options.palette === 'vivid'
      ? ['#ff6fae', '#ffbd58', '#63d7ff', '#a88bff', '#6fe0b3', '#fff06a', '#ff8b68', '#f4e7ff']
      : ['#fff0cf', '#e9c5d3', '#d9c9f2', '#f4dfb8', '#d9a6ad', '#fff1d8'];
    const burstTotal = Math.min(100, Math.max(1, options.count));
    const particles: FireworkParticle[] = [];
    const timers: number[] = [];
    const alphaLevels = [0.2, 0.42, 0.68, 1];
    const batchCount = alphaLevels.length;
    const batches = Array.from({ length: colors.length * batchCount }, () => ({
      trails: [] as number[],
      dots: [] as number[],
    }));
    const compactScreen = window.matchMedia('(max-width: 640px)').matches;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, compactScreen ? 1.1 : 1.35);
    let frameId = 0;
    let pendingBursts = burstTotal;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastFrameTime = 0;

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * pixelRatio));
      canvas.height = Math.max(1, Math.floor(height * pixelRatio));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const burst = (centerX: number, centerY: number, power: number) => {
      const count = Math.round((compactScreen ? 24 : 34) + power * (compactScreen ? 5 : 7));
      const mainColorIndex = Math.floor(Math.random() * colors.length);
      for (let index = 0; index < count; index += 1) {
        const angle = (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.13;
        const speed = (1.15 + Math.random() * 2.5) * power;
        const life = 52 + Math.random() * 44;
        particles.push({
          x: centerX, y: centerY, previousX: centerX, previousY: centerY,
          velocityX: Math.cos(angle) * speed,
          velocityY: Math.sin(angle) * speed,
          life, maxLife: life,
          radius: 0.9 + Math.random() * 1.7,
          gravity: 0.011 + Math.random() * 0.017,
          colorIndex: Math.random() > 0.24 ? mainColorIndex : Math.floor(Math.random() * colors.length),
        });
      }

      // A small champagne/pastel sparkle ring adds depth without a costly blur filter.
      const sparkCount = compactScreen ? 5 : 8;
      const sparkleIndex = options.palette === 'soft' ? colors.length - 1 : 7;
      for (let index = 0; index < sparkCount; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.38 + Math.random() * 1.05;
        const life = 68 + Math.random() * 34;
        particles.push({
          x: centerX, y: centerY, previousX: centerX, previousY: centerY,
          velocityX: Math.cos(angle) * speed,
          velocityY: Math.sin(angle) * speed,
          life, maxLife: life,
          radius: 0.65 + Math.random() * 1.05,
          gravity: 0.007,
          colorIndex: sparkleIndex,
        });
      }
    };

    const animate = (timestamp: number) => {
      if (document.hidden) {
        frameId = 0;
        return;
      }
      const delta = lastFrameTime === 0 ? 1 : Math.min(2.3, Math.max(0.5, (timestamp - lastFrameTime) / 16.6667));
      lastFrameTime = timestamp;
      for (const batch of batches) {
        batch.trails.length = 0;
        batch.dots.length = 0;
      }

      let aliveCount = 0;
      for (let index = 0; index < particles.length; index += 1) {
        const particle = particles[index];
        particle.previousX = particle.x;
        particle.previousY = particle.y;
        particle.x += particle.velocityX * delta;
        particle.y += particle.velocityY * delta;
        const damping = Math.pow(0.986, delta);
        particle.velocityX *= damping;
        particle.velocityY = particle.velocityY * damping + particle.gravity * delta;
        particle.life -= delta;
        if (particle.life <= 0 || particle.x < -56 || particle.x > width + 56 || particle.y < -56 || particle.y > height + 56) continue;

        particles[aliveCount] = particle;
        aliveCount += 1;
        const fade = Math.min(1, particle.life / 17, (particle.life / particle.maxLife) * 1.3);
        const alphaIndex = Math.min(3, Math.max(0, Math.round(fade * 3)));
        const batch = batches[particle.colorIndex * batchCount + alphaIndex];
        batch.trails.push(particle.previousX, particle.previousY, particle.x, particle.y);
        batch.dots.push(particle.x, particle.y, particle.radius * 0.7);
      }
      particles.length = aliveCount;

      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';
      context.lineCap = 'round';
      for (let colorIndex = 0; colorIndex < colors.length; colorIndex += 1) {
        for (let alphaIndex = 0; alphaIndex < batchCount; alphaIndex += 1) {
          const batch = batches[colorIndex * batchCount + alphaIndex];
          if (!batch.trails.length) continue;
          const color = colors[colorIndex];
          const alpha = alphaLevels[alphaIndex];
          context.beginPath();
          for (let point = 0; point < batch.trails.length; point += 4) {
            context.moveTo(batch.trails[point], batch.trails[point + 1]);
            context.lineTo(batch.trails[point + 2], batch.trails[point + 3]);
          }
          context.strokeStyle = color;
          context.lineWidth = 2.7;
          context.globalAlpha = alpha * 0.17;
          context.stroke();
          context.lineWidth = 1.05;
          context.globalAlpha = alpha;
          context.stroke();

          context.beginPath();
          for (let point = 0; point < batch.dots.length; point += 3) {
            context.moveTo(batch.dots[point] + batch.dots[point + 2], batch.dots[point + 1]);
            context.arc(batch.dots[point], batch.dots[point + 1], batch.dots[point + 2], 0, Math.PI * 2);
          }
          context.fillStyle = color;
          context.fill();
        }
      }
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
      if (pendingBursts > 0 || particles.length > 0) frameId = window.requestAnimationFrame(animate);
      else frameId = 0;
    };

    const ensureAnimation = () => {
      if (!frameId && !document.hidden && (pendingBursts > 0 || particles.length > 0)) {
        lastFrameTime = 0;
        frameId = window.requestAnimationFrame(animate);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (frameId) window.cancelAnimationFrame(frameId);
        frameId = 0;
      } else {
        ensureAnimation();
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    document.addEventListener('visibilitychange', handleVisibility);

    const interval = burstTotal >= 70 ? 145 : burstTotal >= 35 ? 175 : 220;
    for (let index = 0; index < burstTotal; index += 1) {
      const timer = window.setTimeout(() => {
        const angle = index * 2.399963 + Math.random() * 0.35;
        const spread = 0.12 + Math.random() * 0.72;
        const x = Math.min(0.9, Math.max(0.1, 0.5 + Math.cos(angle) * spread * 0.48));
        const y = 0.2 + Math.random() * 0.3;
        const power = 0.78 + Math.random() * 0.36;
        burst(width * x, height * y, power);
        pendingBursts -= 1;
        ensureAnimation();
      }, 90 + index * interval);
      timers.push(timer);
    }

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', handleVisibility);
      context.clearRect(0, 0, width, height);
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
    };
  }, [fireworksSequence]);

  const replayFireworks = () => {
    if (!opened) return;
    setFireworksSequence((sequence) => sequence + 1);
    setFireworksSettingsOpen(false);
  };

  const beginCelebration = async () => {
    if (opened) return;
    setOpened(true);
    window.dispatchEvent(new Event('universe:start'));
    setFireworksSettingsOpen(false);
    setFireworksSequence((sequence) => sequence + 1);
    if (universe.musicEnabled && universe.musicUrl && audioRef.current) {
      try {
        await audioRef.current.play();
        setSoundOn(true);
      } catch {
        setSoundOn(false);
      }
    }
    window.setTimeout(() => {
      document.getElementById('birthday-story')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
  };

  const toggleSound = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (soundOn) {
      audio.pause();
      setSoundOn(false);
      return;
    }
    try {
      await audio.play();
      setSoundOn(true);
    } catch {
      setSoundOn(false);
    }
  };

  return (
    <main className={`birthday-experience ${opened ? 'is-opened' : ''}`} style={style} lang={universe.locale}>
      <canvas ref={fireworksCanvasRef} className="birthday-fireworks-canvas" aria-hidden="true" />
      <div className="birthday-atmosphere" aria-hidden="true">
        <span className="birthday-orb birthday-orb-one" />
        <span className="birthday-orb birthday-orb-two" />
        <span className="birthday-orbit birthday-orbit-one" />
        <span className="birthday-orbit birthday-orbit-two" />
        <div className="birthday-confetti">
          {confettiPieces.map((piece) => <i key={piece} />)}
        </div>
      </div>

      <header className="birthday-header">
        <a href="/" className="birthday-wordmark">PROJECT <span>UNIVERSE</span></a>
        <div className="birthday-header-right">
          <span>{isTr ? 'SANA ÖZEL HAZIRLANDI' : 'MADE ESPECIALLY FOR YOU'}</span>
          <div className="birthday-fireworks-settings">
            <button
              type="button"
              className="birthday-settings-trigger"
              aria-expanded={fireworksSettingsOpen}
              aria-controls="birthday-fireworks-panel"
              onClick={() => setFireworksSettingsOpen((open) => !open)}
            >
              <span aria-hidden="true">✦</span>{isTr ? 'Kutlama ayarları' : 'Celebration settings'}
              <span className="birthday-settings-chevron" aria-hidden="true">{fireworksSettingsOpen ? '−' : '+'}</span>
            </button>
            {fireworksSettingsOpen ? (
              <div className="birthday-settings-panel" id="birthday-fireworks-panel" role="dialog" aria-label={isTr ? 'Havai fişek ayarları' : 'Fireworks settings'}>
                <div className="birthday-settings-heading">
                  <span>{isTr ? 'GÖKYÜZÜNÜ KİŞİSELLEŞTİR' : 'MAKE THE SKY YOURS'}</span>
                  <strong>{isTr ? 'Kutlama senin ritminde.' : 'A celebration in your style.'}</strong>
                </div>
                <label className="birthday-settings-label" htmlFor="birthday-fireworks-count">
                  <span>{isTr ? 'Yaş kadar patlama' : 'Bursts for their age'}</span>
                  <small>{isTr ? 'Kişinin yaşını seç; her sayı bir patlama olsun.' : 'Choose their age; each number becomes a burst.'}</small>
                </label>
                <select
                  id="birthday-fireworks-count"
                  className="birthday-settings-select"
                  value={fireworksCount}
                  onChange={(event) => setFireworksCount(Number(event.target.value))}
                >
                  {Array.from({ length: 100 }, (_, index) => index + 1).map((age) => (
                    <option key={age} value={age}>{age} {isTr ? 'patlama' : (age === 1 ? 'burst' : 'bursts')}</option>
                  ))}
                </select>
                <div className="birthday-settings-label">
                  <span>{isTr ? 'Renklerin ruhu' : 'Color mood'}</span>
                  <small>{isTr ? 'Sakin ve zarif ya da canlı ve neşeli.' : 'Quiet and elegant or bright and joyful.'}</small>
                </div>
                <div className="birthday-palette-options" role="group" aria-label={isTr ? 'Renk paleti' : 'Color palette'}>
                  <button type="button" className={fireworksPalette === 'soft' ? 'is-selected' : ''} aria-pressed={fireworksPalette === 'soft'} onClick={() => setFireworksPalette('soft')}>
                    <i className="birthday-palette-dots birthday-palette-soft" aria-hidden="true"><b /><b /><b /><b /></i>
                    {isTr ? 'Sade' : 'Soft'}
                  </button>
                  <button type="button" className={fireworksPalette === 'vivid' ? 'is-selected' : ''} aria-pressed={fireworksPalette === 'vivid'} onClick={() => setFireworksPalette('vivid')}>
                    <i className="birthday-palette-dots birthday-palette-vivid" aria-hidden="true"><b /><b /><b /><b /></i>
                    {isTr ? 'Renkli' : 'Colorful'}
                  </button>
                </div>
                <button type="button" className="birthday-settings-launch" onClick={replayFireworks} disabled={!opened}>
                  {isTr ? 'Gösteriyi başlat / tekrar izle' : 'Start / replay the show'} <span>↗</span>
                </button>
              </div>
            ) : null}
          </div>
          {universe.musicEnabled && universe.musicUrl ? (
            <button type="button" className="birthday-sound" onClick={toggleSound} disabled={!opened}>
              {soundOn ? (isTr ? 'Sesi kapat' : 'Sound off') : (isTr ? 'Sesi aç' : 'Sound on')}
            </button>
          ) : null}
        </div>
      </header>

      <section className="birthday-hero">
        <div className="birthday-hero-copy">
          <span className="birthday-kicker"><i />{universe.introEyebrow || (isTr ? 'BUGÜN SENİN GÜNÜN' : 'TODAY IS YOUR DAY')}</span>
          <div className="birthday-date">{universe.meetingDate}</div>
          <h1>{universe.introLineOne}<br /><em>{universe.introLineTwo}</em></h1>
          <p>{isTr
            ? 'Bugün takvimde bir tarihten fazlası var. Biriktirdiğin bütün güzel anılar, seni seven insanların kalbinde bir iz ve önünde bekleyen yepyeni başlangıçlar var.'
            : 'Today is more than a date on the calendar. It is every lovely memory you have made, every heart you have touched, and all the beautiful beginnings still waiting for you.'}</p>
          <button type="button" className="birthday-open-button" onClick={beginCelebration}>
            {universe.enterLabel || (isTr ? 'Sürprizi aç' : 'Open your surprise')} <span>↗</span>
          </button>
          <div className="birthday-signature">{universe.meetingCaption}</div>
        </div>

        <div className="birthday-hero-art" aria-hidden="true">
          <div className="birthday-art-halo" />
          <div className="birthday-art-spark birthday-spark-one">✦</div>
          <div className="birthday-art-spark birthday-spark-two">✧</div>
          <div className="birthday-art-spark birthday-spark-three">✦</div>
          <div className="birthday-cake">
            <div className="birthday-candles"><i /><i /><i /></div>
            <div className="birthday-cake-top" />
            <div className="birthday-cake-tier birthday-cake-tier-top"><span>✦</span></div>
            <div className="birthday-cake-tier birthday-cake-tier-bottom"><span>♡</span></div>
            <div className="birthday-cake-plate" />
          </div>
          <div className="birthday-art-caption">
            <span>{isTr ? 'BİR YAŞ DAHA, BİNLERCE GÜZEL İHTİMAL' : 'ANOTHER YEAR, A THOUSAND POSSIBILITIES'}</span>
            <b>✦</b>
          </div>
        </div>
        {opened ? <div className="birthday-scroll-cue">{isTr ? 'DEVAM ET' : 'SCROLL TO EXPLORE'} <span>↓</span></div> : null}
      </section>

      {opened ? (
        <div className="birthday-story" id="birthday-story">
          <section className="birthday-welcome">
            <span className="birthday-section-kicker">{isTr ? 'BUGÜNÜN KÜÇÜK NOTU' : 'A LITTLE NOTE FOR TODAY'}</span>
            <h2>{isTr ? 'İyi ki varsın.' : 'The world is better with you in it.'}</h2>
            <p>{universe.birthdayMessage?.trim() || (isTr
              ? 'Bu sayfa, güzel anların kaybolup gitmemesi için hazırlandı. Her fotoğraf küçük bir zaman kapsülü; her cümle, yeniden hatırlamak isteyeceğin bir his.'
              : 'This page was made so the good moments never get lost. Every photograph is a little time capsule; every sentence is a feeling worth keeping.')}</p>
            <div className="birthday-welcome-rule"><i />✦<i /></div>
          </section>

          {memories.length > 0 ? (
            <section className="birthday-memories">
              <div className="birthday-section-heading">
                <div><span className="birthday-section-kicker">{isTr ? 'BİRİKTİRDİĞİMİZ GÜZEL ŞEYLER' : 'THE MOMENTS WE KEEP'}</span><h2>{isTr ? 'Gülümseten anılar' : 'Moments worth keeping'}</h2></div>
                <p>{isTr ? 'Küçük anlar, kocaman hatıralara dönüşür.' : 'Little moments become the stories we carry.'}</p>
              </div>
              <div className="birthday-memory-grid">
                {memories.map((memory, index) => (
                  <button type="button" className={`birthday-memory-card birthday-memory-card-${index % 3}`} key={memory.id} onClick={() => setSelectedMemory(memory)}>
                    <span className="birthday-memory-index">{String(index + 1).padStart(2, '0')}</span>
                    <div className="birthday-memory-photo">
                      {memory.photo ? <img src={memory.photo} alt={memory.photoAlt || memory.title} loading="lazy" /> : <span>✦</span>}
                    </div>
                    <span className="birthday-memory-date">{memory.date}</span>
                    <strong>{memory.title}</strong>
                    <small>{isTr ? 'ANIYI AÇ' : 'OPEN MEMORY'} ↗</small>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <section className={`birthday-letter ${letterOpen ? 'is-expanded' : ''}`}>
            <div className="birthday-letter-mark">✉</div>
            <span className="birthday-section-kicker">{isTr ? 'SANA SÖYLENMEK İSTENENLER' : 'WORDS JUST FOR YOU'}</span>
            <h2>{isTr ? 'Bir mektup, kalpten kalbe.' : 'A letter, from one heart to another.'}</h2>
            <p>{isTr
              ? 'Bazı duygular tek bir güne sığmaz. Yine de bugün, sana ne kadar değerli olduğunu hatırlatmak için güzel bir bahane.'
              : 'Some feelings are too big for a single day. Still, today is a lovely reason to remind you how much you mean.'}</p>
            {letterOpen ? (
              <div className="birthday-letter-inside">
                <p>{universe.birthdayLetter?.trim() || (isTr
                  ? 'Yeni yaşın sana içinden geçen güzellikleri, kendinle gurur duyacağın anları ve hiç beklemediğin kadar güzel sürprizleri getirsin. Her yeni gün, kendine biraz daha yaklaşabildiğin; bolca güldüğün, sevildiğini hissettiğin ve hayallerine bir adım daha attığın bir gün olsun.'
                  : 'May this new year bring you the things your heart has been hoping for, moments that make you proud, and surprises more beautiful than you expected. May your days be full of laughter, love, and little steps toward the life you dream of.')}</p>
                <span>{isTr ? 'Sevgiyle, senin için hazırlayan kişi.' : 'With love, from the one who made this for you.'}</span>
              </div>
            ) : null}
            <button type="button" className="birthday-letter-button" onClick={() => {
              const nextOpen = !letterOpen;
              setLetterOpen(nextOpen);
              if (nextOpen && !letterSeenRef.current) {
                letterSeenRef.current = true;
                setLetterSeen(true);
                window.dispatchEvent(new Event('universe:letter-opened'));
                window.setTimeout(() => document.querySelector('.birthday-wish')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180);
              }
            }}>
              {letterOpen ? (isTr ? 'Mektubu kapat' : 'Fold the letter') : (isTr ? 'Mektubu oku' : 'Read the letter')} <span>{letterOpen ? '−' : '+'}</span>
            </button>
          </section>

          {letterSeen ? <section className={`birthday-wish ${wishMade ? 'is-wished' : ''}`}>
            <div className="birthday-wish-star">✧</div>
            <span className="birthday-section-kicker">{isTr ? 'KÜÇÜK BİR GELENEK' : 'A LITTLE TRADITION'}</span>
            <h2>{isTr ? 'Bir dilek tut.' : 'Make a wish.'}</h2>
            <p>{isTr ? 'Gözlerini bir an kapat. Yeni yaşında en çok istediğin şeyi düşün.' : 'Close your eyes for a moment. Think of the one thing you wish for most this year.'}</p>
            <button type="button" onClick={() => { setWishMade(true); setFireworksSequence((sequence) => sequence + 1); }} disabled={wishMade}>
              {wishMade ? (isTr ? 'Dileğin yıldızlara emanet ✦' : 'Your wish is among the stars ✦') : (isTr ? 'Dileğimi yıldızlara gönder' : 'Send my wish to the stars')}
            </button>
            {wishMade ? <div className="birthday-wish-confirmation">{isTr ? 'Umarım bu yıl, dilediğinden bile güzel geçer.' : 'May this year be even more beautiful than you wished for.'}</div> : null}
          </section> : <div className="birthday-letter-next-hint">{isTr ? 'Mektubu açtıktan sonra dileğini yıldızlara gönderebilirsin.' : 'Open the letter to continue to your wish.'}</div>}

          {letterSeen ? <footer className="birthday-footer">
            <span>PROJECT UNIVERSE</span><i>✦</i><p>{isTr ? 'En güzel hikâyeler, birlikte biriktirilen anlardan oluşur.' : 'The best stories are made of moments shared.'}</p>
          </footer> : null}
        </div>
      ) : null}

      {selectedMemory ? (
        <section className="birthday-memory-modal" role="dialog" aria-modal="true" aria-labelledby="birthday-memory-title">
          <button type="button" onClick={() => setSelectedMemory(null)} aria-label={isTr ? 'Kapat' : 'Close'}>×</button>
          {selectedMemory.photo ? <img src={selectedMemory.photo} alt={selectedMemory.photoAlt || selectedMemory.title} /> : null}
          <span>{selectedMemory.date}</span>
          <h2 id="birthday-memory-title">{selectedMemory.title}</h2>
          <p>{selectedMemory.body}</p>
        </section>
      ) : null}
      {universe.musicUrl ? <audio ref={audioRef} src={universe.musicUrl} loop preload="none" /> : null}
    </main>
  );
}
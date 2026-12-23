'use client';

import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';

interface BirthdayExperienceProps {
  universe: UniverseConfig;
}

type BirthdayStyle = CSSProperties & {
  '--birthday-accent': string;
};

const confettiPieces = Array.from({ length: 18 }, (_, index) => index);

export function BirthdayPageExperience({ universe }: BirthdayExperienceProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [opened, setOpened] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [wishMade, setWishMade] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<UniverseMemory | null>(null);
  const isTr = universe.locale === 'tr';
  const memories = [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder);
  const style = { '--birthday-accent': universe.theme.accent } as BirthdayStyle;

  const beginCelebration = async () => {
    setOpened(true);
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
          {universe.musicEnabled && universe.musicUrl ? (
            <button type="button" className="birthday-sound" onClick={toggleSound}>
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
        <div className="birthday-scroll-cue">{isTr ? 'DEVAM ET' : 'SCROLL TO EXPLORE'} <span>↓</span></div>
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
            <button type="button" className="birthday-letter-button" onClick={() => setLetterOpen((value) => !value)}>
              {letterOpen ? (isTr ? 'Mektubu kapat' : 'Fold the letter') : (isTr ? 'Mektubu oku' : 'Read the letter')} <span>{letterOpen ? '−' : '+'}</span>
            </button>
          </section>

          <section className={`birthday-wish ${wishMade ? 'is-wished' : ''}`}>
            <div className="birthday-wish-star">✧</div>
            <span className="birthday-section-kicker">{isTr ? 'KÜÇÜK BİR GELENEK' : 'A LITTLE TRADITION'}</span>
            <h2>{isTr ? 'Bir dilek tut.' : 'Make a wish.'}</h2>
            <p>{isTr ? 'Gözlerini bir an kapat. Yeni yaşında en çok istediğin şeyi düşün.' : 'Close your eyes for a moment. Think of the one thing you wish for most this year.'}</p>
            <button type="button" onClick={() => setWishMade(true)} disabled={wishMade}>
              {wishMade ? (isTr ? 'Dileğin yıldızlara emanet ✦' : 'Your wish is among the stars ✦') : (isTr ? 'Dileğimi yıldızlara gönder' : 'Send my wish to the stars')}
            </button>
            {wishMade ? <div className="birthday-wish-confirmation">{isTr ? 'Umarım bu yıl, dilediğinden bile güzel geçer.' : 'May this year be even more beautiful than you wished for.'}</div> : null}
          </section>

          <footer className="birthday-footer">
            <span>PROJECT UNIVERSE</span><i>✦</i><p>{isTr ? 'En güzel hikâyeler, birlikte biriktirilen anlardan oluşur.' : 'The best stories are made of moments shared.'}</p>
          </footer>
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
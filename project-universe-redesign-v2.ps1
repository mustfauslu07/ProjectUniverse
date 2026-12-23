$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\redesign-v2-$stamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

function Get-ProjectPath([string]$relativePath) {
  return Join-Path $projectRoot ($relativePath -replace '/', '\')
}

function Read-ProjectFile([string]$relativePath) {
  $path = Get-ProjectPath $relativePath
  if (-not (Test-Path -LiteralPath $path)) { throw "Dosya bulunamadi: $relativePath" }
  return [System.IO.File]::ReadAllText($path)
}

function Write-ProjectFile([string]$relativePath, [string]$content) {
  $path = Get-ProjectPath $relativePath
  $parent = Split-Path -Parent $path
  if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
  [System.IO.File]::WriteAllText($path, $content, $utf8NoBom)
}

function Backup-ProjectFile([string]$relativePath) {
  $source = Get-ProjectPath $relativePath
  if (-not (Test-Path -LiteralPath $source)) { throw "Yedeklenecek dosya bulunamadi: $relativePath" }
  $destination = Join-Path $backupRoot ($relativePath -replace '/', '__')
  Copy-Item -LiteralPath $source -Destination $destination -Force
}

function Assert-CleanTrackedFile([string]$relativePath) {
  & git diff --quiet HEAD -- $relativePath
  if ($LASTEXITCODE -ne 0) {
    throw "$relativePath dosyasinda kaydedilmemis degisiklik var. Bu dosyayi ezmemek icin islem durduruldu."
  }
}

function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  # Match either CRLF or LF while preserving the file's original newline style.
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalizedContent = $content.Replace("`r`n", "`n")
  $normalizedOld = $oldText.Replace("`r`n", "`n")
  $normalizedNew = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalizedContent, [regex]::Escape($normalizedOld))).Count
  if ($count -ne $expectedCount) {
    throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Dosya yapisi farkli, guvenlik icin durduruldu."
  }
  $result = $normalizedContent.Replace($normalizedOld, $normalizedNew)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

# Preflight: never overwrite a locally edited source file or a pre-existing new route.
$trackedTargets = @(
  'src/app/page.tsx',
  'src/types/universe.ts',
  'src/types/database.ts',
  'src/lib/universe/demo-data.ts',
  'src/components/studio/universe-studio.tsx',
  'src/components/studio/universe-preview.tsx',
  'src/components/universe/universe-experience.tsx'
)
foreach ($file in $trackedTargets) { Assert-CleanTrackedFile $file }
foreach ($file in @(
  'src/components/universe/birthday-page.tsx',
  'src/app/birthday/page.tsx',
  'supabase/migrations/0013_birthday_page_experience.sql'
)) {
  if (Test-Path -LiteralPath (Get-ProjectPath $file)) {
    throw "$file zaten var. Var olan dosyayi ezmemek icin islem durduruldu."
  }
}
$cssPath = Get-ProjectPath 'src/app/globals.css'
if (-not (Test-Path -LiteralPath $cssPath)) { throw 'src/app/globals.css bulunamadi.' }
$cssCurrent = [System.IO.File]::ReadAllText($cssPath)
if ($cssCurrent.Contains('PROJECT UNIVERSE — REDESIGN V2')) {
  throw 'Redesign V2 zaten uygulanmis gorunuyor. Tekrar uygulanmadi.'
}

# Backups are created before the first edit.
$backupTargets = $trackedTargets + @('src/app/globals.css')
foreach ($file in $backupTargets) { Backup-ProjectFile $file }

# 1) New dedicated birthday-page experience, rendered by the existing universe pipeline.
$birthdayComponent = @'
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
            <p>{isTr
              ? 'Bu sayfa, güzel anların kaybolup gitmemesi için hazırlandı. Her fotoğraf küçük bir zaman kapsülü; her cümle, yeniden hatırlamak isteyeceğin bir his.'
              : 'This page was made so the good moments never get lost. Every photograph is a little time capsule; every sentence is a feeling worth keeping.'}</p>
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
                <p>{isTr
                  ? 'Yeni yaşın sana içinden geçen güzellikleri, kendinle gurur duyacağın anları ve hiç beklemediğin kadar güzel sürprizleri getirsin. Her yeni gün, kendine biraz daha yaklaşabildiğin; bolca güldüğün, sevildiğini hissettiğin ve hayallerine bir adım daha attığın bir gün olsun.'
                  : 'May this new year bring you the things your heart has been hoping for, moments that make you proud, and surprises more beautiful than you expected. May your days be full of laughter, love, and little steps toward the life you dream of.'}</p>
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
'@

# 2) Refined storefront homepage: distinct product storytelling instead of repeated cards.
$homePage = @'
import Link from 'next/link';

const demos = [
  {
    number: '01',
    title: 'Cosmic Timeline',
    subtitle: 'İki yolun aynı evrende buluşması.',
    description: 'Derinlikli 3D uzay, hareket eden kuyruklu yıldızlar ve anılarınızın ışıklı durakları.',
    href: '/u/demo-turkce',
    kind: 'cosmic',
    label: 'KEŞFEDİLEBİLİR EVREN',
    action: 'Evreni keşfet',
  },
  {
    number: '02',
    title: 'Cinematic Story',
    subtitle: 'Birlikte yazılan bir film gibi.',
    description: 'Tam ekran fotoğraflar, bölüm bölüm açılan bir hikâye ve sinematik geçişler.',
    href: '/u/demo-cinematic',
    kind: 'cinematic',
    label: 'SİNEMATİK HİKÂYE',
    action: 'Hikâyeyi izle',
  },
  {
    number: '03',
    title: 'Memory Journal',
    subtitle: 'Dokunabileceğin bir anı defteri.',
    description: 'Polaroid kareler, kâğıt dokuları ve sayfa sayfa keşfedilen ortak anılar.',
    href: '/u/demo-journal',
    kind: 'journal',
    label: 'NOSTALJİK DEFTER',
    action: 'Defteri karıştır',
  },
];

export default function HomePage() {
  return (
    <main className="home-v2">
      <div className="home-v2-stars" aria-hidden="true" />
      <header className="home-nav-v2">
        <Link href="/" className="home-brand">PROJECT <span>UNIVERSE</span></Link>
        <nav aria-label="Ana menü">
          <a href="#experiences">Deneyimler</a>
          <Link href="/birthday">Doğum günü</Link>
          <a href="#how-it-works">Nasıl çalışır?</a>
          <Link href="/auth">Hesabım</Link>
        </nav>
        <Link href="/studio" className="home-nav-cta">Kendi hediyeni tasarla <span>↗</span></Link>
      </header>

      <section className="home-hero-v2">
        <div className="home-hero-copy-v2">
          <div className="home-kicker"><i /> KİŞİYE ÖZEL DİJİTAL HEDİYELER</div>
          <h1>Anılarınız<br />bir <em>deneyime</em><br />dönüşsün.</h1>
          <p>Birlikte yaşadığınız anları sıradan bir albümde bırakmayın. Fotoğraflarınızı, tarihlerinizi ve size özel kelimeleri; keşfedilen, izlenen ve hatırlanan bir dijital hediyeye dönüştürün.</p>
          <div className="home-hero-actions">
            <Link href="/studio" className="home-primary-cta">Hikâyeni oluşturmaya başla <span>↗</span></Link>
            <Link href="#experiences" className="home-secondary-cta">Deneyimleri incele <span>↓</span></Link>
          </div>
          <div className="home-hero-note"><span>✦</span> Fotoğraflarınız ve hikâyeniz, tamamen size özel.</div>
        </div>

        <div className="home-hero-art" aria-label="Project Universe deneyimlerinden örnek görsel kompozisyon">
          <div className="home-art-orbit home-art-orbit-one" />
          <div className="home-art-orbit home-art-orbit-two" />
          <div className="home-art-core"><span>✦</span><b>OUR</b><small>UNIVERSE</small></div>
          <div className="home-photo-frame home-photo-frame-back">
            <div className="home-photo-image home-photo-image-one" />
            <span>30 ARALIK</span>
          </div>
          <div className="home-photo-frame home-photo-frame-front">
            <div className="home-photo-image home-photo-image-two" />
            <span>birlikte, hep.</span>
          </div>
          <div className="home-art-caption"><i /> HER HİKÂYE BAŞKA BİR EVREN</div>
          <div className="home-art-floating-star home-star-a">✧</div>
          <div className="home-art-floating-star home-star-b">✦</div>
        </div>
      </section>

      <section className="home-statement">
        <span>SADECE BİR LİNK DEĞİL.</span>
        <p>Birlikte yaşadıklarınızın <em>özenle hazırlanmış</em> küçük bir dünyası.</p>
        <div className="home-statement-line" />
      </section>

      <section className="home-experiences-v2" id="experiences">
        <div className="home-section-heading">
          <div><span className="home-kicker"><i /> ÜÇ FARKLI ANLATIM</span><h2>Hikâyen hangi<br /><em>formda yaşasın?</em></h2></div>
          <p>Her tasarım aynı fotoğrafları farklı bir şekilde anlatır. Sana en yakın hissi seç; detayları kendi hikâyenle doldur.</p>
        </div>

        <div className="home-experience-list">
          {demos.map((demo) => (
            <article className={`home-experience-row home-experience-${demo.kind}`} key={demo.kind}>
              <Link href={demo.href} className="home-experience-art" aria-label={`${demo.title} demosunu aç`}>
                <span className="home-experience-art-label">{demo.label}</span>
                {demo.kind === 'cosmic' ? (
                  <div className="home-cosmic-scene" aria-hidden="true">
                    <i className="home-cosmic-orbit home-cosmic-orbit-a" /><i className="home-cosmic-orbit home-cosmic-orbit-b" />
                    <b className="home-cosmic-star home-cosmic-star-a" /><b className="home-cosmic-star home-cosmic-star-b" />
                    <span className="home-cosmic-date">30 DEC</span>
                  </div>
                ) : null}
                {demo.kind === 'cinematic' ? (
                  <div className="home-cinema-scene" aria-hidden="true">
                    <i className="home-cinema-frame home-cinema-frame-a" /><i className="home-cinema-frame home-cinema-frame-b" />
                    <span>our story<br /><em>in moments</em></span>
                  </div>
                ) : null}
                {demo.kind === 'journal' ? (
                  <div className="home-journal-scene" aria-hidden="true">
                    <i className="home-journal-paper home-journal-paper-a" /><i className="home-journal-paper home-journal-paper-b" />
                    <span>little<br /><em>memories</em><small>VOL. 01</small></span>
                  </div>
                ) : null}
                <span className="home-art-link">ÖRNEĞİ GÖR ↗</span>
              </Link>
              <div className="home-experience-info">
                <span className="home-experience-number">{demo.number} / 03</span>
                <h3>{demo.title}</h3>
                <strong>{demo.subtitle}</strong>
                <p>{demo.description}</p>
                <Link href={demo.href}>{demo.action} <span>↗</span></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-birthday-feature">
        <div className="home-birthday-art" aria-hidden="true">
          <div className="home-birthday-glow" />
          <div className="home-birthday-cake"><i /><b /><span>✦</span></div>
          <div className="home-birthday-floating">♡</div>
        </div>
        <div className="home-birthday-copy">
          <span className="home-kicker"><i /> ÖZEL GÜNÜNÜ UNUTULMAZ KIL</span>
          <h2>Bir doğum günü.<br /><em>Bir ömür hatırlanacak</em><br />bir sürpriz.</h2>
          <p>İçten bir mektup, birlikte çekilmiş fotoğraflar, küçük sürprizler ve yalnızca ona ait bir sayfa. Doğum gününü tek bir bağlantının içine sığan özel bir deneyime dönüştür.</p>
          <Link href="/birthday" className="home-primary-cta">Doğum günü örneğini gör <span>↗</span></Link>
        </div>
      </section>

      <section className="home-how" id="how-it-works">
        <div className="home-section-heading home-how-heading">
          <div><span className="home-kicker"><i /> KARMAŞIK DEĞİL, KİŞİSEL</span><h2>Üç adımda<br /><em>sana ait bir hediye.</em></h2></div>
          <p>Teknik ayrıntılarla uğraşmadan, hikâyenin en güzel tarafına odaklan.</p>
        </div>
        <div className="home-how-grid">
          <article><span>01</span><i>✧</i><h3>Bir anlatım seç</h3><p>Uzay, sinematik hikâye, anı defteri veya doğum günü sayfası.</p></article>
          <article><span>02</span><i>✦</i><h3>Anılarını ekle</h3><p>Fotoğraflarını, tarihlerini ve yalnızca size anlamlı gelen cümleleri yerleştir.</p></article>
          <article><span>03</span><i>↗</i><h3>Hediyeni paylaş</h3><p>Önizle, son dokunuşları yap ve özel bağlantını sevdiklerine gönder.</p></article>
        </div>
      </section>

      <section className="home-final-cta">
        <span className="home-kicker"><i /> HİKÂYENİZ BURADA BAŞLAYABİLİR</span>
        <h2>Güzel anılar<br /><em>özenle anlatılmayı hak eder.</em></h2>
        <Link href="/studio" className="home-primary-cta">Kendi evrenini oluştur <span>↗</span></Link>
      </section>

      <footer className="home-footer-v2">
        <Link href="/" className="home-brand">PROJECT <span>UNIVERSE</span></Link>
        <p>Her hikâye, kendine ait bir evreni hak eder.</p>
        <div><Link href="/birthday">Doğum günü</Link><Link href="/auth">Hesabım</Link><Link href="/studio">Studio</Link></div>
      </footer>
    </main>
  );
}
'@

# 3) Design-system layer: a more considered landing page, studio and birthday experience.
$designCss = @'

/* PROJECT UNIVERSE — REDESIGN V2 */
/* A more editorial product identity: night-sky storefront, tactile keepsakes, clear studio hierarchy. */
:root {
  --pu-ink: #f2ecdf;
  --pu-muted: #aaa19a;
  --pu-gold: #dfc18b;
  --pu-gold-dim: rgba(223,193,139,.2);
  --pu-panel: rgba(17,17,23,.72);
}
html { scroll-behavior: smooth; }
::selection { background: rgba(223,193,139,.28); color: #fff8ec; }

/* Storefront */
.home-v2 {
  --home-gold: #dfc18b;
  --home-paper: #f0e7d8;
  min-height: 100vh;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  color: var(--home-paper);
  background:
    radial-gradient(ellipse at 73% 14%, rgba(94,76,107,.18), transparent 32%),
    radial-gradient(ellipse at 16% 58%, rgba(120,83,63,.09), transparent 34%),
    linear-gradient(180deg, #080910 0%, #090a11 48%, #07080d 100%);
}
.home-v2-stars {
  position: absolute;
  z-index: -1;
  inset: 0;
  pointer-events: none;
  opacity: .52;
  background-image:
    radial-gradient(1px 1px at 12% 13%, rgba(255,245,222,.9) 45%, transparent 100%),
    radial-gradient(1px 1px at 82% 18%, rgba(255,245,222,.7) 45%, transparent 100%),
    radial-gradient(1.5px 1.5px at 61% 42%, rgba(223,193,139,.8) 45%, transparent 100%),
    radial-gradient(1px 1px at 26% 69%, rgba(255,245,222,.55) 45%, transparent 100%);
  background-size: 390px 360px, 510px 440px, 640px 530px, 480px 410px;
}
.home-nav-v2 {
  width: min(1320px, calc(100% - 64px));
  min-height: 86px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  border-bottom: 1px solid rgba(241,229,208,.1);
}
.home-brand {
  font: 500 21px 'Cormorant Garamond', serif;
  letter-spacing: .13em;
  white-space: nowrap;
}
.home-brand span { color: var(--home-gold); }
.home-nav-v2 nav { display: flex; align-items: center; gap: 30px; color: rgba(236,228,215,.68); font-size: 11px; }
.home-nav-v2 nav a { transition: color .25s ease; }
.home-nav-v2 nav a:hover { color: var(--home-gold); }
.home-nav-cta {
  border: 1px solid rgba(223,193,139,.42);
  padding: 12px 15px;
  color: #ead9b8;
  font-size: 10px;
  letter-spacing: .035em;
  transition: background .3s ease, transform .3s ease, border-color .3s ease;
}
.home-nav-cta span { margin-left: 12px; }
.home-nav-cta:hover { background: rgba(223,193,139,.1); border-color: var(--home-gold); transform: translateY(-2px); }
.home-hero-v2 {
  width: min(1200px, calc(100% - 64px));
  min-height: min(760px, calc(100svh - 86px));
  margin: 0 auto;
  padding: 72px 0 88px;
  display: grid;
  grid-template-columns: minmax(0, .94fr) minmax(440px, 1.06fr);
  align-items: center;
  gap: clamp(30px, 6vw, 95px);
}
.home-hero-copy-v2 { position: relative; z-index: 2; padding: 16px 0; animation: pu-home-copy .9s cubic-bezier(.2,.8,.2,1) both; }
.home-kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #cdb78d;
  font-size: 8px;
  letter-spacing: .24em;
  line-height: 1.6;
}
.home-kicker i { width: 22px; height: 1px; display: inline-block; background: var(--home-gold); box-shadow: 0 0 12px rgba(223,193,139,.5); }
.home-hero-copy-v2 h1 {
  margin: 26px 0 23px;
  font: 400 clamp(64px, 7.5vw, 104px)/.88 'Cormorant Garamond', serif;
  letter-spacing: -.035em;
  text-wrap: balance;
}
.home-hero-copy-v2 h1 em { color: var(--home-gold); font-weight: 400; font-style: italic; }
.home-hero-copy-v2>p { max-width: 510px; color: rgba(229,220,207,.69); font-size: 13px; line-height: 2; font-weight: 300; }
.home-hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 17px; margin-top: 32px; }
.home-primary-cta {
  display: inline-flex;
  align-items: center;
  gap: 24px;
  min-height: 48px;
  padding: 0 18px;
  border: 1px solid rgba(223,193,139,.6);
  background: linear-gradient(120deg, rgba(223,193,139,.15), rgba(223,193,139,.045));
  color: #f0dfbd;
  font-size: 10px;
  letter-spacing: .045em;
  box-shadow: 0 10px 35px rgba(0,0,0,.18), inset 0 1px rgba(255,255,255,.045);
  transition: transform .3s ease, box-shadow .3s ease, background .3s ease;
}
.home-primary-cta:hover { transform: translateY(-3px); background: rgba(223,193,139,.18); box-shadow: 0 18px 40px rgba(0,0,0,.26), 0 0 24px rgba(223,193,139,.1); }
.home-primary-cta span { font-size: 14px; }
.home-secondary-cta { color: rgba(233,225,213,.62); font-size: 10px; transition: color .25s ease; }
.home-secondary-cta span { margin-left: 7px; color: var(--home-gold); }
.home-secondary-cta:hover { color: var(--home-paper); }
.home-hero-note { margin-top: 38px; display: flex; gap: 10px; align-items: center; color: rgba(223,213,199,.48); font-size: 9px; letter-spacing: .035em; }
.home-hero-note span { color: var(--home-gold); font-size: 13px; }
.home-hero-art { position: relative; min-height: 570px; display: grid; place-items: center; perspective: 1000px; isolation: isolate; }
.home-art-orbit { position: absolute; left: 50%; top: 49%; border: 1px solid rgba(223,193,139,.14); border-radius: 50%; transform: translate(-50%,-50%) rotate(-18deg); }
.home-art-orbit-one { width: min(520px, 92%); aspect-ratio: 1; animation: pu-orbit-rotate 48s linear infinite; }
.home-art-orbit-two { width: min(420px, 76%); aspect-ratio: 1; border-color: rgba(193,169,202,.16); transform: translate(-50%,-50%) rotate(38deg) scaleY(.56); }
.home-art-orbit-one:before,.home-art-orbit-two:before { content: ''; position: absolute; left: 12%; top: 17%; width: 6px; height: 6px; border-radius: 50%; background: #f6e5c2; box-shadow: 0 0 16px 5px rgba(223,193,139,.44); }
.home-art-core { position: absolute; left: 50%; top: 48%; z-index: 1; width: 138px; height: 138px; border: 1px solid rgba(223,193,139,.32); border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; background: radial-gradient(circle, rgba(139,105,139,.22), rgba(6,7,13,.88) 72%); box-shadow: 0 0 65px rgba(138,110,151,.15), inset 0 0 30px rgba(223,193,139,.07); transform: translate(-50%,-50%); }
.home-art-core span { color: var(--home-gold); font-size: 20px; margin-bottom: 4px; }
.home-art-core b { font: 500 14px 'Cormorant Garamond',serif; letter-spacing: .28em; }
.home-art-core small { margin-top: 4px; color: rgba(231,218,195,.54); font-size: 7px; letter-spacing: .32em; }
.home-photo-frame { position: absolute; z-index: 2; width: 184px; padding: 9px 9px 14px; background: linear-gradient(145deg,#f2e8d8,#d8c8b3); color: #67513f; box-shadow: 0 26px 55px rgba(0,0,0,.42); }
.home-photo-frame span { display: block; padding-top: 9px; font: italic 13px 'Cormorant Garamond',serif; text-align: center; }
.home-photo-frame-back { top: 14%; right: 9%; transform: rotate(9deg); animation: pu-frame-float 8s ease-in-out infinite; }
.home-photo-frame-front { bottom: 12%; left: 5%; transform: rotate(-8deg); animation: pu-frame-float 9s ease-in-out -2s infinite reverse; }
.home-photo-image { height: 205px; background: #17171d center/cover; filter: saturate(.82); }
.home-photo-image-one { background-image: linear-gradient(0deg,rgba(7,7,12,.12),rgba(7,7,12,.12)),url('/memories/demo-memory.svg'); }
.home-photo-image-two { background-image: linear-gradient(0deg,rgba(7,7,12,.1),rgba(7,7,12,.1)),url('/memories/demo-start.svg'); }
.home-art-caption { position: absolute; bottom: 4%; right: 5%; display: flex; gap: 9px; align-items: center; color: rgba(232,219,198,.48); font-size: 7px; letter-spacing: .22em; }
.home-art-caption i { width: 24px; height: 1px; background: var(--home-gold); }
.home-art-floating-star { position: absolute; color: var(--home-gold); text-shadow: 0 0 18px rgba(223,193,139,.5); }
.home-star-a { top: 17%; left: 16%; font-size: 24px; animation: pu-twinkle 3.8s ease-in-out infinite; }
.home-star-b { bottom: 20%; right: 12%; font-size: 15px; animation: pu-twinkle 4.7s ease-in-out -1s infinite; }
.home-statement { width: min(900px,calc(100% - 48px)); margin: 0 auto; padding: 68px 0 82px; text-align: center; border-top: 1px solid rgba(237,226,207,.1); }
.home-statement>span { color: #b49a71; font-size: 8px; letter-spacing: .26em; }
.home-statement p { max-width: 780px; margin: 18px auto 0; color: #e8dfd2; font: 400 clamp(29px,4vw,45px)/1.2 'Cormorant Garamond',serif; }
.home-statement p em { color: var(--home-gold); font-weight: 400; }
.home-statement-line { width: 1px; height: 42px; margin: 32px auto 0; background: linear-gradient(var(--home-gold),transparent); }
.home-experiences-v2,.home-how { width: min(1160px,calc(100% - 64px)); margin: 0 auto; padding: 80px 0 100px; }
.home-section-heading { display: flex; justify-content: space-between; align-items: end; gap: 40px; margin-bottom: 42px; }
.home-section-heading h2,.home-birthday-copy h2,.home-final-cta h2 { margin: 17px 0 0; font: 400 clamp(44px,6vw,72px)/.94 'Cormorant Garamond',serif; letter-spacing: -.02em; }
.home-section-heading h2 em,.home-birthday-copy h2 em,.home-final-cta h2 em { color: var(--home-gold); font-weight: 400; font-style: italic; }
.home-section-heading>p { max-width: 350px; margin: 0 0 5px; color: rgba(229,220,207,.59); font-size: 11px; line-height: 1.9; }
.home-experience-list { display: grid; gap: 18px; }
.home-experience-row { display: grid; grid-template-columns: minmax(300px,.92fr) minmax(0,1.08fr); min-height: 300px; border: 1px solid rgba(231,201,140,.14); background: linear-gradient(110deg,rgba(255,255,255,.034),rgba(255,255,255,.012)); transition: border-color .35s ease, transform .35s ease, background .35s ease; }
.home-experience-row:hover { transform: translateY(-3px); border-color: rgba(231,201,140,.34); background: linear-gradient(110deg,rgba(255,255,255,.05),rgba(255,255,255,.018)); }
.home-experience-art { position: relative; display: block; min-height: 300px; overflow: hidden; isolation: isolate; }
.home-experience-art:after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(90deg,transparent 55%,rgba(7,8,13,.32)); }
.home-experience-art-label { position: absolute; z-index: 5; top: 20px; left: 22px; color: rgba(240,226,204,.58); font-size: 7px; letter-spacing: .23em; }
.home-art-link { position: absolute; z-index: 5; right: 20px; bottom: 18px; color: #edd8b5; font-size: 8px; letter-spacing: .16em; opacity: .8; transition: opacity .25s,transform .25s; }
.home-experience-art:hover .home-art-link { opacity: 1; transform: translateX(3px); }
.home-experience-info { align-self: center; padding: 36px clamp(28px,5vw,68px); }
.home-experience-number { color: #aa916b; font-size: 8px; letter-spacing: .24em; }
.home-experience-info h3 { margin: 12px 0 4px; font: 400 clamp(32px,4vw,46px) 'Cormorant Garamond',serif; }
.home-experience-info strong { color: #e4d6c1; font: 400 15px 'Cormorant Garamond',serif; }
.home-experience-info p { max-width: 440px; color: rgba(224,215,204,.57); font-size: 11px; line-height: 1.85; }
.home-experience-info>a { display: inline-flex; align-items: center; gap: 18px; margin-top: 12px; color: var(--home-gold); font-size: 9px; letter-spacing: .1em; }
.home-experience-info>a span { font-size: 15px; transition: transform .25s; }
.home-experience-info>a:hover span { transform: translate(3px,-2px); }
.home-experience-cosmic .home-experience-art { background: radial-gradient(ellipse at 50% 55%,rgba(104,86,132,.32),transparent 47%),#06070d; }
.home-cosmic-scene { position: absolute; inset: 0; display: grid; place-items: center; }
.home-cosmic-orbit { position: absolute; width: 250px; height: 150px; border: 1px solid rgba(224,196,151,.24); border-radius: 50%; transform: rotate(-28deg); }
.home-cosmic-orbit-b { transform: rotate(35deg) scaleX(1.35); border-color: rgba(190,165,208,.2); }
.home-cosmic-star { position: absolute; width: 10px; height: 10px; border-radius: 50%; background: #fff1d4; box-shadow: 0 0 22px 8px rgba(223,193,139,.5); }
.home-cosmic-star-a { left: 29%; top: 34%; }
.home-cosmic-star-b { right: 29%; bottom: 31%; width: 7px; height: 7px; }
.home-cosmic-date { position: relative; margin-top: 120px; color: #e2c899; font: 400 15px 'Cormorant Garamond',serif; letter-spacing: .3em; }
.home-experience-cinematic .home-experience-art { background: radial-gradient(ellipse at 60% 40%,rgba(133,91,82,.26),transparent 55%),linear-gradient(135deg,#1a151a,#07080d); }
.home-cinema-scene { position: absolute; inset: 0; }
.home-cinema-frame { position: absolute; width: 30%; height: 62%; top: 18%; border: 7px solid rgba(238,224,205,.92); background: linear-gradient(135deg,rgba(190,146,115,.4),rgba(17,15,20,.2)),url('/memories/demo-memory.svg') center/cover; box-shadow: 0 18px 35px rgba(0,0,0,.44); }
.home-cinema-frame-a { left: 30%; transform: rotate(-12deg); opacity: .65; }
.home-cinema-frame-b { left: 45%; top: 15%; transform: rotate(8deg); }
.home-cinema-scene>span { position: absolute; left: 18%; bottom: 13%; color: #fff0dc; font: 400 31px/.85 'Cormorant Garamond',serif; text-shadow: 0 5px 22px #000; }
.home-cinema-scene>span em { color: #d9b997; }
.home-experience-journal .home-experience-art { background: radial-gradient(ellipse at 50% 55%,#594234,#1b1512 75%); }
.home-journal-scene { position: absolute; inset: 0; display: grid; place-items: center; }
.home-journal-paper { position: absolute; width: 36%; height: 65%; background: #e7d8c3; box-shadow: 0 22px 45px rgba(0,0,0,.4); }
.home-journal-paper-a { transform: translate(-16px,4px) rotate(-12deg); background: #b99a79; }
.home-journal-paper-b { transform: translate(11px,-2px) rotate(7deg); }
.home-journal-scene>span { position: relative; z-index: 2; color: #69503c; text-align: center; font: 400 25px/.85 'Cormorant Garamond',serif; transform: rotate(7deg); }
.home-journal-scene>span em { color: #987454; }
.home-journal-scene>span small { display: block; margin-top: 14px; font: 7px 'DM Sans',sans-serif; letter-spacing: .24em; }
.home-birthday-feature { width: min(1160px,calc(100% - 64px)); margin: 20px auto 100px; padding: clamp(35px,6vw,75px); display: grid; grid-template-columns: minmax(280px,.85fr) minmax(0,1.15fr); gap: clamp(40px,7vw,100px); align-items: center; border: 1px solid rgba(231,201,140,.2); background: radial-gradient(ellipse at 20% 50%,rgba(115,80,110,.18),transparent 48%),linear-gradient(120deg,rgba(255,255,255,.045),rgba(255,255,255,.012)); }
.home-birthday-art { min-height: 320px; position: relative; display: grid; place-items: center; overflow: hidden; }
.home-birthday-glow { position: absolute; width: 260px; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle,rgba(219,179,135,.22),rgba(128,92,117,.12) 42%,transparent 70%); filter: blur(5px); }
.home-birthday-cake { position: relative; z-index: 1; width: 155px; height: 120px; margin-top: 65px; border-radius: 10px 10px 18px 18px; background: linear-gradient(90deg,#9e7869,#e4c5a6 26%,#f0dfc9 52%,#a47e6c); box-shadow: 0 30px 48px rgba(0,0,0,.36),inset 0 6px 0 rgba(255,255,255,.4); }
.home-birthday-cake:before { content: ''; position: absolute; left: -7px; right: -7px; top: -14px; height: 30px; border-radius: 50%; background: #f2dfc7; box-shadow: inset 0 -5px 0 rgba(157,110,83,.18); }
.home-birthday-cake:after { content: ''; position: absolute; left: 50%; top: -58px; width: 7px; height: 44px; transform: translateX(-50%); border-radius: 4px; background: repeating-linear-gradient(0deg,#c78d6c 0 5px,#f2d9bd 5px 10px); box-shadow: 0 0 19px rgba(241,193,119,.24); }
.home-birthday-cake i { position: absolute; left: calc(50% - 4px); top: -76px; width: 8px; height: 15px; background: #ffe3a7; border-radius: 80% 15% 80% 15%; transform: rotate(45deg); filter: drop-shadow(0 0 12px #e8bc76); }
.home-birthday-cake b { position: absolute; left: 0; right: 0; bottom: 27px; height: 1px; background: rgba(255,255,255,.42); }
.home-birthday-cake span { position: absolute; left: 50%; top: 43px; color: rgba(255,242,220,.85); transform: translateX(-50%); }
.home-birthday-floating { position: absolute; right: 17%; top: 17%; color: #e1bd91; font: 40px 'Cormorant Garamond',serif; transform: rotate(16deg); animation: pu-twinkle 4s infinite; }
.home-birthday-copy h2 { margin-bottom: 20px; }
.home-birthday-copy>p { max-width: 480px; color: rgba(229,220,207,.64); font-size: 12px; line-height: 1.95; margin: 0 0 24px; }
.home-how { padding-top: 20px; padding-bottom: 120px; }
.home-how-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); border-top: 1px solid rgba(231,201,140,.17); border-bottom: 1px solid rgba(231,201,140,.17); }
.home-how-grid article { position: relative; padding: 30px 30px 36px 0; min-height: 190px; }
.home-how-grid article+article { padding-left: 30px; border-left: 1px solid rgba(231,201,140,.13); }
.home-how-grid article>span { color: #a88d67; font-size: 8px; letter-spacing: .2em; }
.home-how-grid article>i { display: block; margin-top: 17px; color: var(--home-gold); font-style: normal; font-size: 19px; }
.home-how-grid h3 { margin: 12px 0 7px; font: 400 25px 'Cormorant Garamond',serif; }
.home-how-grid p { max-width: 275px; margin: 0; color: rgba(229,220,207,.55); font-size: 10px; line-height: 1.8; }
.home-final-cta { padding: 100px 24px 120px; text-align: center; background: radial-gradient(ellipse at 50% 40%,rgba(100,78,109,.14),transparent 50%); border-top: 1px solid rgba(231,201,140,.11); }
.home-final-cta h2 { margin: 20px auto 28px; }
.home-footer-v2 { width: min(1260px,calc(100% - 64px)); margin: 0 auto; min-height: 90px; display: flex; align-items: center; justify-content: space-between; gap: 24px; border-top: 1px solid rgba(255,255,255,.08); color: rgba(224,214,201,.45); }
.home-footer-v2 p { font: italic 14px 'Cormorant Garamond',serif; }
.home-footer-v2>div { display: flex; gap: 20px; font-size: 9px; }
.home-footer-v2 a:hover { color: var(--home-gold); }

/* Studio: clearer sections, more confident controls and a calmer editor canvas. */
.studio-shell {
  background:
    radial-gradient(ellipse at 4% 4%,rgba(123,96,130,.18),transparent 31%),
    radial-gradient(ellipse at 96% 36%,rgba(123,88,58,.08),transparent 32%),
    #08090e;
}
.studio-topbar {
  position: sticky; top: 0; z-index: 15;
  height: 76px; backdrop-filter: blur(18px);
  background: rgba(7,8,13,.78);
  border-bottom-color: rgba(231,201,140,.13);
}
.studio-brand { font-size: 23px; }
.studio-layout { max-width: 1500px; grid-template-columns: 260px minmax(0,1fr); gap: clamp(35px,5vw,82px); }
.studio-sidebar { top: 100px; }
.studio-sidebar-kicker { letter-spacing: .28em; }
.studio-sidebar h1 { font-size: clamp(52px,5.3vw,70px); line-height: .88; }
.studio-sidebar>p { font-size: 11px; line-height: 2; }
.studio-step-nav { gap: 12px; margin-top: 42px; }
.studio-step-nav a { padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,.055); transition: color .2s, padding .2s; }
.studio-step-nav a:hover { padding-left: 5px; }
.studio-local-note { border-radius: 3px; line-height: 1.9; }
.studio-editor { max-width: 940px; }
.studio-heading-row { align-items: center; padding: 12px 0 27px; }
.studio-heading-row h2 { font-size: clamp(38px,4.4vw,51px); }
.studio-status { border-radius: 99px; padding: 8px 13px; background: rgba(231,201,140,.045); }
.studio-section {
  margin-top: 20px; padding: 28px;
  border: 1px solid rgba(231,201,140,.12);
  background: linear-gradient(145deg,rgba(255,255,255,.026),rgba(255,255,255,.009));
  border-radius: 4px;
  box-shadow: 0 18px 55px rgba(0,0,0,.1);
}
.studio-section-heading { margin-bottom: 25px; }
.studio-section-heading>span { display: grid; place-items: center; min-width: 28px; height: 28px; padding: 0; border: 1px solid rgba(231,201,140,.26); border-radius: 50%; }
.studio-section-heading h3 { font-size: 30px; }
.studio-section-heading p { font-size: 10px; }
.studio-experience-options { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.studio-experience-option {
  grid-template-columns: 96px minmax(0,1fr) 20px;
  min-height: 108px; border-radius: 3px; padding: 12px;
  background: rgba(4,5,9,.35);
}
.studio-experience-option.is-selected { box-shadow: inset 0 0 0 1px rgba(231,201,140,.11),0 9px 24px rgba(0,0,0,.16); }
.studio-option-art { height: 82px; }
.studio-option-copy strong { font-size: 19px; }
.studio-option-copy small { font-size: 9px; }
.studio-form-grid { gap: 20px; }
.studio-field { gap: 9px; }
.studio-field>span:first-child { color: #d4c7b5; font-size: 9px; }
.studio-field input,.studio-field select,.studio-field textarea {
  min-height: 43px; border-radius: 2px; background: rgba(5,6,11,.72);
  border-color: rgba(255,255,255,.12); transition: border-color .2s,box-shadow .2s,background .2s;
}
.studio-field input:focus,.studio-field select:focus,.studio-field textarea:focus {
  background: #0b0c13; border-color: rgba(231,201,140,.64);
  box-shadow: 0 0 0 3px rgba(231,201,140,.075);
}
.studio-memory-card { border-radius: 3px; background: rgba(4,5,9,.42); border-color: rgba(231,201,140,.12); }
.studio-memory-card-head strong { font-size: 20px; }
.studio-memory-actions button { transition: color .2s,border-color .2s,background .2s; }
.studio-memory-actions button:hover:not(:disabled) { color: #f0dfbd; border-color: rgba(231,201,140,.55); background: rgba(231,201,140,.08); }
.studio-preview-overlay { backdrop-filter: blur(16px); }
.studio-preview-toolbar { box-shadow: 0 10px 32px rgba(0,0,0,.25); }

/* Birthday page: an intimate celebration, with a reveal, memories, letter and wish interaction. */
.birthday-experience {
  --birthday-accent: #e7c98c;
  min-height: 100vh; position: relative; isolation: isolate; overflow: hidden;
  color: #f3ebde;
  background:
    radial-gradient(ellipse at 76% 28%,rgba(114,80,112,.2),transparent 33%),
    radial-gradient(ellipse at 17% 77%,rgba(132,87,59,.12),transparent 35%),
    linear-gradient(145deg,#090910,#100d14 55%,#08090e);
}
.birthday-atmosphere { position: absolute; z-index: -1; inset: 0; overflow: hidden; pointer-events: none; }
.birthday-orb { position: absolute; border-radius: 50%; filter: blur(2px); }
.birthday-orb-one { width: 440px; height: 440px; top: 7%; right: -9%; background: radial-gradient(circle,rgba(180,135,141,.14),transparent 68%); }
.birthday-orb-two { width: 400px; height: 400px; left: -12%; bottom: 0; background: radial-gradient(circle,rgba(166,129,83,.11),transparent 69%); }
.birthday-orbit { position: absolute; left: 72%; top: 31%; width: 580px; height: 240px; border: 1px solid rgba(223,193,139,.12); border-radius: 50%; }
.birthday-orbit-one { transform: translate(-50%,-50%) rotate(-25deg); }
.birthday-orbit-two { transform: translate(-50%,-50%) rotate(34deg) scaleY(.75); border-color: rgba(201,169,197,.12); }
.birthday-confetti { position: absolute; inset: 0; opacity: 0; transition: opacity 1s ease; }
.birthday-experience.is-opened .birthday-confetti { opacity: .9; }
.birthday-confetti i { position: absolute; top: -8%; left: calc((var(--i, 0) * 1%)); width: 4px; height: 11px; border-radius: 2px; background: var(--birthday-accent); animation: pu-confetti-fall 8s linear infinite; }
.birthday-confetti i:nth-child(1){left:4%;animation-delay:-1s}.birthday-confetti i:nth-child(2){left:11%;animation-delay:-4s}.birthday-confetti i:nth-child(3){left:18%;animation-delay:-2s}.birthday-confetti i:nth-child(4){left:25%;animation-delay:-6s}.birthday-confetti i:nth-child(5){left:32%;animation-delay:-3s}.birthday-confetti i:nth-child(6){left:39%;animation-delay:-5s}.birthday-confetti i:nth-child(7){left:46%;animation-delay:-1.5s}.birthday-confetti i:nth-child(8){left:53%;animation-delay:-4.5s}.birthday-confetti i:nth-child(9){left:60%;animation-delay:-2.5s}.birthday-confetti i:nth-child(10){left:67%;animation-delay:-6.5s}.birthday-confetti i:nth-child(11){left:74%;animation-delay:-3.5s}.birthday-confetti i:nth-child(12){left:81%;animation-delay:-5.5s}.birthday-confetti i:nth-child(13){left:88%;animation-delay:-2s}.birthday-confetti i:nth-child(14){left:95%;animation-delay:-7s}.birthday-confetti i:nth-child(15){left:15%;animation-delay:-7.5s}.birthday-confetti i:nth-child(16){left:58%;animation-delay:-1.2s}.birthday-confetti i:nth-child(17){left:76%;animation-delay:-4.8s}.birthday-confetti i:nth-child(18){left:35%;animation-delay:-2.8s}
.birthday-confetti i:nth-child(3n){background:#d4a5a5;width:3px;height:8px}.birthday-confetti i:nth-child(4n){background:#e8dfc9;width:5px;height:5px;border-radius:50%}
.birthday-header { width:min(1280px,calc(100% - 64px)); min-height:82px; margin:auto; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(236,222,199,.11); }
.birthday-wordmark { font:500 19px 'Cormorant Garamond',serif; letter-spacing:.13em; }
.birthday-wordmark span { color:var(--birthday-accent); }
.birthday-header-right { display:flex; align-items:center; gap:22px; color:rgba(237,224,204,.48); font-size:7px; letter-spacing:.2em; }
.birthday-sound { border:1px solid rgba(223,193,139,.32); background:rgba(9,9,15,.4); color:#e8d7b8; padding:8px 12px; font-size:8px; }
.birthday-hero { width:min(1180px,calc(100% - 64px)); min-height:calc(100svh - 82px); margin:auto; padding:54px 0 80px; display:grid; grid-template-columns:minmax(0,.95fr) minmax(390px,1.05fr); align-items:center; gap:30px; position:relative; }
.birthday-hero-copy { position:relative; z-index:2; animation:pu-home-copy 1s cubic-bezier(.2,.8,.2,1) both; }
.birthday-kicker { display:flex; align-items:center; gap:10px; color:#cfb98e; font-size:8px; letter-spacing:.25em; }
.birthday-kicker i { width:24px; height:1px; background:var(--birthday-accent); box-shadow:0 0 12px rgba(223,193,139,.5); }
.birthday-date { margin-top:38px; color:rgba(235,216,184,.58); font-size:8px; letter-spacing:.28em; }
.birthday-hero h1 { margin:17px 0 21px; color:#f5eee3; font:400 clamp(68px,8vw,105px)/.87 'Cormorant Garamond',serif; letter-spacing:-.035em; text-wrap:balance; }
.birthday-hero h1 em { color:var(--birthday-accent); font-style:italic; font-weight:400; }
.birthday-hero-copy>p { max-width:500px; color:rgba(239,230,216,.67); font-size:12px; line-height:2; }
.birthday-open-button { display:inline-flex; align-items:center; gap:27px; margin-top:25px; border:1px solid rgba(223,193,139,.56); background:linear-gradient(120deg,rgba(223,193,139,.16),rgba(223,193,139,.035)); padding:15px 20px; color:#f2dfbc; font-size:9px; letter-spacing:.08em; transition:transform .3s,background .3s,box-shadow .3s; }
.birthday-open-button:hover { transform:translateY(-3px); background:rgba(223,193,139,.17); box-shadow:0 15px 35px rgba(0,0,0,.24); }
.birthday-open-button span { font-size:14px; }
.birthday-signature { margin-top:28px; color:rgba(230,217,195,.43); font:italic 15px 'Cormorant Garamond',serif; }
.birthday-hero-art { min-height:550px; position:relative; display:grid; place-items:center; perspective:1000px; }
.birthday-art-halo { position:absolute; width:min(450px,90%); aspect-ratio:1; border:1px solid rgba(223,193,139,.18); border-radius:50%; background:radial-gradient(circle,rgba(171,121,128,.17),rgba(118,88,121,.08) 48%,transparent 69%); box-shadow:inset 0 0 70px rgba(223,193,139,.035),0 0 75px rgba(145,110,138,.08); animation:pu-birthday-breathe 7s ease-in-out infinite; }
.birthday-art-halo:before,.birthday-art-halo:after { content:''; position:absolute; inset:9%; border:1px solid rgba(223,193,139,.12); border-radius:50%; transform:rotateX(66deg) rotateZ(24deg); }
.birthday-art-halo:after { inset:18%; transform:rotateX(68deg) rotateZ(-32deg); }
.birthday-art-spark { position:absolute; z-index:2; color:#edd4a6; text-shadow:0 0 20px rgba(223,193,139,.45); animation:pu-twinkle 3.6s ease-in-out infinite; }
.birthday-spark-one { top:15%; left:21%; font-size:27px; }
.birthday-spark-two { top:28%; right:13%; font-size:19px; animation-delay:-1.2s; }
.birthday-spark-three { bottom:16%; left:18%; font-size:17px; animation-delay:-2s; }
.birthday-cake { position:relative; z-index:3; width:300px; height:320px; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; padding-bottom:51px; filter:drop-shadow(0 32px 30px rgba(0,0,0,.32)); animation:pu-cake-float 6s ease-in-out infinite; }
.birthday-candles { position:absolute; top:34px; left:50%; display:flex; gap:24px; transform:translateX(-50%); }
.birthday-candles i { position:relative; width:9px; height:44px; border-radius:4px 4px 2px 2px; background:repeating-linear-gradient(135deg,#e8d6b9 0 5px,#b9877c 5px 9px); box-shadow:inset 1px 0 2px rgba(255,255,255,.35); }
.birthday-candles i:before { content:''; position:absolute; left:1px; top:-17px; width:7px; height:14px; border-radius:80% 15% 80% 15%; transform:rotate(45deg); background:#ffe7aa; box-shadow:0 0 15px 5px rgba(255,207,125,.42); animation:pu-flame 1.8s ease-in-out infinite alternate; }
.birthday-cake-top { position:absolute; bottom:216px; width:166px; height:30px; border-radius:50%; background:linear-gradient(180deg,#f7e9d6,#d4b89f); box-shadow:0 4px 0 rgba(108,68,66,.22); }
.birthday-cake-tier { position:relative; display:grid; place-items:center; color:rgba(124,81,72,.65); }
.birthday-cake-tier-top { width:164px; height:76px; margin-bottom:-4px; border-radius:8px 8px 14px 14px; background:linear-gradient(90deg,#a87972,#e7c5b0 22%,#f0dccc 54%,#b17f78); box-shadow:inset 0 5px 0 rgba(255,255,255,.35),inset 0 -7px rgba(120,73,69,.12); }
.birthday-cake-tier-top:before { content:''; position:absolute; top:-12px; left:-5px; right:-5px; height:24px; border-radius:50%; background:#f3e5d4; box-shadow:inset 0 -4px rgba(159,119,104,.15); }
.birthday-cake-tier-top span { position:relative; z-index:1; margin-top:18px; color:#c7a077; font-size:18px; }
.birthday-cake-tier-bottom { width:224px; height:85px; border-radius:9px 9px 15px 15px; background:linear-gradient(90deg,#8f6263,#d8a99b 24%,#edcfc0 55%,#a87571); box-shadow:inset 0 5px 0 rgba(255,255,255,.32),inset 0 -7px rgba(106,61,66,.14); }
.birthday-cake-tier-bottom:before { content:''; position:absolute; top:-12px; left:-6px; right:-6px; height:25px; border-radius:50%; background:#f0decb; }
.birthday-cake-tier-bottom span { position:relative; z-index:1; color:rgba(255,242,220,.85); font-size:25px; }
.birthday-cake-plate { position:absolute; bottom:34px; width:270px; height:22px; border-radius:50%; border:1px solid rgba(241,216,180,.5); background:linear-gradient(180deg,#e5d2b9,#9f7d72); box-shadow:0 9px 20px rgba(0,0,0,.25); }
.birthday-art-caption { position:absolute; bottom:3%; display:flex; align-items:center; gap:14px; color:rgba(237,224,204,.43); font-size:7px; letter-spacing:.2em; }
.birthday-art-caption b { color:var(--birthday-accent); font-size:12px; }
.birthday-scroll-cue { position:absolute; bottom:26px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:15px; color:rgba(232,220,201,.42); font-size:7px; letter-spacing:.24em; }
.birthday-scroll-cue span { color:var(--birthday-accent); font-size:14px; animation:pu-scroll 2s ease-in-out infinite; }
.birthday-story { position:relative; z-index:1; padding:72px 24px 20px; background:linear-gradient(180deg,rgba(7,8,13,.15),rgba(7,8,13,.88) 6%,rgba(7,8,13,.96)); animation:pu-story-arrive .8s ease both; }
.birthday-welcome { max-width:720px; margin:0 auto 100px; text-align:center; padding:40px 25px 46px; }
.birthday-section-kicker { color:#c5aa7e; font-size:8px; letter-spacing:.27em; }
.birthday-welcome h2,.birthday-section-heading h2,.birthday-letter h2,.birthday-wish h2 { margin:17px 0; color:#f0e6d9; font:400 clamp(39px,5vw,60px)/1 'Cormorant Garamond',serif; }
.birthday-welcome p,.birthday-letter>p,.birthday-wish>p { color:rgba(229,218,204,.61); font-size:12px; line-height:2; }
.birthday-welcome-rule { display:flex; justify-content:center; align-items:center; gap:14px; margin-top:28px; color:var(--birthday-accent); font-size:13px; }
.birthday-welcome-rule i { width:65px; height:1px; background:linear-gradient(90deg,transparent,rgba(223,193,139,.55)); }
.birthday-welcome-rule i:last-child { transform:rotate(180deg); }
.birthday-memories { width:min(1120px,100%); margin:0 auto 110px; }
.birthday-section-heading { display:flex; align-items:end; justify-content:space-between; gap:25px; margin-bottom:30px; }
.birthday-section-heading h2 { margin-bottom:0; }
.birthday-section-heading>p { max-width:290px; color:rgba(229,218,204,.48); font:italic 15px 'Cormorant Garamond',serif; }
.birthday-memory-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; align-items:start; }
.birthday-memory-card { position:relative; min-width:0; padding:13px 13px 17px; border:1px solid rgba(223,193,139,.16); background:linear-gradient(145deg,rgba(255,255,255,.055),rgba(255,255,255,.015)); color:#eee4d6; text-align:left; transition:transform .4s,border-color .4s,box-shadow .4s; }
.birthday-memory-card-2 { margin-top:42px; }
.birthday-memory-card-1 { margin-top:18px; }
.birthday-memory-card:hover { transform:translateY(-7px); border-color:rgba(223,193,139,.4); box-shadow:0 24px 55px rgba(0,0,0,.22); }
.birthday-memory-index { display:block; margin-bottom:10px; color:#c7aa7c; font-size:8px; letter-spacing:.2em; }
.birthday-memory-photo { height:245px; overflow:hidden; background:radial-gradient(circle at 50% 40%,rgba(164,123,139,.36),transparent 55%),#17141b; }
.birthday-memory-photo img { width:100%; height:100%; object-fit:cover; filter:saturate(.82); transition:transform .9s cubic-bezier(.2,.7,.2,1),filter .7s; }
.birthday-memory-card:hover .birthday-memory-photo img { transform:scale(1.055); filter:saturate(1); }
.birthday-memory-photo>span { height:100%; display:grid; place-items:center; color:var(--birthday-accent); font-size:30px; }
.birthday-memory-date { display:block; margin-top:16px; color:#c2a477; font-size:8px; letter-spacing:.2em; }
.birthday-memory-card strong { display:block; margin:8px 0; font:400 25px 'Cormorant Garamond',serif; }
.birthday-memory-card small { display:block; margin-top:15px; color:rgba(231,218,196,.44); font-size:7px; letter-spacing:.18em; }
.birthday-letter { width:min(740px,100%); margin:0 auto 100px; padding:50px clamp(24px,6vw,65px); text-align:center; border:1px solid rgba(223,193,139,.22); background:radial-gradient(ellipse at 50% 0,rgba(139,100,127,.17),transparent 54%),linear-gradient(145deg,rgba(255,255,255,.04),rgba(255,255,255,.01)); box-shadow:0 25px 70px rgba(0,0,0,.16); }
.birthday-letter-mark { display:grid; place-items:center; width:43px; height:43px; margin:0 auto 23px; border:1px solid rgba(223,193,139,.3); border-radius:50%; color:var(--birthday-accent); font-size:18px; }
.birthday-letter h2 { font-size:clamp(36px,4.5vw,50px); }
.birthday-letter>p { max-width:500px; margin:0 auto; }
.birthday-letter-inside { max-width:520px; margin:26px auto 0; padding:24px 24px 5px; border-top:1px solid rgba(223,193,139,.17); animation:pu-letter-open .6s cubic-bezier(.2,.8,.2,1) both; }
.birthday-letter-inside p { color:#e0d3c2; font:italic 18px/1.9 'Cormorant Garamond',serif; }
.birthday-letter-inside span { display:block; margin-top:18px; color:#c7aa7c; font:italic 15px 'Cormorant Garamond',serif; }
.birthday-letter-button,.birthday-wish button { margin-top:27px; padding:12px 18px; border:1px solid rgba(223,193,139,.37); background:rgba(223,193,139,.06); color:#ead8b7; font-size:9px; letter-spacing:.12em; transition:background .25s,transform .25s; }
.birthday-letter-button:hover,.birthday-wish button:hover:not(:disabled) { transform:translateY(-2px); background:rgba(223,193,139,.14); }
.birthday-letter-button span { margin-left:16px; font-size:15px; }
.birthday-wish { width:min(740px,100%); margin:0 auto 75px; text-align:center; padding:50px 25px; }
.birthday-wish-star { margin-bottom:18px; color:var(--birthday-accent); font-size:25px; animation:pu-twinkle 3s infinite; }
.birthday-wish button { min-width:210px; }
.birthday-wish button:disabled { opacity:.78; cursor:default; }
.birthday-wish-confirmation { margin-top:18px; color:#d7bd91; font:italic 17px 'Cormorant Garamond',serif; animation:pu-letter-open .6s ease both; }
.birthday-footer { width:min(1120px,100%); margin:auto; padding:32px 0 26px; border-top:1px solid rgba(231,201,140,.13); display:flex; align-items:center; justify-content:space-between; gap:20px; color:rgba(232,218,197,.42); }
.birthday-footer>span { font:500 12px 'Cormorant Garamond',serif; letter-spacing:.14em; }
.birthday-footer>i { color:var(--birthday-accent); font-style:normal; }
.birthday-footer p { font:italic 14px 'Cormorant Garamond',serif; }
.birthday-memory-modal { position:fixed; z-index:30; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:38px 22px; background:rgba(4,5,9,.96); backdrop-filter:blur(18px); animation:pu-letter-open .35s ease both; }
.birthday-memory-modal>button { position:absolute; top:18px; right:24px; border:0; background:transparent; color:#f0e6d9; font-size:36px; }
.birthday-memory-modal img { width:min(680px,88vw); max-height:52vh; object-fit:contain; margin-bottom:25px; box-shadow:0 22px 70px rgba(0,0,0,.45); }
.birthday-memory-modal>span { color:var(--birthday-accent); font-size:8px; letter-spacing:.2em; }
.birthday-memory-modal h2 { margin:12px 0; font:400 43px 'Cormorant Garamond',serif; }
.birthday-memory-modal p { max-width:560px; color:#b8afa5; font-size:12px; line-height:1.9; text-align:center; }

@keyframes pu-home-copy { from { opacity:0; transform:translateY(24px); filter:blur(4px); } to { opacity:1; transform:translateY(0); filter:blur(0); } }
@keyframes pu-orbit-rotate { to { transform:translate(-50%,-50%) rotate(342deg); } }
@keyframes pu-frame-float { 0%,100% { margin-top:0; } 50% { margin-top:-10px; } }
@keyframes pu-twinkle { 0%,100% { opacity:.5; transform:scale(.94) rotate(-5deg); } 50% { opacity:1; transform:scale(1.08) rotate(5deg); } }
@keyframes pu-birthday-breathe { 0%,100% { transform:scale(.97); opacity:.82; } 50% { transform:scale(1.025); opacity:1; } }
@keyframes pu-cake-float { 0%,100% { transform:translateY(0) rotate(-.5deg); } 50% { transform:translateY(-8px) rotate(.5deg); } }
@keyframes pu-flame { from { transform:rotate(40deg) scale(.9); } to { transform:rotate(50deg) scale(1.08); } }
@keyframes pu-confetti-fall { 0% { transform:translateY(-4vh) rotate(0); opacity:0; } 12% { opacity:.9; } 85% { opacity:.75; } 100% { transform:translateY(115vh) rotate(520deg); opacity:0; } }
@keyframes pu-scroll { 0%,100% { transform:translateY(0); opacity:.5; } 50% { transform:translateY(6px); opacity:1; } }
@keyframes pu-letter-open { from { opacity:0; transform:translateY(12px) scale(.99); } to { opacity:1; transform:translateY(0) scale(1); } }

@media (max-width: 900px) {
  .home-hero-v2 { grid-template-columns:minmax(0,1fr) minmax(340px,.9fr); gap:22px; }
  .home-hero-art { min-height:480px; }
  .home-photo-frame { width:150px; }
  .home-photo-image { height:166px; }
  .home-experience-row { grid-template-columns:minmax(260px,.9fr) minmax(0,1.1fr); }
  .home-experience-art { min-height:270px; }
  .home-birthday-feature { gap:34px; }
  .studio-layout { grid-template-columns:220px minmax(0,1fr); gap:30px; }
  .studio-experience-options { grid-template-columns:1fr; }
  .birthday-hero { grid-template-columns:minmax(0,1fr) minmax(310px,.85fr); gap:10px; }
  .birthday-cake { transform:scale(.87); }
}
@media (max-width: 680px) {
  .home-nav-v2 { width:calc(100% - 36px); min-height:70px; gap:12px; }
  .home-brand { font-size:17px; }
  .home-nav-v2 nav { display:none; }
  .home-nav-cta { padding:10px 11px; font-size:8px; }
  .home-hero-v2 { width:calc(100% - 42px); min-height:0; padding:75px 0 68px; grid-template-columns:1fr; gap:10px; }
  .home-hero-copy-v2 h1 { font-size:clamp(61px,15vw,86px); }
  .home-hero-copy-v2>p { font-size:12px; }
  .home-hero-art { min-height:430px; margin-top:10px; }
  .home-art-orbit-one { width:350px; max-width:96%; }
  .home-art-orbit-two { width:290px; max-width:80%; }
  .home-art-core { width:110px; height:110px; }
  .home-photo-frame { width:130px; }
  .home-photo-image { height:140px; }
  .home-photo-frame-back { right:3%; top:8%; }
  .home-photo-frame-front { left:1%; bottom:8%; }
  .home-statement { padding:48px 0 58px; }
  .home-experiences-v2,.home-how { width:calc(100% - 38px); padding:62px 0 70px; }
  .home-section-heading { display:block; margin-bottom:30px; }
  .home-section-heading>p { margin-top:17px; }
  .home-experience-row { grid-template-columns:1fr; }
  .home-experience-art { min-height:235px; }
  .home-experience-info { padding:25px 23px 28px; }
  .home-experience-info h3 { font-size:37px; }
  .home-birthday-feature { width:calc(100% - 38px); margin:10px auto 65px; padding:28px 22px 35px; grid-template-columns:1fr; gap:15px; }
  .home-birthday-art { min-height:245px; }
  .home-birthday-copy h2 { font-size:48px; }
  .home-how-grid { grid-template-columns:1fr; }
  .home-how-grid article,.home-how-grid article+article { padding:24px 0; min-height:0; border-left:0; border-bottom:1px solid rgba(231,201,140,.12); }
  .home-how-grid article:last-child { border-bottom:0; }
  .home-final-cta { padding:72px 18px 82px; }
  .home-final-cta h2 { font-size:45px; }
  .home-footer-v2 { width:calc(100% - 38px); padding:24px 0; flex-wrap:wrap; }
  .home-footer-v2 p { order:3; width:100%; margin:0; }
  .home-footer-v2>div { gap:12px; }
  .studio-topbar { min-height:68px; height:auto; padding:12px 18px; }
  .studio-topbar-right { gap:12px; font-size:8px; }
  .studio-topbar-right>span { display:none; }
  .studio-layout { display:block; padding:24px 17px 60px; }
  .studio-sidebar { position:static; padding:10px 0 24px; }
  .studio-sidebar h1 { margin:14px 0; font-size:48px; }
  .studio-sidebar>p { max-width:500px; }
  .studio-step-nav { display:flex; flex-wrap:wrap; gap:8px 17px; margin-top:22px; }
  .studio-step-nav a { border:0; padding:4px 0; }
  .studio-local-note { margin-top:20px; }
  .studio-heading-row h2 { font-size:35px; }
  .studio-section { padding:22px 17px; margin-top:13px; }
  .studio-section-heading h3 { font-size:25px; }
  .studio-experience-options { grid-template-columns:1fr; }
  .studio-form-grid { grid-template-columns:1fr; }
  .studio-field-wide { grid-column:auto; }
  .birthday-header { width:calc(100% - 36px); min-height:68px; }
  .birthday-wordmark { font-size:15px; }
  .birthday-header-right>span { display:none; }
  .birthday-hero { width:calc(100% - 40px); min-height:0; padding:64px 0 78px; grid-template-columns:1fr; gap:5px; }
  .birthday-hero h1 { font-size:clamp(66px,16vw,90px); }
  .birthday-hero-copy>p { font-size:11px; }
  .birthday-date { margin-top:27px; }
  .birthday-hero-art { min-height:380px; margin-top:5px; }
  .birthday-cake { transform:scale(.85); }
  .birthday-scroll-cue { bottom:18px; }
  .birthday-story { padding:42px 19px 10px; }
  .birthday-welcome { margin-bottom:64px; padding:30px 8px 35px; }
  .birthday-memories { margin-bottom:70px; }
  .birthday-section-heading { display:block; }
  .birthday-section-heading>p { margin-top:15px; }
  .birthday-memory-grid { grid-template-columns:1fr; gap:16px; }
  .birthday-memory-card,.birthday-memory-card-1,.birthday-memory-card-2 { margin-top:0; }
  .birthday-memory-photo { height:clamp(220px,65vw,340px); }
  .birthday-letter { margin-bottom:65px; padding:36px 20px; }
  .birthday-wish { padding:30px 8px; }
  .birthday-footer { flex-wrap:wrap; justify-content:center; text-align:center; gap:10px; }
  .birthday-footer p { width:100%; margin:0; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior:auto; }
  .home-hero-copy-v2,.home-art-orbit-one,.home-photo-frame,.home-art-floating-star,
  .birthday-confetti,.birthday-art-halo,.birthday-art-spark,.birthday-cake,
  .birthday-candles i:before,.birthday-scroll-cue,.birthday-wish-star,
  .birthday-letter-inside,.birthday-wish-confirmation { animation:none!important; }
  .home-primary-cta,.home-experience-row,.home-photo-frame,.birthday-memory-card { transition:none!important; }
}
'@

# 4) Integrate the new experience into types, studio choices, preview and public renderer.
$path = 'src/types/universe.ts'
$content = Read-ProjectFile $path
$content = Replace-Exactly $content "export type ExperienceId = 'cosmic-timeline' | 'cinematic-story' | 'memory-journal';" "export type ExperienceId = 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page';" 1 'ExperienceId'
Write-ProjectFile $path $content

$path = 'src/types/database.ts'
$content = Read-ProjectFile $path
$content = Replace-Exactly $content "'cosmic-timeline' | 'cinematic-story' | 'memory-journal'" "'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page'" 2 'Database experience types'
Write-ProjectFile $path $content

$path = 'src/components/studio/universe-studio.tsx'
$content = Read-ProjectFile $path
$oldOption = "  { id: 'memory-journal', name: 'Memory Journal', description: 'Polaroid fotoğraflar ve nostaljik anı defteri.' },"
$newOption = $oldOption + "`r`n  { id: 'birthday-page', name: 'Doğum Günü Sayfası', description: 'Kutlama sahnesi, anı galerisi, açılabilir mektup ve dilek anı.' },"
$content = Replace-Exactly $content $oldOption $newOption 1 'Studio experience option'
$oldExperienceSetter = "  const setExperience = (experience: ExperienceId) => updateUniverse('experience', experience);"
$newExperienceSetter = @'
  const setExperience = (experience: ExperienceId) => {
    setDraft((current) => {
      const isStarterDraft =
        current.universe.title === 'Bizim Küçük Evrenimiz' &&
        current.universe.introLineOne === 'Bazı yollar' &&
        current.universe.introLineTwo === 'birbirini bulur.';
      if (experience === 'birthday-page' && isStarterDraft) {
        return {
          ...current,
          universe: {
            ...current.universe,
            experience,
            title: 'İyi ki Doğdun',
            introEyebrow: 'BUGÜN SENİN GÜNÜN',
            introLineOne: 'İyi ki',
            introLineTwo: 'doğdun.',
            enterLabel: 'Sürprizi aç',
            meetingDate: 'DOĞUM GÜNÜN',
            meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.',
            memoriesLabel: 'GÜZEL ANILARIMIZ',
            scrollHint: 'Sürprizini keşfet',
          },
        };
      }
      return { ...current, universe: { ...current.universe, experience } };
    });
  };
'@
$content = Replace-Exactly $content $oldExperienceSetter $newExperienceSetter 1 'Studio experience selection defaults'
Write-ProjectFile $path $content

$path = 'src/components/universe/universe-experience.tsx'
$content = Read-ProjectFile $path
$content = Replace-Exactly $content "import { MemoryJournalExperience } from '@/components/universe/memory-journal';" "import { MemoryJournalExperience } from '@/components/universe/memory-journal';`r`nimport { BirthdayPageExperience } from '@/components/universe/birthday-page';" 1 'Public experience import'
$content = Replace-Exactly $content "    case 'memory-journal':`r`n      return <MemoryJournalExperience universe={universe} />;" "    case 'memory-journal':`r`n      return <MemoryJournalExperience universe={universe} />;`r`n    case 'birthday-page':`r`n      return <BirthdayPageExperience universe={universe} />;" 1 'Public experience switch'
Write-ProjectFile $path $content

$path = 'src/components/studio/universe-preview.tsx'
$content = Read-ProjectFile $path
$content = Replace-Exactly $content "import { MemoryJournalExperience } from '@/components/universe/memory-journal';" "import { MemoryJournalExperience } from '@/components/universe/memory-journal';`r`nimport { BirthdayPageExperience } from '@/components/universe/birthday-page';" 1 'Preview experience import'
$oldPreview = @'
        {universe.experience === 'cinematic-story' ? (
          <CinematicStoryExperience universe={universe} />
        ) : universe.experience === 'memory-journal' ? (
          <MemoryJournalExperience universe={universe} />
        ) : (
          <CosmicTimelineExperience universe={universe} />
        )}
'@
$newPreview = @'
        {universe.experience === 'birthday-page' ? (
          <BirthdayPageExperience universe={universe} />
        ) : universe.experience === 'cinematic-story' ? (
          <CinematicStoryExperience universe={universe} />
        ) : universe.experience === 'memory-journal' ? (
          <MemoryJournalExperience universe={universe} />
        ) : (
          <CosmicTimelineExperience universe={universe} />
        )}
'@
$content = Replace-Exactly $content $oldPreview $newPreview 1 'Studio preview renderer'
Write-ProjectFile $path $content

# Add a real public birthday demo, using the same storage and memory model.
$path = 'src/lib/universe/demo-data.ts'
$content = Read-ProjectFile $path
$birthdayDemo = @'

// Birthday Page is a fourth presentation of the same editable memory model.
demoUniverses['demo-birthday'] = {
  ...turkishBase,
  id: 'demo-universe-birthday',
  slug: 'demo-birthday',
  experience: 'birthday-page',
  title: 'İyi ki Doğdun',
  introEyebrow: 'BUGÜN SENİN GÜNÜN',
  introLineOne: 'İyi ki',
  introLineTwo: 'doğdun.',
  enterLabel: 'Sürprizi aç',
  meetingDate: 'SENİN GÜNÜN',
  meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.',
  memoriesLabel: 'GÜZEL ANILARIMIZ',
  scrollHint: 'Sürprizini keşfet',
  musicEnabled: false,
  memories: turkishBase.memories.map((memory, index) => ({
    ...memory,
    id: `birthday-${index + 1}`,
    date: ['İlk karşılaşma', 'Güzel bir gün', 'Nice yıllara'][index] ?? memory.date,
    title: ['Her şeyin başladığı an', 'Biriktirdiğimiz güzellikler', 'Daha yaşayacağımız çok şey var'][index] ?? memory.title,
    body: [
      'Bazı günler vardır; üzerinden ne kadar zaman geçerse geçsin, gülümsetmeye devam eder.',
      'En kıymetli şey, küçük anların bir gün en güzel hatıralara dönüşmesi.',
      'Yeni yaşın; sağlık, kahkaha, cesaret ve kalbinden geçen bütün güzellikleri getirsin.',
    ][index] ?? memory.body,
    appearAt: 0,
  })),
};
'@
$content = $content.TrimEnd() + "`r`n" + $birthdayDemo + "`r`n"
Write-ProjectFile $path $content

# New birthday experience component and friendly showcase route.
Write-ProjectFile 'src/components/universe/birthday-page.tsx' $birthdayComponent
$birthdayRoute = @'
import { redirect } from 'next/navigation';

export default function BirthdayShowcasePage() {
  redirect('/u/demo-birthday');
}
'@
Write-ProjectFile 'src/app/birthday/page.tsx' $birthdayRoute

# 5) Replace the unchanged storefront page with the new editorial homepage.
Write-ProjectFile 'src/app/page.tsx' $homePage

# 6) Append the visual system without deleting the user's existing CSS work.
$cssCurrent = [System.IO.File]::ReadAllText($cssPath)
[System.IO.File]::WriteAllText($cssPath, $cssCurrent.TrimEnd() + "`r`n" + $designCss + "`r`n", $utf8NoBom)

# Supabase constraint migration: existing universes remain untouched; the new value becomes valid.
$migration = @'
-- Add the Birthday Page presentation without changing existing universe content.
alter table public.universes
  drop constraint if exists universes_experience_check;

alter table public.universes
  add constraint universes_experience_check
  check (experience in (
    'cosmic-timeline',
    'cinematic-story',
    'memory-journal',
    'birthday-page'
  ));
'@
Write-ProjectFile 'supabase/migrations/0013_birthday_page_experience.sql' $migration

Write-Host "`nRedesign V2 dosyalara uygulandi." -ForegroundColor Green
Write-Host "Yedek klasoru: $backupRoot" -ForegroundColor DarkGray
Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'Typecheck basarisiz. Yedekler backups\redesign-v2-* altinda duruyor.' }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build basarisiz. Yedekler backups\redesign-v2-* altinda duruyor.' }

Write-Host "`nBasarili. Birthday Page demosu: http://localhost:3000/u/demo-birthday" -ForegroundColor Green
Write-Host "Studio secenegi: Birthday Page" -ForegroundColor Green
Write-Host "Supabase SQL Editor'de 0013_birthday_page_experience.sql dosyasini da calistirmayi unutma." -ForegroundColor Yellow
Write-Host "Degisiklikler commit edilmedi veya uzak depoya gonderilmedi." -ForegroundColor DarkGray

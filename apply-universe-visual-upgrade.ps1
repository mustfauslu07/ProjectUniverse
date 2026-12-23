$ErrorActionPreference = 'Stop'

$projectRoot = (Get-Location).Path
$cssPath = Join-Path $projectRoot 'src\app\globals.css'
$packagePath = Join-Path $projectRoot 'package.json'
$marker = '/* PROJECT UNIVERSE - VISUAL UPGRADE v1 */'

if (-not (Test-Path $cssPath)) {
    throw "src\app\globals.css bulunamadi. PowerShell'i proje klasorunde acip tekrar calistir."
}
if (-not (Test-Path $packagePath)) {
    throw 'package.json bulunamadi. Komutu proje kok klasorunde calistir.'
}

$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -and $branch -ne 'design/universe-redesign') {
    throw "Guvenlik icin durduruldu. Beklenen dal: design/universe-redesign; mevcut dal: $branch"
}

$currentCss = [System.IO.File]::ReadAllText($cssPath)
if ($currentCss.Contains($marker)) {
    Write-Host 'Gorsel iyilestirme zaten uygulanmis. Dosya tekrar degistirilmedi.' -ForegroundColor Yellow
} else {
    $backupPath = $cssPath + '.before-visual-upgrade-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.bak'
    Copy-Item -LiteralPath $cssPath -Destination $backupPath

    $upgradeCss = @'

/* PROJECT UNIVERSE - VISUAL UPGRADE v1 */
:root {
  --pu-gold-soft: #d8bd8d;
  --pu-gold-glow: rgba(216, 189, 141, .24);
  --pu-night: #07080d;
}

/* COSMIC TIMELINE: richer depth, calmer motion and clearer controls */
.universe-screen {
  background:
    radial-gradient(ellipse at 50% 42%, color-mix(in srgb, var(--universe-accent), transparent 93%), transparent 43%),
    radial-gradient(ellipse at 16% 82%, rgba(72, 67, 111, .12), transparent 38%),
    var(--universe-bg);
}
.universe-screen::before {
  content: '';
  position: absolute;
  z-index: 1;
  inset: 0;
  pointer-events: none;
  opacity: .7;
  background:
    radial-gradient(1px 1px at 14% 21%, rgba(255,255,255,.9) 45%, transparent 100%),
    radial-gradient(1px 1px at 78% 16%, rgba(255,239,211,.85) 45%, transparent 100%),
    radial-gradient(2px 2px at 87% 73%, rgba(255,255,255,.55) 45%, transparent 100%),
    radial-gradient(1px 1px at 31% 82%, rgba(255,239,211,.7) 45%, transparent 100%);
  background-size: 410px 360px, 510px 440px, 620px 520px, 470px 390px;
  animation: pu-star-drift 34s linear infinite;
}
.universe-vignette {
  background: radial-gradient(ellipse at center, transparent 20%, rgba(0,0,0,.32) 68%, rgba(0,0,0,.88) 128%);
}
.universe-grain { opacity: .055; mix-blend-mode: screen; }
.universe-topbar {
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(231, 213, 181, .1);
  background: linear-gradient(180deg, rgba(3,4,9,.34), transparent);
}
.universe-brand { color: rgba(231, 213, 181, .62); }
.universe-brand strong { text-shadow: 0 3px 24px rgba(0,0,0,.55); }
.universe-sound {
  transition: background .3s ease, border-color .3s ease, transform .3s ease, box-shadow .3s ease;
}
.universe-sound:hover {
  transform: translateY(-2px);
  border-color: var(--universe-accent);
  background: color-mix(in srgb, var(--universe-accent), transparent 91%);
  box-shadow: 0 8px 28px rgba(0,0,0,.18), 0 0 22px color-mix(in srgb, var(--universe-accent), transparent 88%);
}
.universe-convergence {
  filter: drop-shadow(0 0 22px color-mix(in srgb, var(--universe-accent), transparent 72%));
}
.universe-convergence.is-visible { animation: pu-convergence-arrive 1.4s cubic-bezier(.2,.8,.2,1) both; }
.universe-convergence strong { letter-spacing: .25em; }
.universe-memory-rail {
  gap: 9px;
  padding: 15px 18px 13px;
  border: 1px solid rgba(231, 213, 181, .09);
  border-radius: 2px;
  background: linear-gradient(180deg, rgba(7,8,14,.08), rgba(7,8,14,.43));
  backdrop-filter: blur(12px);
}
.universe-memory-label { letter-spacing: .3em; }
.universe-memory-chip {
  border-radius: 2px;
  transition: opacity .55s ease, transform .55s cubic-bezier(.2,.75,.25,1), border-color .25s, background .25s, box-shadow .25s;
}
.universe-memory-chip:not(:disabled):hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(0,0,0,.22), 0 0 18px color-mix(in srgb, var(--universe-accent), transparent 91%);
}
.universe-hint { letter-spacing: .24em; }
.universe-hint span { text-shadow: 0 0 16px var(--universe-accent); }
.universe-intro {
  background:
    radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--universe-accent), transparent 94%), transparent 44%),
    radial-gradient(ellipse at center, rgba(13,14,23,.5), rgba(1,2,7,.91));
  backdrop-filter: blur(2px);
}
.universe-intro-inner { animation: pu-intro-arrive 1.15s cubic-bezier(.2,.8,.2,1) both; }
.universe-eyebrow { letter-spacing: .42em; }
.universe-intro h1 { text-shadow: 0 8px 38px rgba(0,0,0,.52); }
.universe-enter {
  position: relative;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(255,255,255,.018), 0 12px 36px rgba(0,0,0,.2);
}
.universe-enter::before {
  content: '';
  position: absolute;
  top: -80%; bottom: -80%; left: -45%;
  width: 28%;
  transform: translateX(-180%) rotate(24deg);
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.18), transparent);
  transition: transform .8s ease;
}
.universe-enter:hover::before { transform: translateX(590%) rotate(24deg); }
.universe-memory-panel {
  border-color: color-mix(in srgb, var(--universe-accent), transparent 57%);
  background: linear-gradient(145deg, rgba(17,17,25,.95), rgba(6,7,12,.94));
  box-shadow: 0 30px 100px rgba(0,0,0,.55), 0 0 42px color-mix(in srgb, var(--universe-accent), transparent 94%);
}
.universe-memory-photo-wrap img { transition: transform 1.1s cubic-bezier(.2,.7,.2,1); }
.universe-memory-panel:hover .universe-memory-photo-wrap img { transform: scale(1.025); }

/* CINEMATIC STORY: more film-like cover and editorial chapter sequence */
.cinematic-story {
  background:
    radial-gradient(ellipse at 80% 12%, rgba(129, 91, 82, .13), transparent 35%),
    radial-gradient(ellipse at 8% 76%, rgba(88, 75, 103, .1), transparent 38%),
    #08090d;
}
.cinematic-grain { opacity: .045; mix-blend-mode: screen; }
.cinematic-header {
  background: linear-gradient(180deg, rgba(5,6,10,.64), rgba(5,6,10,.08));
  backdrop-filter: blur(7px);
  border-bottom-color: rgba(231, 213, 181, .09);
}
.experience-wordmark { letter-spacing: .3em; }
.cinematic-cover-image { background-color: #0b0b10; }
.cinematic-cover-image img {
  opacity: .48;
  filter: saturate(.72) contrast(1.04);
  transform: scale(1.045);
  animation: pu-cover-breathe 24s ease-in-out infinite alternate;
}
.cinematic-cover:after {
  background:
    linear-gradient(90deg, rgba(5,6,10,.88), rgba(5,6,10,.48) 48%, rgba(5,6,10,.12) 100%),
    linear-gradient(0deg, rgba(5,6,10,.8), transparent 52%);
}
.cinematic-cover-copy { max-width: 730px; animation: pu-copy-arrive 1.2s cubic-bezier(.2,.8,.2,1) both; }
.cinematic-cover h1 { text-shadow: 0 10px 42px rgba(0,0,0,.48); }
.cinematic-cover h1 em { text-shadow: 0 0 30px rgba(216,185,147,.13); }
.cinematic-begin {
  position: relative;
  overflow: hidden;
  transition: transform .3s ease, background .3s ease, box-shadow .3s ease;
}
.cinematic-begin:hover {
  transform: translateY(-3px);
  background: rgba(216,185,147,.16);
  box-shadow: 0 12px 32px rgba(0,0,0,.25), 0 0 24px rgba(216,185,147,.1);
}
.cinematic-story-content.is-started { animation: pu-story-arrive 1s cubic-bezier(.2,.8,.2,1) both; }
.cinematic-story-heading { position: relative; padding-top: 78px; }
.cinematic-story-heading:after {
  content: '';
  display: block;
  width: 1px;
  height: 48px;
  margin: 30px auto 0;
  background: linear-gradient(var(--experience-accent), transparent);
  opacity: .55;
}
.cinematic-chapters { gap: clamp(92px, 11vw, 150px); }
.cinematic-chapter { min-height: 310px; }
.cinematic-chapter-photo {
  height: clamp(260px, 36vw, 430px);
  border-color: rgba(216,185,147,.28);
  box-shadow: 0 25px 65px rgba(0,0,0,.28);
  isolation: isolate;
  transform: translateZ(0);
}
.cinematic-chapter-photo:after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(5,6,10,.04), transparent 48%, rgba(5,6,10,.36));
  opacity: .75;
  transition: opacity .5s ease;
}
.cinematic-chapter-photo img {
  filter: saturate(.82) contrast(1.02);
  transform: scale(1.015);
  transition: transform 1.15s cubic-bezier(.2,.7,.2,1), filter .8s ease;
}
.cinematic-chapter-photo:hover img { transform: scale(1.075); filter: saturate(1.04) contrast(1.03); }
.cinematic-chapter-photo:hover:after { opacity: .35; }
.cinematic-photo-overlay {
  z-index: 2;
  padding: 9px 12px;
  background: rgba(6,7,11,.52);
  border: 1px solid rgba(255,255,255,.16);
  backdrop-filter: blur(8px);
}
.cinematic-chapter-marker {
  width: 36px;
  height: 36px;
  box-shadow: 0 0 0 7px rgba(216,185,147,.035), 0 0 26px rgba(216,185,147,.12);
}
.cinematic-chapter-marker span { font-variant-numeric: tabular-nums; }
.cinematic-chapter-copy { max-width: 420px; }
.cinematic-chapter-copy h3 { margin: 17px 0; }
.cinematic-chapter-copy p { max-width: 390px; font-size: 12px; line-height: 2.05; }
.cinematic-chapter-number { letter-spacing: .3em; }
.cinematic-ending {
  position: relative;
  margin-top: 30px;
  padding-top: 110px;
  border-top-color: rgba(216,185,147,.17);
}
.cinematic-ending:before {
  content: '✦';
  position: absolute;
  top: -15px;
  left: 50%;
  transform: translateX(-50%);
  padding: 0 18px;
  background: #08090d;
  color: var(--experience-accent);
  font-size: 17px;
}

/* MEMORY JOURNAL: tactile paper, richer photographs and a keepsake-book feel */
.memory-journal {
  background:
    radial-gradient(ellipse at 50% 2%, rgba(178,137,96,.26), transparent 40%),
    radial-gradient(ellipse at 3% 55%, rgba(93,67,52,.23), transparent 34%),
    radial-gradient(ellipse at 100% 78%, rgba(103,75,58,.18), transparent 36%),
    linear-gradient(145deg, #211914, #17120f 58%, #211812);
}
.memory-journal:before {
  content: '';
  position: absolute;
  z-index: 0;
  inset: 0;
  pointer-events: none;
  opacity: .62;
  background-image: radial-gradient(ellipse at 50% 45%, transparent 20%, rgba(0,0,0,.18) 100%);
}
.journal-paper-noise { z-index: 0; opacity: .055; mix-blend-mode: soft-light; }
.journal-header {
  position: sticky;
  top: 0;
  background: rgba(20,16,13,.62);
  backdrop-filter: blur(14px);
  border-bottom-color: rgba(231,210,185,.16);
}
.journal-cover { min-height: calc(100svh - 68px); }
.journal-cover-book {
  border-radius: 2px;
  box-shadow: 22px 28px 70px rgba(0,0,0,.5), 2px 0 0 rgba(255,255,255,.12), inset 6px 0 13px rgba(68,43,29,.34), inset -1px 0 0 rgba(255,255,255,.24);
  animation: pu-book-float 8s ease-in-out infinite;
  transform-origin: 18% 50%;
  transition: box-shadow .5s ease, transform .5s ease;
}
.journal-cover-book:after {
  content: '';
  position: absolute;
  inset: 13px;
  border: 1px solid rgba(129,94,65,.22);
  pointer-events: none;
}
.journal-cover-book button {
  position: relative;
  z-index: 1;
  transition: background .3s ease, transform .3s ease, box-shadow .3s ease;
}
.journal-cover-book button:hover {
  transform: translateY(-3px);
  background: rgba(255,255,255,.38);
  box-shadow: 0 8px 22px rgba(86,59,38,.13);
}
.journal-cover.is-opened .journal-cover-book { animation: pu-book-close .8s cubic-bezier(.65,0,.35,1) both; }
.journal-pages { max-width: 1220px; }
.journal-intro-note {
  position: relative;
  border: 1px solid rgba(123,91,65,.15);
  box-shadow: 0 22px 65px rgba(0,0,0,.27), inset 0 0 34px rgba(255,255,255,.16);
}
.journal-intro-note:before,
.journal-intro-note:after {
  content: '✦';
  position: absolute;
  color: rgba(153,112,78,.55);
  font-size: 14px;
}
.journal-intro-note:before { top: 15px; left: 18px; }
.journal-intro-note:after { right: 18px; bottom: 15px; }
.memory-journal .journal-memory-grid { row-gap: clamp(58px, 8vw, 112px); }
.memory-journal .journal-memory {
  position: relative;
  z-index: 1;
  gap: clamp(18px, 2.5vw, 30px);
  padding: 17px;
  border: 1px solid rgba(238,220,195,.13);
  background: linear-gradient(135deg, rgba(240,224,204,.085), rgba(240,224,204,.025));
  box-shadow: 0 20px 55px rgba(0,0,0,.14);
  backdrop-filter: blur(3px);
  animation: pu-memory-arrive .8s cubic-bezier(.2,.8,.2,1) both;
  transition: border-color .4s ease, background .4s ease, box-shadow .4s ease, transform .4s ease;
}
.memory-journal .journal-memory:nth-child(2) { animation-delay: .08s; }
.memory-journal .journal-memory:nth-child(3) { animation-delay: .16s; }
.memory-journal .journal-memory:nth-child(4) { animation-delay: .24s; }
.memory-journal .journal-memory:nth-child(5) { animation-delay: .32s; }
.memory-journal .journal-memory:nth-child(6) { animation-delay: .4s; }
.memory-journal .journal-memory:hover {
  border-color: rgba(231,210,185,.27);
  background: linear-gradient(135deg, rgba(240,224,204,.12), rgba(240,224,204,.04));
  box-shadow: 0 26px 70px rgba(0,0,0,.23);
}
.memory-journal .journal-polaroid {
  position: relative;
  padding: 10px 10px 17px;
  border: 1px solid rgba(255,255,255,.38);
  border-radius: 1px;
  box-shadow: 0 17px 38px rgba(0,0,0,.33), 0 2px 4px rgba(0,0,0,.13);
  transition: transform .55s cubic-bezier(.2,.75,.25,1), box-shadow .55s ease;
}
.memory-journal .journal-memory:nth-child(odd) .journal-polaroid { transform: rotate(-2.8deg); }
.memory-journal .journal-memory:nth-child(even) .journal-polaroid { transform: rotate(2.3deg); }
.memory-journal .journal-memory:hover .journal-polaroid {
  transform: rotate(0) translateY(-7px) scale(1.018);
  box-shadow: 0 28px 55px rgba(0,0,0,.4);
}
.memory-journal .journal-polaroid-photo { background: #8c7764; overflow: hidden; }
.memory-journal .journal-polaroid-photo img {
  filter: saturate(.91) sepia(.055) contrast(1.035);
  transform: scale(1.015);
  transition: transform 1s cubic-bezier(.2,.7,.2,1), filter .8s ease;
}
.memory-journal .journal-memory:hover .journal-polaroid-photo img { transform: scale(1.075); filter: saturate(1.04) contrast(1.04); }
.memory-journal .journal-polaroid-caption { color: #604936; }
.memory-journal .journal-memory-note {
  position: relative;
  max-width: 225px;
  padding: 15px 13px 13px;
  color: #eee0cd;
  border-left: 1px solid rgba(213,175,132,.4);
}
.memory-journal .journal-memory-note:before {
  content: '“';
  position: absolute;
  top: -12px;
  left: 10px;
  color: rgba(213,175,132,.34);
  font: 400 48px/.8 'Cormorant Garamond', serif;
}
.memory-journal .journal-memory-note p { position: relative; font-size: 16px; line-height: 1.8; }
.memory-journal .journal-memory-note i { display: inline-block; margin-top: 8px; font-size: 8px; letter-spacing: .16em; }
.journal-last-page {
  position: relative;
  padding-top: 90px;
  border-top-color: rgba(231,210,185,.25);
}
.journal-last-page:before {
  content: '';
  position: absolute;
  top: -1px;
  left: 50%;
  width: min(180px, 42vw);
  height: 1px;
  transform: translateX(-50%);
  background: linear-gradient(90deg, transparent, #d5af84, transparent);
}
.journal-last-page h2 { text-wrap: balance; }
.journal-modal {
  background: radial-gradient(ellipse at 50% 38%, rgba(91,68,54,.35), transparent 56%), rgba(5,5,8,.96);
  animation: pu-lightbox-arrive .45s cubic-bezier(.2,.8,.2,1) both;
}
.journal-modal img {
  max-height: 58vh;
  border: 8px solid #eee2d1;
  border-bottom-width: 24px;
  box-shadow: 0 26px 85px rgba(0,0,0,.52);
}

/* Shared lightbox and reduced-motion accessibility */
.experience-lightbox {
  background: radial-gradient(ellipse at 50% 38%, rgba(95,76,63,.2), transparent 58%), rgba(3,4,7,.96);
}
.experience-lightbox img { max-height: 58vh; filter: saturate(.96); }
@keyframes pu-star-drift { from { transform: translate3d(0,0,0); } to { transform: translate3d(-34px,20px,0); } }
@keyframes pu-convergence-arrive { 0% { filter: blur(5px); letter-spacing: .42em; } 100% { filter: blur(0); letter-spacing: 0; } }
@keyframes pu-intro-arrive { from { opacity: 0; transform: translateY(18px) scale(.985); filter: blur(5px); } to { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); } }
@keyframes pu-cover-breathe { from { transform: scale(1.045) translate3d(-.4%,0,0); } to { transform: scale(1.12) translate3d(.8%,-.5%,0); } }
@keyframes pu-copy-arrive { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
@keyframes pu-story-arrive { from { opacity: 0; filter: blur(4px); } to { opacity: 1; filter: blur(0); } }
@keyframes pu-book-float { 0%,100% { transform: rotateY(-5deg) translateY(0); } 50% { transform: rotateY(-3deg) translateY(-7px); } }
@keyframes pu-book-close { 0% { transform: rotateY(-5deg) scale(1); opacity: 1; } 100% { transform: rotateY(32deg) scale(.96) translateY(-12px); opacity: 0; } }
@keyframes pu-memory-arrive { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
@keyframes pu-lightbox-arrive { from { opacity: 0; } to { opacity: 1; } }

@media (max-width: 760px) {
  .universe-topbar { top: 15px; left: 17px; right: 17px; }
  .universe-memory-rail { width: calc(100vw - 24px); padding: 11px 8px 9px; gap: 6px; }
  .universe-memory-chip { padding: 7px 8px; }
  .universe-intro-inner { padding: 22px; }
  .cinematic-header { padding: 17px 19px; }
  .cinematic-cover { min-height: 100svh; }
  .cinematic-cover:after { background: linear-gradient(90deg, rgba(5,6,10,.78), rgba(5,6,10,.3)), linear-gradient(0deg, rgba(5,6,10,.8), transparent 60%); }
  .cinematic-story-content { max-width: 650px; }
  .cinematic-story-heading { padding-top: 45px; }
  .cinematic-chapters { gap: 60px; }
  .cinematic-chapter, .cinematic-chapter.is-reversed { padding-left: 25px; }
  .cinematic-chapter-photo { height: clamp(230px, 68vw, 340px); }
  .cinematic-chapter-marker { width: 22px; height: 22px; }
  .cinematic-ending { padding-top: 80px; }
  .journal-cover-book { min-height: min(540px, 72svh); }
  .journal-pages { max-width: 620px; }
  .memory-journal .journal-memory,
  .memory-journal .journal-memory:nth-child(odd),
  .memory-journal .journal-memory:nth-child(even) {
    padding: 12px;
    gap: 15px;
  }
  .memory-journal .journal-polaroid { padding: 8px 8px 13px; }
  .memory-journal .journal-memory-note { padding: 10px 8px; }
  .memory-journal .journal-memory-note p { font-size: 14px; line-height: 1.7; }
  .journal-modal { padding: 55px 18px 28px; }
  .journal-modal img { width: min(560px, 88vw); max-height: 53vh; }
}

@media (max-width: 430px) {
  .memory-journal .journal-memory,
  .memory-journal .journal-memory:nth-child(odd),
  .memory-journal .journal-memory:nth-child(even) { gap: 11px; padding: 9px; }
  .memory-journal .journal-polaroid { width: min(174px, 43vw); flex-basis: min(174px, 43vw); }
  .memory-journal .journal-polaroid-photo { height: 158px; }
  .memory-journal .journal-memory-note { min-width: 0; }
  .memory-journal .journal-memory-note p { font-size: 13px; }
  .cinematic-cover h1 { font-size: clamp(48px, 14vw, 60px); }
  .universe-brand strong { max-width: 58vw; }
}

@media (prefers-reduced-motion: reduce) {
  .universe-screen::before,
  .universe-intro-inner,
  .universe-convergence.is-visible,
  .cinematic-cover-image img,
  .cinematic-cover-copy,
  .cinematic-story-content.is-started,
  .journal-cover-book,
  .journal-cover.is-opened .journal-cover-book,
  .memory-journal .journal-memory,
  .journal-modal { animation: none !important; }
  .universe-enter::before { display: none; }
  .cinematic-chapter-photo img,
  .memory-journal .journal-polaroid-photo img { transition: none !important; }
}
'@

    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($cssPath, $currentCss.TrimEnd() + "`r`n" + $upgradeCss + "`r`n", $utf8NoBom)
    Write-Host 'Gorsel iyilestirme uygulandi.' -ForegroundColor Green
    Write-Host "Yedek: $backupPath" -ForegroundColor DarkGray
}

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'Typecheck basarisiz. CSS degisikligi duruyor; yedek dosya mevcut.' }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build basarisiz. CSS degisikligi duruyor; yedek dosya mevcut.' }

Write-Host "`nTamamlandi. Simdi npm.cmd run dev ile onizlemeyi acabilirsin." -ForegroundColor Green

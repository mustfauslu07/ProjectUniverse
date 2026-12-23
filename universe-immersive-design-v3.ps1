$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\immersive-design-v3-$stamp"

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
  [System.IO.File]::WriteAllText($path, $content, $utf8NoBom)
}
function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalized = $content.Replace("`r`n", "`n")
  $old = $oldText.Replace("`r`n", "`n")
  $new = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalized, [regex]::Escape($old))).Count
  if ($count -ne $expectedCount) {
    throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Kaynak farkli, dosyaya dokunulmadan durduruldu."
  }
  $result = $normalized.Replace($old, $new)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

$cssPath = 'src/app/globals.css'
$cosmicPath = 'src/components/universe/cosmic-timeline.tsx'
$css = Read-ProjectFile $cssPath
$cosmic = Read-ProjectFile $cosmicPath
$marker = 'PROJECT UNIVERSE — IMMERSIVE DESIGN V3'
if ($css.Contains($marker) -or $cosmic.Contains('PU_IMMERSIVE_COMET_TUNING_V3')) {
  throw 'Immersive Design V3 zaten uygulanmis gorunuyor. Tekrar ekleme yapilmadi.'
}
foreach ($required in @('.home-v2', '.home-hero-art', '.studio-shell', '.cinematic-story', '.memory-journal', '.birthday-experience')) {
  if (-not $css.Contains($required)) { throw "Beklenen tasarim secicisi bulunamadi: $required. Dosya yapisi farkli; degisiklik yapilmadi." }
}
if (-not $cosmic.Contains('new THREE.TubeGeometry(curve, 144, 0.008, 5, false)')) {
  throw 'Cosmic Timeline kuyruk geometrisi beklenen yapida degil. Dosya degistirilmedi.'
}

# Prepare every in-memory edit before making any disk write.
$oldTrack = @'
  const track = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 144, 0.008, 5, false),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  pathGroup.add(track);

'@
$cosmic = Replace-Exactly $cosmic $oldTrack '' 1 'Static full-length comet track'
$cosmic = Replace-Exactly $cosmic 'new THREE.SphereGeometry(0.065, 18, 18)' 'new THREE.SphereGeometry(0.032, 24, 24)' 1 'Comet core geometry'
$cosmic = Replace-Exactly $cosmic '    opacity: 0.94,' '    opacity: 0.58,' 1 'Comet halo intensity'
$cosmic = Replace-Exactly $cosmic '  halo.scale.set(0.88, 0.88, 1);' '  halo.scale.set(0.68, 0.68, 1);' 1 'Comet halo size'
$cosmic = Replace-Exactly $cosmic '    opacity: 0.3,' '    opacity: 0.16,' 1 'Comet flare intensity'
$cosmic = Replace-Exactly $cosmic '  flare.scale.set(0.34, 0.34, 1);' '  flare.scale.set(0.22, 0.22, 1);' 1 'Comet flare size'
$cosmic = Replace-Exactly $cosmic '      const pulse = 1 + Math.sin(time * 2.05 + phase) * 0.085;' '      const pulse = 1 + Math.sin(time * 1.35 + phase) * 0.035;' 1 'Comet pulse motion'
$cosmic = Replace-Exactly $cosmic '      comet.halo.scale.set(0.9 * pulse, 0.9 * pulse, 1);' '      comet.halo.scale.set(0.68 * pulse, 0.68 * pulse, 1);' 1 'Comet halo animation scale'
$cosmic = Replace-Exactly $cosmic '      const tailStart = Math.max(0, clamped - 0.2);' '      const tailStart = Math.max(0, clamped - 0.105);' 1 'Comet tail length'
$cosmic = Replace-Exactly $cosmic '      (comet.tail.material as THREE.LineBasicMaterial).opacity = 0.88 * Math.min(1, clamped * 7);' '      (comet.tail.material as THREE.LineBasicMaterial).opacity = 0.22 * Math.min(1, clamped * 7);' 1 'Comet tail intensity'
$cosmic = Replace-Exactly $cosmic "export function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {" "/* PU_IMMERSIVE_COMET_TUNING_V3: two soft, short wakes; no full-screen rail. */`r`nexport function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {" 1 "Cosmic Timeline revision marker"

$cssAddition = @'

/* PROJECT UNIVERSE — IMMERSIVE DESIGN V3
   Art direction: quiet celestial luxury, tactile photography and layered depth.
   Deliberately removes the thin orbit/dot decoration that made the previous art feel synthetic. */
:root {
  --pu-night: #070910;
  --pu-night-soft: #10121c;
  --pu-paper: #eee6d9;
  --pu-muted: #a9a19b;
  --pu-gold: #ddc18f;
  --pu-rose: #b98f99;
  --pu-line: rgba(235, 220, 195, .12);
}

::selection { background: rgba(221,193,143,.28); color: #fff8ec; }

/* HOME — a cinematic editorial cover, not a template dashboard. */
.home-v2 {
  background:
    radial-gradient(ellipse at 76% 16%, rgba(120,94,142,.19), transparent 34%),
    radial-gradient(ellipse at 14% 62%, rgba(132,91,77,.11), transparent 32%),
    radial-gradient(ellipse at 52% 104%, rgba(72,78,116,.13), transparent 42%),
    linear-gradient(160deg, #070910 0%, #0a0b13 48%, #080910 100%);
  color: var(--pu-paper);
}
.home-v2:before {
  content: ''; position: absolute; z-index: -1; inset: 0; pointer-events: none;
  opacity: .16;
  background-image: radial-gradient(rgba(244,231,210,.4) .55px, transparent .8px);
  background-size: 43px 43px;
  mask-image: linear-gradient(180deg, #000, transparent 72%);
}
.home-nav-v2 {
  position: sticky; top: 0; z-index: 40;
  min-height: 78px; padding-inline: max(28px, calc((100vw - 1320px)/2));
  background: linear-gradient(180deg, rgba(7,8,14,.92), rgba(7,8,14,.68));
  border-bottom: 1px solid rgba(235,220,195,.09);
  -webkit-backdrop-filter: blur(22px); backdrop-filter: blur(22px);
}
.home-brand { letter-spacing: .17em; font-size: 10px; }
.home-brand span { color: var(--pu-gold); }
.home-nav-v2 nav { gap: clamp(17px,2.7vw,38px); }
.home-nav-v2 nav a { color: rgba(239,231,218,.66); font-size: 10px; transition: color .25s ease; }
.home-nav-v2 nav a:hover { color: #f6e8ce; }
.home-nav-cta {
  border: 1px solid rgba(221,193,143,.43); border-radius: 3px;
  background: linear-gradient(120deg, rgba(221,193,143,.16), rgba(221,193,143,.045));
  box-shadow: inset 0 1px rgba(255,255,255,.08), 0 8px 28px rgba(0,0,0,.16);
  padding: 12px 17px; color: #f2dfbd;
}
.home-hero-v2 {
  width: min(1320px, calc(100% - 72px)); min-height: min(820px, calc(100svh - 78px));
  grid-template-columns: minmax(0, .94fr) minmax(440px, 1.06fr);
  gap: clamp(28px,5vw,76px); padding-block: 72px 84px;
}
.home-hero-copy-v2 { max-width: 620px; }
.home-hero-copy-v2 h1 {
  font-size: clamp(76px, 9vw, 124px); line-height: .83; letter-spacing: -.055em;
  text-shadow: 0 24px 70px rgba(0,0,0,.26);
}
.home-hero-copy-v2 h1 em {
  color: transparent; background: linear-gradient(110deg,#f0dfc1 5%,#c8a97b 46%,#f4e6cc 78%,#b58d99);
  -webkit-background-clip: text; background-clip: text;
  filter: drop-shadow(0 8px 24px rgba(193,155,112,.13));
}
.home-hero-copy-v2>p { max-width: 495px; font-size: 13px; line-height: 2.05; color: rgba(237,229,216,.68); }
.home-kicker { color: #d6bd92; letter-spacing: .2em; font-size: 8px; }
.home-kicker i { width: 27px; background: linear-gradient(90deg,#d9c092,rgba(217,192,146,.16)); }
.home-primary-cta {
  min-height: 50px; padding: 0 21px; border-radius: 3px;
  background: linear-gradient(115deg,#e2c99b,#b89b73 55%,#d4b888);
  color: #17130f; font-weight: 600; letter-spacing: .02em;
  box-shadow: 0 13px 32px rgba(176,137,86,.19), inset 0 1px rgba(255,255,255,.55);
  transition: transform .3s, box-shadow .3s, filter .3s;
}
.home-primary-cta:hover { transform: translateY(-3px); filter: brightness(1.06); box-shadow: 0 18px 42px rgba(176,137,86,.27); }
.home-secondary-cta { color: rgba(240,230,213,.75); font-size: 10px; }
.home-hero-note { color: rgba(232,221,205,.53); }

/* The orbital wireframe is replaced with a soft volumetric object and two physical photo keepsakes. */
.home-hero-art {
  min-height: 620px; isolation: isolate; perspective: 1500px;
  transform-style: preserve-3d;
  background: radial-gradient(ellipse at 50% 51%, rgba(133,112,151,.13), transparent 49%);
}
.home-hero-art:before {
  content: ''; position: absolute; width: min(520px, 92%); aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle at 48% 45%, rgba(210,181,145,.16), rgba(119,101,147,.12) 35%, rgba(55,62,92,.06) 57%, transparent 72%);
  filter: blur(13px); transform: translateZ(-65px); animation: pu-nebula-breathe 10s ease-in-out infinite;
}
.home-hero-art:after {
  content: ''; position: absolute; left: 13%; right: 13%; bottom: 9%; height: 23%;
  background: radial-gradient(ellipse, rgba(160,129,107,.18), transparent 70%);
  filter: blur(30px); transform: rotateX(70deg) translateZ(-80px); pointer-events: none;
}
.home-art-orbit { border-color: transparent !important; animation: none !important; opacity: 0 !important; }
.home-art-orbit:before, .home-art-orbit:after { display: none !important; }
.home-art-core {
  width: 178px; height: 178px; top: 48%; z-index: 1; border-radius: 48% 52% 47% 53%;
  border: 1px solid rgba(239,222,191,.42);
  background:
    radial-gradient(ellipse at 32% 24%, rgba(255,255,255,.33), transparent 22%),
    radial-gradient(ellipse at 68% 76%, rgba(162,132,176,.31), transparent 38%),
    radial-gradient(circle at 42% 38%, #3a354c 0%, #181b2b 46%, #090c17 78%);
  box-shadow: 0 35px 80px rgba(0,0,0,.48), 0 0 85px rgba(139,117,163,.19), inset 11px 10px 28px rgba(255,255,255,.075), inset -15px -20px 30px rgba(0,0,0,.48);
  transform: translate(-50%,-50%) rotateX(18deg) rotateY(-20deg) translateZ(30px);
  animation: pu-core-hover 9s ease-in-out infinite;
}
.home-art-core:before {
  content: ''; position: absolute; inset: 12px; border: 1px solid rgba(237,220,192,.16);
  border-radius: 47% 53% 49% 51%; transform: rotate(28deg);
  box-shadow: inset 0 0 24px rgba(217,190,151,.07), 0 0 20px rgba(160,139,173,.08);
}
.home-art-core:after {
  content: ''; position: absolute; width: 45%; height: 13%; top: 18%; left: 19%;
  border-radius: 50%; background: rgba(255,246,226,.19); filter: blur(9px); transform: rotate(-32deg);
}
.home-art-core span, .home-art-core b, .home-art-core small { position: relative; z-index: 2; text-shadow: 0 2px 14px rgba(0,0,0,.65); }
.home-art-core span { font-size: 22px; color: #f1d7a8; text-shadow: 0 0 24px rgba(229,198,151,.8); }
.home-art-core b { font-size: 15px; letter-spacing: .22em; }
.home-art-core small { color: rgba(244,231,211,.7); }
.home-photo-frame {
  width: 194px; padding: 10px 10px 15px; border-radius: 2px;
  background: linear-gradient(145deg,#f8f0e3 0%,#ded0bd 72%,#c8b69f 100%);
  box-shadow: 0 38px 70px rgba(0,0,0,.52), 0 4px 12px rgba(0,0,0,.32), inset 0 1px rgba(255,255,255,.92);
  backface-visibility: hidden; transform-style: preserve-3d;
}
.home-photo-image { height: 218px; filter: saturate(.88) contrast(1.04); position: relative; }
.home-photo-image:after { content:''; position:absolute; inset:0; background:linear-gradient(145deg,rgba(255,255,255,.13),transparent 34%,rgba(0,0,0,.1)); }
.home-photo-frame span { color: #66503f; font-size: 14px; }
.home-photo-frame-back { top: 10%; right: 6%; transform: rotateY(-15deg) rotateZ(8deg) translateZ(85px); animation: pu-photo-back 9s ease-in-out infinite; }
.home-photo-frame-front { bottom: 8%; left: 3%; transform: rotateY(13deg) rotateZ(-7deg) translateZ(125px); animation: pu-photo-front 10s ease-in-out infinite; }
.home-art-caption { bottom: 3%; right: 4%; color: rgba(235,222,201,.58); font-size: 8px; letter-spacing: .19em; }
.home-art-floating-star { display:none; }

/* Experience gallery — distinct scenes sit in a single coherent art direction. */
.home-statement { padding-block: 86px 100px; border-color: rgba(232,215,188,.13); }
.home-statement>span { color: #c9aa7d; }
.home-statement p { max-width: 850px; font-size: clamp(35px,4.4vw,57px); line-height: 1.08; }
.home-experiences-v2, .home-how { width: min(1240px,calc(100% - 72px)); padding-block: 90px 110px; }
.home-section-heading { margin-bottom: 54px; }
.home-section-heading h2, .home-birthday-copy h2, .home-final-cta h2 { font-size: clamp(52px,6.7vw,82px); line-height: .91; }
.home-experience-list { gap: 22px; }
.home-experience-row {
  min-height: 350px; grid-template-columns: minmax(320px,1.05fr) minmax(0,.95fr);
  overflow: hidden; border: 1px solid rgba(231,213,184,.13); border-radius: 8px;
  background: linear-gradient(112deg,rgba(255,255,255,.045),rgba(255,255,255,.012) 62%);
  box-shadow: 0 22px 70px rgba(0,0,0,.18), inset 0 1px rgba(255,255,255,.035);
  transition: transform .5s cubic-bezier(.2,.8,.2,1), border-color .4s, box-shadow .4s;
}
.home-experience-row:hover { transform: translateY(-5px); border-color: rgba(226,201,157,.34); box-shadow: 0 32px 90px rgba(0,0,0,.3),0 0 50px rgba(158,132,111,.05); }
.home-experience-art { min-height: 350px; }
.home-experience-art:after { z-index: 2; background: linear-gradient(90deg,transparent 65%,rgba(7,8,13,.22)),linear-gradient(0deg,rgba(5,6,12,.32),transparent 40%); }
.home-experience-art-label { top: 23px; left: 25px; font-size: 8px; color: rgba(248,235,214,.7); }
.home-art-link { font-size: 8px; color: #f2dfbc; }
.home-experience-info { padding: 42px clamp(28px,4vw,58px); }
.home-experience-number { color: #c3a77a; font-size: 8px; }
.home-experience-info h3 { font-size: clamp(38px,4.2vw,52px); margin-block: 14px 6px; letter-spacing: -.025em; }
.home-experience-info strong { color: #e9d9c2; font-size: 17px; }
.home-experience-info p { max-width: 420px; color: rgba(231,222,209,.65); font-size: 12px; line-height: 1.95; }
.home-experience-info>a { font-size: 10px; letter-spacing: .04em; border-bottom: 1px solid rgba(221,193,143,.35); padding-bottom: 7px; }
.home-experience-cosmic .home-experience-art {
  background: radial-gradient(ellipse at 51% 51%,rgba(116,103,157,.3),transparent 30%),radial-gradient(ellipse at 46% 55%,rgba(64,73,117,.32),transparent 64%),#070a13;
}
.home-cosmic-orbit { border-color: transparent !important; background: radial-gradient(ellipse,transparent 43%,rgba(184,159,197,.035) 58%,transparent 70%); filter: blur(7px); }
.home-cosmic-star { width: 5px; height: 5px; background: #e8d4b7; box-shadow: 0 0 18px 9px rgba(192,168,201,.22); }
.home-cosmic-date { margin-top: 138px; color: #e7d5b7; letter-spacing: .24em; }
.home-experience-cinematic .home-experience-art { background: radial-gradient(ellipse at 62% 42%,rgba(176,124,105,.25),transparent 57%),linear-gradient(140deg,#21181c,#080a11); }
.home-cinema-frame { width: 31%; border-width: 6px; box-shadow: 0 35px 65px rgba(0,0,0,.56), inset 0 1px rgba(255,255,255,.65); transform-style: preserve-3d; }
.home-cinema-frame-a { transform: rotateY(15deg) rotateZ(-11deg) translateZ(15px); }
.home-cinema-frame-b { transform: rotateY(-14deg) rotateZ(7deg) translateZ(65px); }
.home-cinema-scene>span { font-size: 36px; bottom: 10%; text-shadow: 0 9px 30px rgba(0,0,0,.8); }
.home-experience-journal .home-experience-art { background: radial-gradient(ellipse at 50% 52%,#806349,#2d211c 54%,#100e0d 88%); }
.home-journal-paper { border-radius: 2px; box-shadow: 0 34px 70px rgba(0,0,0,.55), inset 0 1px rgba(255,255,255,.7); }
.home-journal-paper-a { transform: translate(-24px,7px) rotateY(18deg) rotateZ(-12deg); }
.home-journal-paper-b { transform: translate(14px,-5px) rotateY(-10deg) rotateZ(6deg); }
.home-journal-scene>span { text-shadow: 0 1px rgba(255,255,255,.4); font-size: 30px; }
.home-birthday-feature {
  width: min(1240px,calc(100% - 72px)); border-radius: 8px; overflow: hidden;
  border-color: rgba(221,193,143,.2);
  background: radial-gradient(ellipse at 20% 50%,rgba(161,113,131,.19),transparent 43%),linear-gradient(115deg,rgba(255,255,255,.05),rgba(255,255,255,.012));
  box-shadow: 0 30px 90px rgba(0,0,0,.22);
}
.home-birthday-art { perspective: 1100px; }
.home-birthday-cake { transform: rotateX(8deg) rotateY(-10deg); box-shadow: 0 36px 62px rgba(0,0,0,.5), inset 0 6px 0 rgba(255,255,255,.45); }
.home-how-grid { border-color: rgba(221,193,143,.2); }
.home-how-grid article { padding-top: 38px; }
.home-how-grid article>i { font-size: 22px; }
.home-how-grid h3 { font-size: 28px; }
.home-how-grid p { font-size: 11px; line-height: 1.9; }
.home-final-cta { padding-block: 130px 145px; background: radial-gradient(ellipse at 50% 45%,rgba(108,91,133,.17),transparent 54%); }
.home-final-cta h2 { max-width: 900px; }
.home-footer-v2 { min-height: 110px; }

/* STUDIO — purposeful dark workbench, strong section hierarchy and tactile controls. */
.studio-shell {
  background: radial-gradient(ellipse at 12% 8%,rgba(113,92,139,.16),transparent 32%),radial-gradient(ellipse at 94% 48%,rgba(131,93,73,.08),transparent 35%),#080a11;
}
.studio-topbar { background: rgba(7,8,14,.86); border-bottom-color: rgba(221,193,143,.13); }
.studio-layout { max-width: 1520px; grid-template-columns: 275px minmax(0,1fr); gap: clamp(36px,5vw,86px); }
.studio-sidebar { top: 106px; }
.studio-sidebar h1 { font-size: clamp(55px,5.7vw,76px); letter-spacing: -.035em; }
.studio-sidebar>p { color: rgba(231,223,211,.65); line-height: 2.05; }
.studio-step-nav a { color: rgba(231,222,209,.58); transition: color .25s,transform .25s; }
.studio-step-nav a:hover { transform: translateX(4px); }
.studio-editor { max-width: 980px; }
.studio-heading-row { border-bottom-color: rgba(221,193,143,.17); }
.studio-heading-row h2 { font-size: clamp(42px,4.4vw,56px); letter-spacing: -.02em; }
.studio-section {
  padding: clamp(23px,3vw,34px); border: 1px solid rgba(228,211,184,.12); border-radius: 9px;
  background: linear-gradient(145deg,rgba(255,255,255,.038),rgba(255,255,255,.012));
  box-shadow: 0 24px 75px rgba(0,0,0,.16), inset 0 1px rgba(255,255,255,.035);
}
.studio-section-heading h3 { font-size: 32px; }
.studio-section-heading p { font-size: 11px; line-height: 1.85; }
.studio-experience-options { gap: 14px; }
.studio-experience-option { min-height: 120px; padding: 13px; border-radius: 7px; background: rgba(5,7,12,.48); }
.studio-experience-option:hover,.studio-experience-option.is-selected { border-color: rgba(223,194,146,.7); background: linear-gradient(120deg,rgba(223,194,146,.09),rgba(255,255,255,.018)); box-shadow: 0 15px 38px rgba(0,0,0,.2); }
.studio-option-art { border-radius: 4px; }
.studio-option-art.cosmic-timeline { background: radial-gradient(ellipse at 50% 48%,#45415b 0%,#171b2c 40%,#060913 78%); }
.studio-option-art.cosmic-timeline i,.studio-option-art.cosmic-timeline b { display: none; }
.studio-option-art.cosmic-timeline em { width: 23px; height: 23px; left: calc(50% - 11px); top: calc(50% - 11px); background: radial-gradient(circle at 34% 29%,#fff7e6,#c9b6a8 28%,#6f6884 63%,#171b2a); box-shadow: 0 7px 18px rgba(0,0,0,.48),0 0 30px 10px rgba(190,168,203,.2); }
.studio-option-art.cinematic-story b { box-shadow: 0 16px 24px rgba(0,0,0,.42); }
.studio-option-art.memory-journal i,.studio-option-art.memory-journal b { box-shadow: 0 14px 25px rgba(0,0,0,.42),inset 0 1px rgba(255,255,255,.45); }
.studio-field input,.studio-field select,.studio-field textarea { border-radius: 5px; min-height: 46px; background: rgba(4,6,11,.74); }
.studio-field input:focus,.studio-field select:focus,.studio-field textarea:focus { border-color: rgba(226,198,150,.72); box-shadow: 0 0 0 3px rgba(226,198,150,.09),0 8px 24px rgba(0,0,0,.16); }
.studio-memory-card { border-radius: 7px; padding: 19px; background: linear-gradient(125deg,rgba(255,255,255,.035),rgba(255,255,255,.012)); }
.studio-upload-control { border-radius: 5px; }
.studio-add-memory { border-radius: 5px; }
.studio-save-panel { border-radius: 7px; }
.studio-save-actions button { border-radius: 4px; min-height: 40px; }
.studio-preview-overlay { background: rgba(3,5,10,.97); }

/* CINEMATIC STORY — larger film stills, deeper blacks and editorial chapter rhythm. */
.cinematic-story {
  background: radial-gradient(ellipse at 75% 20%,rgba(124,89,105,.14),transparent 42%),linear-gradient(160deg,#08090e,#101016 58%,#08090d);
}
.cinematic-header { background: linear-gradient(180deg,rgba(5,6,11,.78),transparent); border-bottom-color: rgba(231,215,192,.09); }
.cinematic-cover { padding-left: clamp(28px,13vw,190px); }
.cinematic-cover-image img { opacity: .63; filter: saturate(.78) contrast(1.06); transform: scale(1.025); }
.cinematic-cover-image:after { content:''; position:absolute; inset:0; background:radial-gradient(ellipse at 72% 47%,transparent 10%,rgba(5,6,11,.35) 70%),linear-gradient(90deg,rgba(5,6,11,.92),rgba(5,6,11,.15) 82%); }
.cinematic-cover h1 { font-size: clamp(66px,9vw,118px); letter-spacing: -.045em; text-shadow: 0 20px 65px rgba(0,0,0,.34); }
.cinematic-cover-copy>p { font-size: 13px; line-height: 2.05; color: rgba(242,232,218,.74); }
.cinematic-begin { border-radius: 3px; padding: 16px 22px; background: linear-gradient(120deg,rgba(224,193,148,.17),rgba(224,193,148,.035)); transition: transform .3s,background .3s,box-shadow .3s; }
.cinematic-begin:hover { transform: translateY(-3px); background: rgba(224,193,148,.16); box-shadow: 0 14px 34px rgba(0,0,0,.3); }
.cinematic-story-content { max-width: 1200px; padding-top: 92px; }
.cinematic-story-heading h2 { font-size: clamp(44px,6vw,70px); }
.cinematic-chapter { gap: clamp(34px,6vw,88px); margin-block: 78px; }
.cinematic-chapter-photo { border-radius: 5px; overflow: hidden; box-shadow: 0 30px 75px rgba(0,0,0,.38); transform: perspective(1200px) rotateY(-3deg); }
.cinematic-chapter.is-reversed .cinematic-chapter-photo { transform: perspective(1200px) rotateY(3deg); }
.cinematic-chapter-photo img { transition: transform .9s cubic-bezier(.2,.7,.2,1),filter .7s; }
.cinematic-chapter:hover .cinematic-chapter-photo img { transform: scale(1.045); filter: saturate(1.03); }
.cinematic-chapter-copy h3 { font-size: clamp(34px,4.6vw,54px); }
.cinematic-ending { padding-block: 100px 120px; }

/* MEMORY JOURNAL — tactile paper, convincing object shadows and less UI-like cards. */
.memory-journal {
  background: radial-gradient(ellipse at 50% 3%,#6c5140,#2d211b 47%,#120f0e 100%);
}
.journal-header { background: linear-gradient(180deg,rgba(20,14,11,.35),transparent); }
.journal-cover-book {
  border-radius: 3px 8px 8px 3px;
  background: linear-gradient(90deg,#493126 0%,#906c4c 2%,#cdb99c 3%,#f0e4d1 9%,#e5d5bd 100%);
  box-shadow: 24px 32px 62px rgba(0,0,0,.54),inset 7px 0 13px rgba(57,34,23,.34),inset 0 1px rgba(255,255,255,.88);
  transform: rotateY(-8deg) rotateX(1deg);
  transform-style: preserve-3d;
}
.journal-cover-book:after { content:''; position:absolute; inset:9px 11px 9px 34px; border:1px solid rgba(130,93,60,.2); pointer-events:none; }
.journal-cover-ornament { text-shadow: 0 2px 0 rgba(255,255,255,.42); }
.journal-pages { max-width: 1220px; }
.journal-intro-note {
  max-width: 720px; border-radius: 2px;
  background: linear-gradient(135deg,#f0e6d7,#dfceb7);
  box-shadow: 0 28px 65px rgba(0,0,0,.28),inset 0 1px rgba(255,255,255,.8);
}
.journal-memory-grid { column-gap: 7%; row-gap: 82px; }
.journal-memory { gap: clamp(18px,3vw,34px); }
.journal-polaroid {
  border-radius: 2px; padding: 12px 12px 19px;
  box-shadow: 0 24px 52px rgba(0,0,0,.38),inset 0 1px rgba(255,255,255,.9);
  transform-style: preserve-3d;
}
.journal-polaroid-photo { background: #796653; }
.journal-polaroid-photo img { transition: transform .85s cubic-bezier(.2,.7,.2,1),filter .6s; filter: saturate(.87) contrast(1.04); }
.journal-polaroid:hover .journal-polaroid-photo img { transform: scale(1.06); filter: saturate(1.02); }
.journal-polaroid-caption { font-size: 18px; }
.journal-memory-note { color: #f0dfc9; }
.journal-memory-note p { font-size: 16px; line-height: 1.9; }
.journal-last-page { border-color: rgba(231,210,185,.24); }

/* BIRTHDAY — a sculpted celebration, less clip-art and more boutique patisserie. */
.birthday-experience {
  background: radial-gradient(ellipse at 72% 26%,rgba(159,109,131,.22),transparent 36%),radial-gradient(ellipse at 16% 78%,rgba(155,114,76,.13),transparent 36%),linear-gradient(145deg,#090910,#15101a 55%,#090a10);
}
.birthday-orbit { border-color: transparent !important; background: radial-gradient(ellipse,transparent 44%,rgba(228,202,170,.035) 57%,transparent 71%); filter: blur(8px); }
.birthday-art-halo {
  border-color: rgba(226,202,170,.1);
  background: radial-gradient(circle at 50% 48%,rgba(215,173,155,.18),rgba(147,113,146,.1) 43%,transparent 72%);
  box-shadow: inset 0 0 100px rgba(221,193,143,.05),0 0 110px rgba(166,124,143,.12);
}
.birthday-art-halo:before,.birthday-art-halo:after { border-color: rgba(226,207,180,.07); }
.birthday-cake { transform-style: preserve-3d; filter: drop-shadow(0 42px 42px rgba(0,0,0,.5)); }
.birthday-cake-tier {
  position: relative; border: 1px solid rgba(255,244,225,.25);
  background: linear-gradient(100deg,#8f625f 0%,#d7b49c 18%,#f0dfcc 48%,#b98e82 82%,#79525a 100%);
  box-shadow: inset 0 7px 14px rgba(255,255,255,.25),inset 0 -10px 15px rgba(70,38,45,.2),0 17px 30px rgba(0,0,0,.28);
}
.birthday-cake-tier-top { width: 154px; height: 67px; border-radius: 15px 15px 20px 20px; transform: translateZ(26px); }
.birthday-cake-tier-bottom { width: 218px; height: 83px; margin-top: -5px; border-radius: 18px 18px 24px 24px; background: linear-gradient(100deg,#a67f70 0%,#efddc8 25%,#f7e9d7 52%,#bc9281 88%,#72515a 100%); }
.birthday-cake-top { width: 165px; height: 34px; border: 1px solid rgba(255,255,255,.38); background: radial-gradient(ellipse at 50% 24%,#fff1df,#d8bda7 75%); box-shadow: 0 7px 14px rgba(0,0,0,.18); }
.birthday-cake-plate { width: 250px; height: 23px; border-radius: 50%; background: linear-gradient(180deg,#f0dfcc,#9b7d7e 58%,#4c3b48); box-shadow: 0 16px 24px rgba(0,0,0,.36),inset 0 2px rgba(255,255,255,.58); }
.birthday-cake-tier span { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); color: rgba(255,245,226,.9); text-shadow: 0 2px 10px rgba(89,52,53,.3); }
.birthday-candles i { box-shadow: inset 2px 0 3px rgba(255,255,255,.38),0 0 12px rgba(255,222,177,.09); }
.birthday-memory-card { border-radius: 5px; background: linear-gradient(145deg,rgba(255,255,255,.065),rgba(255,255,255,.018)); box-shadow: 0 22px 55px rgba(0,0,0,.22); transition: transform .4s,box-shadow .4s,border-color .4s; }
.birthday-memory-card:hover { transform: translateY(-7px) rotateX(2deg); box-shadow: 0 32px 70px rgba(0,0,0,.34); }
.birthday-memory-photo { overflow: hidden; }
.birthday-memory-photo img { transition: transform .9s cubic-bezier(.2,.7,.2,1); }
.birthday-memory-card:hover .birthday-memory-photo img { transform: scale(1.05); }
.birthday-letter { border-radius: 6px; box-shadow: 0 25px 70px rgba(0,0,0,.2); }
.birthday-wish { border-radius: 6px; }

/* Common motion and responsive tuning. */
@keyframes pu-nebula-breathe { 0%,100% { opacity:.7; transform:translateZ(-65px) scale(.96); } 50% { opacity:1; transform:translateZ(-65px) scale(1.05); } }
@keyframes pu-core-hover { 0%,100% { margin-top:0; } 50% { margin-top:-13px; } }
@keyframes pu-photo-back { 0%,100% { transform:rotateY(-15deg) rotateZ(8deg) translate3d(0,0,85px); } 50% { transform:rotateY(-10deg) rotateZ(5deg) translate3d(0,-12px,105px); } }
@keyframes pu-photo-front { 0%,100% { transform:rotateY(13deg) rotateZ(-7deg) translate3d(0,0,125px); } 50% { transform:rotateY(9deg) rotateZ(-4deg) translate3d(0,12px,145px); } }
@media (max-width: 980px) {
  .home-hero-v2 { grid-template-columns:minmax(0,1fr) minmax(330px,.85fr); width:calc(100% - 48px); gap:20px; }
  .home-hero-art { min-height:500px; }
  .home-art-core { width:145px; height:145px; }
  .home-photo-frame { width:158px; }
  .home-photo-image { height:170px; }
  .home-experience-row { grid-template-columns:minmax(260px,.95fr) minmax(0,1.05fr); min-height:310px; }
  .home-experience-art { min-height:310px; }
}
@media (max-width: 720px) {
  .home-nav-v2 { min-height:68px; padding-inline:18px; }
  .home-nav-v2 nav { display:none; }
  .home-nav-cta { padding:10px 12px; font-size:9px; }
  .home-hero-v2 { width:calc(100% - 38px); min-height:0; grid-template-columns:1fr; padding:72px 0 44px; gap:10px; }
  .home-hero-copy-v2 h1 { font-size:clamp(64px,17vw,92px); }
  .home-hero-copy-v2>p { font-size:12px; line-height:1.9; }
  .home-hero-art { min-height:410px; margin-top:6px; }
  .home-art-core { width:116px; height:116px; }
  .home-art-core b { font-size:11px; }
  .home-photo-frame { width:128px; padding:7px 7px 11px; }
  .home-photo-image { height:138px; }
  .home-photo-frame-back { top:7%; right:2%; }
  .home-photo-frame-front { left:1%; bottom:7%; }
  .home-statement { width:calc(100% - 36px); padding:50px 0 64px; }
  .home-experiences-v2,.home-how { width:calc(100% - 36px); padding-block:62px 72px; }
  .home-section-heading { display:block; margin-bottom:30px; }
  .home-section-heading>p { margin-top:20px; font-size:11px; }
  .home-experience-row { grid-template-columns:1fr; border-radius:7px; }
  .home-experience-art { min-height:245px; }
  .home-experience-info { padding:27px 23px 31px; }
  .home-experience-info h3 { font-size:38px; }
  .home-birthday-feature { width:calc(100% - 36px); grid-template-columns:1fr; gap:15px; padding:25px 22px 32px; }
  .home-birthday-art { min-height:250px; }
  .home-birthday-cake { transform:scale(.8) rotateX(8deg) rotateY(-10deg); }
  .home-how-grid { grid-template-columns:1fr; }
  .home-how-grid article,.home-how-grid article+article { min-height:0; padding:24px 0; border-left:0; border-bottom:1px solid rgba(221,193,143,.13); }
  .home-how-grid article:last-child { border-bottom:0; }
  .home-final-cta { padding:82px 20px 95px; }
  .home-footer-v2 { width:calc(100% - 36px); min-height:0; padding:25px 0; flex-wrap:wrap; }
  .home-footer-v2 p { order:3; width:100%; margin:0; }
  .home-footer-v2>div { gap:14px; }
  .studio-layout { grid-template-columns:1fr; padding-top:22px; }
  .studio-sidebar { position:relative; top:auto; padding:10px 0 20px; }
  .studio-sidebar h1 { font-size:51px; margin:12px 0; }
  .studio-sidebar>p { max-width:560px; }
  .studio-step-nav { display:flex; flex-wrap:wrap; gap:10px 20px; margin-top:20px; }
  .studio-step-nav a { border:0; }
  .studio-section { padding:21px 16px; margin-top:13px; }
  .studio-experience-options { grid-template-columns:1fr; }
  .studio-form-grid { grid-template-columns:1fr; }
  .studio-field-wide { grid-column:auto; }
  .birthday-header { width:calc(100% - 36px); }
  .birthday-hero { width:calc(100% - 38px); grid-template-columns:1fr; min-height:0; padding:60px 0 70px; gap:0; }
  .birthday-hero-art { min-height:390px; }
  .birthday-cake { transform:scale(.82); }
  .cinematic-cover { padding:105px 24px 75px; }
  .cinematic-cover h1 { font-size:clamp(58px,14vw,90px); }
  .cinematic-story-content { padding:55px 20px 70px; }
  .cinematic-chapter { grid-template-columns:1fr; margin-block:48px; gap:24px; }
  .cinematic-chapter.is-reversed { direction:ltr; }
  .journal-pages { padding:45px 17px 72px; }
  .journal-intro-note { padding:29px 20px 35px; margin-bottom:58px; }
  .journal-memory-grid { grid-template-columns:1fr; row-gap:48px; }
  .journal-memory,.journal-memory:nth-child(odd),.journal-memory:nth-child(even) { justify-self:stretch; flex-direction:column; align-items:center; gap:16px; }
  .journal-polaroid { width:min(330px,86vw); flex-basis:auto; }
  .journal-polaroid-photo { height:clamp(230px,70vw,340px); }
  .journal-memory-note { max-width:330px; width:100%; text-align:center; }
}
@media (prefers-reduced-motion: reduce) {
  .home-art-core,.home-photo-frame,.home-hero-art:before,.birthday-art-halo,.birthday-cake { animation:none !important; }
  .home-primary-cta,.home-experience-row,.birthday-memory-card,.cinematic-chapter-photo img { transition:none !important; }
}
'@

# Write a backup only after all guards and replacements succeed.
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
Copy-Item -LiteralPath (Get-ProjectPath $cssPath) -Destination (Join-Path $backupRoot 'globals.css') -Force
Copy-Item -LiteralPath (Get-ProjectPath $cosmicPath) -Destination (Join-Path $backupRoot 'cosmic-timeline.tsx') -Force

$css = $css.TrimEnd() + "`r`n" + $cssAddition + "`r`n"
Write-ProjectFile $cssPath $css
Write-ProjectFile $cosmicPath $cosmic

Write-Host ''
Write-Host 'Immersive Design V3 uygulandi.' -ForegroundColor Green
Write-Host "Yedek klasoru: $backupRoot"
Write-Host 'Degisen dosyalar:'
Write-Host "  $cssPath"
Write-Host "  $cosmicPath"
Write-Host ''
Write-Host 'TypeScript kontrolu basliyor...'
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript kontrolu basarisiz. Yedekler korunuyor.' }
Write-Host ''
Write-Host 'Production build basliyor...'
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Production build basarisiz. Yedekler korunuyor.' }
Write-Host ''
Write-Host 'Tamamlandi: Immersive Design V3; typecheck ve production build basarili.' -ForegroundColor Green

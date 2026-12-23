$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$cosmicPath = 'src/components/universe/cosmic-timeline.tsx'
$cssPath = 'src/app/globals.css'
$cosmicFull = Join-Path $projectRoot ($cosmicPath -replace '/', '\')
$cssFull = Join-Path $projectRoot ($cssPath -replace '/', '\')
if (-not (Test-Path -LiteralPath $cosmicFull)) { throw "$cosmicPath bulunamadi." }
if (-not (Test-Path -LiteralPath $cssFull)) { throw "$cssPath bulunamadi." }

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$cosmic = [System.IO.File]::ReadAllText($cosmicFull)
$css = [System.IO.File]::ReadAllText($cssFull)
$marker = 'PU_COSMIC_DEEP_SPACE_V4'
if ($cosmic.Contains($marker) -or $css.Contains('PROJECT UNIVERSE — COSMIC DEEP SPACE V4')) {
  throw 'Cosmic Deep Space V4 zaten uygulanmis. Tekrar uygulanmadi.'
}
foreach ($required in @('interface CometRig', 'const tailSegments = 46;', 'const updateComet =', 'const meetingRing =', 'className="universe-memory-rail"')) {
  if (-not $cosmic.Contains($required)) { throw "Beklenen kaynak bolumu bulunamadi: $required. Dosyalara dokunulmadan durduruldu." }
}

function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalized = $content.Replace("`r`n", "`n")
  $old = $oldText.Replace("`r`n", "`n")
  $new = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalized, [regex]::Escape($old))).Count
  if ($count -ne $expectedCount) { throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Dosyalara dokunulmadan durduruldu." }
  $result = $normalized.Replace($old, $new)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

# Accept either the untouched comet implementation or the previous V3 refinement.
if (-not $cosmic.Contains('PU_IMMERSIVE_COMET_TUNING_V3')) {
  $oldTrack = @'
  const track = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 144, 0.008, 5, false),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  pathGroup.add(track);

'@
  $cosmic = Replace-Exactly $cosmic $oldTrack '' 1 'Static full-length comet track'
  $cosmic = Replace-Exactly $cosmic 'new THREE.SphereGeometry(0.065, 18, 18)' 'new THREE.SphereGeometry(0.032, 24, 24)' 1 'Comet core size'
  $cosmic = Replace-Exactly $cosmic '    opacity: 0.94,' '    opacity: 0.58,' 1 'Comet halo opacity'
  $cosmic = Replace-Exactly $cosmic '  halo.scale.set(0.88, 0.88, 1);' '  halo.scale.set(0.68, 0.68, 1);' 1 'Comet halo scale'
  $cosmic = Replace-Exactly $cosmic '    opacity: 0.3,' '    opacity: 0.16,' 1 'Comet flare opacity'
  $cosmic = Replace-Exactly $cosmic '  flare.scale.set(0.34, 0.34, 1);' '  flare.scale.set(0.22, 0.22, 1);' 1 'Comet flare scale'
  $cosmic = Replace-Exactly $cosmic '      const pulse = 1 + Math.sin(time * 2.05 + phase) * 0.085;' '      const pulse = 1 + Math.sin(time * 1.35 + phase) * 0.035;' 1 'Comet pulse'
  $cosmic = Replace-Exactly $cosmic '      comet.halo.scale.set(0.9 * pulse, 0.9 * pulse, 1);' '      comet.halo.scale.set(0.68 * pulse, 0.68 * pulse, 1);' 1 'Comet halo animation'
  $cosmic = Replace-Exactly $cosmic '      const tailStart = Math.max(0, clamped - 0.2);' '      const tailStart = Math.max(0, clamped - 0.105);' 1 'Comet tail length'
  $cosmic = Replace-Exactly $cosmic '      (comet.tail.material as THREE.LineBasicMaterial).opacity = 0.88 * Math.min(1, clamped * 7);' '      (comet.tail.material as THREE.LineBasicMaterial).opacity = 0.22 * Math.min(1, clamped * 7);' 1 'Comet tail opacity'
  $cosmic = Replace-Exactly $cosmic 'export function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {' "/* PU_IMMERSIVE_COMET_TUNING_V3: two soft, short wakes; no full-screen rail. */`nexport function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {" 1 'V3 baseline marker'
} else {
  foreach ($required in @('new THREE.SphereGeometry(0.032, 24, 24)', 'tailStart = Math.max(0, clamped - 0.105)', 'opacity = 0.22 * Math.min(1, clamped * 7)')) {
    if (-not $cosmic.Contains($required)) { throw "V3 kaynak durumu beklenen yapida degil: $required. Dosyalara dokunulmadan durduruldu." }
  }
}

# Build all component changes in memory before writing anything.
$oldRigFields = @'
  tailGeometry: THREE.BufferGeometry;
  tail: THREE.Line;
}
'@
$newRigFields = @'
  tailGeometry: THREE.BufferGeometry;
  tail: THREE.Line;
  dustGeometry: THREE.BufferGeometry;
  dust: THREE.Points;
}
'@
$cosmic = Replace-Exactly $cosmic $oldRigFields $newRigFields 1 'CometRig particle fields'

$oldWakeInsert = @'
  pathGroup.add(tail);

  const head = new THREE.Group();
'@
$newWakeInsert = @'
  pathGroup.add(tail);

  // A soft volumetric wake: a cloud of tiny luminous particles, not a rigid rail.
  const dustCount = 54;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeometry.setDrawRange(0, 0);
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
    map: glowTexture,
    color: colorHex,
    size: 0.105,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  }));
  pathGroup.add(dust);

  const head = new THREE.Group();
'@
$cosmic = Replace-Exactly $cosmic $oldWakeInsert $newWakeInsert 1 'Volumetric comet wake'

$cosmic = Replace-Exactly $cosmic 'return { curve, head, halo, core, tailGeometry, tail };' 'return { curve, head, halo, core, tailGeometry, tail, dustGeometry, dust };' 1 'CometRig return fields'

$oldStarInsert = @'
    scene.add(stars);

    const nebulaTextureCanvas = document.createElement('canvas');
'@
$newStarInsert = @'
    scene.add(stars);

    // A farther, quieter star layer gives the camera real depth during exploration.
    const depthStarCount = 520;
    const depthStarPositions = new Float32Array(depthStarCount * 3);
    for (let index = 0; index < depthStarCount; index += 1) {
      const radius = 7 + Math.random() * 25;
      const angle = Math.random() * Math.PI * 2;
      depthStarPositions[index * 3] = Math.cos(angle) * radius;
      depthStarPositions[index * 3 + 1] = (Math.random() - 0.5) * 20;
      depthStarPositions[index * 3 + 2] = -22 - Math.random() * 24;
    }
    const depthStarGeometry = new THREE.BufferGeometry();
    depthStarGeometry.setAttribute('position', new THREE.BufferAttribute(depthStarPositions, 3));
    const depthStars = new THREE.Points(depthStarGeometry, new THREE.PointsMaterial({
      color: universe.theme.secondary,
      size: 0.052,
      transparent: true,
      opacity: 0.42,
      sizeAttenuation: true,
      depthWrite: false,
    }));
    scene.add(depthStars);

    const nebulaTextureCanvas = document.createElement('canvas');
'@
$cosmic = Replace-Exactly $cosmic $oldStarInsert $newStarInsert 1 'Far depth starfield'

$oldStarMotion = @'
      stars.rotation.y = Math.sin(time * 0.018) * 0.025;
      stars.rotation.x = Math.cos(time * 0.013) * 0.012;
      nebulae.rotation.z = Math.sin(time * 0.012) * 0.008;
'@
$newStarMotion = @'
      stars.rotation.y = Math.sin(time * 0.018) * 0.025;
      stars.rotation.x = Math.cos(time * 0.013) * 0.012;
      depthStars.rotation.y = -time * 0.008;
      depthStars.rotation.x = Math.sin(time * 0.011) * 0.006;
      sceneGroup.rotation.y = Math.sin(time * 0.075) * 0.012;
      sceneGroup.rotation.x = Math.cos(time * 0.061) * 0.006;
      nebulae.rotation.z = Math.sin(time * 0.012) * 0.008;
'@
$cosmic = Replace-Exactly $cosmic $oldStarMotion $newStarMotion 1 'Layered starfield parallax'

$oldDustUpdate = @'
      (comet.tail.material as THREE.LineBasicMaterial).opacity = 0.22 * Math.min(1, clamped * 7);
    };
'@
$newDustUpdate = @'
      (comet.tail.material as THREE.LineBasicMaterial).opacity = 0.22 * Math.min(1, clamped * 7);

      // Dust is spread gently around the curve; older particles drift wider and dimmer.
      const dustPositions = comet.dustGeometry.attributes.position as THREE.BufferAttribute;
      for (let index = 0; index < 54; index += 1) {
        const age = index / 53;
        const dustProgress = Math.max(0, clamped - age * 0.11);
        const dustPoint = comet.curve.getPointAt(dustProgress);
        const dustTangent = comet.curve.getTangentAt(dustProgress);
        const spread = 0.012 + age * 0.075;
        const drift = Math.sin(time * 0.72 + index * 1.91 + phase) * spread;
        const depthDrift = Math.cos(time * 0.58 + index * 2.37 + phase) * (0.012 + age * 0.038);
        dustPositions.setXYZ(
          index,
          dustPoint.x - dustTangent.y * drift,
          dustPoint.y + dustTangent.x * drift,
          dustPoint.z + depthDrift,
        );
      }
      dustPositions.needsUpdate = true;
      comet.dustGeometry.setDrawRange(0, clamped > 0.008 ? Math.max(2, Math.floor(Math.min(1, clamped * 7) * 54)) : 0);
      (comet.dust.material as THREE.PointsMaterial).opacity = 0.27 * Math.min(1, clamped * 6);
    };
'@
$cosmic = Replace-Exactly $cosmic $oldDustUpdate $newDustUpdate 1 'Dynamic comet dust animation'

# Add a soft 3D bloom and a second, slower ring at the meeting point.
$oldMeeting = @'
    meetingRing.position.set(0, 1.62, 0);
    sceneGroup.add(meetingRing);

    const clock = new THREE.Clock();
'@
$newMeeting = @'
    meetingRing.position.set(0, 1.62, 0);
    sceneGroup.add(meetingRing);

    const meetingOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.352, 96),
      new THREE.MeshBasicMaterial({ color: secondColor, transparent: true, opacity: 0.075, side: THREE.DoubleSide, depthWrite: false }),
    );
    meetingOuterRing.position.set(0, 1.62, -0.035);
    sceneGroup.add(meetingOuterRing);

    const meetingHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture,
      color: firstColor,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    meetingHalo.position.set(0, 1.62, -0.06);
    meetingHalo.scale.set(1.55, 1.55, 1);
    sceneGroup.add(meetingHalo);

    const clock = new THREE.Clock();
'@
$cosmic = Replace-Exactly $cosmic $oldMeeting $newMeeting 1 'Meeting point layered 3D bloom'

$oldMeetingMotion = @'
      meetingRing.rotation.z = time * 0.055;
      (meetingRing.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(time * 1.1) * 0.04;
'@
$newMeetingMotion = @'
      meetingRing.rotation.z = time * 0.055;
      meetingOuterRing.rotation.z = -time * 0.024;
      const meetingPulse = 1 + Math.sin(time * 0.72) * 0.035;
      meetingRing.scale.setScalar(meetingPulse);
      meetingOuterRing.scale.setScalar(1 + Math.sin(time * 0.52 + 0.8) * 0.025);
      meetingHalo.scale.set(1.48 * meetingPulse, 1.48 * meetingPulse, 1);
      (meetingRing.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(time * 0.82) * 0.035;
      (meetingHalo.material as THREE.SpriteMaterial).opacity = 0.085 + (Math.sin(time * 0.72) + 1) * 0.025;
'@
$cosmic = Replace-Exactly $cosmic $oldMeetingMotion $newMeetingMotion 1 'Meeting point breathing animation'

$cosmic = Replace-Exactly $cosmic "export function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {" "/* $marker`: two actors, volumetric wakes, layered convergence bloom. */`nexport function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {" 1 'V4 component marker'

# Refine the actual experience controls and composition without changing its interaction model.
$cssAddition = @'

/* PROJECT UNIVERSE — COSMIC DEEP SPACE V4
   A more cinematic observatory: layered depth, soft 3D wakes and tactile memory controls. */
.universe-screen {
  background:
    radial-gradient(ellipse at 50% 44%, color-mix(in srgb,var(--universe-accent),transparent 92%), transparent 46%),
    radial-gradient(ellipse at 18% 76%, rgba(95,82,130,.12), transparent 36%),
    var(--universe-bg);
}
.universe-canvas {
  filter: saturate(1.12) contrast(1.045);
  cursor: grab;
}
.universe-canvas:active { cursor: grabbing; }
.universe-vignette {
  background:
    radial-gradient(ellipse at 50% 46%,transparent 18%,rgba(2,3,9,.12) 54%,rgba(2,3,9,.68) 100%),
    linear-gradient(180deg,rgba(2,3,9,.5),transparent 22%,transparent 68%,rgba(2,3,9,.48));
}
.universe-grain { opacity: .026; }
.universe-topbar {
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(232,218,194,.075);
  background: linear-gradient(180deg,rgba(5,6,13,.36),transparent);
}
.universe-brand { color: rgba(226,215,195,.56); letter-spacing: .31em; }
.universe-brand strong { font-size: 25px; text-shadow: 0 4px 24px rgba(0,0,0,.35); }
.universe-axis { gap: 10px; color: rgba(226,215,195,.34); font-size: 7px; letter-spacing: .22em; }
.universe-axis i { height: 112px; opacity: .35; }
.universe-convergence {
  top: 17%;
  min-width: min(440px,calc(100vw - 44px));
  padding: 18px 28px 20px;
  border: 1px solid rgba(231,201,140,.13);
  background: radial-gradient(ellipse at 50% 0%,rgba(231,201,140,.1),rgba(7,8,15,.16) 72%);
  backdrop-filter: blur(10px);
  box-shadow: 0 18px 65px rgba(0,0,0,.16),inset 0 1px rgba(255,255,255,.035);
}
.universe-convergence strong { font-size: clamp(19px,2.4vw,26px); letter-spacing: .27em; }
.universe-convergence span { font-size: 8px; letter-spacing: .2em; line-height: 1.7; }
.universe-memory-rail {
  width: min(900px,calc(100vw - 48px));
  gap: 9px;
  padding: 15px 18px 17px;
  border: 1px solid rgba(231,201,140,.105);
  border-radius: 4px;
  background: linear-gradient(135deg,rgba(9,11,19,.74),rgba(9,10,17,.42));
  box-shadow: 0 18px 55px rgba(0,0,0,.2),inset 0 1px rgba(255,255,255,.035);
  backdrop-filter: blur(18px);
}
.universe-memory-label { color: rgba(226,215,195,.48); letter-spacing: .29em; margin-bottom: 5px; }
.universe-memory-chip {
  border-radius: 2px;
  border-color: rgba(231,201,140,.16);
  background: linear-gradient(145deg,rgba(255,255,255,.055),rgba(255,255,255,.012));
  box-shadow: inset 0 1px rgba(255,255,255,.04),0 5px 14px rgba(0,0,0,.12);
  padding: 10px 14px;
  transition: opacity .65s,transform .65s,border-color .25s,background .25s,box-shadow .25s;
}
.universe-memory-chip:not(:disabled):hover,
.universe-memory-chip.is-active {
  transform: translateY(-3px);
  border-color: color-mix(in srgb,var(--universe-accent),transparent 34%);
  background: linear-gradient(145deg,rgba(231,201,140,.15),rgba(231,201,140,.045));
  box-shadow: 0 9px 25px rgba(0,0,0,.24),0 0 24px color-mix(in srgb,var(--universe-accent),transparent 91%);
}
.universe-hint { color: rgba(226,215,195,.43); letter-spacing: .25em; }
.universe-intro {
  background:
    radial-gradient(ellipse at 50% 46%,rgba(118,100,143,.15),transparent 42%),
    radial-gradient(ellipse at center,rgba(12,13,22,.54),rgba(2,3,9,.93));
  backdrop-filter: blur(2px);
}
.universe-intro-inner {
  position: relative;
  padding: clamp(34px,5vw,58px) clamp(28px,5vw,64px);
  border: 1px solid rgba(231,201,140,.16);
  background: linear-gradient(145deg,rgba(20,21,32,.36),rgba(6,7,13,.16));
  box-shadow: 0 28px 100px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.045);
  backdrop-filter: blur(14px);
}
.universe-intro-inner:before,.universe-intro-inner:after {
  content: ''; position: absolute; width: 34px; height: 34px; pointer-events: none;
  border-color: rgba(231,201,140,.5); border-style: solid;
}
.universe-intro-inner:before { top: -1px; left: -1px; border-width: 1px 0 0 1px; }
.universe-intro-inner:after { right: -1px; bottom: -1px; border-width: 0 1px 1px 0; }
.universe-eyebrow { letter-spacing: .31em; }
.universe-intro h1 { font-size: clamp(52px,8.4vw,86px); text-shadow: 0 8px 38px rgba(0,0,0,.44); }
.universe-intro p { max-width: 390px; margin-inline: auto; font-size: 12px; }
.universe-enter {
  position: relative; overflow: hidden;
  min-width: 190px;
  border-radius: 2px;
  background: linear-gradient(110deg,rgba(231,201,140,.15),rgba(231,201,140,.045));
  box-shadow: inset 0 1px rgba(255,255,255,.07),0 12px 34px rgba(0,0,0,.18);
  letter-spacing: .2em;
}
.universe-enter:hover { transform: translateY(-2px); box-shadow: 0 14px 35px rgba(0,0,0,.25),0 0 32px rgba(231,201,140,.11); }
.universe-memory-panel {
  border-radius: 3px;
  border-color: rgba(231,201,140,.24);
  background: linear-gradient(150deg,rgba(17,18,27,.94),rgba(7,8,14,.91));
  box-shadow: 0 35px 110px rgba(0,0,0,.55),inset 0 1px rgba(255,255,255,.055);
}
.universe-memory-photo-wrap { height: 220px; }
.universe-memory-panel h2 { font-size: 39px; }
@media (max-width: 680px) {
  .universe-topbar { top: 16px; left: 18px; right: 18px; padding-bottom: 12px; }
  .universe-brand { font-size: 7px; }
  .universe-brand strong { max-width: 58vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 20px; }
  .universe-axis { display: none; }
  .universe-convergence { top: 15%; padding: 13px 15px; }
  .universe-convergence strong { font-size: 17px; letter-spacing: .18em; }
  .universe-memory-rail { bottom: 54px; width: calc(100vw - 24px); max-height: 28vh; overflow-y: auto; padding: 11px 10px 12px; gap: 6px; }
  .universe-memory-label { font-size: 7px; }
  .universe-memory-chip { max-width: 100%; padding: 8px 9px; font-size: 8px; }
  .universe-hint { bottom: 13px; font-size: 7px; }
  .universe-intro-inner { width: calc(100vw - 38px); padding: 35px 20px; }
  .universe-intro h1 { font-size: clamp(49px,12vw,68px); }
  .universe-intro p { font-size: 11px; }
  .universe-memory-panel { top: auto; bottom: 14px; right: 12px; width: calc(100vw - 24px); max-height: 72vh; transform: none; padding: 19px; }
  .universe-memory-photo-wrap { height: 190px; margin: -19px -19px 17px; }
  @keyframes memory-enter { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
}
@media (prefers-reduced-motion: reduce) {
  .universe-hint span,.universe-enter,.universe-memory-chip { animation: none !important; transition: none !important; }
}
'@
if ($css.Contains('PROJECT UNIVERSE — COSMIC DEEP SPACE V4')) { throw 'Cosmic V4 stilleri zaten mevcut. Dosyalara dokunulmadi.' }
$css = $css.TrimEnd() + "`n" + $cssAddition + "`n"

# Backup both exact source files, then write the fully validated in-memory versions.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\cosmic-deep-space-v4-$stamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
Copy-Item -LiteralPath $cosmicFull -Destination (Join-Path $backupRoot 'cosmic-timeline.tsx') -Force
Copy-Item -LiteralPath $cssFull -Destination (Join-Path $backupRoot 'globals.css') -Force
[System.IO.File]::WriteAllText($cosmicFull, $cosmic, $utf8NoBom)
[System.IO.File]::WriteAllText($cssFull, $css, $utf8NoBom)

Write-Host ''
Write-Host 'Cosmic Deep Space V4 uygulandi.' -ForegroundColor Green
Write-Host "Yedek: $backupRoot"
Write-Host 'TypeScript kontrolu basliyor...'
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript kontrolu basarisiz. Yedekler korunuyor.' }
Write-Host 'Production build basliyor...'
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Production build basarisiz. Yedekler korunuyor.' }
Write-Host ''
Write-Host 'Tamamlandi: Cosmic Timeline V4, typecheck ve build basarili.' -ForegroundColor Green

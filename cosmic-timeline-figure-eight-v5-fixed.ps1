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
$componentV4 = $cosmic.Contains('PU_COSMIC_DEEP_SPACE_V4')
$styleV4 = $css.Contains('PROJECT UNIVERSE — COSMIC DEEP SPACE V4')
$markerV5 = 'PU_COSMIC_FIGURE_EIGHT_V5'
if ($cosmic.Contains($markerV5) -or $css.Contains('PROJECT UNIVERSE — COSMIC FIGURE EIGHT V5')) {
  throw 'Figure Eight V5 zaten uygulanmis. Tekrar uygulanmadi.'
}
if (-not $componentV4) {
  throw 'Cosmic V4 TypeScript sahnesi bulunamadi. Dosyalara dokunulmadi; once V4 sahnesi uygulanmali.'
}

foreach ($required in @(
  'const depthStarCount = 520;',
  'const dustCount = 54;',
  'meetingOuterRing',
  'meetingHalo',
  'const firstColor',
  'const secondColor',
  'const clock = new THREE.Clock();'
)) {
  if (-not $cosmic.Contains($required)) { throw "Beklenen V4 kaynak bolumu bulunamadi: $required. Dosyalara dokunulmadan durduruldu." }
}
if ($cosmic.Contains('const figureEightRigs =')) { throw 'Figure-eight yildiz duzeni kismen zaten eklenmis. Cakisma riskinden dolayi durduruldu.' }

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

# The installed V4 scene already contains its depth/parallax update. Replace that exact
# block with the V5 extension so the two new stars actually animate on each frame.
$oldV4StarMotion = @'
      stars.rotation.y = Math.sin(time * 0.018) * 0.025;
      stars.rotation.x = Math.cos(time * 0.013) * 0.012;
      depthStars.rotation.y = -time * 0.008;
      depthStars.rotation.x = Math.sin(time * 0.011) * 0.006;
      sceneGroup.rotation.y = Math.sin(time * 0.075) * 0.012;
      sceneGroup.rotation.x = Math.cos(time * 0.061) * 0.006;
      nebulae.rotation.z = Math.sin(time * 0.012) * 0.008;
'@
$newV5StarMotion = @'
      stars.rotation.y = Math.sin(time * 0.018) * 0.025;
      stars.rotation.x = Math.cos(time * 0.013) * 0.012;
      depthStars.rotation.y = -time * 0.008;
      depthStars.rotation.x = Math.sin(time * 0.011) * 0.006;
      sceneGroup.rotation.y = Math.sin(time * 0.075) * 0.012;
      sceneGroup.rotation.x = Math.cos(time * 0.061) * 0.006;

      // Both stars follow the same upright lemniscate, half a turn apart.
      // The whole figure-eight slowly travels upward and softly fades at the loop edges.
      const orbitTime = time * 0.92;
      const riseProgress = (time * 0.036) % 1;
      const riseY = -3.25 + riseProgress * 6.5;
      const edgeFade = Math.min(
        THREE.MathUtils.smoothstep(riseProgress, 0, 0.09),
        1 - THREE.MathUtils.smoothstep(riseProgress, 0.91, 1),
      );
      figureEightRigs.forEach((rig, rigIndex) => {
        const theta = orbitTime + rigIndex * Math.PI;
        const x = Math.sin(theta * 2) * 0.62;
        const y = riseY + Math.cos(theta) * 0.48;
        const z = -0.62 + Math.sin(theta) * 0.045;
        const pulse = 1 + Math.sin(time * 2.1 + rigIndex * 1.7) * 0.1;

        rig.group.position.set(x, y, z);
        rig.group.rotation.z = -theta * 0.7;
        rig.group.scale.setScalar(pulse);
        (rig.halo.material as THREE.SpriteMaterial).opacity = 0.48 * edgeFade;
        (rig.trail.material as THREE.PointsMaterial).opacity = 0.19 * edgeFade;

        const trailPositions = rig.trailGeometry.attributes.position as THREE.BufferAttribute;
        for (let pointIndex = 0; pointIndex < 22; pointIndex += 1) {
          const trailAge = pointIndex / 21;
          const trailTheta = theta - trailAge * 0.92;
          trailPositions.setXYZ(
            pointIndex,
            Math.sin(trailTheta * 2) * 0.62,
            riseY + Math.cos(trailTheta) * 0.48 - trailAge * 0.12,
            -0.62 + Math.sin(trailTheta) * 0.045,
          );
        }
        trailPositions.needsUpdate = true;
        rig.trailGeometry.setDrawRange(0, edgeFade > 0.025 ? 22 : 0);
        rig.group.visible = edgeFade > 0.015;
        rig.trail.visible = edgeFade > 0.015;
      });

      nebulae.rotation.z = Math.sin(time * 0.012) * 0.008;
'@
$cosmic = Replace-Exactly $cosmic $oldV4StarMotion $newV5StarMotion 1 'V4 star motion to figure-eight motion'

# Create two tiny 3D companion stars with particle trails. The existing two main comets remain unchanged.
$oldEightAnchor = @'
    meetingHalo.position.set(0, 1.62, -0.06);
    meetingHalo.scale.set(1.55, 1.55, 1);
    sceneGroup.add(meetingHalo);

    const clock = new THREE.Clock();
'@
$newEightAnchor = @'
    meetingHalo.position.set(0, 1.62, -0.06);
    meetingHalo.scale.set(1.55, 1.55, 1);
    sceneGroup.add(meetingHalo);

    // PU_COSMIC_FIGURE_EIGHT_V5: two companion stars trace a vertical infinity loop while ascending.
    const figureEightRigs = [firstColor, secondColor].map((colorHex) => {
      const starGroup = new THREE.Group();
      const starCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 18, 18),
        new THREE.MeshBasicMaterial({ color: colorHex }),
      );
      starGroup.add(starCore);

      const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: colorHex,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      starGlow.scale.set(0.34, 0.34, 1);
      starGroup.add(starGlow);
      sceneGroup.add(starGroup);

      const trailCount = 22;
      const trailPositions = new Float32Array(trailCount * 3);
      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeometry.setDrawRange(0, 0);
      const trail = new THREE.Points(trailGeometry, new THREE.PointsMaterial({
        map: glowTexture,
        color: colorHex,
        size: 0.075,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      sceneGroup.add(trail);
      return { group: starGroup, halo: starGlow, trailGeometry, trail };
    });

    const clock = new THREE.Clock();
'@
$cosmic = Replace-Exactly $cosmic $oldEightAnchor $newEightAnchor 1 'Figure-eight companion star rig'

# Restore the V4 experience CSS if its TypeScript half was already present but CSS was missing.
if (-not $styleV4) {
$cssV4Addition = @'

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
  $css = $css.TrimEnd() + "`n" + $cssV4Addition + "`n"
}
if (-not $css.Contains('PROJECT UNIVERSE — COSMIC FIGURE EIGHT V5')) {
$cssV5Addition = @'
/* PROJECT UNIVERSE — COSMIC FIGURE EIGHT V5
   Two companion stars trace a vertical infinity loop and rise through the scene. */
.universe-canvas { filter: saturate(1.14) contrast(1.05); }
@media (prefers-reduced-motion: reduce) {
  .universe-canvas { filter: none; }
}
'@
  $css = $css.TrimEnd() + "`n" + $cssV5Addition + "`n"
}

# Backup both exact source files after every replacement has been validated in memory.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\cosmic-figure-eight-v5-fixed-$stamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
Copy-Item -LiteralPath $cosmicFull -Destination (Join-Path $backupRoot 'cosmic-timeline.tsx') -Force
Copy-Item -LiteralPath $cssFull -Destination (Join-Path $backupRoot 'globals.css') -Force
[System.IO.File]::WriteAllText($cosmicFull, $cosmic, $utf8NoBom)
[System.IO.File]::WriteAllText($cssFull, $css, $utf8NoBom)

Write-Host ''
Write-Host 'Cosmic Figure Eight V5 duzeltmesi uygulandi.' -ForegroundColor Green
Write-Host "Yedek: $backupRoot"
Write-Host 'TypeScript kontrolu basliyor...'
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript kontrolu basarisiz. Yedekler korunuyor.' }
Write-Host 'Production build basliyor...'
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Production build basarisiz. Yedekler korunuyor.' }
Write-Host ''
Write-Host 'Tamamlandi: iki eslikci yildiz dikey sekiz rotasinda donerek yukseliyor; typecheck ve build basarili.' -ForegroundColor Green

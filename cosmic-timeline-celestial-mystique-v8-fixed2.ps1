$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$targets = @(
  'src/components/universe/cosmic-timeline.tsx',
  'src/components/universe/cosmic-specials.tsx',
  'src/app/globals.css'
)
foreach ($relativePath in $targets) {
  $fullPath = Join-Path $projectRoot ($relativePath -replace '/', '\')
  if (-not (Test-Path -LiteralPath $fullPath)) { throw "Gerekli dosya bulunamadi: $relativePath" }
}

$cosmicPath = Join-Path $projectRoot 'src/components/universe/cosmic-timeline.tsx'
$specialsPath = Join-Path $projectRoot 'src/components/universe/cosmic-specials.tsx'
$cssPath = Join-Path $projectRoot 'src/app/globals.css'
$cosmic = [System.IO.File]::ReadAllText($cosmicPath)
$specials = [System.IO.File]::ReadAllText($specialsPath)
$css = [System.IO.File]::ReadAllText($cssPath)

if (-not $cosmic.Contains('PU_COSMIC_DNA_HELIX_V7')) { throw 'DNA Helix V7 temel kodu bulunamadi. Dosyalara dokunulmadi.' }
if (-not $cosmic.Contains('PU_COSMIC_HOLD_TO_MERGE_V1')) { throw 'Basili tut-birlestir kodu bulunamadi. Dosyalara dokunulmadi.' }
if (-not $specials.Contains('cosmic-sky-chart')) { throw 'O gecenin gokyuzu bileseni bulunamadi. Dosyalara dokunulmadi.' }
if ($cosmic.Contains('PU_COSMIC_CELESTIAL_MYSTIQUE_V8') -or $specials.Contains('PU_COSMIC_CELESTIAL_MYSTIQUE_V8') -or $css.Contains('PROJECT UNIVERSE — COSMIC CELESTIAL MYSTIQUE V8')) {
  throw 'Celestial Mystique V8 zaten uygulanmis. Tekrar uygulanmadi.'
}

function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalized = $content.Replace("`r`n", "`n")
  $old = $oldText.Replace("`r`n", "`n")
  $new = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalized, [regex]::Escape($old))).Count
  if ($count -ne $expectedCount) { throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Hicbir dosya yazilmadi." }
  $result = $normalized.Replace($old, $new)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

# Replace the hard little sphere with a soft moonstone-like point, a diffused halo,
# and a restrained four-ray glimmer. The existing animation API stays unchanged.
$oldRig = @'
    // PU_COSMIC_DNA_HELIX_V7: soft pearl-like star heads and a denser, airy double wake.
    const figureEightRigs = [firstColor, secondColor].map((colorHex) => {
      const starGroup = new THREE.Group();
      const starCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 24, 24),
        new THREE.MeshBasicMaterial({ color: colorHex }),
      );
      starGroup.add(starCore);
      const starGlint = new THREE.Mesh(
        new THREE.SphereGeometry(0.009, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff7e8, transparent: true, opacity: 0.86 }),
      );
      starGroup.add(starGlint);

      const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: colorHex,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      starGlow.scale.set(0.27, 0.27, 1);
      starGroup.add(starGlow);
      sceneGroup.add(starGroup);

      const trailCount = 72;
      const trailPositions = new Float32Array(trailCount * 3);
      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeometry.setDrawRange(0, 0);
      const trail = new THREE.Points(trailGeometry, new THREE.PointsMaterial({
        map: glowTexture,
        color: colorHex,
        size: 0.072,
        transparent: true,
        opacity: 0.17,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      sceneGroup.add(trail);
      return { group: starGroup, halo: starGlow, trailGeometry, trail };
    });
'@
$newRig = @'
    // PU_COSMIC_CELESTIAL_MYSTIQUE_V8: moonstone pearls, diffused rose-lilac halos and delicate starlight.
    const figureEightRigs = [firstColor, secondColor].map((colorHex) => {
      const starGroup = new THREE.Group();
      const pearlTone = new THREE.Color(colorHex).lerp(new THREE.Color(0xffe9e5), 0.28);

      // Wide aura: a soft cloud rather than a solid glowing ball.
      const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: pearlTone,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      starGlow.scale.set(0.42, 0.42, 1);
      starGroup.add(starGlow);

      // Small white-hot heart with a gentle, coloured edge.
      const starCore = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xfff8ef,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      starCore.scale.set(0.085, 0.085, 1);
      starGroup.add(starCore);

      // Four very fine rays create a natural lens glint, not a cartoon star shape.
      const glintGeometry = new THREE.BufferGeometry();
      glintGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.105, 0, 0, 0.105, 0, 0,
        0, -0.135, 0, 0, 0.135, 0,
        -0.035, -0.035, 0, 0.035, 0.035, 0,
        -0.035, 0.035, 0, 0.035, -0.035, 0,
      ], 3));
      const glint = new THREE.LineSegments(glintGeometry, new THREE.LineBasicMaterial({
        color: 0xfff4e8,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      starGroup.add(glint);

      // A few tiny moon-dust flecks orbit inside the halo and move with the pearl.
      const dustGeometry = new THREE.BufferGeometry();
      dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.105, 0.055, 0.012, 0.09, 0.072, -0.018,
        0.115, -0.045, 0.01, -0.065, -0.095, -0.012,
        0.012, 0.125, 0.018, -0.13, -0.012, 0.006,
      ], 3));
      const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
        map: glowTexture,
        color: pearlTone,
        size: 0.022,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      starGroup.add(dust);
      sceneGroup.add(starGroup);

      const trailCount = 72;
      const trailPositions = new Float32Array(trailCount * 3);
      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeometry.setDrawRange(0, 0);
      const trail = new THREE.Points(trailGeometry, new THREE.PointsMaterial({
        map: glowTexture,
        color: pearlTone,
        size: 0.054,
        transparent: true,
        opacity: 0.125,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      sceneGroup.add(trail);
      return { group: starGroup, halo: starGlow, trailGeometry, trail };
    });
'@
$cosmic = Replace-Exactly $cosmic $oldRig $newRig 1 'Moonstone star rig'

# Soften the filament ladder and particle wake so the helix feels like drifting stardust.
$cosmic = Replace-Exactly $cosmic '(rig.trail.material as THREE.PointsMaterial).opacity = 0.19 * edgeFade;' '(rig.trail.material as THREE.PointsMaterial).opacity = 0.145 * edgeFade;' 1 'Softened helix wake'
$cosmic = Replace-Exactly $cosmic 'helixRungMaterial.opacity = 0.065 * edgeFade;' 'helixRungMaterial.opacity = 0.032 * edgeFade;' 1 'Softened helix connectors'
# The V7 DNA marker was already validated above. Do not require a comment-text anchor;
# V7 revisions changed that comment while keeping the rig and animation API intact.
# Add a file-level marker without touching timing, merge event or convergence math.
$cosmic = Replace-Exactly $cosmic "import type { UniverseConfig, UniverseMemory } from '@/types/universe';" "import type { UniverseConfig, UniverseMemory } from '@/types/universe';`n// PU_COSMIC_CELESTIAL_MYSTIQUE_V8: visual-only refinements for the helix stars." 1 'Cosmic visual marker'

# Give the historical sky chart a decorative zodiac belt and a softer star glyph.
$oldChartStars = @'
          {stars.map((star) => <g key={star.id} filter="url(#cosmic-star-glow)"><circle cx={star.x} cy={star.y} r={star.radius} fill="#f8e8c8"/><circle cx={star.x} cy={star.y} r={star.radius * 2.6} fill="#e7c98c" opacity=".09"/></g>)}
'@
$newChartStars = @'
          {stars.map((star) => (
            <g key={star.id} className="cosmic-chart-star" filter="url(#cosmic-star-glow)">
              <circle cx={star.x} cy={star.y} r={star.radius * 3.1} fill="#d8c4e8" opacity=".075" />
              <path d={`M ${star.x} ${star.y - star.radius * 2.4} L ${star.x} ${star.y + star.radius * 2.4} M ${star.x - star.radius * 2.1} ${star.y} L ${star.x + star.radius * 2.1} ${star.y}`} stroke="#fff2e8" strokeOpacity=".44" strokeWidth=".55" />
              <circle cx={star.x} cy={star.y} r={star.radius} fill="#fff7ed" />
            </g>
          ))}
'@
$specials = Replace-Exactly $specials $oldChartStars $newChartStars 1 'Natural historical star symbols'
# Match the chart caption structurally rather than requiring an exact localized line.
# The caption text may differ slightly between source revisions, so preserve it verbatim.
$captionPattern = '<div\s+className="cosmic-sky-chart-caption">[\s\S]*?</div>'
$captionMatches = [regex]::Matches($specials, $captionPattern)
if ($captionMatches.Count -ne 1) {
  throw "Zodiac ornament strip icin bir chart caption bekleniyordu; bulunan: $($captionMatches.Count). Hicbir dosya yazilmadi."
}
$zodiacOrnament = @'

        <div className="cosmic-zodiac-ornament" aria-hidden="true">
          <span>☾</span><i />
          <span>♈</span><span>♉</span><span>♊</span><span>♋</span><span>♌</span><span>♍</span>
          <span>♎</span><span>♏</span><span>♐</span><span>♑</span><span>♒</span><span>♓</span>
          <i /><span>✧</span>
        </div>
'@
$captionMatch = $captionMatches[0]
$captionWithOrnament = $captionMatch.Value + $zodiacOrnament
$specials = $specials.Substring(0, $captionMatch.Index) + $captionWithOrnament + $specials.Substring($captionMatch.Index + $captionMatch.Length)
$specials = Replace-Exactly $specials "interface CosmicSkyPanelProps {" "// PU_COSMIC_CELESTIAL_MYSTIQUE_V8: zodiac-inspired observatory presentation.`ninterface CosmicSkyPanelProps {" 1 'Cosmic specials visual marker'

$cssAddition = @'

/* PROJECT UNIVERSE — COSMIC CELESTIAL MYSTIQUE V8
   Moonstone light, muted amethyst, dusty rose and antique champagne.
   The mood is celestial and romantic, never neon or plastic. */
.universe-screen {
  background:
    radial-gradient(ellipse at 50% 42%, rgba(167,132,174,.105), transparent 38%),
    radial-gradient(ellipse at 18% 76%, rgba(190,142,157,.075), transparent 34%),
    radial-gradient(ellipse at 82% 22%, rgba(137,133,184,.07), transparent 31%),
    #080811;
}
.universe-canvas { filter: saturate(.88) contrast(1.035); }
.universe-merge-hold-button {
  border-color: rgba(220,190,183,.42);
  color: #f5e9e4;
  background: linear-gradient(115deg,rgba(39,27,45,.84),rgba(25,23,39,.78));
  box-shadow: 0 14px 44px rgba(0,0,0,.32),inset 0 1px rgba(255,244,236,.055),0 0 28px rgba(174,143,181,.045);
}
.universe-merge-hold-button:hover,
.universe-merge-control.is-holding .universe-merge-hold-button {
  border-color: rgba(244,221,208,.78);
  box-shadow: 0 0 34px rgba(197,160,187,.16),0 16px 46px rgba(0,0,0,.38),inset 0 0 24px rgba(255,231,219,.07);
}
.universe-merge-hold-fill {
  background: linear-gradient(90deg,rgba(174,143,190,.24),rgba(230,194,176,.3),rgba(244,226,202,.26));
}
.universe-merge-hold-symbol { color: #f5dfcf; text-shadow: 0 0 17px rgba(232,205,204,.58); }
.universe-special-reveals {
  border-color: rgba(220,190,183,.26);
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 50% 0%,rgba(166,126,166,.17),transparent 58%),
    linear-gradient(145deg,rgba(24,19,34,.94),rgba(9,9,18,.93));
  box-shadow: 0 30px 110px rgba(0,0,0,.56),inset 0 1px rgba(255,244,236,.055),0 0 54px rgba(150,119,161,.08);
}
.universe-special-reveal-heading>span { color: #d9bcae; letter-spacing: .28em; }
.universe-special-reveal-heading>p { color: #f4e8e3; font-size: 23px; }
.cosmic-sky-panel {
  position: relative;
  overflow: hidden;
  padding: 20px;
  border: 1px solid rgba(221,190,178,.19);
  border-radius: 13px;
  background:
    radial-gradient(ellipse at 12% 0%,rgba(177,143,190,.14),transparent 48%),
    radial-gradient(ellipse at 100% 100%,rgba(191,145,151,.07),transparent 43%),
    linear-gradient(145deg,rgba(27,22,38,.82),rgba(9,10,20,.91));
  box-shadow: inset 0 1px rgba(255,245,236,.045),0 18px 55px rgba(0,0,0,.18);
}
.cosmic-sky-panel:before,.cosmic-sky-panel:after {
  content: '✧'; position: absolute; color: rgba(222,190,170,.38); font: 18px 'Cormorant Garamond',serif; pointer-events: none;
}
.cosmic-sky-panel:before { top: 9px; left: 12px; }
.cosmic-sky-panel:after { right: 12px; bottom: 9px; }
.cosmic-special-kicker { color: #d4b5a7; font-size: 8px; letter-spacing: .27em; }
.cosmic-special-kicker:before { content: '☾  '; color: #d8c4e8; font-size: 11px; }
.cosmic-sky-heading { margin: 11px 0 15px; }
.cosmic-sky-heading h3,.cosmic-capsule-panel h3 {
  color: #f4e8e5;
  font: 400 29px/1.06 'Cormorant Garamond',Georgia,serif;
  letter-spacing: .005em;
}
.cosmic-sky-heading p { color: rgba(229,210,204,.6); font-size: 9px; letter-spacing: .04em; }
.cosmic-moon-disc {
  width: 37px; height: 37px;
  background: radial-gradient(circle at 35% 30%,#fff7eb,#ddc6bf 43%,#a58c9e 78%,#665c79);
  box-shadow: 0 0 22px rgba(213,183,190,.22),inset -5px -4px 9px rgba(65,54,78,.23);
}
.cosmic-moon-disc:after { background: #171321; opacity: .82; }
.cosmic-moon-summary strong { color: #f0ded3; font: 500 10px 'Cormorant Garamond',Georgia,serif; }
.cosmic-moon-summary small { color: rgba(226,204,198,.58); font-size: 8px; }
.cosmic-sky-chart-wrap {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(206,178,190,.17);
  border-radius: 11px;
  background:
    radial-gradient(ellipse at 49% 45%,rgba(147,127,178,.13),transparent 57%),
    linear-gradient(145deg,#111321,#090a14 72%);
  box-shadow: inset 0 1px rgba(255,255,255,.035),0 13px 30px rgba(0,0,0,.2);
}
.cosmic-sky-chart { filter: saturate(.9) brightness(1.04); }
.cosmic-chart-star circle:first-child { filter: drop-shadow(0 0 4px rgba(209,183,224,.46)); }
.cosmic-chart-star circle:last-child { filter: drop-shadow(0 0 5px rgba(255,239,221,.62)); }
.cosmic-star-label { fill: rgba(244,223,218,.8); font: italic 7px 'Cormorant Garamond',Georgia,serif; }
.cosmic-chart-direction { fill: rgba(225,201,190,.58); font-size: 7px; letter-spacing: 2px; }
.cosmic-sky-chart-caption { padding: 8px 11px 7px; color: rgba(224,203,199,.55); font-size: 7px; letter-spacing: .1em; }
.cosmic-zodiac-ornament {
  display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 7px;
  padding: 8px 8px 10px;
  border-top: 1px solid rgba(213,181,180,.08);
  color: rgba(211,184,202,.43);
  font: 12px 'Cormorant Garamond',Georgia,serif;
  letter-spacing: .04em;
}
.cosmic-zodiac-ornament span:first-child,.cosmic-zodiac-ornament span:last-child { color: rgba(226,196,166,.72); font-size: 14px; }
.cosmic-zodiac-ornament i { width: 16px; height: 1px; background: linear-gradient(90deg,transparent,rgba(220,187,172,.38),transparent); }
.cosmic-sky-footnote { color: rgba(220,205,200,.45); font: italic 11px/1.65 'Cormorant Garamond',Georgia,serif; }
.cosmic-capsule-panel {
  position: relative;
  margin-top: 14px;
  padding: 21px 22px 17px;
  border: 1px solid rgba(219,187,169,.25);
  border-radius: 12px;
  background:
    radial-gradient(ellipse at 50% 0%,rgba(198,157,156,.12),transparent 58%),
    linear-gradient(145deg,rgba(34,25,38,.88),rgba(12,12,21,.92));
  box-shadow: inset 0 1px rgba(255,245,235,.05),0 18px 44px rgba(0,0,0,.22);
}
.cosmic-capsule-panel:after {
  content: ''; position: absolute; inset: 6px; border: 1px solid rgba(218,187,174,.075); border-radius: 8px; pointer-events: none;
}
.cosmic-capsule-mark {
  top: 16px; right: 17px; width: 36px; height: 36px; display: grid; place-items: center;
  border: 1px solid rgba(220,190,178,.25); border-radius: 50%;
  color: #e4c7be; background: radial-gradient(circle,rgba(200,163,176,.15),transparent 72%);
  box-shadow: 0 0 21px rgba(196,155,178,.1);
}
.cosmic-capsule-panel h3 { margin-top: 10px; max-width: 85%; }
.cosmic-capsule-panel>p { color: rgba(236,220,214,.66); font: italic 13px/1.7 'Cormorant Garamond',Georgia,serif; }
.cosmic-countdown>div {
  border: 1px solid rgba(218,186,176,.14); border-radius: 8px;
  background: linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.012));
  box-shadow: inset 0 1px rgba(255,255,255,.035);
}
.cosmic-countdown strong { color: #f2dfd6; font: 400 28px 'Cormorant Garamond',Georgia,serif; }
.cosmic-countdown small { color: rgba(225,201,194,.57); letter-spacing: .16em; }
.cosmic-capsule-message { color: #f0e3df; font: italic 17px/1.8 'Cormorant Garamond',Georgia,serif; }
.cosmic-capsule-seal { border-top-color: rgba(218,186,176,.15); color: rgba(218,190,179,.66); letter-spacing: .24em; }
@media(max-width:650px) {
  .cosmic-sky-panel { padding: 15px 12px; }
  .cosmic-sky-heading h3,.cosmic-capsule-panel h3 { font-size: 24px; }
  .cosmic-zodiac-ornament { gap: 5px; font-size: 10px; }
  .cosmic-capsule-panel { padding: 17px 15px 14px; }
  .cosmic-capsule-mark { width: 30px; height: 30px; }
}
@media(prefers-reduced-motion:reduce) {
  .cosmic-sky-panel,.cosmic-capsule-panel { scroll-behavior: auto; }
}
'@
if ($css.Contains('PROJECT UNIVERSE — COSMIC CELESTIAL MYSTIQUE V8')) { throw 'V8 CSS zaten mevcut. Dosyalara dokunulmadi.' }
$css = $css.TrimEnd() + "`n" + $cssAddition + "`n"

# Verify every intended change in memory before touching the working tree.
if (-not $cosmic.Contains('PU_COSMIC_CELESTIAL_MYSTIQUE_V8')) { throw 'Yeni yildiz isareti olusmadi.' }
if (-not $specials.Contains('cosmic-zodiac-ornament')) { throw 'Zodyak susleme alani olusmadi.' }
if (-not $css.Contains('PROJECT UNIVERSE — COSMIC CELESTIAL MYSTIQUE V8')) { throw 'Yeni stil katmani olusmadi.' }
if (-not $cosmic.Contains('PU_COSMIC_HOLD_TO_MERGE_V1')) { throw 'Birlesme etkilesimi korunamadi.' }
if (-not $cosmic.Contains('CosmicSkyPanel')) { throw 'Gokyuzu panel baglantisi korunamadi.' }

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\cosmic-celestial-mystique-v8-$stamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
foreach ($relativePath in $targets) {
  $sourcePath = Join-Path $projectRoot ($relativePath -replace '/', '\')
  $backupPath = Join-Path $backupRoot ($relativePath -replace '/', '__')
  Copy-Item -LiteralPath $sourcePath -Destination $backupPath -Force
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($cosmicPath, $cosmic, $utf8NoBom)
[System.IO.File]::WriteAllText($specialsPath, $specials, $utf8NoBom)
[System.IO.File]::WriteAllText($cssPath, $css, $utf8NoBom)

Write-Host "Celestial Mystique V8 uygulandi." -ForegroundColor Green
Write-Host "Yedek klasoru: $backupRoot" -ForegroundColor Yellow
Write-Host "Degisen dosyalar: cosmic-timeline.tsx, cosmic-specials.tsx, globals.css" -ForegroundColor Cyan
Write-Host "Veritabani ve SQL migration degistirilmedi." -ForegroundColor DarkCyan

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw "TypeScript basarisiz. Yedekler: $backupRoot" }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Production build basarisiz. Yedekler: $backupRoot" }

Write-Host "`nTamamlandi: daha dogal ay isigi yildizlari, mistik zodyak cizgisi ve romantik gokyuzu panelleri hazir." -ForegroundColor Green

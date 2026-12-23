$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$relativePath = 'src/components/universe/cosmic-timeline.tsx'
$fullPath = Join-Path $projectRoot ($relativePath -replace '/', '\')
if (-not (Test-Path -LiteralPath $fullPath)) { throw "$relativePath bulunamadi." }
$source = [System.IO.File]::ReadAllText($fullPath)
if (-not $source.Contains('PU_COSMIC_DNA_HELIX_V6')) {
  throw 'Mevcut DNA Helix V6 kodu bulunamadi. Dosyaya dokunulmadi.'
}
if ($source.Contains('PU_COSMIC_DNA_HELIX_V7')) {
  throw 'DNA Helix V7 zaten uygulanmis. Tekrar uygulanmadi.'
}

function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalized = $content.Replace("`r`n", "`n")
  $old = $oldText.Replace("`r`n", "`n")
  $new = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalized, [regex]::Escape($old))).Count
  if ($count -ne $expectedCount) { throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Dosyaya dokunulmadi." }
  $result = $normalized.Replace($old, $new)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

# V6 rendered two large, simple point heads. Replace the rig with smaller pearl-like
# cores, softer halos and a denser 72-sample wake for a more organic, continuous strand.
$oldRig = @'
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
'@
$newRig = @'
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
$updated = Replace-Exactly $source $oldRig $newRig 1 'Soft star rigs and dense particle wakes'

# Keep the DNA ladder understated and add a three-layer convergence flash at the
# exact point shared by the existing comet paths: (0, 1.62, 0).
$oldFxAnchor = @'
    const helixRungs = new THREE.LineSegments(helixRungGeometry, helixRungMaterial);
    sceneGroup.add(helixRungs);

    const clock = new THREE.Clock();
'@
$newFxAnchor = @'
    const helixRungs = new THREE.LineSegments(helixRungGeometry, helixRungMaterial);
    sceneGroup.add(helixRungs);

    // PU_COSMIC_DNA_HELIX_V7: a warm bloom, an expanding shock ring and tiny star sparks.
    const helixMergeFlash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xfff2d7,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    helixMergeFlash.position.set(0, 1.62, 0.12);
    helixMergeFlash.scale.set(0.12, 0.12, 1);
    sceneGroup.add(helixMergeFlash);

    const helixMergeRingMaterial = new THREE.MeshBasicMaterial({
      color: 0xffe7bd, transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const helixMergeRing = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.091, 96), helixMergeRingMaterial);
    helixMergeRing.position.set(0, 1.62, 0.08);
    sceneGroup.add(helixMergeRing);

    const helixMergeOuterMaterial = new THREE.MeshBasicMaterial({
      color: secondColor, transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const helixMergeOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.145, 96), helixMergeOuterMaterial);
    helixMergeOuterRing.position.set(0, 1.62, 0.055);
    sceneGroup.add(helixMergeOuterRing);

    const mergeSparkCount = 16;
    const mergeSparks = Array.from({ length: mergeSparkCount }, (_, index) => {
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: index % 2 === 0 ? firstColor : secondColor,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      spark.scale.set(0.018, 0.018, 1);
      spark.position.set(0, 1.62, 0.14);
      sceneGroup.add(spark);
      return spark;
    });

    const clock = new THREE.Clock();
'@
$updated = Replace-Exactly $updated $oldFxAnchor $newFxAnchor 1 'Convergence flash objects'

$oldMotion = @'
      // PU_COSMIC_DNA_HELIX_V6: two stars orbit a shared vertical axis like a DNA double helix.
      // They stay opposite each other while their glowing wakes reveal both intertwined strands.
      const helixAngle = time * 0.78;
      const riseProgress = (time * 0.028) % 1;
      const riseY = -2.8 + riseProgress * 5.6;
      const edgeFade = Math.min(
        THREE.MathUtils.smoothstep(riseProgress, 0, 0.07),
        1 - THREE.MathUtils.smoothstep(riseProgress, 0.93, 1),
      );
      const helixRadius = 0.62;
      const helixDepth = 0.52;
      const helixCenterZ = -0.62;
      const trailTurns = Math.PI * 2 * 1.08;
      const trailRise = 1.42;

      figureEightRigs.forEach((rig, rigIndex) => {
        const theta = helixAngle + rigIndex * Math.PI;
        const x = Math.cos(theta) * helixRadius;
        const z = helixCenterZ + Math.sin(theta) * helixDepth;
        const pulse = 1 + Math.sin(time * 2.0 + rigIndex * 1.7) * 0.075;

        rig.group.position.set(x, riseY, z);
        rig.group.rotation.y = -theta;
        rig.group.scale.setScalar(pulse);
        (rig.halo.material as THREE.SpriteMaterial).opacity = 0.58 * edgeFade;
        (rig.trail.material as THREE.PointsMaterial).opacity = 0.29 * edgeFade;

        const trailPositions = rig.trailGeometry.attributes.position as THREE.BufferAttribute;
        for (let pointIndex = 0; pointIndex < 22; pointIndex += 1) {
          const trailAge = pointIndex / 21;
          const trailTheta = theta - trailAge * trailTurns;
          trailPositions.setXYZ(
            pointIndex,
            Math.cos(trailTheta) * helixRadius,
            riseY - trailAge * trailRise,
            helixCenterZ + Math.sin(trailTheta) * helixDepth,
          );
        }
        trailPositions.needsUpdate = true;
        rig.trailGeometry.setDrawRange(0, edgeFade > 0.025 ? 22 : 0);
        rig.group.visible = edgeFade > 0.015;
        rig.trail.visible = edgeFade > 0.015;
      });

      // Eight dim connector bars give the two moving particle strands a DNA-ladder silhouette.
      const rungPositions = helixRungGeometry.attributes.position as THREE.BufferAttribute;
      for (let rungIndex = 0; rungIndex < helixRungCount; rungIndex += 1) {
        const age = (rungIndex + 0.5) / helixRungCount;
        const rungAngle = helixAngle - age * trailTurns;
        const rungY = riseY - age * trailRise;
        const ax = Math.cos(rungAngle) * helixRadius;
        const az = helixCenterZ + Math.sin(rungAngle) * helixDepth;
        const bx = Math.cos(rungAngle + Math.PI) * helixRadius;
        const bz = helixCenterZ + Math.sin(rungAngle + Math.PI) * helixDepth;
        rungPositions.setXYZ(rungIndex * 2, ax, rungY, az);
        rungPositions.setXYZ(rungIndex * 2 + 1, bx, rungY, bz);
      }
      rungPositions.needsUpdate = true;
      helixRungMaterial.opacity = 0.15 * edgeFade;
      helixRungs.visible = edgeFade > 0.035;
'@
$newMotion = @'
      // PU_COSMIC_DNA_HELIX_V7: an organic twin helix that narrows into one shared point.
      // The two strands climb together, leave a soft continuous wake, then meet at the existing convergence centre.
      const helixAngle = time * 0.78;
      const riseProgress = (time * 0.034) % 1;
      const mergeProgress = 0.9;
      const riseY = -2.8 + Math.min(riseProgress / mergeProgress, 1) * 4.42;
      const entryEase = THREE.MathUtils.smoothstep(riseProgress, 0.018, 0.11);
      const mergeEase = THREE.MathUtils.smoothstep(riseProgress, 0.78, mergeProgress);
      const edgeFade = Math.min(
        THREE.MathUtils.smoothstep(riseProgress, 0, 0.055),
        1 - THREE.MathUtils.smoothstep(riseProgress, 0.965, 1),
      );
      const radiusEase = entryEase * (1 - mergeEase);
      const helixRadius = 0.66;
      const helixDepth = 0.54;
      const helixCenterZBase = -0.55;
      const trailTurns = Math.PI * 2 * 1.25;
      const trailProgressSpan = trailTurns * 0.034 / 0.78;
      const helixTrailCount = 72;

      figureEightRigs.forEach((rig, rigIndex) => {
        const theta = helixAngle + rigIndex * Math.PI;
        const x = Math.cos(theta) * helixRadius * radiusEase;
        const z = helixCenterZBase * (1 - mergeEase) + Math.sin(theta) * helixDepth * radiusEase;
        const breathing = 0.94 + Math.sin(time * 1.65 + rigIndex * 1.4) * 0.045;
        const pulse = breathing * (1 - mergeEase * 0.22);

        rig.group.position.set(x, riseY, z);
        rig.group.rotation.y = -theta;
        rig.group.rotation.z = Math.sin(time * 0.82 + rigIndex * 1.8) * 0.055;
        rig.group.scale.setScalar(pulse);
        rig.halo.scale.set(0.255 * pulse, 0.255 * pulse, 1);
        (rig.halo.material as THREE.SpriteMaterial).opacity = 0.48 * edgeFade * (0.78 + Math.sin(time * 1.25 + rigIndex) * 0.12);
        (rig.trail.material as THREE.PointsMaterial).opacity = 0.19 * edgeFade;

        const trailPositions = rig.trailGeometry.attributes.position as THREE.BufferAttribute;
        for (let pointIndex = 0; pointIndex < helixTrailCount; pointIndex += 1) {
          const trailAge = pointIndex / (helixTrailCount - 1);
          const trailTheta = theta - trailAge * trailTurns;
          const pastProgress = Math.max(0, riseProgress - trailAge * trailProgressSpan);
          const pastEntry = THREE.MathUtils.smoothstep(pastProgress, 0.018, 0.11);
          const pastMerge = THREE.MathUtils.smoothstep(pastProgress, 0.78, mergeProgress);
          const pastRadius = helixRadius * pastEntry * (1 - pastMerge);
          const pastDepth = helixDepth * pastEntry * (1 - pastMerge);
          const pastCenterZ = helixCenterZBase * (1 - pastMerge);
          const pastY = -2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42;
          trailPositions.setXYZ(
            pointIndex,
            Math.cos(trailTheta) * pastRadius,
            pastY,
            pastCenterZ + Math.sin(trailTheta) * pastDepth,
          );
        }
        trailPositions.needsUpdate = true;
        rig.trailGeometry.setDrawRange(0, edgeFade > 0.025 ? helixTrailCount : 0);
        rig.group.visible = edgeFade > 0.015;
        rig.trail.visible = edgeFade > 0.015;
      });

      // Subtle connector glints follow the history of the strands; they never form a hard ladder.
      const rungPositions = helixRungGeometry.attributes.position as THREE.BufferAttribute;
      for (let rungIndex = 0; rungIndex < helixRungCount; rungIndex += 1) {
        const age = (rungIndex + 0.5) / helixRungCount;
        const rungAngle = helixAngle - age * trailTurns;
        const pastProgress = Math.max(0, riseProgress - age * trailProgressSpan);
        const pastEntry = THREE.MathUtils.smoothstep(pastProgress, 0.018, 0.11);
        const pastMerge = THREE.MathUtils.smoothstep(pastProgress, 0.78, mergeProgress);
        const pastRadius = helixRadius * pastEntry * (1 - pastMerge);
        const pastDepth = helixDepth * pastEntry * (1 - pastMerge);
        const pastCenterZ = helixCenterZBase * (1 - pastMerge);
        const rungY = -2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42;
        const ax = Math.cos(rungAngle) * pastRadius;
        const az = pastCenterZ + Math.sin(rungAngle) * pastDepth;
        const bx = Math.cos(rungAngle + Math.PI) * pastRadius;
        const bz = pastCenterZ + Math.sin(rungAngle + Math.PI) * pastDepth;
        rungPositions.setXYZ(rungIndex * 2, ax, rungY, az);
        rungPositions.setXYZ(rungIndex * 2 + 1, bx, rungY, bz);
      }
      rungPositions.needsUpdate = true;
      helixRungMaterial.opacity = 0.065 * edgeFade;
      helixRungs.visible = edgeFade > 0.035;

      // At mergeProgress both star heads are exactly at (0, 1.62, 0): bloom + expanding rings + sparks.
      const mergeFlashPulse = Math.exp(-Math.pow((riseProgress - mergeProgress) / 0.012, 2));
      const mergeFlashScale = 0.16 + mergeFlashPulse * 2.75;
      helixMergeFlash.scale.set(mergeFlashScale, mergeFlashScale, 1);
      (helixMergeFlash.material as THREE.SpriteMaterial).opacity = 0.94 * mergeFlashPulse;
      helixMergeRing.scale.setScalar(0.45 + mergeFlashPulse * 4.25);
      helixMergeRingMaterial.opacity = 0.48 * mergeFlashPulse;
      helixMergeOuterRing.scale.setScalar(0.35 + mergeFlashPulse * 6.1);
      helixMergeOuterMaterial.opacity = 0.29 * mergeFlashPulse;
      mergeSparks.forEach((spark, index) => {
        const angle = (index / mergeSparkCount) * Math.PI * 2 + time * 0.12;
        const radius = 0.1 + mergeFlashPulse * (0.3 + (index % 3) * 0.075);
        spark.position.set(
          Math.cos(angle) * radius,
          1.62 + Math.sin(angle) * radius * 0.72,
          0.14 + Math.sin(angle * 2) * 0.075,
        );
        const sparkScale = 0.012 + mergeFlashPulse * 0.026;
        spark.scale.set(sparkScale, sparkScale, 1);
        (spark.material as THREE.SpriteMaterial).opacity = 0.82 * mergeFlashPulse;
      });
'@
$updated = Replace-Exactly $updated $oldMotion $newMotion 1 'Organic helix motion and exact convergence flash'

# Set the ladder connector count and baseline brightness to a restrained sparkle.
$updated = Replace-Exactly $updated 'const helixRungCount = 8;' 'const helixRungCount = 10;' 1 'DNA connector count'
$oldRungMaterial = @'
    const helixRungMaterial = new THREE.LineBasicMaterial({
      color: 0xd8c49b,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
'@
$newRungMaterial = @'
    const helixRungMaterial = new THREE.LineBasicMaterial({
      color: 0xd8c49b,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
'@
$updated = Replace-Exactly $updated $oldRungMaterial $newRungMaterial 1 'DNA connector baseline opacity'

# Verify the new state before writing anything.
if (-not $updated.Contains('PU_COSMIC_DNA_HELIX_V7')) { throw 'V7 marker dogrulanamadi; dosyaya dokunulmadi.' }
if (-not $updated.Contains('mergeFlashPulse')) { throw 'Birlesme parlamasi kodu dogrulanamadi; dosyaya dokunulmadi.' }
if (-not $updated.Contains('const trailCount = 72;')) { throw 'Yogun parcacik izi dogrulanamadi; dosyaya dokunulmadi.' }

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $projectRoot "backups\cosmic-dna-helix-v7-$stamp"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
Copy-Item -LiteralPath $fullPath -Destination (Join-Path $backupDir 'cosmic-timeline.tsx') -Force
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($fullPath, $updated, $utf8NoBom)
Write-Host "Cosmic DNA Helix V7 uygulandi. Yedek: $backupDir" -ForegroundColor Green

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw "TypeScript kontrolu basarisiz. Yedek: $backupDir" }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Production build basarisiz. Yedek: $backupDir" }

Write-Host "`nTamamlandi: yumusak cift sarmal, yogun parcacik izi ve merkezde hassas birlesme parlamasi eklendi." -ForegroundColor Green

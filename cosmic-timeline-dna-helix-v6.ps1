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

# This patch is specifically for the installed V5 state. It never reruns V4/V5.
if (-not $source.Contains('PU_COSMIC_FIGURE_EIGHT_V5')) {
  throw 'V5 sahnesi bulunamadi. Bu yama yalnizca mevcut V5 uzerine uygulanabilir.'
}
if ($source.Contains('PU_COSMIC_DNA_HELIX_V6')) {
  throw 'DNA Helix V6 zaten uygulanmis. Tekrar uygulanmadi.'
}
foreach ($required in @('const figureEightRigs =', 'const orbitTime = time * 0.92;', 'const riseProgress = (time * 0.036) % 1;', 'rig.trailGeometry.setDrawRange(0, edgeFade > 0.025 ? 22 : 0);')) {
  if (-not $source.Contains($required)) { throw "Beklenen V5 bolumu bulunamadi: $required. Dosyaya dokunulmadi." }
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

# Add subtle cross-rungs between the two spiral paths. Together with the twin
# particle wakes, these make the motion read as a double helix rather than a flat 8.
$oldRigEnd = @'
      return { group: starGroup, halo: starGlow, trailGeometry, trail };
    });

    const clock = new THREE.Clock();
'@
$newRigEnd = @'
      return { group: starGroup, halo: starGlow, trailGeometry, trail };
    });

    // PU_COSMIC_DNA_HELIX_V6: faint cross-rungs make the twin spiral paths read like DNA.
    const helixRungCount = 8;
    const helixRungPositions = new Float32Array(helixRungCount * 2 * 3);
    const helixRungGeometry = new THREE.BufferGeometry();
    helixRungGeometry.setAttribute('position', new THREE.BufferAttribute(helixRungPositions, 3));
    const helixRungMaterial = new THREE.LineBasicMaterial({
      color: 0xd8c49b,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const helixRungs = new THREE.LineSegments(helixRungGeometry, helixRungMaterial);
    sceneGroup.add(helixRungs);

    const clock = new THREE.Clock();
'@
$updated = Replace-Exactly $source $oldRigEnd $newRigEnd 1 'DNA cross-rung geometry'

$oldMotion = @'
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
'@
$newMotion = @'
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
$updated = Replace-Exactly $updated $oldMotion $newMotion 1 'Planar figure-eight motion to DNA double helix'

# All replacements passed exact-match validation; now back up and write the source.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $projectRoot "backups\cosmic-dna-helix-v6-$stamp"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
Copy-Item -LiteralPath $fullPath -Destination (Join-Path $backupDir 'cosmic-timeline.tsx') -Force
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($fullPath, $updated, $utf8NoBom)
Write-Host "DNA Helix V6 uygulandi. Yedek: $backupDir" -ForegroundColor Green

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw "TypeScript kontrolu basarisiz. Yedek: $backupDir" }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Production build basarisiz. Yedek: $backupDir" }

Write-Host "`nTamamlandi: iki yildiz artik ortak dikey eksen etrafinda DNA gibi birbirine dolanarak yukseliyor." -ForegroundColor Green

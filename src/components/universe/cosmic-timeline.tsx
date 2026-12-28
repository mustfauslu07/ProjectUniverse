'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import * as THREE from 'three';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';
// PU_COSMIC_CELESTIAL_MYSTIQUE_V8: visual-only refinements for the helix stars.
import { CosmicSkyPanel, CosmicTimeCapsulePanel } from '@/components/universe/cosmic-specials';

interface UniverseExperienceProps {
  universe: UniverseConfig;
}

type UniverseStyle = CSSProperties & {
  '--universe-bg': string;
  '--universe-accent': string;
  '--universe-text': string;
};

function makeGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.CanvasTexture(canvas);

  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,245,1)');
  gradient.addColorStop(0.12, 'rgba(255,230,180,.95)');
  gradient.addColorStop(0.38, 'rgba(231,201,140,.32)');
  gradient.addColorStop(1, 'rgba(231,201,140,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* PU_COSMIC_HELIX_ONLY_V10: the DNA helix is the only moving star pair. */
export function CosmicTimelineExperience({ universe }: UniverseExperienceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const [started, setStarted] = useState(false);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<UniverseMemory | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [converged, setConverged] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const mergeHoldRef = useRef(false);
  const [isHoldingMerge, setIsHoldingMerge] = useState(false);
  const [mergeComplete, setMergeComplete] = useState(false);

  useEffect(() => {
    const onMergeComplete = () => {
      mergeHoldRef.current = false;
      setIsHoldingMerge(false);
      setMergeComplete(true);
    };
    window.addEventListener('universe:merge-complete', onMergeComplete);
    return () => window.removeEventListener('universe:merge-complete', onMergeComplete);
  }, []);
  const sortedMemories = useMemo(
    () => [...universe.memories].sort((a, b) => a.sortOrder - b.sortOrder),
    [universe.memories],
  );

  useEffect(() => {
    if (!started) return;
    const timers = sortedMemories.map((memory) => window.setTimeout(() => {
      setRevealedIds((current) => current.includes(memory.id) ? current : [...current, memory.id]);
    }, Math.max(0, memory.appearAt) * 1000));
    const convergenceTimer = window.setTimeout(() => setConverged(true), Math.max(3, universe.cometDuration) * 1000);
    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(convergenceTimer);
    };
  }, [started, sortedMemories, universe.cometDuration]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scene = new THREE.Scene();
    const background = new THREE.Color(universe.theme.background);
    scene.background = background;
    scene.fog = new THREE.FogExp2(background, 0.0085);

    const camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(0, 0, 12.5);
    const compactScreen = window.matchMedia('(max-width: 680px)').matches;
    const pixelRatioLimit = compactScreen ? 1.08 : 1.38;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !compactScreen,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const sceneGroup = new THREE.Group();
    scene.add(sceneGroup);
    const glowTexture = makeGlowTexture();

    // Small background points are a static star field; only the helix pair moves.
    const starCount = compactScreen ? 820 : 1450;
    const starPositions = new Float32Array(starCount * 3);
    for (let index = 0; index < starCount; index += 1) {
      const radius = 10 + Math.random() * 26;
      const angle = Math.random() * Math.PI * 2;
      starPositions[index * 3] = Math.cos(angle) * radius;
      starPositions[index * 3 + 1] = (Math.random() - 0.5) * 22;
      starPositions[index * 3 + 2] = Math.sin(angle) * radius - 9;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
      color: universe.theme.star,
      size: 0.03,
      transparent: true,
      opacity: 0.75,
      sizeAttenuation: true,
      depthWrite: false,
    }));
    scene.add(stars);

    // A farther, quieter star layer gives the camera real depth during exploration.
    const depthStarCount = compactScreen ? 260 : 500;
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
    nebulaTextureCanvas.width = 128;
    nebulaTextureCanvas.height = 128;
    const nebulaContext = nebulaTextureCanvas.getContext('2d');
    if (nebulaContext) {
      const gradient = nebulaContext.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(125,105,145,.19)');
      gradient.addColorStop(1, 'rgba(40,35,55,0)');
      nebulaContext.fillStyle = gradient;
      nebulaContext.fillRect(0, 0, 128, 128);
    }
    const nebulaTexture = new THREE.CanvasTexture(nebulaTextureCanvas);
    const nebulae = new THREE.Group();
    for (let index = 0; index < 6; index += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: nebulaTexture,
        color: universe.theme.accent,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      sprite.position.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, -8 - Math.random() * 9);
      const size = 4 + Math.random() * 6;
      sprite.scale.set(size, size * 0.7, 1);
      nebulae.add(sprite);
    }
    scene.add(nebulae);

    const firstColor = universe.theme.accent;
    const secondColor = universe.theme.secondary;

    // The side-entering comet actors and their floating name labels were removed.
    // The two pearl-like helix stars below are now the only moving star actors.
    const meetingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.21, 0.224, 80),
      new THREE.MeshBasicMaterial({ color: firstColor, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
    );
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

    // PU_COSMIC_DNA_HELIX_V6: faint cross-rungs make the twin spiral paths read like DNA.
    const helixRungCount = 10;
    const helixRungPositions = new Float32Array(helixRungCount * 2 * 3);
    const helixRungGeometry = new THREE.BufferGeometry();
    helixRungGeometry.setAttribute('position', new THREE.BufferAttribute(helixRungPositions, 3));
    const helixRungMaterial = new THREE.LineBasicMaterial({
      color: 0xd8c49b,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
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

    const clock = new THREE.Clock(false);
    const journeyStartedRef = { current: false };
    let journeyElapsed = 0;
    // PU_COSMIC_HOLD_TO_MERGE_V1: charge the DNA convergence from the user's press-and-hold gesture.
    let mergeHoldDuration = 0;
    let mergeLocked = false;
    let mergeFlashAt = -100;
    let cameraTargetX = 0;
    let cameraTargetY = 0;
    let cameraX = 0;
    let cameraY = 0;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;

    let frameId = 0;
    const animate = () => {
      if (!journeyStartedRef.current || document.hidden) {
        frameId = 0;
        return;
      }
      frameId = window.requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      journeyElapsed += delta;
      const time = journeyElapsed;
      stars.rotation.y = Math.sin(time * 0.018) * 0.025;
      stars.rotation.x = Math.cos(time * 0.013) * 0.012;
      depthStars.rotation.y = -time * 0.008;
      depthStars.rotation.x = Math.sin(time * 0.011) * 0.006;
      sceneGroup.rotation.y = Math.sin(time * 0.075) * 0.012;
      sceneGroup.rotation.x = Math.cos(time * 0.061) * 0.006;

      // PU_COSMIC_DNA_HELIX_V7: an organic twin helix that narrows into one shared point.
      // The two strands climb together, leave a soft continuous wake, then meet at the existing convergence centre.
      const helixAngle = time * 0.78;
      const riseProgress = (time * 0.034) % 1;
      const mergeProgress = 0.9;
      const naturalRiseY = -2.8 + Math.min(riseProgress / mergeProgress, 1) * 4.42;
      if (!mergeLocked) {
        mergeHoldDuration = mergeHoldRef.current
          ? Math.min(2.5, mergeHoldDuration + delta)
          : Math.max(0, mergeHoldDuration - delta * 1.2);
        if (mergeHoldDuration >= 2.48) {
          mergeLocked = true;
          mergeFlashAt = time;
          window.dispatchEvent(new Event('universe:merge-complete'));
        }
      }
      const holdMergeEase = mergeLocked ? 1 : THREE.MathUtils.smoothstep(mergeHoldDuration, 0.04, 2.48);
      const riseY = THREE.MathUtils.lerp(naturalRiseY, 1.62, holdMergeEase);
      const entryEase = THREE.MathUtils.smoothstep(riseProgress, 0.018, 0.11);
      const mergeEase = Math.max(THREE.MathUtils.smoothstep(riseProgress, 0.84, 0.98) * 0.14, holdMergeEase);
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
        (rig.trail.material as THREE.PointsMaterial).opacity = 0.145 * edgeFade;

        const trailPositions = rig.trailGeometry.attributes.position as THREE.BufferAttribute;
        for (let pointIndex = 0; pointIndex < helixTrailCount; pointIndex += 1) {
          const trailAge = pointIndex / (helixTrailCount - 1);
          const trailTheta = theta - trailAge * trailTurns;
          const pastProgress = Math.max(0, riseProgress - trailAge * trailProgressSpan);
          const pastEntry = THREE.MathUtils.smoothstep(pastProgress, 0.018, 0.11);
          const pastMerge = THREE.MathUtils.smoothstep(pastProgress, 0.78, mergeProgress);
          const pastRadius = helixRadius * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);
          const pastDepth = helixDepth * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);
          const pastCenterZ = helixCenterZBase * (1 - pastMerge) * (1 - holdMergeEase);
          const pastY = THREE.MathUtils.lerp(-2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42, 1.62, holdMergeEase);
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
        const pastRadius = helixRadius * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);
        const pastDepth = helixDepth * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);
        const pastCenterZ = helixCenterZBase * (1 - pastMerge) * (1 - holdMergeEase);
        const rungY = THREE.MathUtils.lerp(-2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42, 1.62, holdMergeEase);
        const ax = Math.cos(rungAngle) * pastRadius;
        const az = pastCenterZ + Math.sin(rungAngle) * pastDepth;
        const bx = Math.cos(rungAngle + Math.PI) * pastRadius;
        const bz = pastCenterZ + Math.sin(rungAngle + Math.PI) * pastDepth;
        rungPositions.setXYZ(rungIndex * 2, ax, rungY, az);
        rungPositions.setXYZ(rungIndex * 2 + 1, bx, rungY, bz);
      }
      rungPositions.needsUpdate = true;
      helixRungMaterial.opacity = 0.032 * edgeFade;
      helixRungs.visible = edgeFade > 0.035;

      // At mergeProgress both star heads are exactly at (0, 1.62, 0): bloom + expanding rings + sparks.
      const mergeFlashPulse = mergeLocked ? Math.exp(-Math.max(0, time - mergeFlashAt) / 0.18) : 0;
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

      nebulae.rotation.z = Math.sin(time * 0.012) * 0.008;
      meetingRing.rotation.z = time * 0.055;
      meetingOuterRing.rotation.z = -time * 0.024;
      const meetingPulse = 1 + Math.sin(time * 0.72) * 0.035;
      meetingRing.scale.setScalar(meetingPulse);
      meetingOuterRing.scale.setScalar(1 + Math.sin(time * 0.52 + 0.8) * 0.025);
      meetingHalo.scale.set(1.48 * meetingPulse, 1.48 * meetingPulse, 1);
      (meetingRing.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(time * 0.82) * 0.035;
      (meetingHalo.material as THREE.SpriteMaterial).opacity = 0.085 + (Math.sin(time * 0.72) + 1) * 0.025;


      cameraX = THREE.MathUtils.damp(cameraX, cameraTargetX, 0.55, delta);
      cameraY = THREE.MathUtils.damp(cameraY, cameraTargetY, 0.55, delta);
      camera.position.x = cameraX + Math.sin(time * 0.15) * 0.025;
      camera.position.y = cameraY + Math.sin(time * 0.13) * 0.035;
      camera.position.z = 12.5 + Math.sin(time * 0.12) * 0.08;
      camera.lookAt(cameraX * 0.12, cameraY * 0.12, 0);
      renderer.render(scene, camera);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!journeyStartedRef.current) return;
      dragging = true;
      startX = lastX = event.clientX;
      startY = lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const deltaX = event.clientX - lastX;
      const deltaY = event.clientY - lastY;
      if (Math.abs(event.clientX - startX) + Math.abs(event.clientY - startY) > 5) {
        cameraTargetX = THREE.MathUtils.clamp(cameraTargetX - deltaX * 0.0042, -1.3, 1.3);
        cameraTargetY = THREE.MathUtils.clamp(cameraTargetY + deltaY * 0.0042, -1.1, 1.1);
      }
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onPointerUp = () => { dragging = false; };
    const onWheel = (event: WheelEvent) => {
      if (!journeyStartedRef.current) return;
      event.preventDefault();
      cameraTargetY = THREE.MathUtils.clamp(cameraTargetY + (event.deltaY > 0 ? -0.28 : 0.28), -1.1, 1.1);
    };
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.fov = window.innerWidth < 680 ? 49 : 43;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioLimit));
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const onStart = () => {
      if (journeyStartedRef.current) return;
      journeyStartedRef.current = true;
      clock.start();
      if (!document.hidden && !frameId) animate();
    };
    window.addEventListener('universe:start', onStart);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frameId) window.cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (journeyStartedRef.current && !frameId) {
        animate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    onResize();
    renderer.render(scene, camera);

    return () => {
      window.removeEventListener('universe:start', onStart);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.cancelAnimationFrame(frameId);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
        if (object instanceof THREE.Sprite) object.material.dispose();
      });
      glowTexture.dispose();
      nebulaTexture.dispose();
      renderer.dispose();
    };
  // The scene is intentionally initialized once per universe render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universe.id]);

  const setAmbientSound = async (enabled: boolean) => {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return false;

    if (!audioContextRef.current) {
      const context = new AudioContextConstructor();
      const master = context.createGain();
      master.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      filter.connect(master);
      master.connect(context.destination);

      [110, 164.81, 220].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const voiceGain = context.createGain();
        oscillator.type = index === 1 ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index === 2 ? 4 : -3;
        voiceGain.gain.value = index === 0 ? 0.18 : 0.075;
        oscillator.connect(voiceGain);
        voiceGain.connect(filter);
        oscillator.start();
      });

      audioContextRef.current = context;
      masterGainRef.current = master;
    }

    const context = audioContextRef.current;
    const master = masterGainRef.current;
    if (!context || !master) return false;
    await context.resume();
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(enabled ? 0.045 : 0, context.currentTime, enabled ? 0.9 : 0.4);
    return true;
  };

  const enterUniverse = async () => {
    if (started) return;
    setStarted(true);
    window.dispatchEvent(new Event('universe:start'));
    if (universe.musicEnabled) {
      if (universe.musicUrl && audioRef.current) {
        try {
          await audioRef.current.play();
          setSoundOn(true);
        } catch {
          setSoundOn(false);
        }
      } else {
        setSoundOn(await setAmbientSound(true));
      }
    }
  };

  const toggleSound = async () => {
    if (universe.musicUrl && audioRef.current) {
      const audio = audioRef.current;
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
      return;
    }
    setSoundOn(await setAmbientSound(!soundOn));
  };

  useEffect(() => () => {
    void audioContextRef.current?.close();
  }, []);

  const openMemory = (memory: UniverseMemory) => {
    setPhotoFailed(false);
    setSelectedMemory(memory);
  };

  return (
    <main lang={universe.locale} className="universe-screen" style={{ '--universe-bg': universe.theme.background, '--universe-accent': universe.theme.accent, '--universe-text': universe.theme.secondary } as UniverseStyle}>
      <canvas ref={canvasRef} className="universe-canvas" aria-label="Interactive twin-helix universe" />
      <div className="universe-vignette" />
      <div className="universe-grain" />
      <div className="universe-ui">
        <header className="universe-topbar">
          <div className="universe-brand"><span>PROJECT UNIVERSE</span><strong>{universe.title}</strong></div>
          {universe.musicEnabled ? (
            <button className="universe-sound" type="button" onClick={toggleSound} disabled={!started}>{soundOn ? universe.soundOffLabel : universe.soundOnLabel}</button>
          ) : null}
        </header>
        <aside className="universe-axis"><span>{universe.locale === 'tr' ? 'Bizim zamanımız' : 'Our time'}</span><i /><span>{universe.locale === 'tr' ? 'Ve ötesi' : 'And beyond'}</span></aside>
        <div className={`universe-convergence ${converged ? 'is-visible' : ''}`}>
          <strong>{universe.meetingDate}</strong><span>{universe.meetingCaption}</span>
        </div>
        <section className="universe-memory-rail" aria-label={universe.memoriesLabel}>
          <div className="universe-memory-label">{universe.memoriesLabel}</div>
          {sortedMemories.map((memory) => {
            const visible = revealedIds.includes(memory.id);
            return (
              <button
                type="button"
                key={memory.id}
                className={`universe-memory-chip ${visible ? 'is-visible' : ''} ${selectedMemory?.id === memory.id ? 'is-active' : ''}`}
                disabled={!visible}
                onClick={() => openMemory(memory)}
              >
                <span>{memory.date}</span>{memory.title}
              </button>
            );
          })}
        </section>
        <div className="universe-hint">{universe.scrollHint}<span>⌄</span></div>
        {started && !mergeComplete ? (
          <div className={`universe-merge-control ${isHoldingMerge ? 'is-holding' : ''}`}>
            <button type="button" className="universe-merge-hold-button" aria-pressed={isHoldingMerge}
              onPointerDown={(event) => { event.preventDefault(); mergeHoldRef.current = true; setIsHoldingMerge(true); try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* optional capture */ } }}
              onPointerUp={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onPointerCancel={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onLostPointerCapture={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onKeyDown={(event) => { if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); mergeHoldRef.current = true; setIsHoldingMerge(true); } }}
              onKeyUp={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onBlur={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onContextMenu={(event) => event.preventDefault()}>
              <span className="universe-merge-hold-fill" />
              <span className="universe-merge-hold-label">{isHoldingMerge ? (universe.locale === 'tr' ? 'Birleşme başlıyor…' : 'Drawing together…') : (universe.locale === 'tr' ? 'İki yıldızı birleştirmek için basılı tut' : 'Press and hold to bring the stars together')}</span>
              <span className="universe-merge-hold-symbol">✦</span>
            </button>
            <small>{universe.locale === 'tr' ? 'Bırakmadan birkaç saniye bekle.' : 'Keep holding for a few seconds.'}</small>
          </div>
        ) : null}
        {mergeComplete ? (
          <section className="universe-special-reveals" aria-live="polite">
            <div className="universe-special-reveal-heading"><span>✦ {universe.locale === 'tr' ? 'İKİ YOL, TEK IŞIK' : 'TWO PATHS, ONE LIGHT'}</span>
              <p>{universe.cosmicMergeMessage?.trim() || (universe.locale === 'tr' ? 'Bazen bütün yollar, olması gereken yerde birleşir.' : 'Sometimes every path finds its way to where it belongs.')}</p>
            </div>
            {universe.skyEventAt && universe.skyLocation?.trim() && universe.skyLatitude != null && universe.skyLongitude != null ? (
              <CosmicSkyPanel eventAt={universe.skyEventAt} location={universe.skyLocation} latitude={universe.skyLatitude} longitude={universe.skyLongitude} locale={universe.locale} />
            ) : <div className="universe-special-empty">{universe.locale === 'tr' ? 'Tanıştığınız gecenin gökyüzünü görmek için Studio’da tarih, şehir ve koordinatları ekleyin.' : 'Add the date, city and coordinates in Studio to reveal the sky from that night.'}</div>}
            {universe.capsuleTitle || universe.capsuleMessage || universe.capsuleUnlockAt ? <CosmicTimeCapsulePanel unlockAt={universe.capsuleUnlockAt} title={universe.capsuleTitle} message={universe.capsuleMessage} locale={universe.locale} /> : null}
          </section>
        ) : null}
      </div>

      {!started ? (
        <section className="universe-intro">
          <div className="universe-intro-inner">
            <div className="universe-eyebrow">{universe.introEyebrow}</div>
            <h1>{universe.introLineOne}<br />{universe.introLineTwo}</h1>
            <p>{universe.locale === 'tr' ? 'Bu evren, sizin hikâyeniz için oluşturuldu.' : 'A little universe, created for your story.'}</p>
            <button type="button" className="universe-enter" onClick={enterUniverse}>{universe.enterLabel}</button>
          </div>
        </section>
      ) : null}

      {selectedMemory ? (
        <section className="universe-memory-panel" role="dialog" aria-modal="true" aria-labelledby="memory-title">
          <button className="universe-close" type="button" onClick={() => setSelectedMemory(null)} aria-label={universe.locale === 'tr' ? 'Anıyı kapat' : 'Close memory'}>×</button>
          {selectedMemory.photo && !photoFailed ? (
            <div className="universe-memory-photo-wrap">
              {/* Local uploaded media will be served through private, signed URLs in the production storage layer. */}
              <img src={selectedMemory.photo} alt={selectedMemory.photoAlt || selectedMemory.title} onError={() => setPhotoFailed(true)} />
            </div>
          ) : null}
          <div className="universe-memory-date">{selectedMemory.date}</div>
          <h2 id="memory-title">{selectedMemory.title}</h2>
          <p>{selectedMemory.body}</p>
          <div className="universe-memory-foot">{universe.locale === 'tr' ? 'Evrenimizden bir an' : 'A moment in our universe'}</div>
        </section>
      ) : null}

      {universe.musicEnabled && universe.musicUrl ? <audio ref={audioRef} src={universe.musicUrl} loop preload="none" /> : null}
    </main>
  );
}

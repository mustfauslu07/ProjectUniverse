'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import * as THREE from 'three';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';

interface UniverseExperienceProps {
  universe: UniverseConfig;
}

type UniverseStyle = CSSProperties & {
  '--universe-bg': string;
  '--universe-accent': string;
  '--universe-text': string;
};

interface CometRig {
  curve: THREE.CatmullRomCurve3;
  head: THREE.Group;
  halo: THREE.Sprite;
  core: THREE.Mesh;
  tailGeometry: THREE.BufferGeometry;
  tail: THREE.Line;
  dustGeometry: THREE.BufferGeometry;
  dust: THREE.Points;
}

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

function createComet(
  pathGroup: THREE.Group,
  glowTexture: THREE.Texture,
  start: [number, number, number],
  control1: [number, number, number],
  control2: [number, number, number],
  end: [number, number, number],
  colorHex: string,
): CometRig {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(...start),
    new THREE.Vector3(...control1),
    new THREE.Vector3(...control2),
    new THREE.Vector3(...end),
  ]);


  const tailSegments = 46;
  const tailPositions = new Float32Array((tailSegments + 1) * 3);
  const tailGeometry = new THREE.BufferGeometry();
  tailGeometry.setAttribute('position', new THREE.BufferAttribute(tailPositions, 3));
  tailGeometry.setDrawRange(0, 0);
  const tail = new THREE.Line(
    tailGeometry,
    new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88, depthWrite: false }),
  );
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
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 24, 24),
    new THREE.MeshBasicMaterial({ color: colorHex }),
  );
  head.add(core);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: colorHex,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  halo.scale.set(0.68, 0.68, 1);
  head.add(halo);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  flare.scale.set(0.22, 0.22, 1);
  head.add(flare);
  head.position.copy(curve.getPointAt(0));
  pathGroup.add(head);

  return { curve, head, halo, core, tailGeometry, tail, dustGeometry, dust };
}

/* PU_IMMERSIVE_COMET_TUNING_V3: two soft, short wakes; no full-screen rail. */
/* PU_COSMIC_DEEP_SPACE_V4: two actors, volumetric wakes, layered convergence bloom. */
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
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const sceneGroup = new THREE.Group();
    scene.add(sceneGroup);
    const labelTextures: THREE.Texture[] = [];
    const glowTexture = makeGlowTexture();

    // Small background points are atmosphere; only the two comet heads move.
    const starCount = 1550;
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
    const firstStart: [number, number, number] = [-3.2, -4.8, 0.35];
    const secondStart: [number, number, number] = [3.2, -4.8, -0.35];
    const comets = [
      createComet(sceneGroup, glowTexture, firstStart, [-3.05, -2.1, 0.12], [-1.45, 0.05, 0.18], [-0.13, 1.62, 0], firstColor),
      createComet(sceneGroup, glowTexture, secondStart, [3.05, -2.1, -0.12], [1.45, 0.05, -0.18], [0.13, 1.62, 0], secondColor),
    ];

    const addPathLabel = (text: string, color: string, position: [number, number, number]) => {
      if (!text) return;
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 512;
      labelCanvas.height = 100;
      const context = labelCanvas.getContext('2d');
      if (!context) return;
      context.clearRect(0, 0, 512, 100);
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = color;
      context.font = '500 23px Arial, sans-serif';
      context.letterSpacing = '7px';
      context.fillText(text.toUpperCase(), 256, 50);
      const texture = new THREE.CanvasTexture(labelCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      labelTextures.push(texture);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.72, depthWrite: false }));
      label.position.set(position[0], position[1] - 0.34, position[2]);
      label.scale.set(1.25, 0.25, 1);
      sceneGroup.add(label);
    };
    addPathLabel(universe.personOneLabel, firstColor, firstStart);
    addPathLabel(universe.personTwoLabel, secondColor, secondStart);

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

    const clock = new THREE.Clock();
    let journeyStart: number | null = null;
    let cameraTargetX = 0;
    let cameraTargetY = 0;
    let cameraX = 0;
    let cameraY = 0;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;

    const updateComet = (comet: CometRig, progress: number, time: number, phase: number) => {
      const clamped = THREE.MathUtils.clamp(progress, 0, 1);
      const point = comet.curve.getPointAt(clamped);
      comet.head.position.copy(point);
      const tangent = comet.curve.getTangentAt(clamped);
      comet.head.rotation.z = Math.atan2(tangent.y, tangent.x) - Math.PI / 2;
      const pulse = 1 + Math.sin(time * 1.35 + phase) * 0.035;
      comet.halo.scale.set(0.68 * pulse, 0.68 * pulse, 1);
      comet.core.scale.setScalar(pulse);

      const tailStart = Math.max(0, clamped - 0.105);
      const positions = comet.tailGeometry.attributes.position as THREE.BufferAttribute;
      for (let index = 0; index <= 46; index += 1) {
        const positionAt = tailStart + (clamped - tailStart) * (index / 46);
        const tailPoint = comet.curve.getPointAt(positionAt);
        positions.setXYZ(index, tailPoint.x, tailPoint.y, tailPoint.z);
      }
      positions.needsUpdate = true;
      comet.tailGeometry.setDrawRange(0, clamped > 0.008 ? 47 : 0);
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

    let frameId = 0;
    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const time = clock.elapsedTime;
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

      nebulae.rotation.z = Math.sin(time * 0.012) * 0.008;
      meetingRing.rotation.z = time * 0.055;
      meetingOuterRing.rotation.z = -time * 0.024;
      const meetingPulse = 1 + Math.sin(time * 0.72) * 0.035;
      meetingRing.scale.setScalar(meetingPulse);
      meetingOuterRing.scale.setScalar(1 + Math.sin(time * 0.52 + 0.8) * 0.025);
      meetingHalo.scale.set(1.48 * meetingPulse, 1.48 * meetingPulse, 1);
      (meetingRing.material as THREE.MeshBasicMaterial).opacity = 0.13 + Math.sin(time * 0.82) * 0.035;
      (meetingHalo.material as THREE.SpriteMaterial).opacity = 0.085 + (Math.sin(time * 0.72) + 1) * 0.025;

      let progress = 0;
      if (journeyStart !== null) {
        const elapsed = time - journeyStart;
        const raw = Math.min(1, elapsed / Math.max(3, universe.cometDuration));
        progress = raw * raw * (3 - 2 * raw);
      }
      comets.forEach((comet, index) => updateComet(comet, progress, time, index * 1.25));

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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const journeyStartedRef = { current: false };
    const onStart = () => { journeyStart = clock.elapsedTime; journeyStartedRef.current = true; };
    window.addEventListener('universe:start', onStart);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    onResize();
    animate();

    return () => {
      window.removeEventListener('universe:start', onStart);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      window.cancelAnimationFrame(frameId);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
        if (object instanceof THREE.Sprite) object.material.dispose();
      });
      labelTextures.forEach((texture) => texture.dispose());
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
      <canvas ref={canvasRef} className="universe-canvas" aria-label="Interactive two-comet universe" />
      <div className="universe-vignette" />
      <div className="universe-grain" />
      <div className="universe-ui">
        <header className="universe-topbar">
          <div className="universe-brand"><span>PROJECT UNIVERSE</span><strong>{universe.title}</strong></div>
          {universe.musicEnabled ? (
            <button className="universe-sound" type="button" onClick={toggleSound}>{soundOn ? universe.soundOffLabel : universe.soundOnLabel}</button>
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

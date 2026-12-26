import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';

/**
 * Shared Biomechanical White-Mold Material Palette
 * Ceramic-white layered armor carapace over exposed dark titanium endoskeleton,
 * brushed brass joint actuators, and luminous Horizon-style optical sensors.
 */
function createBeastPalette(mats) {
  return {
    ceramic: new THREE.MeshStandardMaterial({
      color: 0xece8de,
      roughness: 0.44,
      metalness: 0.16,
    }),
    ceramicShade: new THREE.MeshStandardMaterial({
      color: 0xd5d0c4,
      roughness: 0.52,
      metalness: 0.22,
    }),
    chassis: (mats && mats.darkGunmetal)
      ? mats.darkGunmetal.clone()
      : new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.48, metalness: 0.72 }),
    brass: (mats && mats.oxidisedBrass)
      ? mats.oxidisedBrass.clone()
      : new THREE.MeshStandardMaterial({ color: 0xc29348, roughness: 0.34, metalness: 0.85 }),
    eyeCyan: new THREE.MeshStandardMaterial({
      color: 0x4de8ff,
      emissive: 0x22c8ff,
      emissiveIntensity: 2.2,
      roughness: 0.18,
    }),
    eyeAmber: new THREE.MeshStandardMaterial({
      color: 0xffb84d,
      emissive: 0xff6a1a,
      emissiveIntensity: 2.4,
      roughness: 0.18,
    }),
  };
}

/** Organic tapered muscle/armor limb segment via LatheGeometry (zero bare cylinders/boxes!) */
function makeTaperedSegment(topR, midR, botR, length, segs = 10) {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(topR * 0.9, -length * 0.06),
    new THREE.Vector2(topR, -length * 0.18),
    new THREE.Vector2(midR, -length * 0.52),
    new THREE.Vector2(botR * 1.1, -length * 0.86),
    new THREE.Vector2(botR, -length * 0.96),
    new THREE.Vector2(0.001, -length),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

/** Tapered curved tube along CatmullRomCurve3 (for horns, antlers, tusks, scorpion tail, trunk) */
function makeTaperedCurveTube(points, rStart, rEnd, tubularSegs = 18, radialSegs = 7) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const r = THREE.MathUtils.lerp(rStart, rEnd, t);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted dome carapace armor plate */
function makeShellPlate(radius, sx, sy, sz, mat) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.54),
    mat
  );
  m.scale.set(sx, sy, sz);
  return m;
}

/** Shared articulated quadruped leg builder */
function makeQuadLeg(pal, { x, y, z, upperLen, lowerLen, upperR, lowerR, phase, isFront, reverseKnee = false }) {
  const hip = new THREE.Group();
  hip.position.set(x, y, z);
  hip.add(new THREE.Mesh(new THREE.SphereGeometry(upperR * 0.95, 8, 6), pal.brass));

  const upper = new THREE.Mesh(makeTaperedSegment(upperR, upperR * 0.85, lowerR * 1.15, upperLen, 8), pal.ceramic);
  upper.rotation.x = reverseKnee ? -0.22 : 0.16;
  upper.castShadow = true;
  hip.add(upper);

  const knee = new THREE.Group();
  knee.position.set(0, -upperLen * 0.94, reverseKnee ? upperLen * 0.2 : -upperLen * 0.14);
  knee.add(new THREE.Mesh(new THREE.SphereGeometry(lowerR * 1.05, 7, 6), pal.brass));

  const lower = new THREE.Mesh(makeTaperedSegment(lowerR, lowerR * 0.82, lowerR * 0.72, lowerLen, 8), pal.chassis);
  lower.rotation.x = reverseKnee ? 0.28 : -0.10;
  lower.castShadow = true;
  knee.add(lower);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(lowerR * 0.9, lowerR * 1.35, lowerLen * 0.18, 8), pal.ceramicShade);
  foot.position.set(0, -lowerLen * 0.96, reverseKnee ? -lowerLen * 0.22 : lowerLen * 0.08);
  knee.add(foot);

  hip.add(knee);
  return { hip, knee, phase, isFront };
}

/** Shared smooth patrol controller for ground beasts */
function attachPatrolUpdater(root, body, { x, z, patrolRadius = 10, speed = 2.4, collisionRadius = 1.4, baseBodyY = 1.0, animateFn }) {
  let angle = Math.random() * Math.PI * 2;
  let gait = Math.random() * 6.28;
  const homeX = x;
  const homeZ = z;
  return {
    mesh: root,
    collisionRadius,
    update(dt, elapsed, isShowcase = false) {
      if (isShowcase) {
        gait += dt * 1.8;
        if (animateFn) animateFn(dt, elapsed, gait, 0.35);
        return;
      }
      if (patrolRadius > 0.2 && speed > 0.05) {
        angle += (speed / Math.max(4, patrolRadius)) * dt;
        const nx = homeX + Math.cos(angle) * patrolRadius;
        const nz = homeZ + Math.sin(angle) * patrolRadius;
        const dx = nx - root.position.x;
        const dz = nz - root.position.z;
        root.position.x = nx;
        root.position.z = nz;
        root.position.y = getTerrainHeight(nx, nz);
        if (Math.hypot(dx, dz) > 0.001) {
          root.rotation.y = Math.atan2(dx, dz);
        }
        gait += dt * speed * 2.2;
      } else {
        gait += dt * 1.4;
      }
      if (animateFn) animateFn(dt, elapsed, gait, speed);
    },
  };
}

// ============================================================================
// 1. FOREST — BIOMECHANICAL STAG (Sweeping Multi-Tine Antlers & Layered Neck Ruff)
// ============================================================================
export function createMechStag(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.15 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 1.18;
  root.add(body);

  // Sleek cervid torso
  const torsoPts = [
    new THREE.Vector2(0.001, -0.78),
    new THREE.Vector2(0.24, -0.60),
    new THREE.Vector2(0.21, -0.22),
    new THREE.Vector2(0.28,  0.22),
    new THREE.Vector2(0.32,  0.54),
    new THREE.Vector2(0.001, 0.68),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.rotateX(Math.PI * 0.5);
  torsoGeo.scale(0.82, 1.05, 1.0);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);

  // Layered ceramic saddle & shoulder plates
  for (let i = 0; i < 4; i++) {
    const p = makeShellPlate(0.28 - i * 0.02, 0.95, 0.58, 1.15, i % 2 === 0 ? pal.ceramic : pal.ceramicShade);
    p.position.set(0, 0.22, 0.36 - i * 0.32);
    body.add(p);
  }

  // Graceful upright neck with overlapping ceramic ruff scales
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.22, 0.52);
  body.add(neckPivot);

  const neckMesh = new THREE.Mesh(makeTaperedSegment(0.22, 0.16, 0.12, 0.78, 10), pal.ceramic);
  neckMesh.rotation.x = Math.PI - 0.38;
  neckMesh.position.set(0, 0.05, 0.02);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);

  for (let r = 0; r < 4; r++) {
    const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.18 - r * 0.02, 0.26, 6), pal.ceramicShade);
    ruff.position.set(0, 0.14 + r * 0.14, 0.14 + r * 0.05);
    ruff.rotation.x = Math.PI * 0.78;
    neckPivot.add(ruff);
  }

  // Sculpted Stag Head + Sweeping Branching Antlers!
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.28);
  neckPivot.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), pal.ceramic);
  skull.scale.set(0.78, 0.75, 1.25);
  head.add(skull);
  const muzzle = new THREE.Mesh(makeTaperedSegment(0.10, 0.075, 0.048, 0.30, 8), pal.ceramicShade);
  muzzle.rotation.x = -Math.PI * 0.45;
  muzzle.position.set(0, -0.02, 0.08);
  head.add(muzzle);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 5), pal.eyeCyan);
    eye.position.set(s * 0.08, 0.02, 0.10);
    head.add(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 4), pal.ceramic);
    ear.position.set(s * 0.11, 0.08, -0.04);
    ear.rotation.set(-0.25, 0, -s * 0.65);
    head.add(ear);

    // Sweeping main antler beam + 3 curved tines per side!
    const beam = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.05, 0.08, 0.0),
      new THREE.Vector3(s * 0.28, 0.34, -0.06),
      new THREE.Vector3(s * 0.56, 0.62, -0.10),
      new THREE.Vector3(s * 0.68, 0.94, 0.04),
    ], 0.032, 0.010, 14, 6), pal.ceramic);
    head.add(beam);
    const tine1 = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.24, 0.30, -0.04),
      new THREE.Vector3(s * 0.30, 0.48, 0.14),
      new THREE.Vector3(s * 0.34, 0.64, 0.22),
    ], 0.022, 0.008, 8, 5), pal.ceramic);
    const tine2 = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.46, 0.52, -0.08),
      new THREE.Vector3(s * 0.50, 0.74, 0.08),
      new THREE.Vector3(s * 0.48, 0.92, 0.14),
    ], 0.020, 0.007, 8, 5), pal.ceramic);
    head.add(tine1, tine2);
  }

  // Slender articulated cervid legs
  const legs = [
    makeQuadLeg(pal, { x: -0.22, y: 0.02, z:  0.44, upperLen: 0.58, lowerLen: 0.62, upperR: 0.09, lowerR: 0.05, phase: 0, isFront: true }),
    makeQuadLeg(pal, { x:  0.22, y: 0.02, z:  0.44, upperLen: 0.58, lowerLen: 0.62, upperR: 0.09, lowerR: 0.05, phase: Math.PI, isFront: true }),
    makeQuadLeg(pal, { x: -0.22, y: 0.02, z: -0.54, upperLen: 0.60, lowerLen: 0.62, upperR: 0.11, lowerR: 0.055, phase: Math.PI, isFront: false, reverseKnee: true }),
    makeQuadLeg(pal, { x:  0.22, y: 0.02, z: -0.54, upperLen: 0.60, lowerLen: 0.62, upperR: 0.11, lowerR: 0.055, phase: 0, isFront: false, reverseKnee: true }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 14, speed: opts.speed ?? 2.6, collisionRadius: 1.3 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 1.18 + Math.sin(gait * 2) * 0.035;
      neckPivot.rotation.x = Math.sin(elapsed * 0.9) * 0.08;
      neckPivot.rotation.y = Math.sin(elapsed * 0.55) * 0.18;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.36;
        l.knee.rotation.x = Math.max(0, -s) * 0.42;
      }
    },
  });
}

// ============================================================================
// 2. FOREST — ARMORED MECHANICAL BEAR (Heavy Hunched Carapace & Piston Forelimbs)
// ============================================================================
export function createMechBear(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.25 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 0.98;
  root.add(body);

  // Massive hunched ursine torso
  const torsoPts = [
    new THREE.Vector2(0.001, -0.92),
    new THREE.Vector2(0.42, -0.72),
    new THREE.Vector2(0.46, -0.22),
    new THREE.Vector2(0.56,  0.34),
    new THREE.Vector2(0.50,  0.72),
    new THREE.Vector2(0.001, 0.88),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.rotateX(Math.PI * 0.5);
  torsoGeo.scale(1.06, 1.0, 1.0);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);

  // Heavy domed ceramic shoulder hump & dorsal armor plates
  const hump = makeShellPlate(0.62, 1.02, 0.72, 1.05, pal.ceramic);
  hump.position.set(0, 0.28, 0.36);
  body.add(hump);
  const backPlate = makeShellPlate(0.52, 0.95, 0.58, 1.15, pal.ceramicShade);
  backPlate.position.set(0, 0.24, -0.32);
  body.add(backPlate);
  for (const s of [-1, 1]) {
    const sh = makeShellPlate(0.38, 0.72, 0.95, 1.12, pal.ceramic);
    sh.position.set(s * 0.48, 0.16, 0.46);
    sh.rotation.z = -s * 0.45;
    body.add(sh);
  }

  // Broad armored Bear Skull & Snarling Jaw
  const head = new THREE.Group();
  head.position.set(0, 0.22, 0.88);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), pal.ceramic);
  cranium.scale.set(1.08, 0.92, 1.15);
  cranium.castShadow = true;
  head.add(cranium);
  const snout = new THREE.Mesh(makeTaperedSegment(0.18, 0.15, 0.11, 0.34, 8), pal.ceramicShade);
  snout.rotation.x = -Math.PI * 0.5;
  snout.position.set(0, -0.04, 0.16);
  head.add(snout);
  const jaw = new THREE.Mesh(makeTaperedSegment(0.13, 0.11, 0.08, 0.28, 6), pal.chassis);
  jaw.rotation.x = -Math.PI * 0.44;
  jaw.position.set(0, -0.14, 0.14);
  head.add(jaw);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 6), pal.ceramic);
    ear.position.set(s * 0.20, 0.22, -0.02);
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), pal.eyeAmber);
    eye.position.set(s * 0.13, 0.04, 0.22);
    head.add(eye);
  }

  // Heavy muscular piston legs
  const legs = [
    makeQuadLeg(pal, { x: -0.44, y: 0.0, z:  0.48, upperLen: 0.48, lowerLen: 0.50, upperR: 0.22, lowerR: 0.15, phase: 0, isFront: true }),
    makeQuadLeg(pal, { x:  0.44, y: 0.0, z:  0.48, upperLen: 0.48, lowerLen: 0.50, upperR: 0.22, lowerR: 0.15, phase: Math.PI, isFront: true }),
    makeQuadLeg(pal, { x: -0.42, y: 0.0, z: -0.56, upperLen: 0.50, lowerLen: 0.48, upperR: 0.21, lowerR: 0.14, phase: Math.PI, isFront: false, reverseKnee: true }),
    makeQuadLeg(pal, { x:  0.42, y: 0.0, z: -0.56, upperLen: 0.50, lowerLen: 0.48, upperR: 0.21, lowerR: 0.14, phase: 0, isFront: false, reverseKnee: true }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 12, speed: opts.speed ?? 1.9, collisionRadius: 1.8 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 0.98 + Math.sin(gait * 2) * 0.04;
      body.rotation.z = Math.sin(gait) * 0.05;
      head.rotation.y = Math.sin(elapsed * 0.8) * 0.22;
      jaw.rotation.x = -Math.PI * 0.44 + Math.max(0, Math.sin(elapsed * 2.2)) * 0.16;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.34;
        l.knee.rotation.x = Math.max(0, -s) * 0.32;
      }
    },
  });
}

// ============================================================================
// 3. DESERT — MECHANICAL SCORPION (8 Legs, Twin Hydraulic Pincers & Arching Tail!)
// ============================================================================
export function createMechScorpion(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.25 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 0.52;
  root.add(body);

  // Segmented low-slung armored scorpion carapace
  const prosoma = makeShellPlate(0.62, 1.05, 0.46, 1.48, pal.ceramic);
  prosoma.position.set(0, 0.05, 0.08);
  prosoma.castShadow = true;
  body.add(prosoma);
  const underChassis = new THREE.Mesh(new THREE.SphereGeometry(0.54, 10, 8), pal.chassis);
  underChassis.scale.set(0.95, 0.38, 1.42);
  body.add(underChassis);

  // Eye cluster
  for (const ox of [-0.14, -0.05, 0.05, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), pal.eyeAmber);
    eye.position.set(ox, 0.14, 0.86 - Math.abs(ox) * 0.4);
    body.add(eye);
  }

  // Twin Massive Articulated Front Pincer Claws (Chelae!)
  const claws = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.48, 0.04, 0.68);
    const seg1 = new THREE.Mesh(makeTaperedSegment(0.11, 0.10, 0.09, 0.55, 7), pal.chassis);
    seg1.rotation.set(-Math.PI * 0.5, 0, s * 0.48);
    arm.add(seg1);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 7), pal.ceramic);
    palm.scale.set(0.85, 0.65, 1.45);
    palm.position.set(s * 0.24, 0.0, 0.54);
    palm.castShadow = true;
    arm.add(palm);
    const pincerOuter = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.32, 0, 0.68),
      new THREE.Vector3(s * 0.34, 0, 0.96),
      new THREE.Vector3(s * 0.18, 0, 1.12),
    ], 0.068, 0.018, 10, 6), pal.ceramicShade);
    const pincerInner = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.16, 0, 0.68),
      new THREE.Vector3(s * 0.12, 0, 0.92),
      new THREE.Vector3(s * 0.16, 0, 1.08),
    ], 0.052, 0.016, 10, 6), pal.chassis);
    arm.add(pincerOuter, pincerInner);
    body.add(arm);
    claws.push({ arm, side: s });
  }

  // 8 Articulated Arachnid Legs (4 per side)
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const lz = 0.42 - i * 0.28;
    for (const s of [-1, 1]) {
      const legRoot = new THREE.Group();
      legRoot.position.set(s * 0.48, 0.0, lz);
      const femur = new THREE.Mesh(makeTaperedSegment(0.065, 0.055, 0.045, 0.48, 6), pal.ceramic);
      femur.rotation.z = s * 1.15;
      legRoot.add(femur);
      const tibia = new THREE.Mesh(makeTaperedSegment(0.05, 0.038, 0.022, 0.62, 6), pal.chassis);
      tibia.position.set(s * 0.44, 0.16, 0);
      tibia.rotation.z = -s * 0.26;
      legRoot.add(tibia);
      legRoot.rotation.y = (1.5 - i) * 0.22 * s;
      body.add(legRoot);
      legs.push({ legRoot, phase: i * 1.4 + (s > 0 ? Math.PI : 0), side: s });
    }
  }

  // Iconic Segmented Arching Scorpion Tail curling overhead with twin-prong stinger!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.14, -0.72);
  body.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, 0.42, -0.58),
    new THREE.Vector3(0, 1.12, -0.62),
    new THREE.Vector3(0, 1.56, -0.14),
    new THREE.Vector3(0, 1.48,  0.34),
  ]);
  const tailMesh = new THREE.Mesh(makeTaperedCurveTube(tailCurve.points, 0.16, 0.09, 22, 8), pal.chassis);
  tailMesh.castShadow = true;
  tailPivot.add(tailMesh);
  for (let k = 0; k < 7; k++) {
    const pt = tailCurve.getPointAt(k / 6.5);
    const segPlate = new THREE.Mesh(new THREE.SphereGeometry(0.18 - k * 0.012, 8, 6), pal.ceramic);
    segPlate.scale.set(1.1, 0.72, 1.15);
    segPlate.position.copy(pt);
    tailPivot.add(segPlate);
  }
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 6), pal.eyeAmber);
  stinger.rotation.x = Math.PI * 0.72;
  stinger.position.set(0, 1.38, 0.50);
  tailPivot.add(stinger);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 12, speed: opts.speed ?? 2.3, collisionRadius: 1.65 * scale,
    animateFn(dt, elapsed, gait) {
      tailPivot.rotation.x = Math.sin(elapsed * 2.2) * 0.16;
      for (const c of claws) {
        c.arm.rotation.y = Math.sin(elapsed * 2.6 + c.side) * 0.14;
      }
      for (const l of legs) {
        l.legRoot.rotation.z = Math.sin(gait * 1.6 + l.phase) * 0.18;
      }
    },
  });
}

// ============================================================================
// 4. DESERT — BIOMECHANICAL RAPTOR / CLAWSTRIDER (Bipedal Theropod + Crest + Tail)
// ============================================================================
export function createMechRaptor(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.2 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 1.02;
  root.add(body);

  // Horizontal balanced theropod torso
  const torsoPts = [
    new THREE.Vector2(0.001, -0.58),
    new THREE.Vector2(0.24, -0.38),
    new THREE.Vector2(0.28,  0.04),
    new THREE.Vector2(0.22,  0.44),
    new THREE.Vector2(0.001, 0.56),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.rotateX(Math.PI * 0.5);
  torsoGeo.scale(0.78, 1.05, 1.0);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);
  const dorsal = makeShellPlate(0.30, 0.88, 0.62, 1.45, pal.ceramic);
  dorsal.position.set(0, 0.18, 0.0);
  body.add(dorsal);

  // Arched S-curve Raptor Neck + Predatory Skull + Swept Crest Blades
  const neck = new THREE.Group();
  neck.position.set(0, 0.14, 0.42);
  body.add(neck);
  const neckTube = new THREE.Mesh(makeTaperedCurveTube([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.24, 0.22),
    new THREE.Vector3(0, 0.54, 0.34),
  ], 0.15, 0.10, 12, 8), pal.ceramic);
  neck.add(neckTube);

  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.36);
  neck.add(head);
  const skull = new THREE.Mesh(makeTaperedSegment(0.14, 0.11, 0.055, 0.52, 8), pal.ceramic);
  skull.rotation.x = -Math.PI * 0.48;
  skull.scale.set(0.78, 0.92, 1.0);
  skull.castShadow = true;
  head.add(skull);
  const jaw = new THREE.Mesh(makeTaperedSegment(0.10, 0.08, 0.04, 0.44, 6), pal.chassis);
  jaw.rotation.x = -Math.PI * 0.36;
  jaw.position.set(0, -0.07, 0.04);
  head.add(jaw);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), pal.eyeAmber);
    eye.position.set(s * 0.085, 0.04, 0.12);
    head.add(eye);
    // Swept ceramic head crest fins
    for (let f = 0; f < 3; f++) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.28 - f * 0.04, 4), pal.ceramic);
      fin.position.set(s * 0.04, 0.10 - f * 0.03, -0.04 - f * 0.08);
      fin.rotation.set(-1.15, s * 0.22, 0);
      head.add(fin);
    }
  }

  // Tucked grasping fore-claws
  for (const s of [-1, 1]) {
    const fore = new THREE.Mesh(makeTaperedSegment(0.055, 0.04, 0.025, 0.36, 6), pal.ceramicShade);
    fore.position.set(s * 0.20, -0.08, 0.34);
    fore.rotation.x = 0.72;
    body.add(fore);
  }

  // Long counter-balancing spiked mechanical tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.08, -0.50);
  body.add(tailPivot);
  const tail = new THREE.Mesh(makeTaperedCurveTube([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.08, -0.62),
    new THREE.Vector3(0, 0.18, -1.28),
    new THREE.Vector3(0, 0.24, -1.78),
  ], 0.14, 0.03, 16, 7), pal.ceramic);
  tail.castShadow = true;
  tailPivot.add(tail);
  for (let k = 0; k < 5; k++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 4), pal.ceramicShade);
    sp.position.set(0, 0.16 + k * 0.03, -0.65 - k * 0.22);
    sp.rotation.x = -0.85;
    tailPivot.add(sp);
  }

  // Powerful bipedal reverse-jointed legs + curved sickle claw!
  const legs = [
    makeQuadLeg(pal, { x: -0.24, y: -0.02, z: -0.04, upperLen: 0.52, lowerLen: 0.54, upperR: 0.15, lowerR: 0.075, phase: 0, isFront: false, reverseKnee: true }),
    makeQuadLeg(pal, { x:  0.24, y: -0.02, z: -0.04, upperLen: 0.52, lowerLen: 0.54, upperR: 0.15, lowerR: 0.075, phase: Math.PI, isFront: false, reverseKnee: true }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 16, speed: opts.speed ?? 4.2, collisionRadius: 1.35 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 1.02 + Math.sin(gait * 2) * 0.06;
      body.rotation.x = Math.cos(gait * 2) * 0.06;
      neck.rotation.x = Math.sin(gait * 2 - 0.5) * 0.08;
      tailPivot.rotation.y = Math.sin(gait) * 0.24;
      jaw.rotation.x = -Math.PI * 0.36 + Math.max(0, Math.sin(elapsed * 3.1)) * 0.18;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.55;
        l.knee.rotation.x = Math.max(0, -s) * 0.62;
      }
    },
  });
}

// ============================================================================
// 5. SNOW / MARS — MECHANICAL MAMMOTH (Colossal Domed Armor, Trunk & Sweeping Tusks)
// ============================================================================
export function createMechMammoth(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.65 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 1.38;
  root.add(body);

  // Colossal pachyderm hull
  const torsoPts = [
    new THREE.Vector2(0.001, -1.18),
    new THREE.Vector2(0.66, -0.88),
    new THREE.Vector2(0.78, -0.20),
    new THREE.Vector2(0.88,  0.48),
    new THREE.Vector2(0.74,  0.96),
    new THREE.Vector2(0.001, 1.15),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
  torsoGeo.rotateX(Math.PI * 0.5);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);

  // Massive domed shoulder carapace & dorsal power pack
  const dome = makeShellPlate(0.96, 0.96, 0.85, 1.15, pal.ceramic);
  dome.position.set(0, 0.42, 0.32);
  body.add(dome);
  const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.55, 8), pal.ceramicShade);
  pack.position.set(0, 1.05, -0.15);
  body.add(pack);
  for (const s of [-1, 1]) {
    const pauldron = makeShellPlate(0.54, 0.65, 1.15, 1.1, pal.ceramic);
    pauldron.position.set(s * 0.78, 0.16, 0.52);
    pauldron.rotation.z = -s * 0.52;
    body.add(pauldron);
  }

  // Heavy Mammoth Head, Articulated Trunk & Giant Sweeping Curved Tusks!
  const head = new THREE.Group();
  head.position.set(0, 0.46, 1.10);
  body.add(head);

  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), pal.ceramic);
  brow.scale.set(0.92, 1.12, 1.05);
  brow.castShadow = true;
  head.add(brow);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), pal.ceramicShade);
    ear.scale.set(0.24, 1.25, 0.95);
    ear.position.set(s * 0.48, 0.05, -0.15);
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), pal.eyeCyan);
    eye.position.set(s * 0.28, 0.06, 0.36);
    head.add(eye);
    // Iconic sweeping outward-and-upward Mammoth Tusks!
    const tusk = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.24, -0.22, 0.32),
      new THREE.Vector3(s * 0.52, -0.44, 0.88),
      new THREE.Vector3(s * 0.72, -0.22, 1.48),
      new THREE.Vector3(s * 0.58,  0.28, 1.72),
    ], 0.11, 0.025, 18, 8), pal.ceramic);
    tusk.castShadow = true;
    head.add(tusk);
  }

  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, -0.14, 0.42);
  head.add(trunkPivot);
  const trunk = new THREE.Mesh(makeTaperedCurveTube([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.48, 0.24),
    new THREE.Vector3(0, -0.96, 0.14),
    new THREE.Vector3(0, -1.24, 0.34),
  ], 0.19, 0.075, 16, 8), pal.ceramicShade);
  trunkPivot.add(trunk);

  // Thick pillar-like mechanical legs
  const legs = [
    makeQuadLeg(pal, { x: -0.62, y: -0.05, z:  0.62, upperLen: 0.68, lowerLen: 0.68, upperR: 0.28, lowerR: 0.22, phase: 0, isFront: true }),
    makeQuadLeg(pal, { x:  0.62, y: -0.05, z:  0.62, upperLen: 0.68, lowerLen: 0.68, upperR: 0.28, lowerR: 0.22, phase: Math.PI, isFront: true }),
    makeQuadLeg(pal, { x: -0.58, y: -0.05, z: -0.74, upperLen: 0.68, lowerLen: 0.68, upperR: 0.26, lowerR: 0.21, phase: Math.PI, isFront: false }),
    makeQuadLeg(pal, { x:  0.58, y: -0.05, z: -0.74, upperLen: 0.68, lowerLen: 0.68, upperR: 0.26, lowerR: 0.21, phase: 0, isFront: false }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 18, speed: opts.speed ?? 1.6, collisionRadius: 2.8 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 1.38 + Math.sin(gait * 2) * 0.04;
      trunkPivot.rotation.x = Math.sin(elapsed * 1.4) * 0.24;
      trunkPivot.rotation.z = Math.cos(elapsed * 0.9) * 0.14;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.26;
        l.knee.rotation.x = Math.max(0, -s) * 0.24;
      }
    },
  });
}

// ============================================================================
// 6. SNOW / AZTEC — MECHANICAL SABRETOOTH (Spiked Mane Ruff, Twin Sabre Fangs & Whip Tail)
// ============================================================================
export function createMechSabretooth(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.2 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 0.84;
  root.add(body);

  // Muscular feline chest tapering into exposed ribcage waist
  const torsoPts = [
    new THREE.Vector2(0.001, -0.78),
    new THREE.Vector2(0.22, -0.58),
    new THREE.Vector2(0.17, -0.22),
    new THREE.Vector2(0.28,  0.22),
    new THREE.Vector2(0.34,  0.52),
    new THREE.Vector2(0.001, 0.66),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.rotateX(Math.PI * 0.5);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);

  // Iconic Spiked Ceramic Mane Ruff radiating around the shoulders & neck!
  for (let i = 0; i < 9; i++) {
    const a = ((i / 8) - 0.5) * Math.PI * 1.35;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42, 4), pal.ceramic);
    spike.position.set(Math.sin(a) * 0.30, 0.16 + Math.cos(a) * 0.22, 0.44);
    spike.rotation.set(-0.72, 0, -a * 0.85);
    body.add(spike);
  }
  const backArmor = makeShellPlate(0.32, 0.88, 0.55, 1.45, pal.ceramic);
  backArmor.position.set(0, 0.22, 0.08);
  body.add(backArmor);

  // Predatory Smilodon Skull + Long Curved Sabre Fangs!
  const head = new THREE.Group();
  head.position.set(0, 0.20, 0.72);
  body.add(head);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), pal.ceramic);
  cranium.scale.set(0.95, 0.85, 1.25);
  cranium.castShadow = true;
  head.add(cranium);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), pal.eyeCyan);
    eye.position.set(s * 0.10, 0.04, 0.16);
    head.add(eye);
    const fang = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.075, -0.05, 0.20),
      new THREE.Vector3(s * 0.075, -0.22, 0.23),
      new THREE.Vector3(s * 0.068, -0.34, 0.18),
    ], 0.026, 0.006, 8, 5), pal.ceramic);
    head.add(fang);
  }

  // High curled whip tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.12, -0.74);
  body.add(tailPivot);
  tailPivot.add(new THREE.Mesh(makeTaperedCurveTube([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.12, -0.35),
    new THREE.Vector3(0, 0.42, -0.52),
    new THREE.Vector3(0, 0.56, -0.34),
  ], 0.06, 0.022, 14, 6), pal.ceramicShade));

  const legs = [
    makeQuadLeg(pal, { x: -0.28, y: -0.02, z:  0.46, upperLen: 0.42, lowerLen: 0.42, upperR: 0.13, lowerR: 0.08, phase: 0, isFront: true }),
    makeQuadLeg(pal, { x:  0.28, y: -0.02, z:  0.46, upperLen: 0.42, lowerLen: 0.42, upperR: 0.13, lowerR: 0.08, phase: Math.PI, isFront: true }),
    makeQuadLeg(pal, { x: -0.26, y: -0.02, z: -0.56, upperLen: 0.44, lowerLen: 0.42, upperR: 0.14, lowerR: 0.08, phase: Math.PI, isFront: false, reverseKnee: true }),
    makeQuadLeg(pal, { x:  0.26, y: -0.02, z: -0.56, upperLen: 0.44, lowerLen: 0.42, upperR: 0.14, lowerR: 0.08, phase: 0, isFront: false, reverseKnee: true }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 14, speed: opts.speed ?? 3.6, collisionRadius: 1.45 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 0.84 + Math.sin(gait * 2) * 0.045;
      head.rotation.y = Math.sin(elapsed * 1.4) * 0.18;
      tailPivot.rotation.y = Math.sin(elapsed * 3.8) * 0.32;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.48;
        l.knee.rotation.x = Math.max(0, -s) * 0.52;
      }
    },
  });
}

// ============================================================================
// 7. ROCKIES — BIGHORN RAM (Double-Spiraling Helical Horns & Stocky Mountain Armor)
// ============================================================================
export function createMechRam(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.15 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 0.96;
  root.add(body);

  const torsoPts = [
    new THREE.Vector2(0.001, -0.68),
    new THREE.Vector2(0.28, -0.50),
    new THREE.Vector2(0.30,  0.04),
    new THREE.Vector2(0.36,  0.46),
    new THREE.Vector2(0.001, 0.62),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.rotateX(Math.PI * 0.5);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);
  const shell = makeShellPlate(0.38, 0.94, 0.72, 1.38, pal.ceramic);
  shell.position.set(0, 0.22, 0.04);
  body.add(shell);

  const head = new THREE.Group();
  head.position.set(0, 0.54, 0.66);
  body.add(head);
  const neck = new THREE.Mesh(makeTaperedSegment(0.22, 0.18, 0.14, 0.48, 8), pal.ceramicShade);
  neck.position.set(0, 0.20, 0.52);
  neck.rotation.x = Math.PI - 0.55;
  body.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), pal.ceramic);
  skull.scale.set(0.85, 0.85, 1.35);
  head.add(skull);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 5), pal.eyeAmber);
    eye.position.set(s * 0.10, 0.02, 0.12);
    head.add(eye);
    // Iconic Helical Spiraling Bighorn Ram Horns!
    const horn = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.06, 0.10, 0.02),
      new THREE.Vector3(s * 0.24, 0.30, -0.14),
      new THREE.Vector3(s * 0.42, 0.14, -0.28),
      new THREE.Vector3(s * 0.40, -0.12, -0.14),
      new THREE.Vector3(s * 0.34, -0.14, 0.10),
      new THREE.Vector3(s * 0.30,  0.02, 0.22),
    ], 0.095, 0.028, 22, 8), pal.ceramic);
    horn.castShadow = true;
    head.add(horn);
  }

  const legs = [
    makeQuadLeg(pal, { x: -0.24, y: -0.02, z:  0.42, upperLen: 0.46, lowerLen: 0.48, upperR: 0.12, lowerR: 0.065, phase: 0, isFront: true }),
    makeQuadLeg(pal, { x:  0.24, y: -0.02, z:  0.42, upperLen: 0.46, lowerLen: 0.48, upperR: 0.12, lowerR: 0.065, phase: Math.PI, isFront: true }),
    makeQuadLeg(pal, { x: -0.24, y: -0.02, z: -0.48, upperLen: 0.48, lowerLen: 0.46, upperR: 0.13, lowerR: 0.068, phase: Math.PI, isFront: false, reverseKnee: true }),
    makeQuadLeg(pal, { x:  0.24, y: -0.02, z: -0.48, upperLen: 0.48, lowerLen: 0.46, upperR: 0.13, lowerR: 0.068, phase: 0, isFront: false, reverseKnee: true }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 10, speed: opts.speed ?? 2.2, collisionRadius: 1.3 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 0.96 + Math.sin(gait * 2) * 0.03;
      head.rotation.x = Math.sin(elapsed * 1.1) * 0.12;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.34;
        l.knee.rotation.x = Math.max(0, -s) * 0.36;
      }
    },
  });
}

// ============================================================================
// 8. ROCKIES — MECHANICAL EAGLE / STORMBIRD (Articulated Multi-Blade Wings & Hooked Beak)
// ============================================================================
export function createMechEagle(mats, opts = {}) {
  const { x = 0, z = 0, height = 16, orbitRadius = 28, speed = 0.28, scale = 1.4 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z) + height, z);
  root.scale.setScalar(scale);

  // Aerodynamic avian fuselage
  const bodyGeo = makeTaperedSegment(0.28, 0.24, 0.09, 1.35, 10);
  bodyGeo.rotateX(Math.PI * 0.5);
  const fuselage = new THREE.Mesh(bodyGeo, pal.ceramic);
  fuselage.position.z = 0.65;
  root.add(fuselage);

  // Hooked raptor head & beak
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 7), pal.ceramic);
  head.position.set(0, 0.14, 0.72);
  root.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 5), pal.brass);
  beak.rotation.x = Math.PI * 0.62;
  beak.position.set(0, 0.09, 0.96);
  root.add(beak);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), pal.eyeCyan);
    eye.position.set(s * 0.10, 0.18, 0.80);
    root.add(eye);
  }

  // Swept tail feather fan
  for (let i = -2; i <= 2; i++) {
    const tf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.78), i % 2 === 0 ? pal.ceramic : pal.ceramicShade);
    tf.position.set(i * 0.09, -0.02, -0.82);
    tf.rotation.y = -i * 0.14;
    root.add(tf);
  }

  // Wide Articulated Multi-Feather Mechanical Wings!
  const wings = [];
  for (const s of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(s * 0.20, 0.10, 0.24);
    const spar = new THREE.Mesh(makeTaperedSegment(0.08, 0.06, 0.03, 2.2, 6), pal.chassis);
    spar.rotation.z = s * Math.PI * 0.5;
    wingPivot.add(spar);
    // 7 overlapping sculpted ceramic flight feather blades per wing!
    for (let f = 0; f < 7; f++) {
      const spanX = s * (0.28 + f * 0.28);
      const bladeLen = 0.82 + Math.sin((f / 6) * Math.PI) * 0.52;
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, bladeLen), f % 2 === 0 ? pal.ceramic : pal.ceramicShade);
      feather.position.set(spanX, 0, -bladeLen * 0.36 - f * 0.05);
      feather.rotation.y = -s * (0.06 + f * 0.05);
      wingPivot.add(feather);
    }
    root.add(wingPivot);
    wings.push({ wingPivot, side: s });
  }

  let phase = Math.random() * Math.PI * 2;
  return {
    mesh: root,
    collisionRadius: 0, // Airborne
    update(dt, elapsed, isShowcase = false) {
      if (isShowcase) {
        const flap = Math.sin(elapsed * 2.8) * 0.28 + 0.18;
        for (const w of wings) w.wingPivot.rotation.z = w.side * flap;
        return;
      }
      const a = elapsed * speed + phase;
      const nx = x + Math.cos(a) * orbitRadius;
      const nz = z + Math.sin(a) * orbitRadius;
      const ny = getTerrainHeight(nx, nz) + height + Math.sin(a * 2.0) * 2.8;
      root.position.set(nx, ny, nz);
      root.rotation.y = -a;
      root.rotation.z = Math.sin(a) * 0.22;
      const flap = Math.sin(elapsed * 4.5 + phase) * 0.42;
      for (const w of wings) w.wingPivot.rotation.z = w.side * flap;
    },
  };
}

// ============================================================================
// 9. FIELD / DESERT — ARMORED BULL / BEHEMOTH (Humped Shoulder Packs & Sweeping Horns)
// ============================================================================
export function createMechBull(mats, opts = {}) {
  const { x = 0, z = 0, scale = 1.3 } = opts;
  const pal = createBeastPalette(mats);
  const root = new THREE.Group();
  root.position.set(x, getTerrainHeight(x, z), z);
  root.scale.setScalar(scale);

  const body = new THREE.Group();
  body.position.y = 1.04;
  root.add(body);

  // Heavy charging bovine barrel
  const torsoPts = [
    new THREE.Vector2(0.001, -0.96),
    new THREE.Vector2(0.38, -0.74),
    new THREE.Vector2(0.44, -0.22),
    new THREE.Vector2(0.58,  0.38),
    new THREE.Vector2(0.52,  0.78),
    new THREE.Vector2(0.001, 0.92),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 12);
  torsoGeo.rotateX(Math.PI * 0.5);
  const torso = new THREE.Mesh(torsoGeo, pal.chassis);
  torso.castShadow = true;
  body.add(torso);

  // Armored ceramic shoulder hump + twin side canister cargo packs
  const hump = makeShellPlate(0.62, 0.98, 0.78, 1.15, pal.ceramic);
  hump.position.set(0, 0.34, 0.36);
  body.add(hump);
  for (const s of [-1, 1]) {
    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.56, 8), pal.ceramicShade);
    canister.rotation.x = Math.PI * 0.5;
    canister.position.set(s * 0.48, 0.24, -0.24);
    body.add(canister);
  }

  // Broad Bull Head + Wide Sweeping Forward-Curved Horns!
  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.96);
  body.add(head);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 8), pal.ceramic);
  brow.scale.set(1.12, 0.92, 1.18);
  brow.castShadow = true;
  head.add(brow);
  const nose = new THREE.Mesh(makeTaperedSegment(0.20, 0.17, 0.14, 0.34, 8), pal.ceramicShade);
  nose.rotation.x = -Math.PI * 0.42;
  nose.position.set(0, -0.10, 0.14);
  head.add(nose);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), pal.eyeAmber);
    eye.position.set(s * 0.18, 0.04, 0.22);
    head.add(eye);
    const horn = new THREE.Mesh(makeTaperedCurveTube([
      new THREE.Vector3(s * 0.20, 0.14, 0.04),
      new THREE.Vector3(s * 0.56, 0.16, 0.18),
      new THREE.Vector3(s * 0.72, 0.34, 0.42),
      new THREE.Vector3(s * 0.62, 0.54, 0.52),
    ], 0.082, 0.018, 16, 7), pal.ceramic);
    horn.castShadow = true;
    head.add(horn);
  }

  const legs = [
    makeQuadLeg(pal, { x: -0.40, y: -0.02, z:  0.54, upperLen: 0.52, lowerLen: 0.52, upperR: 0.19, lowerR: 0.11, phase: 0, isFront: true }),
    makeQuadLeg(pal, { x:  0.40, y: -0.02, z:  0.54, upperLen: 0.52, lowerLen: 0.52, upperR: 0.19, lowerR: 0.11, phase: Math.PI, isFront: true }),
    makeQuadLeg(pal, { x: -0.38, y: -0.02, z: -0.64, upperLen: 0.52, lowerLen: 0.52, upperR: 0.18, lowerR: 0.10, phase: Math.PI, isFront: false, reverseKnee: true }),
    makeQuadLeg(pal, { x:  0.38, y: -0.02, z: -0.64, upperLen: 0.52, lowerLen: 0.52, upperR: 0.18, lowerR: 0.10, phase: 0, isFront: false, reverseKnee: true }),
  ];
  for (const l of legs) body.add(l.hip);

  return attachPatrolUpdater(root, body, {
    x, z, patrolRadius: opts.patrolRadius ?? 14, speed: opts.speed ?? 2.4, collisionRadius: 1.75 * scale,
    animateFn(dt, elapsed, gait) {
      body.position.y = 1.04 + Math.sin(gait * 2) * 0.038;
      head.rotation.x = 0.14 + Math.sin(elapsed * 1.5) * 0.08;
      for (const l of legs) {
        const s = Math.sin(gait + l.phase);
        l.hip.rotation.x = s * 0.36;
        l.knee.rotation.x = Math.max(0, -s) * 0.36;
      }
    },
  });
}

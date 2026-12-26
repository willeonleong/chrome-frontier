import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTerrainHeight, getTrailFactor } from './terrain.js';
import { batchStaticGroup } from './staticBatcher.js';
import {
  createMechStag,
  createMechBear,
  createMechScorpion,
  createMechRaptor,
  createMechMammoth,
  createMechSabretooth,
  createMechRam,
  createMechEagle,
  createMechBull,
} from '../characters/buildFrontierBeasts.js';

export const STAGE_DEFS = {
  desert: {
    id: 'desert',
    name: 'DESERT FRONTIER',
    subtitle: 'QUICKSILVER GULCH',
    accentHex: '#d9ff4d',
    gravity: 22.0,
    jumpImpulse: 8.4,
    horseJump: 9.8,
    terrainPalette: {
      baseA: 0xe6c890,
      baseB: 0xf6e2b4,
      trail: 0xd2b380,
      accent: 0xc47e52,
    },
    mood: null, // Uses active AtmosphereSystem mood
  },
  jungle: {
    id: 'jungle',
    name: 'CHROME JUNGLE',
    subtitle: 'VERDANT MACHINE RUINS',
    accentHex: '#38f29c',
    gravity: 22.0,
    jumpImpulse: 8.6,
    horseJump: 10.0,
    terrainPalette: {
      baseA: 0x264728,
      baseB: 0x3b6935,
      trail: 0x4c402c,
      accent: 0x1e5c4e,
    },
    mood: {
      zenith: 0x0b2e28,
      midSky: 0x1d6856,
      horizon: 0x76c9a2,
      fogCol: 0x3b7a62,
      fogDen: 0.0052,
      sunCol: 0xd9ffd0,
      hemiSky: 0x5ed6a8,
      hemiGnd: 0x1a301c,
    },
  },
  aztec: {
    id: 'aztec',
    name: 'AZTEC SUN-CITADEL',
    subtitle: 'GILDED OBSIDIAN BASIN',
    accentHex: '#ffd23f',
    gravity: 22.0,
    jumpImpulse: 8.6,
    horseJump: 10.0,
    terrainPalette: {
      baseA: 0x70583c,
      baseB: 0x997c54,
      trail: 0x5c4a38,
      accent: 0x3a613d,
    },
    mood: {
      zenith: 0x1b1033,
      midSky: 0x8f342c,
      horizon: 0xf5a638,
      fogCol: 0xb86636,
      fogDen: 0.0038,
      sunCol: 0xffd066,
      hemiSky: 0xd89c52,
      hemiGnd: 0x3b2618,
    },
  },
  mars: {
    id: 'mars',
    name: 'MARS MERIDIAN',
    subtitle: 'LOW-G CRIMSON CRATER',
    accentHex: '#ff5247',
    gravity: 12.8, // Low Martian gravity for soaring leaps!
    jumpImpulse: 10.4,
    horseJump: 12.2,
    terrainPalette: {
      baseA: 0x822c1b,
      baseB: 0xb84c2e,
      trail: 0x5e2015,
      accent: 0x4a1d24,
    },
    mood: {
      zenith: 0x14081c,
      midSky: 0x6b2220,
      horizon: 0xd96b45,
      fogCol: 0x8f3828,
      fogDen: 0.0034,
      sunCol: 0xff9a6b,
      hemiSky: 0xc26552,
      hemiGnd: 0x361410,
    },
  },
};

function makePortalLabelTex(text, accentHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
  ctx.fillRect(10, 14, 492, 100);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 14, 492, 100);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 46px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortalGate(targetStageId, x, z, rotY, accentHex, labelText, mats) {
  const grp = new THREE.Group();
  const y = getTerrainHeight(x, z);
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;

  const col = new THREE.Color(accentHex);
  const frameMat = mats.oxidisedBrass || new THREE.MeshStandardMaterial({ color: 0xc99c4c, metalness: 0.86, roughness: 0.28 });
  const darkMat = mats.darkGunmetal || new THREE.MeshStandardMaterial({ color: 0x1f2229, metalness: 0.72, roughness: 0.42 });
  const glowMat = new THREE.MeshBasicMaterial({ color: col });

  // Grounded stone/iron plinth & flanking pylons
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.28, 18), darkMat);
  base.position.y = 0.14;
  base.receiveShadow = true;
  grp.add(base);

  for (const s of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 3.8, 8), darkMat);
    pylon.position.set(s * 2.15, 1.9, 0);
    pylon.castShadow = true;
    grp.add(pylon);
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), frameMat);
    cap.position.set(s * 2.15, 4.0, 0);
    grp.add(cap);
  }

  // Outer antique-brass meridian ring + counter-rotating inner energy hoop
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 10, 32), frameMat);
  outerRing.position.y = 2.45;
  grp.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.065, 8, 28), glowMat);
  innerRing.position.y = 2.45;
  grp.add(innerRing);

  // Swirling circular GLSL vortex disc (CircleGeometry -> zero square GTAO edges!)
  const vortexUniforms = {
    uTime: { value: 0 },
    uCol: { value: col.clone() },
  };
  const vortexMat = new THREE.ShaderMaterial({
    uniforms: vortexUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCol;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 0.96) discard;
        float a = atan(c.y, c.x);
        float swirl = sin(r * 16.0 - a * 4.0 - uTime * 4.2) * 0.5 + 0.5;
        float rim = smoothstep(0.95, 0.45, r);
        float core = exp(-r * 2.2) * 0.55;
        float alpha = rim * (0.28 + swirl * 0.44 + core);
        gl_FragColor = vec4(uCol * (1.1 + swirl * 0.7 + core), alpha);
      }
    `,
  });
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.82, 28), vortexMat);
  vortex.position.y = 2.45;
  grp.add(vortex);

  // Floating crisp destination nameplate above the ring
  const signMat = new THREE.MeshBasicMaterial({ map: makePortalLabelTex(labelText, accentHex), side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), signMat);
  sign.position.y = 5.15;
  grp.add(sign);

  return {
    targetStageId,
    x,
    z,
    mesh: grp,
    innerRing,
    vortexUniforms,
  };
}

function createStageRelics(stageId, coords, accentHex, parentGroup, mats) {
  const relics = [];
  const coreMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.6,
    metalness: 0.85,
    roughness: 0.18,
  });
  const ringMat = mats.mirrorChrome || new THREE.MeshStandardMaterial({ color: 0xecf2f8, metalness: 1.0, roughness: 0.1 });

  coords.forEach(([x, z, yOff = 0], idx) => {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(x, z) + yOff;
    grp.position.set(x, baseY + 1.25, z);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 22), ringMat);
    grp.add(core, ring);
    parentGroup.add(grp);
    relics.push({
      id: `${stageId}_relic_${idx}`,
      stageId,
      name: `${STAGE_DEFS[stageId].name} Relic #${idx + 1}`,
      x,
      z,
      baseY,
      mesh: grp,
      core,
      ring,
      collected: false,
    });
  });
  return relics;
}

/**
 * Multi-Stage Biome & Portal Manager for Chrome Frontier:
 * Seamlessly swaps between DESERT FRONTIER, CHROME JUNGLE, AZTEC SUN-CITADEL, and MARS MERIDIAN
 * via run-through Meridian Portals with stage-scoped PhysicsWorld colliders & dynamic terrain palettes.
 */
export class StageManager {
  constructor({
    scene,
    world,
    mats,
    atmosphere,
    horizonWorld,
    burningEffigy,
    goldRushWorld,
    daliMoon,
    worldLife,
    getNpcs = null,
    getHounds = null,
    onStageChange = null,
    onRelicCollect = null,
  }) {
    this.scene = scene;
    this.world = world;
    this.mats = mats;
    this.atmosphere = atmosphere;
    this.horizonWorld = horizonWorld;
    this.burningEffigy = burningEffigy;
    this.goldRushWorld = goldRushWorld;
    this.daliMoon = daliMoon;
    this.worldLife = worldLife;
    this.getNpcs = getNpcs;
    this.getHounds = getHounds;
    this.onStageChange = onStageChange;
    this.onRelicCollect = onRelicCollect;

    this.currentStage = 'desert';
    this.portalCooldown = 0;

    this.stageGroups = {
      desert: new THREE.Group(),
      jungle: new THREE.Group(),
      aztec: new THREE.Group(),
      mars: new THREE.Group(),
    };
    this.portalsByStage = { desert: [], jungle: [], aztec: [], mars: [] };
    this.relicsByStage = { desert: [], jungle: [], aztec: [], mars: [] };
    this.beastsByStage = { desert: [], jungle: [], aztec: [], mars: [] };
    this.animItems = [];

    for (const [id, grp] of Object.entries(this.stageGroups)) {
      grp.visible = id === 'desert';
      scene.add(grp);
    }

    this._buildDesertPortals();
    this._buildJungleStage();
    this._buildAztecStage();
    this._buildMarsStage();
    this._populateStageBeasts();

    // Restore default registration stage to desert
    this.world.physics.registerStage = 'desert';
    this.world.physics.setActiveStage('desert');
  }

  _addPortal(stageId, targetStageId, x, z, rotY, labelText) {
    const accent = STAGE_DEFS[targetStageId].accentHex;
    const p = createPortalGate(targetStageId, x, z, rotY, accent, labelText, this.mats);
    this.stageGroups[stageId].add(p.mesh);
    this.portalsByStage[stageId].push(p);
  }

  _buildDesertPortals() {
    // 3-Way Stage Portal Hub cleanly flanking the Sun-Dial Plaza approach (run straight through any!)
    this._addPortal('desert', 'jungle', -10.8, 21.8,  0.38, 'CHROME JUNGLE');
    this._addPortal('desert', 'aztec',   -8.2,  3.5,  0.65, 'AZTEC CITADEL');
    this._addPortal('desert', 'mars',     8.8,  3.5, -0.65, 'MARS MERIDIAN');
  }

  _spawnBeast(stageId, beastObj) {
    this.stageGroups[stageId].add(beastObj.mesh);
    this.beastsByStage[stageId].push(beastObj);
  }

  _populateStageBeasts() {
    // DESERT FRONTIER: Desert Scorpion, Desert Raptor, Field Bull, Rockies Ram & Mechanical Eagle!
    this._spawnBeast('desert', createMechScorpion(this.mats, { x: 26, z: 24, patrolRadius: 9, speed: 2.2, scale: 1.25 }));
    this._spawnBeast('desert', createMechRaptor(this.mats, { x: 42, z: 16, patrolRadius: 14, speed: 4.0, scale: 1.25 }));
    this._spawnBeast('desert', createMechBull(this.mats, { x: 38, z: -22, patrolRadius: 12, speed: 2.3, scale: 1.35 }));
    this._spawnBeast('desert', createMechRam(this.mats, { x: -64, z: -70, patrolRadius: 10, speed: 2.2, scale: 1.2 }));
    this._spawnBeast('desert', createMechEagle(this.mats, { x: 0, z: -20, height: 22, orbitRadius: 34, speed: 0.28, scale: 1.5 }));

    // CHROME JUNGLE (FOREST): Biomechanical Stags & Armored Mechanical Bears!
    this._spawnBeast('jungle', createMechStag(this.mats, { x: -12, z: -16, patrolRadius: 11, speed: 2.6, scale: 1.2 }));
    this._spawnBeast('jungle', createMechStag(this.mats, { x:  14, z: -38, patrolRadius: 12, speed: 2.4, scale: 1.15 }));
    this._spawnBeast('jungle', createMechBear(this.mats, { x:  13, z: -18, patrolRadius: 10, speed: 1.9, scale: 1.3 }));
    this._spawnBeast('jungle', createMechBear(this.mats, { x: -15, z: -42, patrolRadius: 10, speed: 1.8, scale: 1.25 }));

    // AZTEC SUN-CITADEL: Snow Sabretooths, Rockies Bighorn Ram & Soaring Mechanical Eagle!
    this._spawnBeast('aztec', createMechSabretooth(this.mats, { x: -14, z: -16, patrolRadius: 10, speed: 3.4, scale: 1.25 }));
    this._spawnBeast('aztec', createMechSabretooth(this.mats, { x:  15, z: -20, patrolRadius: 10, speed: 3.2, scale: 1.2 }));
    this._spawnBeast('aztec', createMechRam(this.mats, { x: 18, z: -42, patrolRadius: 9, speed: 2.2, scale: 1.2 }));
    this._spawnBeast('aztec', createMechEagle(this.mats, { x: 0, z: -34, height: 21, orbitRadius: 24, speed: 0.32, scale: 1.45 }));

    // MARS MERIDIAN: Colossal Snow Mammoths, Sabretooth & Desert Scorpion!
    this._spawnBeast('mars', createMechMammoth(this.mats, { x: -18, z: -26, patrolRadius: 14, speed: 1.5, scale: 1.75 }));
    this._spawnBeast('mars', createMechMammoth(this.mats, { x:  20, z: -36, patrolRadius: 15, speed: 1.4, scale: 1.65 }));
    this._spawnBeast('mars', createMechSabretooth(this.mats, { x: 12, z: -14, patrolRadius: 11, speed: 3.5, scale: 1.25 }));
    this._spawnBeast('mars', createMechScorpion(this.mats, { x: -14, z: -16, patrolRadius: 10, speed: 2.3, scale: 1.3 }));
  }

  _buildJungleStage() {
    const grp = this.stageGroups.jungle;
    const physics = this.world.physics;
    physics.registerStage = 'jungle';

    // Sculpted Multi-Tier Jungle Banyan / Palm Canopy Geometry (1 InstancedMesh draw call!)
    const trunkPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.75, 0.2),
      new THREE.Vector2(0.45, 3.2),
      new THREE.Vector2(0.32, 7.6),
      new THREE.Vector2(0.01, 8.2),
    ];
    const trunkGeo = new THREE.LatheGeometry(trunkPts, 9);
    const trunkMat = this.mats.agedTimber || new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.92 });

    const canopyParts = [];
    const dome1 = new THREE.SphereGeometry(3.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    dome1.scale(1.15, 0.52, 1.15);
    dome1.translate(0, 7.4, 0);
    canopyParts.push(dome1);
    const dome2 = new THREE.SphereGeometry(2.7, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
    dome2.scale(1.1, 0.58, 1.1);
    dome2.translate(0.9, 8.8, -0.6);
    canopyParts.push(dome2);
    const dome3 = new THREE.SphereGeometry(2.4, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
    dome3.scale(1.1, 0.55, 1.1);
    dome3.translate(-1.1, 8.3, 0.7);
    canopyParts.push(dome3);
    const canopyGeo = mergeGeometries(canopyParts, false);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x226638, roughness: 0.84, metalness: 0.04 });

    const treeCount = 72;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    trunkInst.castShadow = true;
    canopyInst.castShadow = true;
    canopyInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < 220 && placed < treeCount; i++) {
      const a = (i * 2.399963) % (Math.PI * 2);
      const r = 16 + ((i * 19.7) % 115);
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r - 18;
      // Keep central spawn corridor & portal lane clear!
      if (Math.abs(tx) < 10 && tz > -62 && tz < 26) continue;
      if (Math.hypot(tx + 14, tz - 18) < 10) continue;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.85 + ((i * 7) % 10) * 0.08;
      dummy.position.set(tx, ty - 0.2, tz);
      dummy.rotation.set(0, a * 2.1, 0);
      dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.14), sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(placed, dummy.matrix);
      canopyInst.setMatrixAt(placed, dummy.matrix);
      physics.addSolidCylinder({ cx: tx, cz: tz, radius: 0.72 * sc, minY: ty - 1, maxY: ty + 9 * sc });
      placed++;
    }
    trunkInst.count = placed;
    canopyInst.count = placed;
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    grp.add(trunkInst, canopyInst);

    // Overgrown Chrome Machine Aqueduct Arches & Mossy Precursor Pylons framing the central jungle lane!
    const ruins = new THREE.Group();
    const steelMat = this.mats.oxidisedSteel || new THREE.MeshStandardMaterial({ color: 0x3a4844, metalness: 0.72, roughness: 0.52 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38f29c });
    for (const rz of [-8, -26, -44]) {
      const gy = getTerrainHeight(0, rz);
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-11, gy - 1, rz),
        new THREE.Vector3(-9, gy + 8.5, rz),
        new THREE.Vector3(0, gy + 12.2, rz),
        new THREE.Vector3(9, gy + 8.5, rz),
        new THREE.Vector3(11, gy - 1, rz),
      ]);
      const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 22, 0.85, 8, false), steelMat);
      arch.castShadow = true;
      ruins.add(arch);
      const vineGlow = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 22, 0.16, 6, false), glowMat);
      vineGlow.position.y -= 0.85;
      ruins.add(vineGlow);
      physics.addSolidCylinder({ cx: -10.5, cz: rz, radius: 1.2, minY: gy - 1, maxY: gy + 12 });
      physics.addSolidCylinder({ cx:  10.5, cz: rz, radius: 1.2, minY: gy - 1, maxY: gy + 12 });
    }
    batchStaticGroup(ruins);
    grp.add(ruins);

    // Stage Portals & Run-Through Relics
    this._addPortal('jungle', 'aztec',    0, -56, 0, 'AZTEC CITADEL');
    this._addPortal('jungle', 'desert', -14,  18, Math.PI * 0.75, 'DESERT HUB');
    this.relicsByStage.jungle = createStageRelics('jungle', [
      [0, -14], [14, -28], [-15, -34], [0, -48],
    ], '#38f29c', grp, this.mats);
  }

  _buildAztecStage() {
    const grp = this.stageGroups.aztec;
    const physics = this.world.physics;
    physics.registerStage = 'aztec';

    const staticAztec = new THREE.Group();
    const stoneMat = this.mats.crackedConcrete || this.mats.weatheredRock || new THREE.MeshStandardMaterial({ color: 0x7c6a52, roughness: 0.92 });
    const goldMat = this.mats.oxidisedBrass || new THREE.MeshStandardMaterial({ color: 0xd9a83c, metalness: 0.88, roughness: 0.25 });
    const obsidianMat = this.mats.darkGunmetal || new THREE.MeshStandardMaterial({ color: 0x191c22, metalness: 0.78, roughness: 0.28 });

    // === MONUMENTAL WALKABLE 4-TIER AZTEC STEPPED SUN PYRAMID at (0, -34) ===
    const px = 0, pz = -34;
    const baseY = getTerrainHeight(px, pz);
    const tiers = [
      { w: 32, h: 2.6, y: 0 },
      { w: 24, h: 2.6, y: 2.6 },
      { w: 16, h: 2.6, y: 5.2 },
      { w: 9.5, h: 2.6, y: 7.8 },
    ];
    for (const tr of tiers) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(tr.w, tr.h, tr.w), stoneMat);
      slab.position.set(px, baseY + tr.y + tr.h * 0.5, pz);
      slab.castShadow = true;
      slab.receiveShadow = true;
      staticAztec.add(slab);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(tr.w + 0.4, 0.28, tr.w + 0.4), goldMat);
      trim.position.set(px, baseY + tr.y + tr.h, pz);
      staticAztec.add(trim);

      physics.addWalkableDeck({
        cx: px,
        cz: pz,
        halfW: tr.w * 0.5,
        halfD: tr.w * 0.5,
        topY: baseY + tr.y + tr.h,
        baseY: baseY + tr.y,
        solidSides: false, // Allows seamless non-stop running up the grand stairway onto every tier & summit!
      });
    }

    // Grand Walkable South Stairway Ramp climbing smoothly from z = -14 up to Summit (z = -29, y = +10.4m)!
    const rampLen = 16.0;
    const rampH = 10.4;
    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.6, Math.hypot(rampLen, rampH)),
      obsidianMat
    );
    rampMesh.position.set(px, baseY + rampH * 0.5 - 0.15, pz + 12.2);
    rampMesh.rotation.x = Math.atan2(rampH, rampLen);
    rampMesh.receiveShadow = true;
    staticAztec.add(rampMesh);
    for (const s of [-1, 1]) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.3, Math.hypot(rampLen, rampH)), goldMat);
      bal.position.set(px + s * 3.45, baseY + rampH * 0.5 + 0.45, pz + 12.2);
      bal.rotation.x = Math.atan2(rampH, rampLen);
      staticAztec.add(bal);
    }
    physics.addRamp({
      cx: px,
      cz: pz + 12.2,
      halfW: 3.2,
      halfD: rampLen * 0.5 + 1.4,
      lowY: baseY - 0.1,
      highY: baseY + rampH + 0.18,
      dir: -1, // Smooth continuous climb onto summit deck with zero step-lip snag!
    });

    // Ceremonial Obsidian Serpent Pylons & Flaming Gold Braziers lining the causeway
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa62e });
    for (const cz of [4, -4, -12]) {
      for (const s of [-1, 1]) {
        const bx = s * 9.5;
        const by = getTerrainHeight(bx, cz);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.2, 1.8), obsidianMat);
        pillar.position.set(bx, by + 2.6, cz);
        pillar.castShadow = true;
        staticAztec.add(pillar);
        const crown = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 2.3), goldMat);
        crown.position.set(bx, by + 5.3, cz);
        staticAztec.add(crown);
        const fire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.6, 6), flameMat);
        fire.position.set(bx, by + 6.2, cz);
        staticAztec.add(fire);
        physics.addSolidBox({ cx: bx, cz, halfW: 1.0, halfD: 1.0, minY: by - 1, maxY: by + 6 });
      }
    }

    batchStaticGroup(staticAztec);
    grp.add(staticAztec);

    // Spinning Gilded Chrome Aztec Sun-Calendar Disc crowning the pyramid summit!
    const sunDisc = new THREE.Group();
    sunDisc.position.set(px, baseY + rampH + 3.6, pz);
    sunDisc.add(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.28, 10, 28), goldMat));
    sunDisc.add(new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 8, 20), this.mats.mirrorChrome || goldMat));
    sunDisc.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), flameMat));
    grp.add(sunDisc);
    this.animItems.push((t) => {
      sunDisc.rotation.y = t * 0.65;
      sunDisc.rotation.z = Math.sin(t * 0.9) * 0.18;
    });

    // Portals & Run-Through Relics (including Summit Altar Relic!)
    this._addPortal('aztec', 'mars',    0, -68, 0, 'MARS MERIDIAN');
    this._addPortal('aztec', 'desert', -14, 18, Math.PI * 0.75, 'DESERT HUB');
    this.relicsByStage.aztec = createStageRelics('aztec', [
      [0, 0], [0, -34, 10.5], [16, -24], [-16, -42],
    ], '#ffd23f', grp, this.mats);
  }

  _buildMarsStage() {
    const grp = this.stageGroups.mars;
    const physics = this.world.physics;
    physics.registerStage = 'mars';

    // Towering Basalt Crater Spires (1 InstancedMesh draw call + real colliders!)
    const spireGeo = new THREE.ConeGeometry(3.2, 16, 7, 4);
    const sp = spireGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
      const jitter = 1.0 + Math.sin(y * 0.6 + Math.atan2(z, x) * 3.0) * 0.18;
      sp.setXYZ(i, x * jitter, y + 7.5, z * jitter);
    }
    spireGeo.computeVertexNormals();
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x5c241b, roughness: 0.92, metalness: 0.08 });

    const spireCount = 38;
    const spireInst = new THREE.InstancedMesh(spireGeo, basaltMat, spireCount);
    spireInst.castShadow = true;
    spireInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < 140 && placed < spireCount; i++) {
      const a = (i * 2.399963) % (Math.PI * 2);
      const r = 22 + ((i * 23.1) % 105);
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r - 20;
      if (Math.abs(sx) < 12 && sz > -66 && sz < 26) continue;
      const sy = getTerrainHeight(sx, sz);
      const sc = 0.75 + (i % 5) * 0.25;
      dummy.position.set(sx, sy - 1.2, sz);
      dummy.rotation.set((i % 3 - 1) * 0.08, a, ((i + 1) % 3 - 1) * 0.08);
      dummy.scale.set(sc, sc * (0.9 + (i % 4) * 0.22), sc);
      dummy.updateMatrix();
      spireInst.setMatrixAt(placed, dummy.matrix);
      physics.addSolidCylinder({ cx: sx, cz: sz, radius: 2.2 * sc, minY: sy - 1, maxY: sy + 14 * sc });
      placed++;
    }
    spireInst.count = placed;
    spireInst.computeBoundingSphere();
    grp.add(spireInst);

    // Monumental Chrome Orbital Ring Crash-Landed in the Martian Crater + Terraforming Spire
    const marsRuins = new THREE.Group();
    const chromeMat = this.mats.satinChrome || new THREE.MeshStandardMaterial({ color: 0xc2ccd6, metalness: 0.9, roughness: 0.22 });
    const ringArc = new THREE.Mesh(new THREE.TorusGeometry(28, 1.45, 10, 42, Math.PI * 1.1), chromeMat);
    ringArc.position.set(0, getTerrainHeight(0, -34) - 2, -34);
    ringArc.rotation.set(0.22, 0.35, -0.15);
    marsRuins.add(ringArc);
    batchStaticGroup(marsRuins);
    grp.add(marsRuins);

    // Floating Low-G Cyan Meridian Gyro Rings hovering above the crater center!
    const gyro = new THREE.Group();
    gyro.position.set(0, getTerrainHeight(0, -32) + 8.5, -32);
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x28e6ff });
    gyro.add(new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.14, 8, 32), glowCyan));
    gyro.add(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.10, 8, 28), chromeMat));
    grp.add(gyro);
    this.animItems.push((t) => {
      gyro.rotation.x = t * 0.45;
      gyro.rotation.y = -t * 0.72;
    });

    // Portals & Run-Through Relics (elevated slightly for fun Low-G Mars jumps!)
    this._addPortal('mars', 'desert',   0, -58, 0, 'DESERT FRONTIER');
    this._addPortal('mars', 'jungle', -14,  18, Math.PI * 0.75, 'CHROME JUNGLE');
    this.relicsByStage.mars = createStageRelics('mars', [
      [0, -10, 0.6], [14, -26, 1.2], [-14, -36, 1.2], [0, -48, 0.8],
    ], '#ff5247', grp, this.mats);
  }

  _recolorTerrain(stageId) {
    const mesh = this.world.terrainMesh;
    if (!mesh) return;
    const pal = STAGE_DEFS[stageId].terrainPalette;
    const cA = new THREE.Color(pal.baseA);
    const cB = new THREE.Color(pal.baseB);
    const cTr = new THREE.Color(pal.trail);
    const cAcc = new THREE.Color(pal.accent);
    const tmp = new THREE.Color();

    const pos = mesh.geometry.attributes.position;
    const col = mesh.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = (Math.sin(x * 0.09) * Math.cos(z * 0.08) + 1) * 0.5;
      tmp.copy(cA).lerp(cB, n * 0.72 + Math.min(1, Math.max(0, y / 9)) * 0.28);
      const tf = getTrailFactor(x, z);
      if (tf > 0.01) tmp.lerp(cTr, tf * 0.65);
      if (Math.hypot(x + 95, z + 95) < 66) tmp.lerp(cAcc, 0.45);
      col.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    col.needsUpdate = true;
  }

  _applyStageAtmosphere(stageId) {
    const def = STAGE_DEFS[stageId];
    if (!def.mood) {
      // Restore active Desert Frontier AtmosphereSystem preset
      this.atmosphere.applyMood(this.atmosphere.currentIndex);
      return;
    }
    const m = def.mood;
    this.atmosphere.skyDome.visible = true;
    this.atmosphere.uniforms.uZenith.value.setHex(m.zenith);
    this.atmosphere.uniforms.uMidSky.value.setHex(m.midSky);
    this.atmosphere.uniforms.uHorizon.value.setHex(m.horizon);
    this.atmosphere.uniforms.uSunCol.value.setHex(m.sunCol);
    this.atmosphere.sunLight.color.setHex(m.sunCol);
    this.atmosphere.hemiLight.color.setHex(m.hemiSky);
    this.atmosphere.hemiLight.groundColor.setHex(m.hemiGnd);
    if (this.scene.fog) {
      this.scene.fog.color.setHex(m.fogCol);
      this.scene.fog.density = m.fogDen;
    }
    if (this.daliMoon) {
      this.daliMoon.syncMood({ accentHex: def.accentHex, secondaryHex: '#28e6ff', hemiSky: new THREE.Color(m.hemiSky), zenith: new THREE.Color(m.zenith) });
    }
  }

  enterStage(stageId, actorMesh, playerMesh, horseMesh, isRiding) {
    if (!STAGE_DEFS[stageId]) return;
    this.currentStage = stageId;
    this.portalCooldown = 2.4;

    const isDesert = stageId === 'desert';
    if (this.world.desertGroup) this.world.desertGroup.visible = isDesert;
    if (this.burningEffigy?.mesh) this.burningEffigy.mesh.visible = isDesert;
    if (this.burningEffigy?.campGroup) this.burningEffigy.campGroup.visible = isDesert;
    if (this.goldRushWorld?.mesh) this.goldRushWorld.mesh.visible = isDesert;
    if (this.horizonWorld?.mesh) this.horizonWorld.mesh.visible = isDesert;
    if (this.worldLife?.setStageMode) this.worldLife.setStageMode(stageId);
    const npcList = this.getNpcs ? this.getNpcs() : [];
    for (const n of npcList) n.obj.mesh.visible = isDesert;
    const houndList = this.getHounds ? this.getHounds() : [];
    for (const h of houndList) h.mesh.visible = isDesert;

    for (const [id, grp] of Object.entries(this.stageGroups)) {
      grp.visible = id === stageId;
    }

    this.world.physics.setActiveStage(stageId);
    this._recolorTerrain(stageId);
    this._applyStageAtmosphere(stageId);

    // Safe open arrival spawn facing North into the new biome
    const sx = 0;
    const sz = isDesert ? 24 : 16;
    const sy = this.world.physics.getSupportHeight(sx, sz, 6, 12);
    if (actorMesh) {
      actorMesh.position.set(sx, sy, sz);
      actorMesh.rotation.y = Math.PI;
    }
    if (isRiding && playerMesh && horseMesh) {
      horseMesh.position.set(sx, sy, sz);
      horseMesh.rotation.y = Math.PI;
      playerMesh.position.set(sx, sy + 0.72, sz);
      playerMesh.rotation.y = Math.PI;
    }

    if (this.onStageChange) this.onStageChange(STAGE_DEFS[stageId]);
  }

  getActiveStageDef() {
    return STAGE_DEFS[this.currentStage] || STAGE_DEFS.desert;
  }

  update(dt, elapsed, actorMesh, playerMesh, horseMesh, isRiding) {
    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);

    for (let i = 0; i < this.animItems.length; i++) {
      this.animItems[i](elapsed);
    }

    // Animate & check run-through portals for current stage
    const portals = this.portalsByStage[this.currentStage] || [];
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      p.innerRing.rotation.z = elapsed * 2.2;
      p.vortexUniforms.uTime.value = elapsed;
      if (actorMesh && this.portalCooldown <= 0) {
        const d = Math.hypot(actorMesh.position.x - p.x, actorMesh.position.z - p.z);
        if (d < 2.85) {
          this.enterStage(p.targetStageId, actorMesh, playerMesh, horseMesh, isRiding);
          return;
        }
      }
    }

    // Animate & auto-collect run-through Stage Relics!
    const relics = this.relicsByStage[this.currentStage] || [];
    for (let i = 0; i < relics.length; i++) {
      const r = relics[i];
      if (r.collected) continue;
      r.core.rotation.y = elapsed * 2.2;
      r.ring.rotation.x = elapsed * 1.4;
      r.mesh.position.y = r.baseY + 1.25 + Math.sin(elapsed * 2.8 + i) * 0.22;
      if (actorMesh && Math.hypot(actorMesh.position.x - r.x, actorMesh.position.z - r.z) < 2.75) {
        r.collected = true;
        r.mesh.visible = false;
        if (this.onRelicCollect) this.onRelicCollect(r);
      }
    }

    // Animate active stage's biomechanical beasts & resolve clean push-out collision!
    const beasts = this.beastsByStage[this.currentStage] || [];
    for (let i = 0; i < beasts.length; i++) {
      const b = beasts[i];
      b.update(dt, elapsed, false);
      if (actorMesh && b.collisionRadius > 0.1) {
        const dx = actorMesh.position.x - b.mesh.position.x;
        const dz = actorMesh.position.z - b.mesh.position.z;
        const minD = b.collisionRadius + (isRiding ? 1.05 : 0.65);
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-5) {
          const d = Math.sqrt(dSq);
          actorMesh.position.x = b.mesh.position.x + (dx / d) * minD;
          actorMesh.position.z = b.mesh.position.z + (dz / d) * minD;
        }
      }
    }
  }
}

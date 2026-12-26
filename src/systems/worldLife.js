import * as THREE from 'three';
import { getTerrainHeight, getTrailFactor } from '../world/terrain.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a single multi-blade desert bunchgrass / dry sage tuft geometry
 * with vertex colors (darker dry base -> sun-bleached gold tips) and height in Y (0..1).
 */
function createDesertTuftGeometry() {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const bladeCount = 11;
  const baseCol = new THREE.Color(0x4c4427);
  const midCol = new THREE.Color(0x8c7f4d);
  const tipCol = new THREE.Color(0xc6b27c); // Natural dry golden-sage desert grass (NOT bright white spikes!)
  const tmpCol = new THREE.Color();

  let vOffset = 0;
  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2 + (b % 3) * 0.28;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const lean = 0.34 + (b % 4) * 0.16;
    const height = 0.45 + ((b * 17) % 10) * 0.055; // Varied natural height!
    const width = 0.068;

    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = width * (1.0 - t * 0.88);
      const rOff = 0.06 + t * t * lean;
      const y = t * height * (1.0 - t * 0.12); // Graceful natural arch
      const cx = ca * rOff;
      const cz = sa * rOff;
      const tx = -sa * w;
      const tz = ca * w;

      tmpCol.copy(baseCol).lerp(t < 0.5 ? midCol : tipCol, t < 0.5 ? t * 2 : (t - 0.5) * 2);

      positions.push(cx - tx, y, cz - tz, cx + tx, y, cz + tz);
      normals.push(ca * 0.4, 0.9, sa * 0.4, ca * 0.4, 0.9, sa * 0.4);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);
    }
    for (let s = 0; s < segs; s++) {
      const a = vOffset + s * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Species B: Organic Multi-Branch Desert Sagebrush / Creosote Foliage Cluster (ZERO faceted icosahedrons!)
 */
function createDesertShrubGeometry() {
  const positions = [];
  const normals = [];
  const indices = [];
  let vOff = 0;
  const sprigs = 14;
  for (let b = 0; b < sprigs; b++) {
    const a = (b / sprigs) * Math.PI * 2 + (b % 3) * 0.42;
    const ca = Math.cos(a), sa = Math.sin(a);
    const len = 0.36 + (b % 4) * 0.09;
    const lift = 0.28 + (b % 3) * 0.14;
    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = 0.045 * (0.4 + Math.sin(t * Math.PI) * 0.9);
      const r = 0.03 + t * len;
      const y = t * lift + Math.sin(t * Math.PI) * 0.08;
      const tx = -sa * w, tz = ca * w;
      positions.push(ca * r - tx, y, sa * r - tz, ca * r + tx, y, sa * r + tz);
      normals.push(ca * 0.35, 0.92, sa * 0.35, ca * 0.35, 0.92, sa * 0.35);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = vOff + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    vOff += (segs + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Species C: Sculptural Desert Agave Rosette (broad curved fleshy blue-sage leaves)
 */
function createAgaveGeometry() {
  const positions = [];
  const normals = [];
  const indices = [];
  let vOff = 0;
  const leaves = 10;
  for (let l = 0; l < leaves; l++) {
    const ring = l < 5 ? 0 : 1;
    const a = (l / 5) * Math.PI * 2 + ring * 0.62;
    const ca = Math.cos(a), sa = Math.sin(a);
    const len = ring === 0 ? 0.62 : 0.44;
    const pitch = ring === 0 ? 0.38 : 0.72;
    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = 0.11 * (1.0 - t * 0.85) * (0.6 + Math.sin(t * Math.PI) * 0.5);
      const r = 0.05 + t * len;
      const y = t * len * pitch - t * t * 0.14;
      const tx = -sa * w, tz = ca * w;
      positions.push(ca * r - tx, y, sa * r - tz, ca * r + tx, y, sa * r + tz);
      normals.push(ca * 0.3, 0.92, sa * 0.3, ca * 0.3, 0.92, sa * 0.3);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = vOff + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    vOff += (segs + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ghost-of-Tsushima-inspired Environmental Life System for Chrome Frontier:
 *  - Unified coherent desert wind vector + traveling gust waves
 *  - GPU-driven instanced desert bunchgrass & scrub reacting to wind gusts AND actor proximity
 *  - World-fixed sunlit airborne dust motes & wind-streaked sand with natural parallax
 *  - Ambient soaring desert hawks riding canyon & plaza thermals
 */
export function createWorldLife(scene, quality = 'high', options = {}) {
  const rng = mulberry32(90210);
  const isBenchmark = !!options.benchmarkArea;

  // Shared GPU uniforms for coherent wind + actor interaction
  const windUniforms = {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.86, -0.51) },
    uWindStrength: { value: 0.55 },
    uActorPos: { value: new THREE.Vector3(0, 0, 0) },
  };

  // =========================================================================
  // 1. WIND-RESPONSIVE DESERT BUNCHGRASS / SCRUB (GPU Vertex Shader + Actor Bending)
  // =========================================================================
  const tuftGeo = createDesertTuftGeometry();
  const tuftMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  tuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindDir = windUniforms.uWindDir;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uActorPos = windUniforms.uActorPos;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec2 uWindDir;
        uniform float uWindStrength;
        uniform vec3 uActorPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Compute approximate instance world position
        vec4 instW = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float hFactor = clamp(position.y, 0.0, 1.0);
        float bend = hFactor * hFactor;

        // Smooth, unhurried desert breeze sway (zero jittery vibration!)
        float phase = dot(instW.xz, uWindDir) * 0.10 - uTime * 1.35;
        float gust = 0.55 + 0.45 * sin(phase);
        float sway = gust * uWindStrength * 0.28 * bend;
        transformed.x += uWindDir.x * sway;
        transformed.z += uWindDir.y * sway;
        transformed.y -= abs(sway) * 0.22;

        // Interactive proximity parting when Silas or Argentum walks through scrub!
        vec2 toTuft = instW.xz - uActorPos.xz;
        float dAct = length(toTuft);
        if (dAct < 2.2 && dAct > 0.001) {
          float push = (1.0 - dAct / 2.2) * 0.68 * bend;
          vec2 pushDir = toTuft / dAct;
          transformed.x += pushDir.x * push;
          transformed.z += pushDir.y * push;
          transformed.y -= push * 0.25;
        }`
      );
  };

  const tuftCount = isBenchmark ? 240 : (quality === 'high' ? 1400 : 700);
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  tuftInst.castShadow = false;
  tuftInst.receiveShadow = true;

  // Species B: Woody Desert Sagebrush + Species C: Desert Agave Rosettes (organic variety!)
  const shrubCount = isBenchmark ? 36 : (quality === 'high' ? 280 : 120);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0, side: THREE.DoubleSide });
  const shrubInst = new THREE.InstancedMesh(createDesertShrubGeometry(), shrubMat, shrubCount);
  shrubInst.receiveShadow = true;

  const agaveCount = isBenchmark ? 24 : (quality === 'high' ? 180 : 80);
  const agaveMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide });
  const agaveInst = new THREE.InstancedMesh(createAgaveGeometry(), agaveMat, agaveCount);
  agaveInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const floraCol = new THREE.Color();
  const shrubPalette = [0x586643, 0x6f744c, 0x7a6d48, 0x4b593c];
  const agavePalette = [0x4c7364, 0x5c806c, 0x677c58];
  const tuftPalette  = [0xd8c89c, 0xb8a878, 0xa8a674, 0xc9b082];
  let placed = 0;

  if (isBenchmark) {
    for (let i = 0; i < tuftCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 3.2 + rng() * 19.0;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x, z - 2.0) < 3.4) continue;
      const sc = 0.65 + rng() * 0.95;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * (0.75 + rng() * 0.55), sc);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(placed, dummy.matrix);
      tuftInst.setColorAt(placed, floraCol.setHex(tuftPalette[placed % tuftPalette.length]));
      placed++;
    }
  } else {
    for (let i = 0; i < tuftCount * 3 && placed < tuftCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 38 + rng() * 145;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const tf = getTrailFactor(x, z);
      if (tf > 0.38) continue;
      if (Math.hypot(x - 34, z + 14) < 16) continue;
      if (Math.hypot(x - 16, z + 22) < 16) continue;

      const y = getTerrainHeight(x, z);
      const sc = 0.65 + rng() * 1.15;
      dummy.position.set(x, y - 0.03, z);
      dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      dummy.scale.set(sc, sc * (0.7 + rng() * 0.6), sc);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(placed, dummy.matrix);
      tuftInst.setColorAt(placed, floraCol.setHex(tuftPalette[placed % tuftPalette.length]));
      placed++;
    }
  }
  tuftInst.count = placed;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  scene.add(tuftInst);

  let sPlaced = 0, aPlaced = 0;
  for (let i = 0; i < shrubCount * 3 && sPlaced < shrubCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = isBenchmark ? (4.0 + rng() * 18.0) : (28 + rng() * 145);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!isBenchmark && (getTrailFactor(x, z) > 0.22 || Math.hypot(x, z) < 30)) continue;
    const y = isBenchmark ? 0 : getTerrainHeight(x, z);
    const sc = 0.7 + rng() * 1.35;
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sc * (0.85 + rng() * 0.4), sc * (0.65 + rng() * 0.45), sc * (0.85 + rng() * 0.4));
    dummy.updateMatrix();
    shrubInst.setMatrixAt(sPlaced, dummy.matrix);
    shrubInst.setColorAt(sPlaced, floraCol.setHex(shrubPalette[sPlaced % shrubPalette.length]));
    sPlaced++;
  }
  shrubInst.count = sPlaced;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  scene.add(shrubInst);

  for (let i = 0; i < agaveCount * 3 && aPlaced < agaveCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = isBenchmark ? (4.5 + rng() * 16.0) : (30 + rng() * 135);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!isBenchmark && (getTrailFactor(x, z) > 0.22 || Math.hypot(x, z) < 32)) continue;
    const y = isBenchmark ? 0 : getTerrainHeight(x, z);
    const sc = 0.8 + rng() * 1.1;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    agaveInst.setMatrixAt(aPlaced, dummy.matrix);
    agaveInst.setColorAt(aPlaced, floraCol.setHex(agavePalette[aPlaced % agavePalette.length]));
    aPlaced++;
  }
  agaveInst.count = aPlaced;
  if (agaveInst.instanceColor) agaveInst.instanceColor.needsUpdate = true;
  scene.add(agaveInst);

  // =========================================================================
  // 2. WORLD-FIXED SUNLIT AIRBORNE DUST MOTES & WIND STREAKS (Parallax Volume)
  // =========================================================================
  const moteCount = isBenchmark ? 650 : (quality === 'high' ? 1600 : 700);
  const boxSpan = 72.0;
  const boxHeight = 18.0;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);

  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rng() - 0.5) * boxSpan;
    motePos[i * 3 + 1] = rng() * boxHeight;
    motePos[i * 3 + 2] = (rng() - 0.5) * boxSpan;
    moteSeed[i] = rng() * 100.0;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: windUniforms.uTime,
      uWindDir: windUniforms.uWindDir,
      uWindStrength: windUniforms.uWindStrength,
      uCenter: { value: new THREE.Vector3(0, 0, 0) },
      uSpan: { value: boxSpan },
      uHeight: { value: boxHeight },
    },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uWindStrength;
      uniform vec3 uCenter;
      uniform float uSpan;
      uniform float uHeight;
      varying float vAlpha;

      void main() {
        // Serene, slow-drifting sunlit air dust specks (zero ground jitter!)
        vec3 p = position;
        float speed = (0.75 + fract(aSeed) * 0.65) * (0.5 + uWindStrength * 0.4);
        p.x += uWindDir.x * uTime * speed + sin(uTime * 0.32 + aSeed) * 0.35;
        p.z += uWindDir.y * uTime * speed + cos(uTime * 0.28 + aSeed) * 0.35;
        p.y += sin(uTime * 0.42 + aSeed * 1.3) * 0.22;

        // Wrap into box around uCenter
        p.x = mod(p.x - uCenter.x + uSpan * 0.5, uSpan) - uSpan * 0.5 + uCenter.x;
        p.z = mod(p.z - uCenter.z + uSpan * 0.5, uSpan) - uSpan * 0.5 + uCenter.z;
        p.y = mod(p.y, uHeight) + max(0.0, uCenter.y - 2.0) + 1.2;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = length(mvPos.xyz);
        gl_PointSize = clamp((12.0 + fract(aSeed * 3.1) * 12.0) / max(1.0, dist), 1.5, 4.0);
        float edgeFade = smoothstep(uSpan * 0.5, uSpan * 0.25, length(p.xz - uCenter.xz));
        vAlpha = edgeFade * smoothstep(2.5, 7.0, dist) * 0.24;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.1, d);
        gl_FragColor = vec4(0.96, 0.86, 0.68, soft * vAlpha);
      }
    `,
  });

  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  scene.add(motes);

  // =========================================================================
  // 3. AMBIENT WILDLIFE — SOARING DESERT HAWKS ON CANYON & PLAZA THERMALS
  // =========================================================================
  const hawks = [];
  const hawkMat = new THREE.MeshStandardMaterial({ color: 0x261e18, roughness: 0.85, metalness: 0.1 });
  const hawkConfigs = isBenchmark
    ? [{ cx: 0, cz: -6, r: 16, y: 14, spd: 0.42, phase: 0.0 }, { cx: 4, cz: -10, r: 21, y: 18, spd: 0.34, phase: 2.5 }]
    : [
        { cx: -6, cz: -14, r: 26, y: 28, spd: 0.24, phase: 0.0 },
        { cx: -88, cz: -88, r: 34, y: 36, spd: 0.21, phase: 1.8 },
        { cx: -96, cz: -94, r: 24, y: 31, spd: 0.28, phase: 4.1 },
        { cx: 52, cz: 24, r: 32, y: 26, spd: 0.22, phase: 3.0 },
        { cx: 110, cz: -100, r: 28, y: 30, spd: 0.25, phase: 5.2 },
      ];

  for (const cfg of hawkConfigs) {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), hawkMat);
    body.rotation.x = Math.PI / 2;
    bird.add(body);

    const wingGeo = new THREE.BoxGeometry(1.15, 0.04, 0.34);
    wingGeo.translate(0.57, 0, 0);
    const wingR = new THREE.Mesh(wingGeo, hawkMat);
    const wingL = new THREE.Mesh(wingGeo.clone().scale(-1, 1, 1), hawkMat);
    bird.add(wingL, wingR);

    scene.add(bird);
    hawks.push({ group: bird, wingL, wingR, ...cfg });
  }

  // =========================================================================
  // 4. GHOST-OF-TSUSHIMA GUIDING WIND RIBBONS (L1 / G Key -> Points to Objective!)
  // =========================================================================
  const guideRibbons = [];
  const guideMat = new THREE.MeshBasicMaterial({
    color: 0xe6f8ff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const segs = 28;
    const g = new THREE.PlaneGeometry(0.14, 14.0, 1, segs);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, guideMat.clone());
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    guideRibbons.push({ mesh, geo: g, offset: (i - 1) * 1.15, phase: i * 1.9 });
  }

  // =========================================================================
  // 5. WIND-REACTIVE FRONTIER CLOTH BANNERS & PENNANTS (Unified Wind Field!)
  // =========================================================================
  const bannerMeshes = [];
  if (!isBenchmark) {
    const bannerSpecs = [
      { x: 0,     y: 12.2, z: -0.9,  w: 1.05, h: 4.2, color: 0x8b1c24 }, // Meridian Clock Tower crimson banner
      { x: 5.4,   y: 12.1, z: -3.5,  w: 0.85, h: 3.4, color: 0x244675 }, // Clock arm cobalt pennant
      { x: -16.8, y: 5.6,  z: 8.6,   w: 0.90, h: 2.8, color: 0x8b1c24 }, // Mercury Saloon entrance banner
      { x: 10.1,  y: 8.4,  z: -19.2, w: 0.80, h: 2.9, color: 0x244675 }, // Sheriff's Bastion left-flank banner (100% clear of signboard!)
      { x: -11.5, y: 12.0, z: -48.0, w: 1.15, h: 4.5, color: 0xb8823c }, // Twin-Pylon Canyon Gate West pennant
      { x: 3.5,   y: 12.0, z: -48.0, w: 1.15, h: 4.5, color: 0xb8823c }, // Twin-Pylon Canyon Gate East pennant
    ];

    const bannerMatCache = {};
    for (const b of bannerSpecs) {
      if (!bannerMatCache[b.color]) {
        const bm = new THREE.MeshStandardMaterial({
          color: b.color,
          roughness: 0.84,
          metalness: 0.06,
          side: THREE.DoubleSide,
        });
        bm.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = windUniforms.uTime;
          shader.uniforms.uWindDir = windUniforms.uWindDir;
          shader.uniforms.uWindStrength = windUniforms.uWindStrength;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
              uniform float uTime;
              uniform vec2 uWindDir;
              uniform float uWindStrength;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              // Top edge (uv.y == 1.0) stays pinned to brass crossbar; bottom ripples freely in the desert wind!
              float pin = 1.0 - uv.y;
              float ripple = sin(uv.y * 8.0 - uTime * (4.5 + uWindStrength * 4.0) + position.x * 2.5);
              float billow = pin * pin * uWindStrength;
              transformed.z += (ripple * 0.24 + 0.35) * billow;
              transformed.x += uWindDir.x * billow * 0.45;`
            );
        };
        bannerMatCache[b.color] = bm;
      }

      const geo = new THREE.PlaneGeometry(b.w, b.h, 4, 14);
      const mesh = new THREE.Mesh(geo, bannerMatCache[b.color]);
      mesh.position.set(b.x, b.y, b.z);
      mesh.castShadow = false;
      scene.add(mesh);
      bannerMeshes.push(mesh);
    }
  }

  let guideActive = 0; // seconds remaining
  let guideOrigin = new THREE.Vector3();
  let guideDir = new THREE.Vector2(0, -1);
  const _tmpWindVec2 = new THREE.Vector2();

  return {
    windUniforms,
    setStageMode(stageId) {
      const isDesert = stageId === 'desert';
      const isMars = stageId === 'mars';
      for (let i = 0; i < bannerMeshes.length; i++) bannerMeshes[i].visible = isDesert;
      tuftInst.visible = !isMars;
      shrubInst.visible = !isMars;
      agaveInst.visible = isDesert || stageId === 'jungle';
    },
    triggerGuidingWind(fromPos, targetPos) {
      guideOrigin.copy(fromPos);
      const dx = targetPos.x - fromPos.x;
      const dz = targetPos.z - fromPos.z;
      const len = Math.hypot(dx, dz) || 1;
      guideDir.set(dx / len, dz / len);
      guideActive = 3.8;
      for (const r of guideRibbons) r.mesh.visible = true;
    },
    update(dt, elapsed, actorPos) {
      windUniforms.uTime.value = elapsed;
      // Gentle coherent shift in wind direction & gust intensity (steers toward objective during Guiding Wind!)
      const baseAngle = -0.54 + Math.sin(elapsed * 0.07) * 0.22;
      let targetWx = Math.cos(baseAngle);
      let targetWz = Math.sin(baseAngle);
      let targetStr = 0.52 + 0.32 * Math.sin(elapsed * 0.38) + 0.14 * Math.sin(elapsed * 0.91);

      if (guideActive > 0) {
        guideActive = Math.max(0, guideActive - dt);
        const progress = 1.0 - guideActive / 3.8;
        const fade = Math.sin(Math.min(1, progress) * Math.PI);
        targetWx = THREE.MathUtils.lerp(targetWx, guideDir.x, fade * 0.85);
        targetWz = THREE.MathUtils.lerp(targetWz, guideDir.y, fade * 0.85);
        targetStr += fade * 0.85;

        const yaw = Math.atan2(guideDir.x, guideDir.y);
        const perpX = guideDir.y;
        const perpZ = -guideDir.x;

        for (const r of guideRibbons) {
          const travel = progress * 24.0;
          const cx = guideOrigin.x + guideDir.x * (3.5 + travel) + perpX * (r.offset + Math.sin(progress * 6 + r.phase) * 0.65);
          const cz = guideOrigin.z + guideDir.y * (3.5 + travel) + perpZ * (r.offset + Math.cos(progress * 5 + r.phase) * 0.65);
          const cy = getTerrainHeight(cx, cz) + 1.55 + Math.sin(progress * 4.5 + r.phase) * 0.55;
          r.mesh.position.set(cx, cy, cz);
          r.mesh.rotation.set(0, yaw, Math.sin(elapsed * 5 + r.phase) * 0.25);
          r.mesh.material.opacity = fade * 0.72;
        }
        if (guideActive <= 0) {
          for (const r of guideRibbons) r.mesh.visible = false;
        }
      }

      _tmpWindVec2.set(targetWx, targetWz).normalize();
      windUniforms.uWindDir.value.lerp(_tmpWindVec2, Math.min(1, dt * 3.5));
      windUniforms.uWindStrength.value = THREE.MathUtils.lerp(windUniforms.uWindStrength.value, targetStr, Math.min(1, dt * 3.5));

      if (actorPos) {
        windUniforms.uActorPos.value.copy(actorPos);
        moteMat.uniforms.uCenter.value.copy(actorPos);
      }

      // Update soaring hawks
      for (const h of hawks) {
        const a = elapsed * h.spd + h.phase;
        const x = h.cx + Math.cos(a) * h.r;
        const z = h.cz + Math.sin(a) * h.r;
        const y = h.y + Math.sin(a * 2.0) * 1.8;
        h.group.position.set(x, y, z);
        // Face tangent of circle + bank inward
        h.group.rotation.set(0, -a, 0.26);
        // Periodic graceful wing flaps mixed with thermal gliding
        const flapCycle = Math.sin(elapsed * 0.65 + h.phase);
        const flap = flapCycle > 0.55 ? Math.sin(elapsed * 8.5) * 0.34 : 0.08;
        h.wingL.rotation.z = -flap;
        h.wingR.rotation.z = flap;
      }
    },
  };
}

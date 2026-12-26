import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getTerrainHeight } from './terrain.js';

/**
 * Hand-painted procedural Canvas texture for woven Spirit Textiles (ochre/turquoise/crimson/ivory)
 */
let _cachedSpiritTex = null;
let _cachedFeatherTex = null;

function createSpiritTextileTexture() {
  if (_cachedSpiritTex) return _cachedSpiritTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Deep woven earth-crimson base
  ctx.fillStyle = '#4a1820';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle loom warp/weft grain
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,235,200,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 512, 1);
  }

  // Horizontal turquoise, bone-ivory & gold-rush ochre bands
  const bands = [
    { y: 40, h: 28, c: '#28b8c7' },
    { y: 74, h: 10, c: '#f2d9a0' },
    { y: 120, h: 64, c: '#c9882c' },
    { y: 240, h: 32, c: '#1f9aa8' },
    { y: 310, h: 64, c: '#f2d9a0' },
    { y: 420, h: 28, c: '#c9882c' },
    { y: 458, h: 14, c: '#28b8c7' },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.c;
    ctx.fillRect(0, b.y, 512, b.h);
  }

  // Hand-drawn geometric diamond spirit motifs
  ctx.strokeStyle = '#140c18';
  ctx.lineWidth = 4;
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = '#f5e6c8';
    ctx.beginPath();
    ctx.moveTo(x + 32, 128);
    ctx.lineTo(x + 56, 152);
    ctx.lineTo(x + 32, 176);
    ctx.lineTo(x + 8, 152);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8e1b30';
    ctx.beginPath();
    ctx.moveTo(x + 32, 316);
    ctx.lineTo(x + 58, 342);
    ctx.lineTo(x + 32, 368);
    ctx.lineTo(x + 6, 342);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  _cachedSpiritTex = tex;
  return tex;
}

/**
 * Hand-painted Eagle Feather texture (ivory shaft, dark obsidian tip, turquoise bead quill)
 */
function createEagleFeatherTexture() {
  if (_cachedFeatherTex) return _cachedFeatherTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 512);

  // Organic tapered feather silhouette
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#16111e');
  grad.addColorStop(0.28, '#261a2e');
  grad.addColorStop(0.32, '#f5ecd8');
  grad.addColorStop(0.82, '#e3d0a8');
  grad.addColorStop(1.0, '#28b8c7');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.bezierCurveTo(106, 95, 114, 240, 82, 420);
  ctx.lineTo(68, 495);
  ctx.lineTo(60, 495);
  ctx.lineTo(46, 420);
  ctx.bezierCurveTo(14, 240, 22, 95, 64, 16);
  ctx.closePath();
  ctx.fill();

  // Central quill shaft
  ctx.strokeStyle = 'rgba(255,248,225,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(64, 502);
  ctx.stroke();

  // Crimson & gold spirit binding wrap at base
  ctx.fillStyle = '#c83434';
  ctx.fillRect(52, 432, 24, 18);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(52, 452, 24, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedFeatherTex = tex;
  return tex;
}

/**
 * Create a single sculpted curved feather blade (bent organic BufferGeometry — ZERO flat rectangles!)
 */
function createCurvedFeatherGeometry(length = 0.55, width = 0.14) {
  const geo = new THREE.PlaneGeometry(width, length, 3, 10);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length;
    // Graceful arc backwards + subtle cross-cup curve
    const bendZ = -Math.pow(t, 1.8) * length * 0.34;
    const cupZ = Math.abs(x / (width * 0.5)) * 0.018;
    pos.setZ(i, bendZ + cupZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Attach a regal swept Eagle-Feather War-Bonnet & woven Spirit Mantle to an existing humanoid NPC
 */
export function adornSpiritualWarrior(npcMesh, role = 'keeper') {
  const featherTex = createEagleFeatherTexture();
  const textileTex = createSpiritTextileTexture();

  const featherMat = new THREE.MeshStandardMaterial({
    map: featherTex,
    alphaTest: 0.25, // GTAOPass safe!
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.05,
  });

  const mantleMat = new THREE.MeshStandardMaterial({
    map: textileTex,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.06,
  });

  const headBone = npcMesh.getObjectByName('mixamorigHead') || npcMesh;
  const spineBone = npcMesh.getObjectByName('mixamorigSpine2') || npcMesh;

  // Hide any default cowboy hat so the Eagle-Feather War-Bonnet crowns cleanly
  npcMesh.traverse((c) => {
    if (c.isMesh && /hat|brim|crown|stetson/i.test(c.name)) {
      c.visible = false;
    }
  });

  // Swept Eagle-Feather Headdress (15 individually curved radial feathers!)
  const bonnet = new THREE.Group();
  const fGeo = createCurvedFeatherGeometry(role === 'keeper' ? 0.58 : 0.44, 0.14);
  const fCount = role === 'keeper' ? 15 : 9;
  for (let i = 0; i < fCount; i++) {
    const t = i / (fCount - 1);
    const angle = (t - 0.5) * Math.PI * 1.15;
    const fMesh = new THREE.Mesh(fGeo, featherMat);
    const isBoneLocal = headBone !== npcMesh;
    const scale = isBoneLocal ? 95 : 1.0; // Mixamo head bone is cm-scaled!
    fMesh.scale.setScalar(scale * (0.85 + Math.sin(t * Math.PI) * 0.25));
    fMesh.position.set(
      Math.sin(angle) * (isBoneLocal ? 10 : 0.11),
      isBoneLocal ? 16 : 0.18,
      -Math.cos(angle) * (isBoneLocal ? 9 : 0.10)
    );
    fMesh.rotation.order = 'YXZ';
    fMesh.rotation.y = angle + Math.PI;
    fMesh.rotation.x = -0.35 - Math.abs(t - 0.5) * 0.4;
    fMesh.castShadow = true;
    bonnet.add(fMesh);
  }
  headBone.add(bonnet);

  // Flowing draped woven Spirit Mantle (organic curved sheet — ZERO boxes/cylinders!)
  const mGeo = new THREE.PlaneGeometry(0.95, 1.35, 10, 12);
  const mPos = mGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const x = mPos.getX(i);
    const y = mPos.getY(i);
    const t = (0.675 - y) / 1.35; // 0 top, 1 bottom
    // Taper shoulders & flare cape naturally
    mPos.setX(i, x * (0.55 + t * 0.65));
    mPos.setZ(i, -Math.sin(t * Math.PI * 0.85) * 0.18 - Math.pow(x, 2) * 0.28);
  }
  mGeo.computeVertexNormals();
  const mantle = new THREE.Mesh(mGeo, mantleMat);
  if (spineBone !== npcMesh) {
    mantle.scale.setScalar(95);
    mantle.position.set(0, -35, -18);
  } else {
    mantle.position.set(0, 1.05, -0.22);
  }
  mantle.castShadow = true;
  spineBone.add(mantle);
}

/**
 * Build the organic Gold Rush × Spiritual Frontier world landmarks:
 *  - Sacred Willow Dreamcatcher Arch framing the Interstellar Dalí Moon
 *  - Melting Dalí Liquid-Gold River Veins across the plaza approach
 *  - Displaced native gold-ore quartz outcrops (ZERO cubes/dodecahedrons!)
 *  - Animated outlaw wind-banner curves
 */
export function buildGoldRushAndSpiritWorld(scene, physics = null) {
  const root = new THREE.Group();
  const featherTex = createEagleFeatherTexture();
  const textileTex = createSpiritTextileTexture();

  const goldUniforms = {
    uTime: { value: 0 },
    uGold: { value: new THREE.Color(0xffc93c) },
    uAccent: { value: new THREE.Color(0xff3b8d) },
  };

  // === 1. MELTING DALÍ LIQUID-GOLD RIVER VEINS (Organic Winding Ribbons) ===
  const goldVeinMat = new THREE.ShaderMaterial({
    uniforms: goldUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uGold;
      uniform vec3 uAccent;
      varying vec2 vUv;
      void main() {
        float flow = sin(vUv.x * 26.0 - uTime * 2.2) * 0.5 + 0.5;
        float rim = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        vec3 col = mix(uGold * 0.85, vec3(1.0, 0.96, 0.72), flow * 0.75);
        col = mix(col, uAccent, smoothstep(0.8, 1.0, flow) * 0.28);
        float alpha = rim * (0.72 + flow * 0.24);
        if (alpha < 0.05) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const veinCurves = [
    [[-3.6, 28], [-1.8, 22], [-4.2, 16], [-1.2, 11], [0.4, 7]],
    [[3.8, 27], [1.9, 21], [4.5, 15], [1.4, 10], [-0.5, 6.8]],
    [[-12, 6], [-8, 3.2], [-4.5, 1.2]],
    [[11.5, 5.5], [7.8, 2.8], [4.8, 0.8]],
  ];

  for (const pts of veinCurves) {
    const cPts = pts.map(([x, z]) => new THREE.Vector3(x, getTerrainHeight(x, z) + 0.06, z));
    const curve = new THREE.CatmullRomCurve3(cPts);
    const tube = new THREE.TubeGeometry(curve, 36, 0.16, 6, false);
    // Flatten vertically into a natural molten-gold ground stream
    tube.scale(1, 0.22, 1);
    const yFix = getTerrainHeight(pts[0][0], pts[0][1]) * (1 - 0.22) + 0.05;
    const mesh = new THREE.Mesh(tube, goldVeinMat);
    mesh.position.y = yFix;
    root.add(mesh);
  }

  // === 2. SACRED WILLOW DREAMCATCHER ARCH (Framing the Colossal Dalí Moon!) ===
  const archGroup = new THREE.Group();
  const archZ = 16.5;
  const archY = getTerrainHeight(0, archZ);
  archGroup.position.set(0, archY, archZ);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2419,
    roughness: 0.92,
    metalness: 0.05,
  });

  // Hand-bent gnarled willow branch arch via CatmullRomCurve3
  const leftBranch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.8, -0.3, 0),
    new THREE.Vector3(-4.4, 3.4, 0.25),
    new THREE.Vector3(-2.6, 6.2, -0.15),
    new THREE.Vector3(0.0, 7.1, 0.0),
    new THREE.Vector3(2.8, 6.0, 0.20),
    new THREE.Vector3(4.5, 3.1, -0.20),
    new THREE.Vector3(4.9, -0.3, 0),
  ]);
  const branchGeo = new THREE.TubeGeometry(leftBranch, 44, 0.19, 8, false);
  const bPos = branchGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    const bark = Math.sin(y * 4.5 + x * 2.1) * 0.045;
    bPos.setXYZ(i, x + bark, y, z + Math.cos(y * 3.8) * 0.035);
  }
  branchGeo.computeVertexNormals();
  const archMesh = new THREE.Mesh(branchGeo, woodMat);
  archMesh.castShadow = true;
  archGroup.add(archMesh);
  if (physics) {
    // Solid colliders for both gnarled willow arch pillars so player never clips through!
    physics.addSolidCylinder({ cx: -4.8, cz: archZ, radius: 0.48, minY: archY - 1, maxY: archY + 5.5 });
    physics.addSolidCylinder({ cx:  4.9, cz: archZ, radius: 0.48, minY: archY - 1, maxY: archY + 5.5 });
  }

  // Suspended Sacred Dreamcatcher hoop with woven golden web cords
  const hoopCurvePts = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    hoopCurvePts.push(new THREE.Vector3(Math.cos(a) * 1.15, 5.55 + Math.sin(a) * 1.15, 0));
  }
  const hoopCurve = new THREE.CatmullRomCurve3(hoopCurvePts, true);
  const hoopMesh = new THREE.Mesh(new THREE.TubeGeometry(hoopCurve, 40, 0.045, 6, true), woodMat);
  archGroup.add(hoopMesh);

  const webMat = new THREE.LineBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.78 });
  const webPts = [];
  for (let i = 0; i < 10; i++) {
    const a1 = (i / 10) * Math.PI * 2;
    const a2 = ((i + 3) / 10) * Math.PI * 2;
    webPts.push(new THREE.Vector3(Math.cos(a1) * 1.1, 5.55 + Math.sin(a1) * 1.1, 0));
    webPts.push(new THREE.Vector3(Math.cos(a2) * 1.1, 5.55 + Math.sin(a2) * 1.1, 0));
  }
  const webLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(webPts), webMat);
  archGroup.add(webLines);

  // Dangling swaying eagle feathers beneath the Dreamcatcher
  const featherMat = new THREE.MeshStandardMaterial({
    map: featherTex,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const archFeatherGeo = createCurvedFeatherGeometry(0.95, 0.22);
  const swayingFeathers = [];
  for (const fx of [-0.72, -0.36, 0, 0.36, 0.72]) {
    const f = new THREE.Mesh(archFeatherGeo, featherMat);
    const fy = 5.55 - Math.sqrt(Math.max(0.05, 1.15 * 1.15 - fx * fx));
    f.position.set(fx, fy, 0);
    f.rotation.x = Math.PI; // Hang downward gracefully
    archGroup.add(f);
    swayingFeathers.push({ mesh: f, phase: fx * 4.0 });
  }
  root.add(archGroup);

  // === 3. REAL PHOTOGRAMMETRY SCANNED GOLD-VEIN BOULDERS (ZERO smooth blobs! 1K PBR Normal/Diff/ARM!) ===
  const rockLoader = new GLTFLoader();
  const scanConfigs = [
    { url: './assets/library/geology/boulder_01/boulder_01_1k.gltf', x: -7.6, z: 18.2, s: 1.15, ry: 0.4 },
    { url: './assets/library/geology/namaqualand_boulder_02/namaqualand_boulder_02_1k.gltf', x: 8.2, z: 17.4, s: 1.05, ry: 1.8 },
    { url: './assets/library/geology/namaqualand_boulder_03/namaqualand_boulder_03_1k.gltf', x: -9.4, z: 8.8, s: 0.85, ry: 2.5 },
    { url: './assets/library/geology/namaqualand_boulder_04/namaqualand_boulder_04_1k.gltf', x: 9.2, z: 9.2, s: 0.92, ry: 0.9 },
  ];
  for (const cfg of scanConfigs) {
    rockLoader.load(cfg.url, (gltf) => {
      const m = gltf.scene;
      // Box3 auto-normalize height & ground cleanly on desert terrain
      const box = new THREE.Box3().setFromObject(m);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const normScale = (1.65 * cfg.s) / Math.max(0.1, sz.y);
      m.scale.setScalar(normScale);
      const box2 = new THREE.Box3().setFromObject(m);
      const ty = getTerrainHeight(cfg.x, cfg.z);
      m.position.set(cfg.x, ty - box2.min.y - 0.14, cfg.z);
      m.rotation.y = cfg.ry;
      if (physics) {
        const finalBox = new THREE.Box3().setFromObject(m);
        const fSz = new THREE.Vector3();
        finalBox.getSize(fSz);
        const rad = Math.max(fSz.x, fSz.z) * 0.44;
        physics.addSolidCylinder({ cx: cfg.x, cz: cfg.z, radius: Math.max(0.75, rad), minY: ty - 1, maxY: finalBox.max.y + 0.5 });
      }
      m.traverse((c) => {
        if (!c.isMesh) return;
        c.castShadow = true;
        c.receiveShadow = true;
        if (c.material) {
          c.material = c.material.clone();
          // Subtle gilded mineral glint echoing Gold Rush quartz veins while keeping full 1K rock texture!
          c.material.metalness = Math.min(0.45, (c.material.metalness || 0) + 0.28);
          c.material.roughness = Math.max(0.48, c.material.roughness ?? 0.75);
          c.material.color.lerp(new THREE.Color(0xffcf66), 0.28);
        }
      });
      root.add(m);
    });
  }

  // === 4. FLUTTERING OUTLAW & GOLD-RUSH SPIRIT BANNERS ===
  const bannerMat = new THREE.MeshStandardMaterial({
    map: textileTex,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });
  const bannerGeo = new THREE.PlaneGeometry(0.65, 2.6, 6, 16);
  const banners = [];
  for (const [bx, bz] of [[-4.8, 16.5], [4.8, 16.5]]) {
    const geo = bannerGeo.clone();
    const bMesh = new THREE.Mesh(geo, bannerMat);
    bMesh.position.set(bx, getTerrainHeight(bx, bz) + 1.55, bz);
    bMesh.rotation.y = Math.PI * 0.15 * (bx > 0 ? -1 : 1);
    bMesh.castShadow = true;
    root.add(bMesh);
    banners.push({ mesh: bMesh, basePos: geo.attributes.position.array.slice(), phase: bx });
  }

  scene.add(root);

  return {
    mesh: root,
    syncMood(mood) {
      if (!mood) return;
      goldUniforms.uGold.value.set(mood.accentHex || '#ffc93c');
      goldUniforms.uAccent.value.set(mood.secondaryHex || '#ff3b8d');
    },
    update(elapsed) {
      goldUniforms.uTime.value = elapsed;
      for (const sf of swayingFeathers) {
        sf.mesh.rotation.z = Math.sin(elapsed * 1.9 + sf.phase) * 0.16;
        sf.mesh.rotation.y = Math.cos(elapsed * 1.2 + sf.phase) * 0.22;
      }
      for (const b of banners) {
        const p = b.mesh.geometry.attributes.position;
        const bp = b.basePos;
        for (let i = 0; i < p.count; i++) {
          const y = bp[i * 3 + 1];
          const flex = Math.max(0, (1.3 - y) / 2.6);
          p.setZ(i, Math.sin(elapsed * 3.4 - y * 2.2 + b.phase) * 0.22 * flex);
        }
        p.needsUpdate = true;
      }
    },
  };
}

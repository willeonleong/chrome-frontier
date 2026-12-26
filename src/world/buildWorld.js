import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTerrainHeight, getTrailFactor } from './terrain.js';
import { PhysicsWorld } from '../physics/collision.js';
import { buildInteriorsAndOutbuildings } from './buildInteriors.js';
import { batchStaticGroup } from './staticBatcher.js';
import { createFrontierSignTexture, createWesternBroadsideTexture } from '../systems/proceduralTextures.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

function makeFrontierSignMesh(title, subtitle, width, height, opts = {}) {
  const tex = createFrontierSignTexture(title, subtitle, opts);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.14), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export async function loadGeologyAssets(mats = null, onProgress = null) {
  const loaded = {};
  const jobs = [
    // 7 Distinct CC0 Poly Haven photogrammetry-scanned AAA desert cliffs & boulders — Draco+WebP LOD1 (-83% tris, 3.7 MB total!)
    { key: 'canyon_cliff_strata', url: './assets/library/geology_lod1/namaqualand_cliff_01_lod1.glb', isScan: true, targetH: 15.0 },
    { key: 'canyon_overhang',     url: './assets/library/geology_lod1/namaqualand_cliff_01_lod1.glb', isScan: true, targetH: 12.0 },
    { key: 'strata_boulders',     url: './assets/library/geology_lod1/namaqualand_boulder_02_lod1.glb', isScan: true, targetH: 2.6 },
    { key: 'boulder_v1',          url: './assets/library/geology_lod1/boulder_01_lod1.glb', isScan: true, targetH: 2.8 },
    { key: 'boulder_v3',          url: './assets/library/geology_lod1/namaqualand_boulder_03_lod1.glb', isScan: true, targetH: 3.1 },
    { key: 'boulder_v4',          url: './assets/library/geology_lod1/namaqualand_boulder_04_lod1.glb', isScan: true, targetH: 2.4 },
    { key: 'boulder_v5',          url: './assets/library/geology_lod1/namaqualand_boulder_05_lod1.glb', isScan: true, targetH: 3.4 },
    { key: 'boulder_v6',          url: './assets/library/geology_lod1/namaqualand_boulder_06_lod1.glb', isScan: true, targetH: 2.9 },
    // Sculpted sandstone natural canyon arch (using Poly Haven cliff_side PBR maps!)
    { key: 'canyon_arch',         url: './assets/models/canyon_arch.glb', isScan: false, targetH: 13.5 },
    // Real CC0 Poly Haven photogrammetry desert vegetation
    { key: 'veg_succulent',       url: './assets/library/vegetation/cheiridopsis_succulent/cheiridopsis_succulent_1k.gltf', isScan: true, targetH: 0.58 },
    { key: 'veg_grass',           url: './assets/library/vegetation/grass_medium_01/grass_medium_01_1k.gltf', isScan: true, targetH: 0.72 },
    // Real CC0 Poly Haven scanned Western & Industrial Storytelling Props!
    { key: 'prop_barrel',         url: './assets/models/sourced/ph_barrel/wooden_barrels_01_1k.gltf', isScan: true, targetH: 1.05 },
    { key: 'prop_crate',          url: './assets/models/sourced/ph_crate/wooden_crate_01_1k.gltf', isScan: true, targetH: 0.95 },
    { key: 'prop_lantern',        url: './assets/models/sourced/ph_lantern/vintage_oil_lamp_1k.gltf', isScan: true, targetH: 0.48 },
    { key: 'prop_lantern_01',     url: './assets/library/props/lantern_01/Lantern_01_1k.gltf', isScan: true, targetH: 0.46 },
    { key: 'prop_table_02',       url: './assets/library/props/wooden_table_02/WoodenTable_02_1k.gltf', isScan: true, targetH: 0.82 },
    { key: 'prop_stool_03',       url: './assets/library/props/metal_stool_03/metal_stool_03_1k.gltf', isScan: true, targetH: 0.92 },
    { key: 'prop_tool_chest',     url: './assets/library/props/metal_tool_chest/metal_tool_chest_1k.gltf', isScan: true, targetH: 0.72 },
    // Authored Blender Draco Hero Architectural Assets (Chandelier & Sheriff's Desk)!
    { key: 'hero_chandelier',     url: './assets/models/hero_frontier_chandelier.glb', isScan: true, targetH: 1.35 },
    { key: 'hero_desk',           url: './assets/models/hero_frontier_desk.glb', isScan: true, targetH: 0.96 },
    // Newly Acquired & Blender Draco+WebP Optimized CC0 Poly Haven Industrial Machinery!
    { key: 'mach_compressor',     url: './assets/library/machinery/old_military_compressor_lod1.glb', isScan: true, targetH: 1.48 },
    { key: 'mach_generator',      url: './assets/library/machinery/portable_generator_lod1.glb', isScan: true, targetH: 0.96 },
    { key: 'mach_stove',          url: './assets/library/machinery/barrel_stove_lod1.glb', isScan: true, targetH: 1.88 },
    { key: 'mach_pipes',          url: './assets/library/machinery/modular_industrial_pipes_01_lod1.glb', isScan: true, targetH: 2.50 },
    { key: 'mach_sconce',         url: './assets/library/machinery/industrial_caged_sconce_lod1.glb', isScan: true, targetH: 0.62 },
  ];

  // Use newly curated Poly Haven cliff_side PBR texture set for sculpted sandstone arch
  let archMat = null;
  if (mats && mats.weatheredRock) {
    const texLoader = new THREE.TextureLoader();
    const loadRep = (p, srgb = false) => {
      const t = texLoader.load(p);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(3, 3);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    archMat = new THREE.MeshStandardMaterial({
      map: loadRep('./assets/library/materials/cliff_side/diff.jpg', true),
      normalMap: loadRep('./assets/library/materials/cliff_side/nor.jpg'),
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: loadRep('./assets/library/materials/cliff_side/rough.jpg'),
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
      color: 0xd8a882,
    });
  }

  // Deduplicate GLTF requests by URL so identical assets (e.g. cliff_01) only fetch & decode once
  const urlPromiseCache = new Map();
  let completed = 0;

  await Promise.all(jobs.map(async (j) => {
    try {
      let gltfPromise = urlPromiseCache.get(j.url);
      if (!gltfPromise) {
        gltfPromise = gltfLoader.loadAsync(j.url);
        urlPromiseCache.set(j.url, gltfPromise);
      }
      const gltf = await gltfPromise;
      const root = gltf.scene.clone(true);
      root.traverse((c) => {
        if (!c.isMesh) return;
        c.castShadow = true;
        c.receiveShadow = true;
        if (j.isScan && c.material) {
          // Sanitize scanned GLTF materials so zero roughness/transmission NaNs ever enter UnrealBloomPass!
          const mList = Array.isArray(c.material) ? c.material : [c.material];
          for (const m of mList) {
            if (typeof m.roughness === 'number' && m.roughness < 0.06) m.roughness = 0.06;
            if (j.key.startsWith('canyon_')) m.side = THREE.DoubleSide;
            if (typeof m.transmission === 'number' && m.transmission > 0) {
              m.transmission = 0;
              m.transparent = true;
              m.opacity = 0.45;
            }
          }
        }
        if (!j.isScan && archMat) {
          const pos = c.geometry.attributes.position;
          if (pos && !c.geometry.attributes.uv) {
            const uvs = new Float32Array(pos.count * 2);
            for (let i = 0; i < pos.count; i++) {
              uvs[i * 2] = (pos.getX(i) + pos.getZ(i)) * 0.14;
              uvs[i * 2 + 1] = pos.getY(i) * 0.14;
            }
            c.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
          }
          c.material = archMat;
        }
      });

      // Exact Box3 auto-normalization: scale to targetH meters and center X/Z with base resting at Y = 0!
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = size.y > 0.001 ? j.targetH / size.y : 1.0;

      const wrap = new THREE.Group();
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      wrap.add(root);
      loaded[j.key] = wrap;
    } catch (err) {
      console.warn(`Asset load failed (${j.key}):`, err);
    } finally {
      completed++;
      if (onProgress) onProgress(completed / jobs.length);
    }
  }));
  return loaded;
}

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
 * Helper to transform a local offset (lx, lz) around (cx, cz) rotated by rotY into world (x, z).
 */
function localToWorld(cx, cz, rotY, lx, lz) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos,
  };
}

/**
 * Helper to build a physical + visual chrome staircase or sloped ramp in a group,
 * registering its exact walkable slope in PhysicsWorld.
 */
function addWalkableStairsOrRamp(group, physics, mats, {
  parentX, parentZ, parentRotY, baseY,
  lx, lz, width, depth, lowY, highY, steps = 5, dir = 1, isRamp = false
}) {
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const worldPos = localToWorld(parentX, parentZ, parentRotY, lx, lz);

  physics.addRamp({
    cx: worldPos.x,
    cz: worldPos.z,
    halfW,
    halfD,
    rotY: parentRotY,
    lowY: baseY + lowY,
    highY: baseY + highY,
    dir,
  });

  if (isRamp) {
    const rise = highY - lowY;
    const hyp = Math.hypot(depth, rise);
    const angle = Math.atan2(rise, depth) * (dir > 0 ? -1 : 1);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, hyp), mats.satinSteel);
    slab.position.set(lx, lowY + rise * 0.5 - 0.11, lz);
    slab.rotation.x = angle;
    slab.castShadow = true; slab.receiveShadow = true;
    group.add(slab);

    // Side safety curbs
    for (const s of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, hyp), mats.darkGunmetal);
      curb.position.set(lx + s * (halfW - 0.09), lowY + rise * 0.5 + 0.05, lz);
      curb.rotation.x = angle;
      curb.castShadow = true;
      group.add(curb);
    }
  } else {
    const rise = highY - lowY;
    const stepH = rise / steps;
    const stepD = depth / steps;
    for (let i = 0; i < steps; i++) {
      const h = (i + 1) * stepH;
      const zOff = dir > 0
        ? (-halfD + stepD * (i + 0.5))
        : (halfD - stepD * (i + 0.5));
      const tread = new THREE.Mesh(new THREE.BoxGeometry(width, h, stepD + 0.04), i % 2 === 0 ? mats.satinSteel : mats.weatheredMetal);
      tread.position.set(lx, lowY + h * 0.5, lz + zOff);
      tread.castShadow = true; tread.receiveShadow = true;
      group.add(tread);
    }
    // Chrome stair handrails
    const hyp = Math.hypot(depth, rise);
    const angle = Math.atan2(rise, depth) * (dir > 0 ? -1 : 1);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, hyp, 8), mats.mirrorChrome);
      rail.position.set(lx + s * (halfW - 0.1), lowY + rise * 0.5 + 0.72, lz);
      rail.rotation.x = Math.PI / 2 + angle;
      rail.castShadow = true;
      group.add(rail);
    }
  }
}

export async function buildWorld(rootScene, mats, quality = 'high', perf = null, onProgress = null) {
  const rng = mulberry32(42077);
  const physics = new PhysicsWorld(getTerrainHeight, 212);
  // All desert buildings, props, canyons & cacti live inside desertGroup so stage portals can swap worlds cleanly!
  const desertGroup = new THREE.Group();
  rootScene.add(desertGroup);
  const scene = desertGroup;
  const animatables = [];
  const collectibles = [];
  const shootables = [];
  const landmarks = [
    { id: 'plaza', name: 'SUN-DIAL PLAZA', subtitle: 'Heart of Quicksilver Gulch', x: 0, z: 0, radius: 15, discovered: true },
    { id: 'foundry', name: "GIDEON'S BLAST FOUNDRY", subtitle: 'Elevated Industrial Terrace', x: 24, z: 15, radius: 15, discovered: false },
    { id: 'gate', name: 'TWIN-PYLON CANYON GATE', subtitle: 'Threshold to Redchrome Canyon', x: -4, z: -48, radius: 16, discovered: false },
    { id: 'wreck', name: 'IRON STAGECOACH WRECKAGE', subtitle: 'Sulphur Dunes Anomaly Site', x: 72, z: 35, radius: 18, discovered: false },
    { id: 'canyon', name: 'REDCHROME WATCH-BRIDGE', subtitle: 'Overlook of the Meridian Witness', x: -95, z: -95, radius: 22, discovered: false },
    { id: 'outpost', name: 'MIRAGE RELAY OUTPOST', subtitle: 'The Silver Meridian Crater', x: 115, z: -105, radius: 24, discovered: false },
  ];

  // =========================================================================
  // 1. ORGANIC DESERT TERRAIN WITH RADIATING MULTI-DISTRICT TRAILS
  // =========================================================================
  const terrainSize = 520;
  const terrainSegs = 200;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cSandLight = new THREE.Color(0xf6e2b4); // Sun-baked pale golden desert sand (never muddy!)
  const cSandWarm = new THREE.Color(0xe6c890);
  const cTrail = new THREE.Color(0xd2b380);     // Dry packed sandy trail
  const cCanyonRed = new THREE.Color(0xc47e52);
  const cOutpostPale = new THREE.Color(0xe8d9b8);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const n = (Math.sin(x * 0.09) * Math.cos(z * 0.08) + 1) * 0.5;
    tmpColor.copy(cSandWarm).lerp(cSandLight, n * 0.72 + Math.min(1, Math.max(0, y / 9)) * 0.28);

    const trailF = getTrailFactor(x, z);
    if (trailF > 0.01) tmpColor.lerp(cTrail, trailF * 0.78);

    const canyonD = Math.hypot(x + 95, z + 95);
    if (canyonD < 66) tmpColor.lerp(cCanyonRed, Math.max(0, 1 - canyonD / 66) * 0.65);

    const outpostD = Math.hypot(x - 115, z + 105);
    if (outpostD < 38) tmpColor.lerp(cOutpostPale, Math.max(0, 1 - outpostD / 38) * 0.55);

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeo, mats.matteSand);
  terrainMesh.receiveShadow = true;
  rootScene.add(terrainMesh);

  // =========================================================================
  // 2. SUN-DIAL PLAZA & 30m CANTILEVERED MERIDIAN CLOCK TOWER (0, 0)
  // =========================================================================
  const plazaGrp = new THREE.Group();
  const py0 = getTerrainHeight(0, 0);
  plazaGrp.position.set(0, py0, 0);

  // Outer stepped stone-and-steel ring (gritty riveted & dust-grouted frontier plaza plates + radial brass inlays!)
  const plazaRing1 = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 13.8, 0.28, 36), mats.plazaSteel);
  plazaRing1.position.y = 0.14; plazaRing1.receiveShadow = true; plazaGrp.add(plazaRing1);
  const plazaRimBrass = new THREE.Mesh(new THREE.TorusGeometry(13.3, 0.12, 8, 48), mats.oxidisedBrass);
  plazaRimBrass.rotation.x = Math.PI / 2; plazaRimBrass.position.y = 0.27; plazaGrp.add(plazaRimBrass);
  const plazaRing2 = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.44, 36), mats.plazaSteel);
  plazaRing2.position.y = 0.22; plazaRing2.receiveShadow = true; plazaGrp.add(plazaRing2);
  const compassInlay = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.7, 36), mats.oxidisedBrass);
  compassInlay.rotation.x = -Math.PI / 2; compassInlay.position.y = 0.46; plazaGrp.add(compassInlay);
  // Radial brass sun-dial spokes + 24 cyberpunk-intricate azimuth degree ticks + illuminated meridian channel!
  {
    const spokeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.05, 17.6), mats.oxidisedBrass, 8);
    const tickInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.10, 0.08, 0.95), mats.darkGunmetal, 24);
    const d = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      d.position.set(0, 0.45, 0);
      d.rotation.set(0, (i / 8) * Math.PI, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      spokeInst.setMatrixAt(i, d.matrix);
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      d.position.set(Math.sin(a) * 12.1, 0.30, Math.cos(a) * 12.1);
      d.rotation.set(0, a, 0);
      d.scale.set(1, i % 3 === 0 ? 1.6 : 1.0, i % 3 === 0 ? 1.4 : 0.8);
      d.updateMatrix();
      tickInst.setMatrixAt(i, d.matrix);
    }
    plazaGrp.add(spokeInst, tickInst);

    // Recessed glowing amber meridian ring + beveled dark-gunmetal conduit collar
    const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(9.4, 0.18, 10, 48), mats.darkGunmetal);
    bezelRing.rotation.x = Math.PI / 2; bezelRing.position.y = 0.44; plazaGrp.add(bezelRing);
    const conduitGlow = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.055, 8, 48), mats.glowAmber);
    conduitGlow.rotation.x = Math.PI / 2; conduitGlow.position.y = 0.46; plazaGrp.add(conduitGlow);
  }

  // Register walkable circular plaza center as an octagonal deck approximation (topY = 0.44 <= stepUp 0.65)
  physics.addWalkableDeck({ cx: 0, cz: 0, halfW: 9.0, halfD: 9.0, topY: py0 + 0.44, baseY: py0, solidSides: false });
  physics.addWalkableDeck({ cx: 0, cz: 0, halfW: 12.6, halfD: 12.6, topY: py0 + 0.28, baseY: py0, solidSides: false });

  // 30m Cantilevered Meridian Clock Tower at (0, -3.5)
  const towerGrp = new THREE.Group();
  towerGrp.position.set(0, 0.44, -3.5);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.75, 2.4, 8), mats.darkGunmetal);
  plinth.position.y = 1.2; plinth.castShadow = true; plinth.receiveShadow = true; towerGrp.add(plinth);
  const spireShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 21.0, 8), mats.polishedSilver);
  spireShaft.position.y = 12.6; spireShaft.castShadow = true; spireShaft.receiveShadow = true; towerGrp.add(spireShaft);

  // Diagonal chrome buttress fins
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 13.5, 2.4), mats.satinChrome);
    fin.position.set(Math.sin(a) * 1.45, 7.2, Math.cos(a) * 1.45);
    fin.rotation.y = a;
    fin.castShadow = true; fin.receiveShadow = true;
    towerGrp.add(fin);
  }

  // Cantilevered Horizontal Meridian Arm at y = 14.5m
  const cantileverArm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.1, 1.2), mats.darkGunmetal);
  cantileverArm.position.set(2.8, 14.5, 0); cantileverArm.castShadow = true; towerGrp.add(cantileverArm);
  const armBrace = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.55), mats.oxidisedBrass);
  armBrace.position.set(3.2, 11.4, 0); armBrace.rotation.z = 0.62; armBrace.castShadow = true; towerGrp.add(armBrace);

  // Astronomical Clock Face + Glowing Cyan Dial
  const clockFrame = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.24, 14, 36), mats.oxidisedBrass);
  clockFrame.position.set(5.4, 14.5, 0); towerGrp.add(clockFrame);
  const clockDial = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.25, 28), mats.darkGunmetal);
  clockDial.rotation.x = Math.PI / 2; clockDial.position.set(5.4, 14.5, 0); towerGrp.add(clockDial);
  const clockCore = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.34, 18), mats.glowCyan);
  clockCore.rotation.x = Math.PI / 2; clockCore.position.set(5.4, 14.5, 0); towerGrp.add(clockCore);

  // Rotating Chrome Astrolabe Rings at Crown (y = 24.8m)
  const astro1 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 12, 36), mats.mirrorChrome);
  astro1.position.y = 24.8; towerGrp.add(astro1);
  const astro2 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.12, 12, 32), mats.oxidisedBrass);
  astro2.position.y = 24.8; towerGrp.add(astro2);
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.32, 6.2, 8), mats.mirrorChrome);
  needle.position.y = 27.6; needle.castShadow = true; towerGrp.add(needle);

  animatables.push((dt, t) => {
    astro1.rotation.y = t * 0.45;
    astro1.rotation.x = Math.sin(t * 0.3) * 0.35;
    astro2.rotation.x = t * 0.65;
    astro2.rotation.z = t * 0.25;
  });

  plazaGrp.add(towerGrp);
  physics.addSolidCylinder({ cx: 0, cz: -3.5, radius: 2.75, minY: py0, maxY: py0 + 30 });

  // Intricate Cyberpunk-Frontier Street Light Poles around Plaza (stepped plinth, ribbed conduit, cantilevered arm, caged filament!)
  {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const bx = Math.sin(a) * 11.4;
      const bz = Math.cos(a) * 11.4;
      const lamp = new THREE.Group();
      lamp.position.set(bx, 0.25, bz);
      lamp.rotation.y = a + Math.PI; // Cantilever arm faces inward toward Sun-Dial Plaza!

      // Stepped octagonal cast-iron pedestal + brass telemetry collar
      const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.55, 8), mats.darkGunmetal);
      base1.position.y = 0.28; base1.castShadow = true; lamp.add(base1);
      const collar1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16), mats.oxidisedBrass);
      collar1.rotation.x = Math.PI / 2; collar1.position.y = 0.60; lamp.add(collar1);

      // Segmented main mast + parallel exposed copper power conduit + mid-mast clamp rings
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 3.6, 10), mats.darkGunmetal);
      mast.position.y = 2.25; mast.castShadow = true; lamp.add(mast);
      const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.3, 6), mats.oxidisedBrass);
      conduit.position.set(0.13, 2.1, 0); lamp.add(conduit);
      for (const ry of [1.4, 2.4, 3.3]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 6, 12), mats.satinSteel);
        ring.rotation.x = Math.PI / 2; ring.position.y = ry; lamp.add(ring);
      }

      // Asymmetrical cantilevered cyberpunk-western lamp arm + diagonal truss strut
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.92), mats.darkGunmetal);
      arm.position.set(0, 3.95, 0.42); lamp.add(arm);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), mats.oxidisedBrass);
      strut.position.set(0, 3.65, 0.26); strut.rotation.x = 0.72; lamp.add(strut);

      // Ribbed Lantern Housing + Glowing Warm Filament Core + Finial
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 8), mats.satinChrome);
      hood.position.set(0, 3.88, 0.80); lamp.add(hood);
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 8), mats.glowAmber);
      bulb.position.set(0, 3.64, 0.80); lamp.add(bulb);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.28, 6, 1, true), mats.darkGunmetal);
      cage.position.set(0, 3.64, 0.80); lamp.add(cage);

      // Add real warm atmospheric PointLight on alternating plaza lamps for genuine lighting relationships!
      if (i % 2 === 0) {
        const pLight = new THREE.PointLight(0xffb866, 2.4, 14, 1.8);
        pLight.position.set(0, 3.4, 0.8);
        lamp.add(pLight);
      }

      plazaGrp.add(lamp);
      physics.addSolidCylinder({ cx: bx, cz: bz, radius: 0.38, minY: py0, maxY: py0 + 4.2 });
    }
  }
  batchStaticGroup(plazaGrp, new Set([astro1, astro2]));
  scene.add(plazaGrp);

  // =========================================================================
  // 3. COMMERCIAL & SALOON CRESCENT (WEST / SOUTHWEST)
  // =========================================================================

  // --- A. THE MERCURY GRAND SALOON (-24, 6, angled toward Sun-Dial Plaza) ---
  {
    const sx = -24, sz = 6, sRot = Math.PI * 0.44;
    const sy = getTerrainHeight(sx, sz);
    const saloonGrp = new THREE.Group();
    saloonGrp.position.set(sx, sy, sz);
    saloonGrp.rotation.y = sRot;

    // Elevated +0.95m Walkable Aged-Timber Frontier Veranda Deck (authentic Wild West planks + brass trim!)
    const deckH = 0.95;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15.2, deckH, 12.6), mats.agedTimber);
    deck.position.set(0, deckH * 0.5, 0.8);
    deck.castShadow = true; deck.receiveShadow = true;
    saloonGrp.add(deck);
    const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.14, 12.8), mats.rustedIron);
    deckTrim.position.set(0, deckH - 0.04, 0.8);
    saloonGrp.add(deckTrim);

    // Wild West Timber Porch Posts, Horizontal Hitching Railings & Swinging Saloon Doors!
    for (const px of [-6.8, -3.4, 3.4, 6.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.1, 0.26), mats.darkTimber);
      post.position.set(px, deckH + 2.05, 6.6);
      post.castShadow = true; post.receiveShadow = true;
      saloonGrp.add(post);
      // Rusted iron base bracket
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), mats.rustedIron);
      brk.position.set(px, deckH + 0.18, 6.6);
      saloonGrp.add(brk);
    }
    for (const side of [-1, 1]) {
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 0.12), mats.darkTimber);
      railTop.position.set(side * 5.1, deckH + 1.05, 6.6); saloonGrp.add(railTop);
      const railMid = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.09, 0.09), mats.agedTimber);
      railMid.position.set(side * 5.1, deckH + 0.58, 6.6); saloonGrp.add(railMid);
    }
    // Iconic Swinging Timber Saloon Batwing Doors
    for (const s of [-1, 1]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.85, 0.10), mats.darkTimber);
      door.position.set(s * 0.62, deckH + 1.45, 3.05);
      door.rotation.y = s * 0.18;
      door.castShadow = true;
      saloonGrp.add(door);
    }

    // Register walkable porch deck (hollow interior walls & batwing doors are built in buildInteriors.js!)
    const deckWPos = localToWorld(sx, sz, sRot, 0, 0.8);
    physics.addWalkableDeck({
      cx: deckWPos.x, cz: deckWPos.z, halfW: 7.6, halfD: 6.3, rotY: sRot,
      topY: sy + deckH, baseY: sy, solidSides: true,
    });

    // Wide Front Chrome Staircase facing Sun-Dial Plaza (+Z local)
    addWalkableStairsOrRamp(saloonGrp, physics, mats, {
      parentX: sx, parentZ: sz, parentRotY: sRot, baseY: sy,
      lx: 0, lz: 8.4, width: 4.6, depth: 2.8, lowY: 0, highY: deckH, steps: 5, dir: -1,
    });

    // Avant-Garde Parabolic Mirror-Chrome Canopy Arch over the Saloon Veranda
    const canopyGeo = new THREE.CylinderGeometry(4.4, 4.4, 14.2, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
    canopyGeo.rotateZ(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, mats.mirrorChrome);
    canopy.position.set(0, deckH + 1.5, 4.4);
    canopy.castShadow = true;
    saloonGrp.add(canopy);

    // HERO LANDMARK CROWN: Asymmetric Sculptural Sunburst Ribs & Suspended Chrome Crescent!
    const sunburst1 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.28, 10, 32, Math.PI * 0.72), mats.goldChrome);
    sunburst1.position.set(-1.2, deckH + 5.6, 3.6);
    sunburst1.rotation.z = 0.24;
    sunburst1.castShadow = true;
    saloonGrp.add(sunburst1);

    const sunburst2 = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.22, 10, 28, Math.PI * 0.65), mats.mirrorChrome);
    sunburst2.position.set(1.8, deckH + 6.4, 3.8);
    sunburst2.rotation.z = -0.32;
    sunburst2.castShadow = true;
    saloonGrp.add(sunburst2);

    const marqueeCrescent = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 12, 32, Math.PI * 1.45), mats.mirrorChrome);
    marqueeCrescent.position.set(0, deckH + 9.4, 4.4);
    marqueeCrescent.rotation.z = -0.45;
    saloonGrp.add(marqueeCrescent);

    const marqueeCore = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 10, 28), mats.glowCyan);
    marqueeCore.position.set(0, deckH + 9.4, 4.4);
    saloonGrp.add(marqueeCore);
    animatables.push((dt, t) => { marqueeCore.rotation.y = t * 0.85; });

    // Sculptural Crimson Entrance Drapes flanking the grand stairs + Hand-Painted Saloon Signboard
    for (const s of [-1, 1]) {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 4.4, 10), mats.crimsonChrome);
      drape.position.set(s * 2.5, deckH + 2.2, 5.4);
      drape.castShadow = true;
      saloonGrp.add(drape);
    }
    const saloonSign = makeFrontierSignMesh('MERCURY SALOON', 'QUICKSILVER GULCH · EST. 1889', 5.8, 1.45, {
      bg: '#2a1216', border: '#e0b052', fg: '#f7e5c4', accent: '#d87a42',
    });
    saloonSign.position.set(0, deckH + 5.1, 6.45);
    saloonGrp.add(saloonSign);

    // Load Sculpted Blender Saloon GLB onto the elevated deck
    try {
      const saloonGltf = await gltfLoader.loadAsync('./assets/models/saloon_mercury.glb');
      const sModel = saloonGltf.scene;
      sModel.position.set(0, deckH - 0.25, -0.9);
      sModel.scale.set(1.06, 1.06, 1.06);
      sModel.traverse((c) => {
        if (!c.isMesh) return;
        c.castShadow = true; c.receiveShadow = true;
        if (c.material?.isMeshStandardMaterial && c.material.metalness > 0.7) {
          c.material.envMapIntensity = 1.6;
        }
      });
      saloonGrp.add(sModel);
    } catch (err) {
      console.warn('saloon_mercury.glb load fallback:', err);
    }

    scene.add(saloonGrp);
  }

  // --- B. THE SILVER EXCHANGE (GENERAL STORE — ASYMMETRIC SAWTOOTH SKYLIGHT ROOF) ---
  {
    const gx = -19, gz = -20, gRot = Math.PI * 0.22;
    const gy = getTerrainHeight(gx, gz);
    const storeGrp = new THREE.Group();
    storeGrp.position.set(gx, gy, gz);
    storeGrp.rotation.y = gRot;

    const dockH = 0.85;
    // Walkable Aged-Timber Loading Deck + Rusted Iron Corner Plates
    const dock = new THREE.Mesh(new THREE.BoxGeometry(13.6, dockH, 10.6), mats.agedTimber);
    dock.position.set(0, dockH * 0.5, 0.8); dock.castShadow = true; dock.receiveShadow = true; storeGrp.add(dock);
    const dockW = localToWorld(gx, gz, gRot, 0, 0.8);
    physics.addWalkableDeck({
      cx: dockW.x, cz: dockW.z, halfW: 6.8, halfD: 5.3, rotY: gRot,
      topY: gy + dockH, baseY: gy, solidSides: true,
    });

    // Side Loading Ramp (+Z front)
    addWalkableStairsOrRamp(storeGrp, physics, mats, {
      parentX: gx, parentZ: gz, parentRotY: gRot, baseY: gy,
      lx: 2.2, lz: 7.4, width: 3.4, depth: 2.8, lowY: 0, highY: dockH, dir: -1, isRamp: true,
    });

    // Main Hall Body is now a seamlessly enterable hollow timber interior (built in buildInteriors.js)!
    // Keep the exterior sawtooth skylights, crane, porch overhang, and chrome boardwalk framing it!

    // Timber Porch Overhang, Brushed-Steel Cornice, Warm Mullioned Windows with Shutters & Real Porch Lighting!
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.26, 3.2), mats.rustedIron);
    overhang.position.set(0, dockH + 4.2, 4.4); overhang.rotation.x = 0.14; overhang.castShadow = true; storeGrp.add(overhang);
    const chromeCornice = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.32, 0.42), mats.satinSteel);
    chromeCornice.position.set(0, dockH + 5.25, 3.12); storeGrp.add(chromeCornice);
    const chromeBoardwalk = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.08, 2.2), mats.plazaSteel);
    chromeBoardwalk.position.set(0, 0.05, 6.8); chromeBoardwalk.receiveShadow = true; storeGrp.add(chromeBoardwalk);
    // Warm porch lantern & real PointLight casting warm golden pools onto timber deck & columns!
    const storeLight = new THREE.PointLight(0xffb562, 3.2, 13, 1.7);
    storeLight.position.set(0, dockH + 3.4, 4.6); storeGrp.add(storeLight);

    for (const wx of [-4.2, 4.2]) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 2.18, 0.22), mats.darkTimber);
      winFrame.position.set(wx, dockH + 2.5, 3.04); storeGrp.add(winFrame);
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.82, 0.16), mats.glowAmber);
      winGlass.position.set(wx, dockH + 2.5, 3.03); storeGrp.add(winGlass);
      // 6-pane wooden cross mullions + deep window sill + flanking weathered shutters!
      const mV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.86, 0.26), mats.darkTimber);
      mV.position.set(wx, dockH + 2.5, 3.08); storeGrp.add(mV);
      for (const my of [-0.32, 0.32]) {
        const mH = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.26), mats.darkTimber);
        mH.position.set(wx, dockH + 2.5 + my, 3.08); storeGrp.add(mH);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.34), mats.agedTimber);
      sill.position.set(wx, dockH + 1.38, 3.12); storeGrp.add(sill);
      for (const sh of [-1, 1]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.05, 0.10), mats.darkTimber);
        shutter.position.set(wx + sh * 1.12, dockH + 2.5, 3.08); storeGrp.add(shutter);
      }
    }
    for (let i = -2; i <= 2; i++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 6.0, 0.36), mats.darkTimber);
      beam.position.set(i * 2.9, dockH + 3.0, 3.08); beam.castShadow = true; storeGrp.add(beam);
      if (i !== 0) {
        const porchPost = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.1, 0.26), mats.darkTimber);
        porchPost.position.set(i * 2.9, dockH + 2.05, 5.6); porchPost.castShadow = true; storeGrp.add(porchPost);
        // Diagonal timber knee-brace + rusted iron base shoe
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), mats.agedTimber);
        brace.position.set(i * 2.9, dockH + 3.65, 5.25); brace.rotation.x = 0.72; storeGrp.add(brace);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.34), mats.rustedIron);
        shoe.position.set(i * 2.9, dockH + 0.14, 5.6); storeGrp.add(shoe);
      }
    }

    // 2-STOREY INDUSTRIAL ASSAY HOUSE RECONSTRUCTION: Upper Cantilevered Corrugated-Iron & Timber Loft + Deep Balcony + Rooftop Water Tank!
    const upperLoft = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.6, 7.6), mats.oxidisedSteel);
    upperLoft.position.set(0, dockH + 6.9, -0.6); upperLoft.castShadow = true; upperLoft.receiveShadow = true; storeGrp.add(upperLoft);
    // Deep shadowed 2nd-floor balcony deck + iron railings + diagonal steel X-bracing
    const balcDeck = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.24, 2.4), mats.darkTimber);
    balcDeck.position.set(0, dockH + 5.15, 4.1); balcDeck.castShadow = true; storeGrp.add(balcDeck);
    const balcRail = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.10, 0.10), mats.darkGunmetal);
    balcRail.position.set(0, dockH + 6.15, 5.2); storeGrp.add(balcRail);
    for (const bx of [-5.8, -2.9, 0, 2.9, 5.8]) {
      const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), mats.darkGunmetal);
      bPost.position.set(bx, dockH + 5.65, 5.2); storeGrp.add(bPost);
    }
    for (const wx of [-3.6, 0, 3.6]) {
      const uwf = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.75, 0.18), mats.darkTimber);
      uwf.position.set(wx, dockH + 7.1, 3.24); storeGrp.add(uwf);
      const uwg = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.42, 0.20), mats.glowAmber);
      uwg.position.set(wx, dockH + 7.1, 3.26); storeGrp.add(uwg);
    }
    // 3-Bay Industrial Rusted-Iron Sawtooth Skylight Roof atop 2nd Storey + Rusted Rooftop Water Tank!
    for (let b = -1; b <= 1; b++) {
      const bx = b * 3.9;
      const slope = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 8.2), mats.rustedIron);
      slope.position.set(bx - 0.35, dockH + 9.4, -0.6);
      slope.rotation.z = 0.44;
      slope.castShadow = true; storeGrp.add(slope);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 2.4, 14), mats.rustedIron);
    tank.position.set(-4.2, dockH + 10.6, -2.4); tank.castShadow = true; storeGrp.add(tank);
    const tankRoof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.85, 14), mats.darkGunmetal);
    tankRoof.position.set(-4.2, dockH + 12.2, -2.4); storeGrp.add(tankRoof);

    // Cantilevered Brass Cargo Crane Arm + Asymmetrical Dystopian Signal Antenna Mast on 2F Roof!
    const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 4.2), mats.oxidisedBrass);
    craneBoom.position.set(-4.2, dockH + 9.2, 2.2); craneBoom.castShadow = true; storeGrp.add(craneBoom);
    const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 5.8, 8), mats.darkGunmetal);
    antMast.position.set(4.6, dockH + 11.8, -1.2); antMast.castShadow = true; storeGrp.add(antMast);
    const antCross = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.08), mats.oxidisedBrass);
    antCross.position.set(4.6, dockH + 13.5, -1.2); storeGrp.add(antCross);
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mats.glowAmber);
    antTip.position.set(4.6, dockH + 14.7, -1.2); storeGrp.add(antTip);

    // Arched Chrome Entrance Portal framing the hollow enterable Silver Exchange interior
    const portalArch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 10, 24, Math.PI), mats.mirrorChrome);
    portalArch.position.set(0, dockH + 2.2, 3.05); storeGrp.add(portalArch);
    const storeSign = makeFrontierSignMesh('SILVER EXCHANGE', 'ASSAY · PROVISIONS · RELICS', 5.4, 1.35, {
      bg: '#1c242b', border: '#c4cdd6', fg: '#eef3f7', accent: '#7bc6d8',
    });
    storeSign.position.set(0, dockH + 5.05, 5.65);
    storeGrp.add(storeSign);

    batchStaticGroup(storeGrp);
    scene.add(storeGrp);
  }

  // =========================================================================
  // 4. ELEVATED INDUSTRIAL FOUNDRY TERRACE (SOUTHEAST)
  // =========================================================================
  {
    const fx = 24, fz = 15, fRot = -0.35;
    const fy = getTerrainHeight(fx, fz);
    const terraceH = 1.25;
    const foundryGrp = new THREE.Group();
    foundryGrp.position.set(fx, fy, fz);
    foundryGrp.rotation.y = fRot;

    // Massive Elevated Aged-Timber & Rusted-Iron Industrial Foundry Terrace (+1.25m high, solid sides!)
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(20.0, terraceH, 16.4), mats.darkTimber);
    terrace.position.set(0, terraceH * 0.5, 0);
    terrace.castShadow = true; terrace.receiveShadow = true;
    foundryGrp.add(terrace);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(20.3, 0.16, 16.7), mats.rustedIron);
    rim.position.set(0, terraceH - 0.04, 0);
    foundryGrp.add(rim);

    physics.addWalkableDeck({
      cx: fx, cz: fz, halfW: 10.0, halfD: 8.2, rotY: fRot,
      topY: fy + terraceH, baseY: fy, solidSides: true,
    });

    // Wide Walkable Industrial Ore Ramp on the West (-X -> angled toward plaza via local -X? Let's place on -Z facing NW plaza!)
    addWalkableStairsOrRamp(foundryGrp, physics, mats, {
      parentX: fx, parentZ: fz, parentRotY: fRot, baseY: fy,
      lx: -4.2, lz: -10.5, width: 4.8, depth: 4.8, lowY: 0, highY: terraceH, dir: 1, isRamp: true,
    });

    // Cylindrical Chrome & Brass Blast-Furnace Smelter Silo (NOT a box!)
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.5, 11.5, 20), mats.satinSteel);
    silo.position.set(3.2, terraceH + 5.75, 1.2); silo.castShadow = true; silo.receiveShadow = true; foundryGrp.add(silo);
    const siloDome = new THREE.Mesh(new THREE.SphereGeometry(3.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.mirrorChrome);
    siloDome.position.set(3.2, terraceH + 11.5, 1.2); siloDome.castShadow = true; foundryGrp.add(siloDome);
    for (let r = 0; r < 4; r++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(3.35 - r * 0.08, 0.16, 8, 24), mats.oxidisedBrass);
      band.rotation.x = Math.PI / 2; band.position.set(3.2, terraceH + 2.2 + r * 2.6, 1.2); foundryGrp.add(band);
    }
    const furnaceMouth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 0.8), mats.glowAmber);
    furnaceMouth.position.set(3.2, terraceH + 1.4, -2.1); foundryGrp.add(furnaceMouth);
    const siloW = localToWorld(fx, fz, fRot, 3.2, 1.2);
    physics.addSolidCylinder({ cx: siloW.x, cz: siloW.z, radius: 3.6, minY: fy, maxY: fy + 16 });

    // Twin Angled Exhaust Stacks
    for (const s of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 14.5, 12), mats.darkGunmetal);
      stack.position.set(6.8, terraceH + 7.2, 1.2 + s * 2.4); stack.castShadow = true; foundryGrp.add(stack);
    }

    // Sloped Ore-Conveyor Gantry Truss feeding into the Smelter
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.2, 1.8), mats.darkGunmetal);
    gantry.position.set(-2.5, terraceH + 5.2, 1.2); gantry.rotation.z = 0.42; gantry.castShadow = true; foundryGrp.add(gantry);
    const supportPillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.4, 1.8), mats.satinSteel);
    supportPillar.position.set(-6.0, terraceH + 2.2, 1.2); supportPillar.castShadow = true; foundryGrp.add(supportPillar);
    const pilW = localToWorld(fx, fz, fRot, -6.0, 1.2);
    physics.addSolidBox({ cx: pilW.x, cz: pilW.z, halfW: 0.7, halfD: 1.1, rotY: fRot, minY: fy, maxY: fy + 8 });

    // Giant Rotating Brass Flywheel + Anvil Workbench
    const flywheel = new THREE.Group();
    flywheel.position.set(-0.6, terraceH + 3.2, 1.2);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.24, 12, 32), mats.oxidisedBrass);
    flywheel.add(wheelRim);
    for (let k = 0; k < 6; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 0.16), mats.mirrorChrome);
      spoke.rotation.z = (k / 6) * Math.PI;
      flywheel.add(spoke);
    }
    foundryGrp.add(flywheel);
    animatables.push((dt) => { flywheel.rotation.z -= dt * 1.15; });

    // Blacksmith Anvil
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.8), mats.darkGunmetal);
    anvil.position.set(-3.2, terraceH + 0.48, -3.6); anvil.castShadow = true; foundryGrp.add(anvil);

    batchStaticGroup(foundryGrp, new Set([flywheel]));
    scene.add(foundryGrp);
  }

  // --- CANTILEVERED RAIL-CRANE WATER TOWER (32, -1) ---
  {
    const wx = 32, wz = -1;
    const wy = getTerrainHeight(wx, wz);
    const wt = new THREE.Group();
    wt.position.set(wx, wy, wz);
    // Tripod inclined A-frame legs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 11.2, 8), mats.darkGunmetal);
      leg.position.set(Math.sin(a) * 2.1, 5.2, Math.cos(a) * 2.1);
      leg.rotation.z = Math.sin(a) * 0.16;
      leg.rotation.x = -Math.cos(a) * 0.16;
      leg.castShadow = true; wt.add(leg);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 4.4, 20), mats.mirrorChrome);
    tank.position.y = 11.8; tank.castShadow = true; wt.add(tank);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.6, 20), mats.oxidisedBrass);
    roof.position.y = 15.3; roof.castShadow = true; wt.add(roof);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 5.2, 8), mats.satinSteel);
    spout.position.set(-3.2, 9.6, 0); spout.rotation.z = 1.15; spout.castShadow = true; wt.add(spout);
    scene.add(wt);
    physics.addSolidCylinder({ cx: wx, cz: wz, radius: 2.9, minY: wy, maxY: wy + 16 });
  }

  // =========================================================================
  // 5. LAW, STABLES & CANYON GATE (NORTH / NORTHEAST RIDGE)
  // =========================================================================

  // --- A. SHERIFF'S BASTION (TAPERED OCTAGONAL ARMORED WATCHTOWER at 16, -22) ---
  {
    const bx = 16, bz = -22, bRot = -0.45;
    const by = getTerrainHeight(bx, bz);
    const bastion = new THREE.Group();
    bastion.position.set(bx, by, bz);
    bastion.rotation.y = bRot;

    // Octagonal Base Plinth (aged timber deck + rusted iron bastion watchtower!)
    const baseH = 0.75;
    const baseDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, baseH, 8), mats.darkTimber);
    baseDeck.position.y = baseH * 0.5; baseDeck.castShadow = true; baseDeck.receiveShadow = true; bastion.add(baseDeck);
    physics.addWalkableDeck({
      cx: bx, cz: bz, halfW: 5.8, halfD: 5.8, rotY: bRot,
      topY: by + baseH, baseY: by, solidSides: true,
    });
    // Front Stairs facing Sun-Dial Plaza (+Z local)
    addWalkableStairsOrRamp(bastion, physics, mats, {
      parentX: bx, parentZ: bz, parentRotY: bRot, baseY: by,
      lx: 0, lz: 7.0, width: 3.6, depth: 2.4, lowY: 0, highY: baseH, steps: 4, dir: -1,
    });

    // RECONSTRUCTED LANDMARK: Authentic Two-Story Wild West Timber & Rusted-Iron Sheriff's Station & Belfry!
    // Front Timber Porch Overhang, Oak Columns, Diagonal Knee-Braces & Hitching Railings
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 3.2), mats.rustedIron);
    porchRoof.position.set(0, baseH + 3.65, 4.9); porchRoof.rotation.x = 0.14; porchRoof.castShadow = true; bastion.add(porchRoof);
    const porchCornice = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.20, 0.26), mats.mirrorChrome);
    porchCornice.position.set(0, baseH + 3.55, 6.45); bastion.add(porchCornice);
    for (const px of [-3.8, -1.6, 1.6, 3.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), mats.darkTimber);
      post.position.set(px, baseH + 1.8, 6.1); post.castShadow = true; bastion.add(post);
      // Diagonal Wild West timber knee-braces supporting porch eaves
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), mats.agedTimber);
      brace.position.set(px, baseH + 3.2, 5.75); brace.rotation.x = 0.72; bastion.add(brace);
    }
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.11, 0.11), mats.agedTimber);
      rail.position.set(s * 2.7, baseH + 1.0, 6.1); bastion.add(rail);
    }

    // Second-Story Gritty Peeling Slate-Teal Timber Watchhouse + Shutters + Mullions + Signboard
    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.6, 7.2), mats.peelingPaintTimber);
    upperHall.position.set(0, baseH + 6.3, 0); upperHall.castShadow = true; upperHall.receiveShadow = true; bastion.add(upperHall);
    // Corner weathered timber pilasters framing the slate-teal clapboard
    for (const cxp of [-3.92, 3.92]) {
      for (const czp of [-3.62, 3.62]) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.7, 0.26), mats.darkTimber);
        pilaster.position.set(cxp, baseH + 6.3, czp); bastion.add(pilaster);
      }
    }
    // Rusted-iron stovepipe chimney on the east roof
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 10), mats.rustedIron);
    chimney.position.set(2.8, baseH + 9.4, -2.1); chimney.castShadow = true; bastion.add(chimney);
    const chimneyCap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 10), mats.darkGunmetal);
    chimneyCap.position.set(2.8, baseH + 11.4, -2.1); bastion.add(chimneyCap);

    // Warm hanging porch lantern + real PointLight pool under the Sheriff's Station overhang!
    const porchLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.34, 8), mats.glowAmber);
    porchLantern.position.set(-2.4, baseH + 3.15, 5.2); bastion.add(porchLantern);
    const bastionLight = new THREE.PointLight(0xffb562, 3.0, 12, 1.7);
    bastionLight.position.set(-2.4, baseH + 2.8, 5.2); bastion.add(bastionLight);
    const falseFront = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.2, 0.42), mats.darkTimber);
    falseFront.position.set(0, baseH + 8.8, 3.55); falseFront.castShadow = true; bastion.add(falseFront);
    const topChromeTrim = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.28, 0.56), mats.mirrorChrome);
    topChromeTrim.position.set(0, baseH + 9.95, 3.55); bastion.add(topChromeTrim);
    // Stepped Western parapet corner finials + Hand-Painted SHERIFF Signboard!
    for (const fx of [-4.15, 4.15]) {
      const finial = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.52), mats.agedTimber);
      finial.position.set(fx, baseH + 10.2, 3.55); bastion.add(finial);
    }
    const sheriffSign = makeFrontierSignMesh('SHERIFF · BASTION', 'MARSHAL VANCE ALLOY · LAW & ORDER', 6.2, 1.5, {
      bg: '#241912', border: '#d8a64a', fg: '#f6e7c8', accent: '#6fc7d4',
    });
    sheriffSign.position.set(0, baseH + 8.8, 3.84);
    bastion.add(sheriffSign);

    for (const wx of [-2.2, 0, 2.2]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.78, 0.18), mats.darkTimber);
      wf.position.set(wx, baseH + 6.2, 3.62); bastion.add(wf);
      const wg = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.46, 0.20), mats.glowAmber);
      wg.position.set(wx, baseH + 6.2, 3.64); bastion.add(wg);
      // Window cross-mullions + wooden sill + side shutters
      const mV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.24), mats.darkTimber);
      mV.position.set(wx, baseH + 6.2, 3.66); bastion.add(mV);
      const mH = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.24), mats.darkTimber);
      mH.position.set(wx, baseH + 6.25, 3.66); bastion.add(mH);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.28), mats.agedTimber);
      sill.position.set(wx, baseH + 5.28, 3.68); bastion.add(sill);
      for (const sh of [-1, 1]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.68, 0.08), mats.darkTimber);
        shutter.position.set(wx + sh * 0.84, baseH + 6.2, 3.64); bastion.add(shutter);
      }
    }

    // 3-STOREY GOTHIC INDUSTRIAL MARSHAL CITADEL: Armored 3rd-Storey Watch-Gallery + Cantilevered Catwalk + Twin Exhausts!
    const thirdStorey = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.4, 6.6), mats.darkGunmetal);
    thirdStorey.position.set(0, baseH + 11.2, -0.2); thirdStorey.castShadow = true; thirdStorey.receiveShadow = true; bastion.add(thirdStorey);
    const catwalk3 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 8.0), mats.rustedIron);
    catwalk3.position.set(0, baseH + 9.65, -0.2); catwalk3.castShadow = true; bastion.add(catwalk3);
    for (const sx of [-3.4, 3.4]) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.0, 0.18), mats.oxidisedSteel);
      diag.position.set(sx, baseH + 11.2, 3.2); diag.rotation.z = sx > 0 ? 0.35 : -0.35; bastion.add(diag);
    }
    for (const wx of [-1.8, 1.8]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.16), mats.glowAmber);
      slit.position.set(wx, baseH + 11.4, 3.16); bastion.add(slit);
    }

    // Rooftop Timber-Framed Lookout Belfry atop 3rd Storey + Interactive Shootable Brass Alarm Bell!
    for (const [bxp, bzp] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const bp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), mats.darkTimber);
      bp.position.set(bxp, baseH + 14.3, bzp); bp.castShadow = true; bastion.add(bp);
    }
    const belfryRoof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 2.2, 4), mats.rustedIron);
    belfryRoof.rotation.y = Math.PI / 4; belfryRoof.position.set(0, baseH + 16.8, 0); belfryRoof.castShadow = true; bastion.add(belfryRoof);
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, baseH + 15.5, 0);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.78, 12), mats.goldChrome);
    bell.position.y = -0.45; bellPivot.add(bell);
    bastion.add(bellPivot);
    let bellSwing = 0;
    animatables.push((dt, t) => {
      if (bellSwing > 0.005) {
        bellSwing *= Math.exp(-1.6 * dt);
        bellPivot.rotation.z = Math.sin(t * 11.0) * bellSwing;
      } else {
        bellPivot.rotation.z = 0;
      }
    });
    shootables.push({
      id: 'belfry_bell',
      label: 'BELFRY ALARM BELL',
      mesh: bell,
      radius: 1.4,
      isStaticWorld: true,
      onHit() { bellSwing = 0.78; return 'CLANG! BELFRY BELL RUNG!'; },
    });

    // Street-level Wooden Hitching Post + 3 Shootable Frontier Bottles outside Sheriff's Station!
    const hitchBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), mats.darkTimber);
    hitchBar.rotation.z = Math.PI / 2; hitchBar.position.set(-5.8, 1.05, 7.6); bastion.add(hitchBar);
    for (const hx of [-7.6, -4.0]) {
      const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.2, 8), mats.darkTimber);
      hp.position.set(hx, 0.6, 7.6); bastion.add(hp);
    }
    const bottleMat = new THREE.MeshPhysicalMaterial({ color: 0x3eb87a, roughness: 0.14, metalness: 0.15, envMapIntensity: 1.5 });
    for (let bi = 0; bi < 3; bi++) {
      const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.34, 8), bottleMat);
      btl.position.set(-6.9 + bi * 1.1, 1.25, 7.6);
      btl.castShadow = true;
      bastion.add(btl);
      shootables.push({
        id: `hitch_bottle_${bi}`,
        label: 'SALOON BOTTLE',
        mesh: btl,
        radius: 0.60,
        isStaticWorld: true,
        shattered: false,
        onHit() {
          if (this.shattered) return null;
          this.shattered = true;
          btl.visible = false;
          setTimeout(() => { this.shattered = false; btl.visible = true; }, 8000);
          return 'BULLSEYE! GOLDEN SPIN SHATTER!';
        },
      });
    }

    batchStaticGroup(bastion, new Set([bellPivot, ...shootables.map((s) => s.mesh)]));
    scene.add(bastion);
  }

  // --- B. ARGENTUM HANGAR STABLES (CURVED PARABOLIC RIBBED ARCHES at 34, -14) ---
  {
    const hx = 34, hz = -14, hRot = -0.68;
    const hy = getTerrainHeight(hx, hz);
    const hangar = new THREE.Group();
    hangar.position.set(hx, hy, hz);
    hangar.rotation.y = hRot;

    // 4 Sweeping Parabolic Ribbed Chrome Arches
    for (let i = -1.5; i <= 1.5; i += 1.0) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.28, 10, 28, Math.PI), mats.mirrorChrome);
      arch.position.set(0, 0.2, i * 3.4);
      arch.castShadow = true;
      hangar.add(arch);
    }
    // Curved Corrugated Aluminium Vault Shell (open ends!)
    const vaultGeo = new THREE.CylinderGeometry(4.7, 4.7, 11.0, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
    vaultGeo.rotateX(Math.PI / 2);
    const vault = new THREE.Mesh(vaultGeo, mats.brushedAluminium);
    vault.position.set(0, 0.2, 0);
    vault.castShadow = true; vault.receiveShadow = true;
    hangar.add(vault);

    // Side wall colliders so player can walk/ride THROUGH the open parabolic hangar!
    for (const side of [-1, 1]) {
      const wPos = localToWorld(hx, hz, hRot, side * 4.7, 0);
      physics.addSolidBox({ cx: wPos.x, cz: wPos.z, halfW: 0.45, halfD: 5.5, rotY: hRot, minY: hy, maxY: hy + 5 });
    }

    // Water Trough
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 0.9), mats.satinSteel);
    trough.position.set(-3.2, 0.36, 4.2); trough.castShadow = true; hangar.add(trough);

    batchStaticGroup(hangar);
    scene.add(hangar);
  }

  // --- C. MONUMENTAL FRAMED TIMBER & CORRUGATED-IRON CANYON GATE (-4, -48) ---
  {
    const gx = -4, gz = -48, gRot = 0.22;
    const gy = getTerrainHeight(gx, gz);
    const gate = new THREE.Group();
    gate.position.set(gx, gy, gz);
    gate.rotation.y = gRot;

    // Two architectural frontier gate pylons: timber cribbing + corrugated iron cladding + beveled chrome ribs
    const pylonSpecs = [
      { lx: -8.6, lz: 0.6, w: 4.8, h: 16.5, d: 2.2, ry: 0.14 },
      { lx:  8.2, lz: -0.6, w: 4.6, h: 15.0, d: 2.2, ry: -0.14 },
    ];
    for (const p of pylonSpecs) {
      const pGrp = new THREE.Group();
      pGrp.position.set(p.lx, 0, p.lz);
      pGrp.rotation.y = p.ry;

      // Grounded weathered timber base cribbing
      const baseCrib = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.9, 2.4, p.d + 0.9), mats.agedTimber);
      baseCrib.position.y = 1.2; baseCrib.castShadow = true; baseCrib.receiveShadow = true; pGrp.add(baseCrib);

      // Corrugated rusted-iron & brushed-aluminium stepped structural core
      const lowerCore = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h * 0.56, p.d), mats.rustedIron);
      lowerCore.position.y = 2.2 + p.h * 0.28; lowerCore.castShadow = true; lowerCore.receiveShadow = true; pGrp.add(lowerCore);

      const upperCore = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.84, p.h * 0.36, p.d * 0.86), mats.brushedAluminium);
      upperCore.position.y = 2.2 + p.h * 0.56 + p.h * 0.18; upperCore.castShadow = true; upperCore.receiveShadow = true; pGrp.add(upperCore);

      // Dark gunmetal vertical I-beam corner frames & horizontal iron tie bands
      for (const sx of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, p.h, p.d + 0.34), mats.darkGunmetal);
        col.position.set(sx * (p.w * 0.5), p.h * 0.5 + 0.6, 0); col.castShadow = true; pGrp.add(col);
      }
      for (const bandY of [5.4, 9.8, 13.6]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.55, 0.36, p.d + 0.42), mats.darkTimber);
        band.position.y = bandY; pGrp.add(band);
      }

      // Stepped Western timber parapet + beveled satin-chrome cornice cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.94, 0.55, p.d + 0.38), mats.satinChrome);
      cap.position.y = 2.2 + p.h * 0.92 + 0.28; cap.castShadow = true; pGrp.add(cap);

      // Warm hanging gate lantern facing Sun-Dial Plaza (+Z local)
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 8), mats.glowAmber);
      lantern.position.set(0, 6.4, p.d * 0.5 + 0.42); pGrp.add(lantern);

      gate.add(pGrp);
      const pW = localToWorld(gx, gz, gRot, p.lx, p.lz);
      physics.addSolidBox({ cx: pW.x, cz: pW.z, halfW: p.w * 0.55, halfD: p.d * 0.6, rotY: gRot + p.ry, minY: gy, maxY: gy + p.h });
    }

    // Overhead Riveted Industrial Truss Beam + Brass Meridian Emblem bridging the Canyon Gate
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(17.8, 1.15, 1.35), mats.darkGunmetal);
    lintel.position.set(-0.2, 12.6, 0); lintel.castShadow = true; gate.add(lintel);
    const lintelTrim = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.22, 1.5), mats.satinChrome);
    lintelTrim.position.set(-0.2, 13.25, 0); gate.add(lintelTrim);
    const gateCrest = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.16, 10, 24), mats.oxidisedBrass);
    gateCrest.position.set(-0.2, 12.6, 0.78); gate.add(gateCrest);

    batchStaticGroup(gate);
    scene.add(gate);
  }

  // --- D. COLOSSAL HORIZON CHROME INDUSTRIAL MEGA-STRUCTURE (Image 4!) & STREET GRATES ---
  {
    // Weathered Cast-Iron Street Grates, Timber Curbs & Wagon Wheel Ruts along South Arrival Road
    const zStops = [];
    for (let z = 14; z <= 36; z += 4.5) zStops.push(z);
    const grateInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.05, 3.6), mats.darkGunmetal, zStops.length);
    grateInst.receiveShadow = true;
    const rutInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.02, 4.4), mats.darkTimber, zStops.length * 2);
    rutInst.receiveShadow = true;
    const curbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.08, 3.9), mats.agedTimber, zStops.length * 2);
    curbInst.receiveShadow = true;
    const rd = new THREE.Object3D();
    let rIdx = 0;
    zStops.forEach((z, idx) => {
      const gy = getTerrainHeight(0, z);
      rd.rotation.set(0, 0, 0);
      rd.scale.set(1, 1, 1);
      rd.position.set(0, gy + 0.03, z); rd.updateMatrix();
      grateInst.setMatrixAt(idx, rd.matrix);
      for (const s of [-1, 1]) {
        rd.position.set(s * 2.2, getTerrainHeight(s * 2.2, z) + 0.01, z); rd.updateMatrix();
        rutInst.setMatrixAt(rIdx, rd.matrix);
        rd.position.set(s * 5.8, getTerrainHeight(s * 5.8, z) + 0.04, z); rd.updateMatrix();
        curbInst.setMatrixAt(rIdx, rd.matrix);
        rIdx++;
      }
    });
    scene.add(grateInst, rutInst, curbInst);

    // Colossal Chrome Hexagonal Reactor & Refinery Mega-Structure looming on the Northern Horizon!
    const mx = 16, mz = -108, my = getTerrainHeight(mx, mz) - 2.0;
    const mega = new THREE.Group();
    mega.position.set(mx, my, mz);
    mega.rotation.y = -0.22;

    // Giant Hexagonal Chrome Portal Housing (26m diameter!)
    const hexOuter = new THREE.Mesh(new THREE.TorusGeometry(13.5, 2.8, 8, 6), mats.mirrorChrome);
    hexOuter.position.set(0, 14.5, 0); mega.add(hexOuter);
    const hexInner = new THREE.Mesh(new THREE.TorusGeometry(9.2, 1.4, 8, 6), mats.darkGunmetal);
    hexInner.position.set(0, 14.5, 0.6); mega.add(hexInner);
    const reactorCore = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.45, 10, 24), mats.glowCyan);
    reactorCore.position.set(0, 14.5, 1.2); mega.add(reactorCore);
    animatables.push((dt, t) => { reactorCore.rotation.z = t * 0.25; });

    // Flanking Colossal Vertical Chrome Refinery Silos & Overhead Truss Bridges
    const silos = [
      [-18, 22, -4, 5.2, 44], [-10, 28, -8, 4.0, 56],
      [ 18, 20, -4, 5.6, 40], [ 27, 26, -9, 4.2, 52],
    ];
    for (const [sx, sy, sz, sr, sh] of silos) {
      const sMesh = new THREE.Mesh(new THREE.CylinderGeometry(sr * 0.92, sr, sh, 16), mats.polishedSilver);
      sMesh.position.set(sx, sy, sz); mega.add(sMesh);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(sr * 0.92, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.mirrorChrome);
      cap.position.set(sx, sy + sh * 0.5, sz); mega.add(cap);
    }
    const bridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(52, 3.2, 4.5), mats.satinSteel);
    bridgeBeam.position.set(4, 24, -4); mega.add(bridgeBeam);

    batchStaticGroup(mega, new Set([reactorCore]));
    scene.add(mega);
  }

  // =========================================================================
  // 6. SULPHUR DUNES WRECKAGE (72, 35) + WINDMILL (46, 26)
  // =========================================================================
  {
    const wmX = 46, wmZ = 26, wmY = getTerrainHeight(wmX, wmZ);
    const wm = new THREE.Group();
    wm.position.set(wmX, wmY, wmZ);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.52, 11.5, 8), mats.darkGunmetal);
    mast.position.y = 5.75; mast.castShadow = true; wm.add(mast);
    const hub = new THREE.Group();
    hub.position.set(0, 11.2, 0.55);
    for (let i = 0; i < 8; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.8, 0.08), mats.oxidisedBrass);
      blade.rotation.z = (i / 8) * Math.PI * 2;
      blade.position.set(Math.sin((i / 8) * Math.PI * 2) * 1.9, Math.cos((i / 8) * Math.PI * 2) * 1.9, 0);
      hub.add(blade);
    }
    wm.add(hub);
    animatables.push((dt) => { hub.rotation.z += dt * 1.1; });
    scene.add(wm);
    if (perf) perf.registerShadowGroup(wm, 8.0);
    physics.addSolidCylinder({ cx: wmX, cz: wmZ, radius: 0.7, minY: wmY, maxY: wmY + 12 });

    // Sculpted Half-Buried Chrome-Iron Locomotive Wreckage (Sulphur Dunes Landmark, clear of Gate 2 lane!)
    const rx = 76, rz = 48, ry = getTerrainHeight(rx, rz);
    const wreck = new THREE.Group();
    wreck.position.set(rx, ry - 0.35, rz);
    wreck.rotation.y = 0.45;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.44, 7.6, 16), mats.rustedIron);
    boiler.rotation.set(0.18, 0, Math.PI / 2 + 0.22);
    boiler.position.set(0, 1.15, 0); boiler.castShadow = true; wreck.add(boiler);
    const chromeBand = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.12, 8, 20), mats.mirrorChrome);
    chromeBand.rotation.set(0.22, Math.PI / 2, 0);
    chromeBand.position.set(1.2, 1.42, 0); wreck.add(chromeBand);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 8), mats.oxidisedBrass);
    dome.position.set(-0.6, 2.15, 0); wreck.add(dome);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.34, 2.1, 12), mats.darkGunmetal);
    stack.position.set(2.8, 2.35, -0.3); stack.rotation.z = -0.36; wreck.add(stack);
    const cowCatcher = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 4), mats.weatheredMetal);
    cowCatcher.rotation.set(Math.PI / 2 + 0.22, Math.PI / 4, -Math.PI / 2);
    cowCatcher.position.set(4.1, 0.72, 0); wreck.add(cowCatcher);
    for (const wx of [-2.4, -0.6, 1.4]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 6, 16), mats.oxidisedBrass);
      wheel.position.set(wx, 0.55, 1.25); wheel.rotation.x = 0.15; wreck.add(wheel);
    }
    scene.add(wreck);
    if (perf) perf.registerShadowGroup(wreck, 9.0);
    physics.addSolidBox({ cx: rx, cz: rz, halfW: 4.4, halfD: 2.0, rotY: 0.45, minY: ry, maxY: ry + 4.0 });
  }

  // =========================================================================
  // 7. RECONSTRUCTED 3D SEDIMENTARY REDCHROME CANYON, ARCH & OVERHANGS
  // =========================================================================
  const geology = await loadGeologyAssets(mats, onProgress);
  {
    const cx = -95, cz = -95, cy = getTerrainHeight(cx, cz);
    const canyonGrp = new THREE.Group();

    const placeGeo = (key, x, z, rotY, sx, sy, sz, colRadius = 0) => {
      const src = geology[key];
      if (!src) return;
      const inst = src.clone(true);
      const y = getTerrainHeight(x, z) - 1.35;
      inst.position.set(x, y, z);
      inst.rotation.y = rotY;
      inst.scale.set(sx, sy, sz);
      canyonGrp.add(inst);
      if (perf) perf.registerShadowGroup(inst, Math.max(sx, sz) * 8.0);
      if (colRadius > 0) {
        inst.updateMatrixWorld(true);
        const bBox = new THREE.Box3().setFromObject(inst);
        const bCenter = new THREE.Vector3();
        const bSize = new THREE.Vector3();
        bBox.getCenter(bCenter);
        bBox.getSize(bSize);
        const trueRadius = Math.max(colRadius, Math.max(bSize.x, bSize.z) * 0.44);
        physics.addSolidCylinder({ cx: bCenter.x, cz: bCenter.z, radius: trueRadius, minY: bBox.min.y - 1.5, maxY: bBox.max.y + 1.0 });
      }
    };

    // Monumental Natural Sandstone Canyon Arch framing the NW Canyon Passage!
    placeGeo('canyon_arch', -44, -74, 0.58, 1.35, 1.25, 1.35, 0);
    // Arch foot pier colliders so player walks/rides cleanly UNDER the arch!
    physics.addSolidCylinder({ cx: -56, cz: -66, radius: 4.5, minY: -5, maxY: 22 });
    physics.addSolidCylinder({ cx: -32, cz: -82, radius: 4.5, minY: -5, maxY: 22 });

    // Layered Sedimentary Mesa Cliffs & Eroded Overhangs lining the Canyon Passage + Overlook
    const canyonFormations = [
      // Narrow Canyon Passage Walls (Twin-Pylon Gate -> Arch -> Overlook)
      ['canyon_cliff_strata', -26, -54, 0.4,  1.25, 1.15, 1.15, 7.5],
      ['canyon_overhang',     -24, -78, 2.3,  1.35, 1.20, 1.30, 6.2],
      ['canyon_overhang',     -62, -56, -0.7, 1.40, 1.25, 1.35, 6.5],
      ['canyon_cliff_strata', -68, -82, 1.1,  1.45, 1.35, 1.30, 8.5],
      ['canyon_cliff_strata', -54, -104, 2.4, 1.50, 1.30, 1.40, 8.5],
      // Redchrome Overlook Amphitheater Cliffs & Overhangs
      ['canyon_cliff_strata', -116, -98, 0.2, 1.65, 1.50, 1.55, 10.5],
      ['canyon_overhang',     -112, -74, -1.1,1.45, 1.30, 1.40, 7.5],
      ['canyon_cliff_strata', -80, -118, 1.8, 1.60, 1.45, 1.45, 10.0],
      ['canyon_overhang',     -74, -84,  2.7, 1.20, 1.15, 1.20, 6.0],
      // Distant Monumental Mesa Horizon Ridges visible right from Sun-Dial Plaza!
      ['canyon_cliff_strata', -62, -138, 0.7, 2.4, 2.1, 2.2, 14.0],
      ['canyon_cliff_strata',  18, -142, 1.9, 2.6, 2.2, 2.0, 15.0],
      ['canyon_cliff_strata', -135, -35, 2.6, 2.3, 1.9, 2.1, 14.0],
      ['canyon_cliff_strata',  168, -22, 0.4, 2.0, 1.7, 1.9, 13.0],
    ];
    for (const f of canyonFormations) placeGeo(...f);

    // Sculpted Fractured Strata Boulder Clusters along canyon floor, trail edges, and dunes (clear of race gates!)
    const boulderSites = [
      [-18, -36, 0.4, 1.2], [-34, -64, 1.9, 1.5], [-54, -84, 2.8, 1.4],
      [-82, -88, 0.7, 1.3], [-104, -86, 2.1, 1.6], [36, 52, 1.2, 1.4],
      [54, 58, 2.5, 1.5], [48, -34, 0.9, 1.6], [-44, 22, 1.7, 1.5],
      [112, -68, 2.9, 1.6], [-32, 34, 0.3, 1.3], [14, 48, 2.2, 1.4],
    ];
    for (const [bx, bz, rot, sc] of boulderSites) {
      placeGeo('strata_boulders', bx, bz, rot, sc, sc * 0.95, sc, sc * 2.2);
    }

    // Elevated Walkable Chrome Truss Watch-Bridge (+2.0m deck with entry ramp!)
    const shrine = new THREE.Group();
    shrine.position.set(cx, cy, cz);
    const bridgeH = 2.0;
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.35, 4.2), mats.satinChrome);
    bridgeDeck.position.set(0, bridgeH - 0.18, -5.5); bridgeDeck.castShadow = true; bridgeDeck.receiveShadow = true; shrine.add(bridgeDeck);
    physics.addWalkableDeck({
      cx: cx, cz: cz - 5.5, halfW: 5.0, halfD: 2.1, rotY: 0,
      topY: cy + bridgeH, baseY: cy, solidSides: true,
    });
    addWalkableStairsOrRamp(shrine, physics, mats, {
      parentX: cx, parentZ: cz, parentRotY: 0, baseY: cy,
      lx: 0, lz: -1.4, width: 3.6, depth: 4.2, lowY: 0, highY: bridgeH, dir: -1, isRamp: true,
    });

    // Meridian Ring Monument behind the Watch-Bridge
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.3, 14, 42), mats.mirrorChrome);
    ring.position.set(0, bridgeH + 4.4, -7.8); ring.castShadow = true; shrine.add(ring);
    animatables.push((dt, t) => { ring.rotation.y = Math.sin(t * 0.45) * 0.22; });

    scene.add(canyonGrp);
    scene.add(shrine);

    // Scatter curated CC0 photogrammetry Western & industrial props + lived-in frontier storytelling clutter!
    const propPlacements = [
      ['prop_barrel',     -14.5,   3.5, 0.4, 1.0],
      ['prop_barrel',     -13.6,   4.1, 1.8, 0.92],
      ['prop_crate',      -11.2, -13.6, 0.9, 0.95], // Clear of Silver Exchange loading ramp!
      ['prop_crate',      -10.3, -14.1, 0.3, 0.78],
      ['prop_table_02',   -16.2,   1.8, 0.35, 1.0], // Saloon outdoor frontier table
      ['prop_stool_03',   -15.1,   1.6, 1.8, 1.0],  // Saloon metal barstool
      ['prop_stool_03',   -16.8,   0.9, 0.6, 1.0],
      ['prop_lantern_01', -16.2,   1.8, 0.0, 1.0],  // Lantern perched near Saloon nook
      ['prop_table_02',     7.2, -13.2, -0.4, 1.0], // Plaza-edge rest table & stools (clear of Sheriff stairs!)
      ['prop_stool_03',     6.2, -12.7, 1.1, 1.0],
      ['prop_lantern_01',   7.2, -13.2, 0.5, 0.95],
      ['prop_barrel',      14.8,  10.5, 1.7, 1.0],
      ['prop_barrel',      13.9,  11.1, 0.5, 0.9],
      ['prop_tool_chest',  19.8,  10.8, -0.35, 1.05], // Gideon's Foundry metal workshop tool chest!
      ['prop_stool_03',    17.6,  11.8, 0.8, 1.0],
      ['prop_barrel',      26.5, -13.0, 2.2, 1.0],
      ['prop_barrel',       7.6, -18.2, 0.9, 0.95], // Beside Sheriff's Station porch
      ['prop_crate',        6.8, -19.0, 0.2, 0.85],
      ['prop_lantern',    -17.5,   6.0, 0.0, 1.15],
      ['prop_lantern_01',  12.4, -15.4, 0.5, 1.15],
      ['prop_lantern',      4.2,  -2.2, 1.2, 1.25],
      // Newly acquired CC0 Poly Haven Draco+WebP Industrial Machinery (Foundry, Citadel, Exchange & Saloon)!
      ['mach_compressor',  15.6,   8.2, -0.75, 1.0],
      ['mach_generator',    8.8, -15.6,  0.42, 1.0],
      ['mach_generator',  -13.2, -14.4, -0.58, 0.96],
      ['mach_stove',      -15.4,   5.2,  0.65, 1.0],
      ['mach_stove',       14.8,  12.4, -0.35, 0.95],
      ['mach_pipes',       18.2,  11.6, -0.35, 1.0],
    ];
    for (const [pk, px, pz, rot, sc] of propPlacements) {
      const src = geology[pk];
      if (!src) continue;
      const pInst = src.clone(true);
      const py = physics.getSupportHeight(px, pz, 6.0, 12.0);
      const onTable = pk === 'prop_lantern_01' && (Math.hypot(px - 7.2, pz + 13.2) < 0.2 || Math.hypot(px + 16.2, pz - 1.8) < 0.2);
      pInst.position.set(px, onTable ? py + 0.82 : py, pz);
      pInst.rotation.y = rot;
      pInst.scale.setScalar(sc);
      scene.add(pInst);
      if (
        pk === 'prop_barrel' || pk === 'prop_crate' || pk === 'prop_table_02' || pk === 'prop_tool_chest' ||
        pk === 'mach_compressor' || pk === 'mach_generator' || pk === 'mach_stove'
      ) {
        const colRad = pk === 'mach_compressor' ? 1.05 : pk === 'mach_generator' ? 0.78 : 0.68;
        physics.addSolidCylinder({ cx: px, cz: pz, radius: colRad * sc, minY: py - 0.5, maxY: py + 1.6 * sc });
      }
    }

    // Mount CC0 Industrial Caged Sconces beside key frontier doorways!
    if (geology.mach_sconce) {
      const sconcePlacements = [
        [ 10.2, -16.8, -0.45, 2.75], // Sheriff's Marshal Citadel porch
        [-12.8, -14.8,  0.68, 2.65], // Silver Exchange porch
        [-17.2,   4.8,  1.38, 2.65], // Mercury Saloon porch
      ];
      for (const [sx, sz, sRot, sYOff] of sconcePlacements) {
        const sInst = geology.mach_sconce.clone(true);
        sInst.position.set(sx, getTerrainHeight(sx, sz) + sYOff, sz);
        sInst.rotation.y = sRot;
        scene.add(sInst);
      }
    }

    // 19th-Century Library-of-Congress-inspired weathered woodblock Western Broadside Posters pinned around town!
    const broadsideBoards = [
      { x:   8.4, z: -13.6, rotY: -0.42, v: 0 }, // WANTED: IRON SPUR near Sheriff's Citadel
      { x: -11.8, z: -12.6, rotY:  0.68, v: 1 }, // MERIDIAN RAIL SUSPENDED near Silver Exchange
      { x:  14.2, z:   9.2, rotY: -0.55, v: 2 }, // 400 PSI STEAM CAUTION near Gideon's Foundry
      { x: -14.8, z:   3.2, rotY:  1.12, v: 3 }, // ASSAY MERCURY BOUNTY near Mercury Saloon
    ];
    for (const b of broadsideBoards) {
      const by = getTerrainHeight(b.x, b.z);
      const postGrp = new THREE.Group();
      postGrp.position.set(b.x, by, b.z);
      postGrp.rotation.y = b.rotY;
      // Weathered timber notice post + angled woodblock broadside placard
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.25, 0.16), mats.darkTimber);
      post.position.y = 1.12; post.castShadow = true; postGrp.add(post);
      const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.06, 0.06), mats.agedTimber);
      backBoard.position.set(0, 1.56, 0.09); backBoard.castShadow = true; postGrp.add(backBoard);
      const posterTex = createWesternBroadsideTexture(b.v);
      const posterMat = new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.92, metalness: 0.0 });
      const posterMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.94), posterMat);
      posterMesh.position.set(0, 1.56, 0.125);
      posterMesh.rotation.z = (b.v % 2 === 0 ? 0.035 : -0.028);
      postGrp.add(posterMesh);
      scene.add(postGrp);
      physics.addSolidCylinder({ cx: b.x, cz: b.z, radius: 0.35, minY: by, maxY: by + 2.3 });
    }

    // BREAK ENVIRONMENT STERILITY: Grounded Gravel Foundation Skirts, Horse Water Trough, Stacked Firewood & Timber Planks!
    const livedInGrp = new THREE.Group();
    // 1. Gravel/Pebble Foundation Aprons blending buildings organically into desert sand
    const gravelPads = [
      [-19, -20, 16.5, 14.0, Math.PI * 0.22], // Silver Exchange
      [ 16, -22, 15.0, 14.5, -0.45],          // Sheriff's Station
      [-24,   6, 18.5, 15.5, Math.PI * 0.44], // Mercury Saloon
      [ 24,  15, 22.5, 18.5, -0.35],          // Gideon's Foundry
    ];
    for (const [gx, gz, gw, gd, gRot] of gravelPads) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.07, gd), mats.frontierGravel);
      pad.position.set(gx, getTerrainHeight(gx, gz) + 0.02, gz);
      pad.rotation.y = gRot;
      pad.receiveShadow = true;
      livedInGrp.add(pad);
    }

    // 2. Timber Horse Water Trough (filled with reflective water!) beside Sheriff's Hitching Post
    const tx = 8.4, tz = -15.6, ty = getTerrainHeight(tx, tz);
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 0.82), mats.agedTimber);
    trough.position.set(tx, ty + 0.34, tz); trough.rotation.y = -0.45; trough.castShadow = true; trough.receiveShadow = true;
    livedInGrp.add(trough);
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 0.06, 0.62),
      new THREE.MeshPhysicalMaterial({ color: 0x385a68, roughness: 0.08, metalness: 0.15, envMapIntensity: 1.4 })
    );
    water.position.set(tx, ty + 0.64, tz); water.rotation.y = -0.45;
    livedInGrp.add(water);
    physics.addSolidBox({ cx: tx, cz: tz, halfW: 1.1, halfD: 0.48, rotY: -0.45, minY: ty, maxY: ty + 1.0 });

    // 3. Stacked Firewood Logs & Scattered Weathered Timber Plank Offcuts near Plaza & Porches
    const logSites = [[11.8, -19.6], [-14.2, -13.2], [-18.2, 8.8]];
    for (const [lx, lz] of logSites) {
      const ly = getTerrainHeight(lx, lz);
      for (let k = 0; k < 5; k++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.35, 7), mats.darkTimber);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = 0.35;
        log.position.set(lx, ly + 0.11 + Math.floor(k / 3) * 0.19, lz + (k % 3) * 0.22 - 0.22);
        log.castShadow = true;
        livedInGrp.add(log);
      }
    }
    const plankSites = [[-8.2, 8.5, 0.4], [9.5, 6.2, -0.7], [-6.8, -11.5, 1.1], [6.4, -12.8, -0.3]];
    for (const [px, pz, rot] of plankSites) {
      const py = getTerrainHeight(px, pz);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.05, 0.28), mats.agedTimber);
      pl.position.set(px, py + 0.03, pz); pl.rotation.y = rot; pl.receiveShadow = true;
      livedInGrp.add(pl);
    }
    // 4. DYSTOPIAN COLLAPSED CIVILISATION RUINS: Half-Buried Tilted Transmission Pylon & Broken Monorail Viaduct Piers!
    {
      // Half-buried canted steel transmission pylon rising out of the dunes NE of Sheriff's Station
      const px = 34, pz = -32, py = getTerrainHeight(px, pz);
      const pylon = new THREE.Group();
      pylon.position.set(px, py - 0.8, pz);
      pylon.rotation.set(0.18, -0.42, -0.34);
      for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 18.5, 6), mats.rustedIron);
        leg.position.set(lx * 0.7, 9.2, lz * 0.7);
        leg.rotation.z = lx * 0.04; leg.rotation.x = -lz * 0.04;
        leg.castShadow = true; pylon.add(leg);
      }
      for (const cy of [4.5, 9.5, 14.5]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(cy > 12 ? 6.8 : 4.2, 0.24, 0.24), mats.darkGunmetal);
        arm.position.y = cy; pylon.add(arm);
      }
      const pBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mats.glowAmber);
      pBeacon.position.y = 18.6; pylon.add(pBeacon);
      livedInGrp.add(pylon);
      physics.addSolidCylinder({ cx: px, cz: pz, radius: 1.8, minY: py - 1, maxY: py + 18 });

      // 3 Broken Cracked-Concrete & Heavy-Rusted-Steel Monorail Viaduct Piers marching into the western dunes!
      const piers = [[-40, -28, 11.5], [-55, -16, 9.2], [-70, -4, 7.4]];
      for (const [vx, vz, vh] of piers) {
        const vy = getTerrainHeight(vx, vz);
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.8, vh, 2.4), mats.crackedConcrete);
        col.position.set(vx, vy + vh * 0.5 - 0.5, vz); col.rotation.y = 0.65; col.castShadow = true;
        livedInGrp.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 2.8), mats.heavyRustIron);
        cap.position.set(vx, vy + vh - 0.5, vz); cap.rotation.y = 0.65; cap.rotation.z = 0.08; cap.castShadow = true;
        livedInGrp.add(cap);
        physics.addSolidBox({ cx: vx, cz: vz, halfW: 1.2, halfD: 1.5, rotY: 0.65, minY: vy, maxY: vy + vh });
      }
      // 5. OVERHEAD INDUSTRIAL SKY-BRIDGE & SAGGING POWER CABLES (Oppressive Vertical Dystopian Skyline!)
      const cableSpans = [
        [new THREE.Vector3(-15.5, 11.2, -17.5), new THREE.Vector3(0.0, 14.5, -3.5)],  // Silver Exchange 2F -> Clock Tower
        [new THREE.Vector3(0.0, 14.5, -3.5),    new THREE.Vector3(13.0, 11.8, -19.5)], // Clock Tower -> Sheriff's 3F Citadel
        [new THREE.Vector3(-15.5, 9.8, -17.5),  new THREE.Vector3(13.0, 10.4, -19.5)], // Direct across-street high cable
        [new THREE.Vector3(-19.5, 8.8, 4.5),    new THREE.Vector3(-15.5, 9.6, -17.5)], // Saloon -> Silver Exchange
        [new THREE.Vector3(13.0, 11.5, -19.5),  new THREE.Vector3(31.5, 13.5, -29.5)], // Sheriff's Citadel -> Tilted Pylon!
      ];
      for (const [pA, pB] of cableSpans) {
        const mid = pA.clone().lerp(pB, 0.5);
        mid.y -= 1.85; // Natural heavy catenary cable sag
        const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
        const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.045, 5, false), mats.darkGunmetal);
        livedInGrp.add(wire);
      }

      // Elevated Heavy-Rusted-Iron Industrial Sky-Bridge spanning the street north of Sun-Dial Plaza (z = -24, y = 7.6m)!
      const skyBridge = new THREE.Group();
      skyBridge.position.set(-1.5, 7.8, -22.0);
      skyBridge.rotation.y = -0.06;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.36, 2.2), mats.heavyRustIron);
      deck.castShadow = true; deck.receiveShadow = true; skyBridge.add(deck);
      for (const sz of [-1.05, 1.05]) {
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.14, 0.12), mats.darkGunmetal);
        topRail.position.set(0, 1.15, sz); skyBridge.add(topRail);
        const midRail = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.08, 0.08), mats.oxidisedSteel);
        midRail.position.set(0, 0.60, sz); skyBridge.add(midRail);
        for (let bx = -10; bx <= 10; bx += 4) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), mats.darkGunmetal);
          st.position.set(bx, 0.62, sz); skyBridge.add(st);
        }
      }
      // Twin warm hanging work-lanterns suspended under the sky-bridge casting oppressive dark-street highlights!
      for (const lx of [-5.5, 5.5]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.36, 8), mats.glowAmber);
        lamp.position.set(lx, -0.45, 0); skyBridge.add(lamp);
      }
      livedInGrp.add(skyBridge);
    }
    batchStaticGroup(livedInGrp);
    scene.add(livedInGrp);
  }

  // =========================================================================
  // 8. MIRAGE RELAY OUTPOST (+115, -105)
  // =========================================================================
  {
    const ox = 115, oz = -105, oy = getTerrainHeight(ox, oz);
    const outpost = new THREE.Group();
    outpost.position.set(ox, oy, oz);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(16.0, 17.5, 0.5, 32), mats.weatheredMetal);
    pad.position.y = 0.25; pad.receiveShadow = true; outpost.add(pad);
    physics.addWalkableDeck({ cx: ox, cz: oz, halfW: 15.0, halfD: 15.0, topY: oy + 0.5, baseY: oy, solidSides: false });

    // Silver Meridian Framed Industrial Relay Towers (replacing raw chrome box slabs!)
    for (const [oxp, ozp, oh, ory] of [[-2.4, 0, 17.5, 0.25], [2.8, -1.6, 13.8, -0.22]]) {
      const twr = new THREE.Group();
      twr.position.set(oxp, 0, ozp); twr.rotation.y = ory;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 1.8), mats.rustedIron);
      plinth.position.y = 1.1; plinth.castShadow = true; twr.add(plinth);
      const core = new THREE.Mesh(new THREE.BoxGeometry(3.4, oh, 1.3), mats.oxidisedSteel);
      core.position.y = oh * 0.5 + 1.2; core.castShadow = true; twr.add(core);
      for (const sx of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.38, oh + 0.6, 1.6), mats.darkGunmetal);
        rib.position.set(sx * 1.75, oh * 0.5 + 1.2, 0); twr.add(rib);
      }
      for (let by = 4.5; by < oh; by += 4.2) {
        const collar = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.28, 1.7), mats.oxidisedBrass);
        collar.position.y = by; twr.add(collar);
      }
      outpost.add(twr);
    }
    const obCore = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.12, 12, 36), mats.glowCyan);
    obCore.position.y = 7.8; outpost.add(obCore);
    animatables.push((dt, t) => {
      obCore.rotation.x = t * 0.55;
      obCore.rotation.y = -t * 0.35;
    });
    physics.addSolidCylinder({ cx: ox, cz: oz, radius: 3.6, minY: oy, maxY: oy + 20 });

    // 3 Industrial Parabolic Receiver Dishes with Brass Feed Horns & Rim Collars
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const dx = Math.sin(a) * 12.2;
      const dz = Math.cos(a) * 12.2;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 3.8, 8), mats.darkGunmetal);
      ped.position.set(dx, 2.2, dz); ped.castShadow = true; outpost.add(ped);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(2.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), mats.satinSteel);
      dish.position.set(dx, 4.6, dz); dish.rotation.x = 0.65; dish.rotation.y = a; dish.castShadow = true; outpost.add(dish);
      const dishRim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.08, 8, 24), mats.oxidisedBrass);
      dishRim.position.set(dx, 5.2, dz); dishRim.rotation.x = Math.PI / 2 + 0.65; dishRim.rotation.y = a; outpost.add(dishRim);
      physics.addSolidCylinder({ cx: ox + dx, cz: oz + dz, radius: 1.2, minY: oy, maxY: oy + 6 });
    }
    batchStaticGroup(outpost, new Set([obCore]));
    if (perf) perf.registerShadowGroup(outpost, 20.0);
    scene.add(outpost);
  }

  // =========================================================================
  // 9. VARIED PHOTOGRAMMETRY BOULDER FIELDS, DESERT SUCCULENTS & SAGUARO CACTI (GPU-INSTANCED!)
  // =========================================================================
  const dummy = new THREE.Object3D();
  const addInstancedGltfGroup = (sourceGroup, matrices, castShadow = false) => {
    if (!sourceGroup || matrices.length === 0) return;
    sourceGroup.updateMatrixWorld(true);
    const finalM = new THREE.Matrix4();
    sourceGroup.traverse((c) => {
      if (!c.isMesh) return;
      const im = new THREE.InstancedMesh(c.geometry, c.material, matrices.length);
      im.castShadow = castShadow;
      im.receiveShadow = true;
      for (let i = 0; i < matrices.length; i++) {
        finalM.multiplyMatrices(matrices[i], c.matrixWorld);
        im.setMatrixAt(i, finalM);
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      scene.add(im);
    });
  };

  const boulderPool = ['strata_boulders', 'boulder_v1', 'boulder_v3', 'boulder_v4', 'boulder_v5', 'boulder_v6']
    .map((k) => geology[k]).filter(Boolean);
  const boulderHalfSpans = boulderPool.map((src) => {
    src.updateMatrixWorld(true);
    const sz = new THREE.Vector3();
    new THREE.Box3().setFromObject(src).getSize(sz);
    return Math.max(1.2, Math.max(sz.x, sz.z) * 0.46);
  });
  if (boulderPool.length > 0) {
    const fieldCount = quality === 'high' ? 48 : 24;
    // Spatial quadrant bucketing (NE/NW/SE/SW) so InstancedMesh frustum-culls out-of-view boulders cleanly!
    const quadBuckets = Array.from({ length: 4 }, () => boulderPool.map(() => []));
    const succulentMatrices = [];
    let bPlaced = 0;
    for (let i = 0; i < 240 && bPlaced < fieldCount; i++) {
      const a = rng() * Math.PI * 2;
      const rad = 52 + rng() * 135;
      const rx = Math.cos(a) * rad;
      const rz = Math.sin(a) * rad;
      if (getTrailFactor(rx, rz) > 0.22) continue;
      if (Math.hypot(rx - 115, rz + 105) < 26) continue;
      if (Math.hypot(rx + 95, rz + 95) < 26) continue;
      if (Math.hypot(rx - 60, rz - 34) < 22 || Math.hypot(rx - 78, rz - 18) < 24 || Math.hypot(rx - 96, rz - 2) < 22 || Math.hypot(rx - 92, rz + 34) < 20 || Math.hypot(rx - 88, rz + 68) < 18) continue;
      const ry = getTerrainHeight(rx, rz);
      const sc = 0.75 + rng() * 1.45;
      const bucketIdx = bPlaced % boulderPool.length;
      const qIdx = (rx >= 0 ? 1 : 0) + (rz >= 0 ? 2 : 0);
      dummy.position.set(rx, ry - 0.3, rz);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * (0.85 + rng() * 0.45), sc);
      dummy.updateMatrix();
      quadBuckets[qIdx][bucketIdx].push(dummy.matrix.clone());

      // Pair real photogrammetry Namaqualand succulents at boulder bases (batched!)
      if (geology.veg_succulent && bPlaced % 3 === 0) {
        dummy.position.set(rx + sc * 1.8, getTerrainHeight(rx + sc * 1.8, rz) - 0.05, rz);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        succulentMatrices.push(dummy.matrix.clone());
      }
      bPlaced++;
      const trueBoulderR = Math.max(1.35, (boulderHalfSpans[bucketIdx] || 1.8) * sc);
      physics.addSolidCylinder({ cx: rx, cz: rz, radius: trueBoulderR, minY: ry - 1.5, maxY: ry + Math.max(2.2, sc * 3.5) });
    }
    for (let q = 0; q < 4; q++) {
      boulderPool.forEach((src, idx) => {
        if (quadBuckets[q][idx].length > 0) addInstancedGltfGroup(src, quadBuckets[q][idx], false);
      });
    }
    if (geology.veg_succulent) addInstancedGltfGroup(geology.veg_succulent, succulentMatrices, false);
  }

  // Sculpted Branching Saguaro Cacti (organic fluted trunk + dome + curved arms, zero bare cylinder sticks!)
  const cactusParts = [];
  const trunkPts = [
    new THREE.Vector2(0.01, -1.8),
    new THREE.Vector2(0.28, -1.75),
    new THREE.Vector2(0.24, -0.5),
    new THREE.Vector2(0.25, 0.9),
    new THREE.Vector2(0.20, 1.72),
    new THREE.Vector2(0.01, 1.92),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 9);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i);
    const rib = 1.0 + Math.cos(Math.atan2(z, x) * 6.0) * 0.08;
    tPos.setX(i, x * rib);
    tPos.setZ(i, z * rib);
  }
  trunkGeo.computeVertexNormals();
  cactusParts.push(trunkGeo);
  const armSpecs = [
    [[0.20, 0.05, 0], [0.58, 0.14, 0], [0.68, 0.62, 0.04], [0.68, 1.25, 0.04]],
    [[-0.18, 0.42, 0], [-0.52, 0.50, -0.04], [-0.62, 0.95, -0.04], [-0.60, 1.48, -0.04]],
  ];
  for (const pts of armSpecs) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([ax, ay, az]) => new THREE.Vector3(ax, ay, az)));
    cactusParts.push(new THREE.TubeGeometry(curve, 10, 0.15, 7, false));
    const cap = new THREE.SphereGeometry(0.15, 7, 5);
    const end = pts[pts.length - 1];
    cap.translate(end[0], end[1], end[2]);
    cactusParts.push(cap);
  }
  const saguaroGeo = mergeGeometries(cactusParts, false);
  const cactusCount = quality === 'high' ? 80 : 40;
  const cactusTrunk = new THREE.InstancedMesh(saguaroGeo, mats.dryVegetation, cactusCount);
  cactusTrunk.castShadow = false; // Beyond plaza shadow frustum: avoids wasted shadow draws!
  cactusTrunk.receiveShadow = true;
  let cPlaced = 0;
  for (let i = 0; i < 300 && cPlaced < cactusCount; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 48 + rng() * 135;
    const cx = Math.cos(a) * rad;
    const cz = Math.sin(a) * rad;
    if (getTrailFactor(cx, cz) > 0.2) continue;
    const cy = getTerrainHeight(cx, cz);
    const sc = 0.75 + rng() * 0.7;
    dummy.position.set(cx, cy + 1.75 * sc, cz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    cactusTrunk.setMatrixAt(cPlaced++, dummy.matrix);
  }
  cactusTrunk.count = cPlaced;
  cactusTrunk.computeBoundingSphere();
  scene.add(cactusTrunk);

  // =========================================================================
  // 10. COLLECTIBLES (CHRONOMETER GEAR + 4 MERIDIAN SHARDS) & QUEST BEACON
  // =========================================================================
  const collectibleSpecs = [
    { id: 'chronometer_gear', name: 'Meridian Chronometer Gear', desc: 'A precision-machined chrome gear pulsing with cyan resonance.', x: 72.5, z: 35.0, isQuestItem: true },
    { id: 'shard_town', name: 'Meridian Shard (Clock Tower)', desc: 'A singing sliver of living mercury found near Sun-Dial Plaza.', x: -4.5, z: -6.5, isQuestItem: false },
    { id: 'shard_dunes', name: 'Meridian Shard (Sulphur Dunes)', desc: 'Crystallised chrome energy recovered near the desert windmill.', x: 48.0, z: 22.0, isQuestItem: false },
    { id: 'shard_canyon', name: 'Meridian Shard (Redchrome)', desc: 'Recovered atop the Redchrome Watch-Bridge.', x: -95.0, z: -100.5, yOffset: 2.0, isQuestItem: false },
    { id: 'shard_outpost', name: 'Meridian Shard (Mirage Relay)', desc: 'Resonant shard harvested from the Mirage Relay crater.', x: 121.0, z: -99.0, isQuestItem: false },
  ];

  for (const spec of collectibleSpecs) {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(spec.x, spec.z) + (spec.yOffset || 0);
    grp.position.set(spec.x, baseY + 1.15, spec.z);
    const core = new THREE.Mesh(
      spec.isQuestItem ? new THREE.TorusGeometry(0.45, 0.14, 10, 18) : new THREE.OctahedronGeometry(0.38, 0),
      mats.glowCyan
    );
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.04, 8, 24), mats.mirrorChrome);
    grp.add(core, halo);
    scene.add(grp);
    animatables.push((dt, t) => {
      if (!grp.visible) return;
      grp.position.y = baseY + 1.15 + Math.sin(t * 2.4 + spec.x) * 0.22;
      core.rotation.y = t * 1.6;
      halo.rotation.x = t * 1.1;
    });
    collectibles.push({ ...spec, mesh: grp, collected: false });
  }

  // Diegetic Rotating Meridian Astrolabe Waypoint (replaces clunky sky laser!)
  const beacon = new THREE.Group();
  const wpRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 24), mats.oxidisedBrass);
  const wpRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 8, 20), mats.glowCyan);
  const wpDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.glowAmber);
  beacon.add(wpRingOuter, wpRingInner, wpDiamond);
  animatables.push((dt, t) => {
    if (!beacon.visible) return;
    wpRingOuter.rotation.y = t * 1.3;
    wpRingOuter.rotation.x = Math.sin(t * 0.9) * 0.35;
    wpRingInner.rotation.x = t * 1.9;
    wpRingInner.rotation.z = t * 1.1;
    wpDiamond.rotation.y = -t * 2.2;
    wpDiamond.position.y = Math.sin(t * 3.0) * 0.18;
  });
  scene.add(beacon);

  // =========================================================================
  // 10B. INSPECTABLE SILVER MERIDIAN ANOMALIES (Environmental Investigation Loop)
  // =========================================================================
  const anomalySpecs = [
    {
      id: 'anomaly_relay',
      name: 'Seized Clockwork Relay',
      clue: 'CLUE 1/3 — All brass gears fused at 12:00 high noon; magnetic needles point 42° NE toward Mirage Relay.',
      x: -2.6, z: -6.2,
    },
    {
      id: 'anomaly_crater',
      name: 'Vitrified Meridian Crater',
      clue: 'CLUE 2/3 — Desert sand fused into mirror-smooth fulgurite glass by a subterranean metallic discharge.',
      x: 13.5, z: 21.5,
    },
    {
      id: 'anomaly_spike',
      name: 'Levitating Surveyor Rail Spike',
      clue: 'CLUE 3/3 — An ancient iron surveyor spike hovering above Redchrome strata—evidence of an underground rail grid.',
      x: -4.0, z: -43.5,
    },
  ];
  const anomalies = [];
  for (const aSpec of anomalySpecs) {
    const aGrp = new THREE.Group();
    const ay = physics.getSupportHeight(aSpec.x, aSpec.z, 6.0, 12.0);
    aGrp.position.set(aSpec.x, ay, aSpec.z);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.35, 8), mats.darkGunmetal);
    plinth.position.y = 0.175; plinth.castShadow = true; aGrp.add(plinth);
    const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.mirrorChrome);
    spike.scale.set(0.65, 2.2, 0.65); spike.position.y = 1.05; aGrp.add(spike);
    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 8, 28), mats.glowCyan);
    pulseRing.rotation.x = Math.PI / 2; pulseRing.position.y = 0.42; aGrp.add(pulseRing);
    scene.add(aGrp);

    animatables.push((dt, t) => {
      spike.rotation.y = t * 1.4;
      spike.position.y = 1.05 + Math.sin(t * 2.8 + aSpec.x) * 0.14;
      const s = 0.9 + Math.sin(t * 3.2) * 0.15;
      pulseRing.scale.set(s, s, 1);
    });
    anomalies.push({ ...aSpec, mesh: aGrp, inspected: false });
  }

  // Build the 4 Seamless Enterable Interiors (Saloon, General Store, Sheriff Office, Foundry Workshop)
  // + 4 Reconstructed Frontier Outbuildings (Equipment Shed, Assay Storage, Workshop Annex, Transport Depot)
  const { doors, interactiveProps } = buildInteriorsAndOutbuildings(scene, physics, mats, geology, animatables);

  return {
    physics,
    desertGroup,
    terrainMesh,
    animatables,
    collectibles,
    anomalies,
    shootables,
    doors,
    interactiveProps,
    landmarks,
    beacon,
    obeliskPos: new THREE.Vector3(115, getTerrainHeight(115, -105) + 0.5, -105),
  };
}

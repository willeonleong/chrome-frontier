import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { loadDesertHDRI, loadOvercastDesertHDRI, createMaterials } from '../systems/materials.js';
import { createWorldLife } from '../systems/worldLife.js';
import { createFrontierVfx } from '../systems/frontierVfx.js';
import { AtmosphereSystem } from '../systems/atmosphere.js';
import { InputManager } from '../systems/input.js';
import { PerformanceManager } from '../systems/performance.js';
import { EventRumble, sampleIntroCamera } from '../motion/nspMotion.js';
import { getTerrainHeight, getRegionName } from '../world/terrain.js';
import { buildWorld, loadGeologyAssets } from '../world/buildWorld.js';
import { createPorchBay, createMullionedWindow, createWesternParapet } from '../world/modularArchitectureKit.js';
import { createPlayerCharacter, createChromeHorse, createChromeNPC } from '../characters/buildCharacters.js';
import { createMechanicalHound } from '../characters/buildMechanicalHound.js';
import { QUESTS, NPC_SPECS } from '../data/npcsAndQuests.js';
import { FrontierAudio } from '../audio/soundscape.js';

const SAVE_KEY = 'chrome_frontier_save_v1';
const BENCHMARK_MODE = new URLSearchParams(window.location.search).get('benchmark');
const IS_BENCHMARK = BENCHMARK_MODE === '1' || BENCHMARK_MODE === 'worldlife' || BENCHMARK_MODE === 'curated' || BENCHMARK_MODE === 'approval';

// --- DOM References ---
const container = document.getElementById('game-container');
const loadingScreen = document.getElementById('loading-screen');
const loadingFill = document.getElementById('loading-fill');
const titleScreen = document.getElementById('title-screen');
const hud = document.getElementById('hud');
const btnStart = document.getElementById('btn-start');
const btnContinue = document.getElementById('btn-continue');
const btnTitleControls = document.getElementById('btn-title-controls');
const btnTitleSettings = document.getElementById('btn-title-settings');

const elRegion = document.getElementById('region-name');
const elQuestStage = document.getElementById('quest-stage');
const elQuestTitle = document.getElementById('quest-title');
const elQuestObj = document.getElementById('quest-objective');
const elObjDist = document.getElementById('objective-dist');
const elMountStatus = document.getElementById('mount-status');
const elRelicCounter = document.getElementById('relic-counter');
const elHudCoords = document.getElementById('hud-coords');
const elHudAtmos = document.getElementById('hud-atmos');
const elCinemaBars = document.getElementById('cinema-bars');
const elInteract = document.getElementById('interact-prompt');
const elInteractKey = document.getElementById('interact-key');
const elInteractLabel = document.getElementById('interact-label');
const elMiniHints = document.getElementById('mini-hints');
const elToast = document.getElementById('toast');
const elTutorial = document.getElementById('tutorial-banner');

const dlgOverlay = document.getElementById('dialogue-overlay');
const dlgSpeaker = document.getElementById('dlg-speaker');
const dlgRole = document.getElementById('dlg-role');
const dlgText = document.getElementById('dlg-text');
const dlgChoices = document.getElementById('dlg-choices');
const dlgHint = document.getElementById('dlg-continue-hint');

const invModal = document.getElementById('inventory-modal');
const invList = document.getElementById('inventory-list');
const pauseModal = document.getElementById('pause-modal');
const pauseMainView = document.getElementById('pause-main-view');
const pauseSettingsView = document.getElementById('pause-settings-view');
const pauseControlsView = document.getElementById('pause-controls-view');
const endingModal = document.getElementById('ending-modal');

const state = {
  mode: IS_BENCHMARK ? 'benchmark' : 'title',
  questStep: 0,
  horseUnlocked: false,
  isRiding: false,
  collectedIds: [],
  inventory: [
    { id: 'compass', name: 'Silver-Faced Compass', desc: 'A tarnished frontier compass whose needle trembles toward Mirage Relay.' },
  ],
  relicCount: 0,
  quality: 'high',
  camDistance: 6.2,
  audioEnabled: true,
};

const audio = new FrontierAudio();

// --- WebGL2 Renderer + ACESFilmic Tone Mapping + Post-Processing Composer ---
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.90;
renderer.info.autoReset = false;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5288c4);
scene.fog = new THREE.FogExp2(0xd8b888, 0.0024);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 560);

// Aligned to goegap_2k.hdr high-noon sun azimuth/elevation for coherent shadows & reflections
const sunPos = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 58);
const theta = THREE.MathUtils.degToRad(132);
sunPos.setFromSphericalCoords(1, phi, theta);

// Post-Processing: RenderPass -> Real-Time GTAO Contact AO -> High-Threshold Glint Bloom -> OutputPass
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Half-resolution GTAOPass (75% less AO pixel fill-rate while preserving crisp contact grounding!)
const gtaoPass = new GTAOPass(scene, camera, Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5));
gtaoPass.output = GTAOPass.OUTPUT.Default;
gtaoPass.blendIntensity = 0.76;
gtaoPass.updateGtaoMaterial({ radius: 0.60, distanceExponent: 1.8, thickness: 1.3, samples: 8 });
composer.addPass(gtaoPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.06, // ultra-subtle glint only — zero harsh chrome washout!
  0.28,
  1.85
);
composer.addPass(bloomPass);

// Silky Jitter-Free Cinematic Frontier Color Grading (warm highlights / cool shadows + soft vignette, ZERO noisy grain flicker!)
const FrontierGradeShader = {
  uniforms: {
    tDiffuse:   { value: null },
    uTime:      { value: 0 },
    uPoseFlash: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uPoseFlash;
    varying vec2 vUv;
    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // Subtle warm-highlight / cool-shadow cinema split-toning
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.95, 0.98, 1.03);
      vec3 highTint   = vec3(1.03, 1.00, 0.95);
      col *= mix(shadowTint, highTint, smoothstep(0.18, 0.78, luma));

      // Gentle filmic contrast curve
      col = mix(col, col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0)), 0.11);

      // Soft comfortable framing vignette
      float vig = smoothstep(0.96, 0.38, dist);
      col *= mix(0.84, 1.0, vig);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
const frontierGradePass = new ShaderPass(FrontierGradeShader);
composer.addPass(frontierGradePass);
composer.addPass(new OutputPass());

// Blazing Desert Directional Sun + Wide 88m x 88m Crisp PCFSoft Shadow Frustum covering Town + Canyon Gate!
const sunLight = new THREE.DirectionalLight(0xfff4d8, 3.2);
sunLight.position.copy(sunPos).multiplyScalar(95);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 240;
const dCam = 44;
sunLight.shadow.camera.left = -dCam;
sunLight.shadow.camera.right = dCam;
sunLight.shadow.camera.top = dCam;
sunLight.shadow.camera.bottom = -dCam;
sunLight.shadow.bias = -0.00025;
sunLight.shadow.normalBias = 0.028;
sunLight.shadow.radius = 2.0;
scene.add(sunLight);
scene.add(sunLight.target);

const hemiLight = new THREE.HemisphereLight(0x9ecdf5, 0xcf8e48, 0.65);
scene.add(hemiLight);

// 7-Condition Gothic Industrial Western Time-of-Day & Weather Director (defaults to GOLDEN HOUR; [M] cycles!)
const atmosphere = new AtmosphereSystem(scene, renderer, sunLight, hemiLight, sunPos);
const initialMood = new URLSearchParams(window.location.search).get('mood') || 'golden';
atmosphere.applyMood(initialMood);

let standoffMode = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) {
    const m = atmosphere.cycleMood();
    if (elHudAtmos) elHudAtmos.textContent = m.name;
    showToast(m.name);
    audio.playChime(493.88, 0.25);
  } else if (state.mode === 'playing' && e.code === 'KeyX' && !e.repeat) {
    standoffMode = !standoffMode;
    showToast(standoffMode ? 'STANDOFF // 2.35:1' : 'EXPLORE // WIDE');
  }
});

// --- Async Initialization: CC0 Desert HDRI + PBR Materials + GLB Hero Assets + World Life ---
let world, worldLife, frontierVfx, player, horse, npcs = [], hounds = [];
let smokeTimer = 0;
let currentInteractTarget = null;
let toastTimer = null;
let smoothSpeed = 0;
let prevActorYaw = Math.PI;
let wasGroundedMain = true;
let introTimer = -1;
let poseCamTimer = 0;
let poseFlash = 0;
let shotCooldown = 0;
const smoothLook = new THREE.Vector3(0, 2, 0);
let smoothLookReady = false;
const INTRO_DURATION = 2.6;
const camRumble = new EventRumble({ freq: 2.6, damping: 0.36 });
const input = new InputManager(renderer.domElement);
const perf = new PerformanceManager(renderer);

// Frontier Dodge, Crouch, Fall-Stumble & Whistle-for-Horse state
let dodgeTimer = 0;
let dodgeCooldown = 0;
const dodgeDir = new THREE.Vector3();
let isCrouching = false;
let fallPeakY = 0;
let horseCalled = false;

function showToast(msg) {
  elToast.textContent = msg;
  elToast.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { elToast.style.display = 'none'; }, 3400);
}

function updateQuestHUD() {
  if (!world) return;
  const q = QUESTS[Math.min(state.questStep, QUESTS.length - 1)];
  elQuestStage.textContent = q.stage;
  elQuestTitle.textContent = q.title;
  elQuestObj.textContent = q.objective;
  elMountStatus.textContent = state.isRiding ? 'MOUNTED' : 'ON FOOT';
  elRelicCounter.textContent = `✦ ${state.relicCount}`;
  // Hide unnatural vertical blue laser beacon — Guiding Wind [G] & clean HUD distance guide the player naturally!
  world.beacon.visible = false;
}

async function initEngine() {
  loadingFill.style.width = '30%';
  const [hdriTex, overcastHdriTex] = await Promise.all([
    loadDesertHDRI(renderer),
    loadOvercastDesertHDRI(renderer),
  ]);
  if (hdriTex || overcastHdriTex) {
    atmosphere.setHDRI(hdriTex, overcastHdriTex);
  }

  loadingFill.style.width = '55%';
  const mats = createMaterials();

  if (BENCHMARK_MODE === 'approval') {
    // === SECTION 6 VISUAL APPROVAL LIBRARY (?benchmark=approval): 11 PBR Families + Modular Kit + Hero Assets ===
    const benchGrp = new THREE.Group();
    scene.add(benchGrp);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(56, 64), mats.matteSand);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    const cArr = new Float32Array(ground.geometry.attributes.position.count * 3).fill(1.0);
    ground.geometry.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
    benchGrp.add(ground);

    // 11-Family Curated PBR Material Swatch Bar (under real desert HDRI & lighting!)
    const families = [
      mats.agedTimber, mats.peelingPaintTimber, mats.rustedIron, mats.oxidisedSteel,
      mats.brushedAluminium, mats.satinChrome, mats.mirrorChrome, mats.saddleLeatherPBR,
      mats.frontierDenimPBR, mats.weatheredRock, mats.frontierGravel,
    ];
    families.forEach((mat, idx) => {
      const x = -5.5 + idx * 1.1;
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.55, 16), mats.darkGunmetal);
      plinth.position.set(x, 0.28, -2.8); plinth.castShadow = true; plinth.receiveShadow = true; benchGrp.add(plinth);
      const sph = new THREE.Mesh(new THREE.SphereGeometry(0.40, 28, 20), mat);
      sph.position.set(x, 0.98, -2.8); sph.castShadow = true; sph.receiveShadow = true; benchGrp.add(sph);
    });

    // Modular Frontier Architecture Kit Bay behind the material swatches
    const modBay = new THREE.Group();
    modBay.position.set(0, 0, -9.5);
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(9.0, 4.2, 0.45), mats.peelingPaintTimber);
    wallBack.position.set(0, 2.1, 0); wallBack.castShadow = true; wallBack.receiveShadow = true; modBay.add(wallBack);
    for (const wx of [-2.4, 2.4]) {
      const win = createMullionedWindow(mats, { width: 1.35, height: 1.75, shutters: true });
      win.position.set(wx, 2.3, 0.25); modBay.add(win);
    }
    const porch = createPorchBay(mats, { width: 9.2, depth: 2.8, height: 3.7, postCount: 4, addLight: true });
    modBay.add(porch);
    const parapet = createWesternParapet(mats, { width: 9.2, height: 1.6, depth: 0.42 });
    parapet.position.set(0, 4.9, 0.15); modBay.add(parapet);
    benchGrp.add(modBay);

    // Curated CC0 Geology + 4 New Frontier Storytelling Props
    const geo = await loadGeologyAssets(mats);
    if (geo.canyon_cliff_strata) { const c = geo.canyon_cliff_strata.clone(true); c.position.set(-14, -0.3, -14); benchGrp.add(c); }
    if (geo.strata_boulders) { const b = geo.strata_boulders.clone(true); b.position.set(11, -0.2, -10); benchGrp.add(b); }
    const propShow = [
      ['prop_table_02', -4.2, 1.4], ['prop_stool_03', -3.0, 1.5],
      ['prop_lantern_01', -4.2, 1.4], ['prop_tool_chest', 4.6, 1.2],
    ];
    for (const [pk, px, pz] of propShow) {
      if (!geo[pk]) continue;
      const p = geo[pk].clone(true);
      p.position.set(px, pk === 'prop_lantern_01' ? 0.82 : 0, pz);
      benchGrp.add(p);
    }

    // Hero Protagonist (Silas), Living Saddled Argentum, and 3 Distinct Clothed NPCs
    player = await createPlayerCharacter(mats);
    player.mesh.position.set(-1.1, 0, 2.4); player.mesh.rotation.y = 0.25; benchGrp.add(player.mesh);
    horse = await createChromeHorse(mats);
    horse.mesh.position.set(2.2, 0, 2.0); horse.mesh.rotation.y = -0.55; benchGrp.add(horse.mesh);
    const npcIdx = [0, 3, 4];
    for (let i = 0; i < npcIdx.length; i++) {
      const spec = NPC_SPECS[npcIdx[i]];
      const nObj = await createChromeNPC(spec, mats);
      nObj.mesh.position.set(-5.8 + i * 5.8, 0, 0.2);
      nObj.mesh.rotation.y = i === 0 ? 0.4 : -0.3;
      benchGrp.add(nObj.mesh);
      npcs.push({ spec, obj: nObj });
    }
    worldLife = createWorldLife(scene, 'high', { benchmarkArea: true });
    loadingFill.style.width = '100%';
    loadingScreen.classList.remove('active');
    return;
  }

  if (BENCHMARK_MODE === 'worldlife' || BENCHMARK_MODE === 'curated') {
    // === CURATED PRODUCTION ASSET & WORLD-LIFE BENCHMARK (?benchmark=curated / ?benchmark=worldlife) ===
    const benchGrp = new THREE.Group();
    scene.add(benchGrp);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(52, 64), mats.matteSand);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    const cArr = new Float32Array(ground.geometry.attributes.position.count * 3).fill(1.0);
    ground.geometry.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
    benchGrp.add(ground);

    // 6 Varied Real Photogrammetry Namaqualand Cliffs & Boulders + Cliff-Side Sandstone Arch!
    const geo = await loadGeologyAssets(mats);
    if (geo.canyon_arch) { const a = geo.canyon_arch.clone(true); a.position.set(-1.5, -0.4, -15.5); a.rotation.y = 0.25; a.scale.set(0.95, 0.9, 0.95); benchGrp.add(a); }
    if (geo.canyon_cliff_strata) { const c = geo.canyon_cliff_strata.clone(true); c.position.set(-16.5, -0.4, -10.5); c.rotation.y = 0.4; benchGrp.add(c); }
    if (geo.canyon_overhang) { const o = geo.canyon_overhang.clone(true); o.position.set(14.5, -0.4, -9.5); o.rotation.y = -0.6; benchGrp.add(o); }
    const bKeys = ['strata_boulders', 'boulder_v1', 'boulder_v3', 'boulder_v4', 'boulder_v5', 'boulder_v6'];
    const bCoords = [[-7.8, 2.2, 0.9], [8.8, 1.8, -1.2], [-10.5, -4.5, 1.8], [10.2, -3.5, 0.4], [-4.8, -8.5, 2.4], [5.5, -8.2, -0.8]];
    bKeys.forEach((k, idx) => {
      if (!geo[k]) return;
      const b = geo[k].clone(true);
      b.position.set(bCoords[idx][0], -0.2, bCoords[idx][1]);
      b.rotation.y = bCoords[idx][2];
      benchGrp.add(b);
    });

    // Real Photogrammetry Desert Vegetation (Namaqualand succulents + scanned dry grass)
    if (geo.veg_succulent) {
      for (const [vx, vz] of [[-5.2, 3.6], [4.2, 3.8], [-2.8, 4.4], [6.4, 0.2]]) {
        const v = geo.veg_succulent.clone(true); v.position.set(vx, 0, vz); v.rotation.y = vx; benchGrp.add(v);
      }
    }
    if (geo.veg_grass) {
      for (const [gx, gz] of [[-6.1, 1.4], [7.2, 2.6], [-3.8, -2.5]]) {
        const g = geo.veg_grass.clone(true); g.position.set(gx, 0, gz); benchGrp.add(g);
      }
    }

    // Wind-responsive desert bunchgrass, world-fixed sunlit dust motes, and soaring canyon hawks!
    worldLife = createWorldLife(scene, 'high', { benchmarkArea: true });

    // Playable Mixamo Skeletal Chrome Gunslinger (with cm-scaled Chrome Stetson + Crimson Mantle), Sculpted Horse, + 3 NPCs
    player = await createPlayerCharacter(mats);
    player.mesh.position.set(-1.2, 0, 2.6);
    player.mesh.rotation.y = 0.35;
    scene.add(player.mesh);

    horse = await createChromeHorse(mats);
    horse.mesh.position.set(2.8, 0, 2.2);
    horse.mesh.rotation.y = -0.55;
    scene.add(horse.mesh);

    // Add scanned frontier barrels, crates & vintage oil lamp!
    if (geo.prop_barrel) { const b = geo.prop_barrel.clone(true); b.position.set(-4.6, 0, 2.8); benchGrp.add(b); }
    if (geo.prop_crate) { const cr = geo.prop_crate.clone(true); cr.position.set(5.4, 0, 2.4); cr.rotation.y = 0.5; benchGrp.add(cr); }
    if (geo.prop_lantern) { const ln = geo.prop_lantern.clone(true); ln.position.set(5.4, 0.96, 2.4); benchGrp.add(ln); }

    const sampleNPCs = [NPC_SPECS[0], NPC_SPECS[3], NPC_SPECS[5]]; // Sheriff, Blacksmith, Drifter
    npcs = sampleNPCs.map((spec, idx) => {
      const nObj = createChromeNPC(spec, mats);
      nObj.mesh.position.set(-5.0 + idx * 1.9, 0, -1.5);
      nObj.mesh.rotation.y = 0.25 - idx * 0.15;
      scene.add(nObj.mesh);
      return { spec, obj: nObj };
    });

    loadingFill.style.width = '100%';
    loadingScreen.classList.remove('active');
    camera.position.set(0.6, 3.0, 10.6);
    camera.lookAt(0.0, 1.9, -2.5);
    return;
  }

  if (IS_BENCHMARK) {
    // === STAGE 2: DEDICATED RENDERING & 8-METAL PBR BENCHMARK SCENE (?benchmark=1) ===
    const benchGrp = new THREE.Group();
    scene.add(benchGrp);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(28, 48), mats.matteSand);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    // White vertex colors for ground circle
    const cArr = new Float32Array(ground.geometry.attributes.position.count * 3).fill(1.0);
    ground.geometry.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
    benchGrp.add(ground);

    const metalSpecs = [
      ['Mirror Chrome', mats.mirrorChrome],
      ['Polished Silver', mats.polishedSilver],
      ['Satin Chrome', mats.satinChrome],
      ['Corrugated Alum', mats.brushedAluminium],
      ['Satin Steel', mats.satinSteel],
      ['Dark Gunmetal', mats.darkGunmetal],
      ['Weathered Metal', mats.weatheredMetal],
      ['Antique Brass', mats.oxidisedBrass],
    ];
    metalSpecs.forEach(([, mat], i) => {
      const sph = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 28), mat);
      sph.position.set(-4.9 + i * 1.4, 0.72, -1.6);
      sph.castShadow = true; sph.receiveShadow = true;
      benchGrp.add(sph);
    });
    const rockSample = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mats.weatheredRock);
    rockSample.position.set(-3.2, 0.75, 1.4); rockSample.castShadow = true; benchGrp.add(rockSample);

    player = await createPlayerCharacter(mats);
    player.mesh.position.set(0.0, 0.0, 1.2);
    scene.add(player.mesh);

    horse = await createChromeHorse(mats);
    horse.mesh.position.set(3.4, 0.0, 1.5);
    horse.mesh.rotation.y = -0.6;
    scene.add(horse.mesh);

    loadingFill.style.width = '100%';
    loadingScreen.classList.remove('active');
    camera.position.set(0.0, 2.5, 7.6);
    camera.lookAt(0.0, 1.1, 0.0);
    return;
  }

  // === FULL PLAYABLE WORLD ===
  world = await buildWorld(scene, mats, state.quality, perf);
  worldLife = createWorldLife(scene, state.quality);
  frontierVfx = createFrontierVfx(scene, sunPos);
  loadingFill.style.width = '80%';

  // Load Mixamo Skeletal Chrome Gunslinger & Sculpted Galloping Chrome Horse
  player = await createPlayerCharacter(mats);
  const startX = 0, startZ = 25;
  player.mesh.position.set(startX, world.physics.getSupportHeight(startX, startZ, 5, 10), startZ);
  player.mesh.rotation.y = Math.PI;
  scene.add(player.mesh);

  horse = await createChromeHorse(mats);
  const hx0 = 34.0, hz0 = -14.0;
  horse.mesh.position.set(hx0, world.physics.getSupportHeight(hx0, hz0, 5, 10), hz0);
  horse.mesh.rotation.y = -Math.PI * 0.68;
  scene.add(horse.mesh);

  // Build 8 Distinct Biomechanical NPCs grounded accurately on terrain OR elevated decks/terraces!
  npcs = NPC_SPECS.map((spec) => {
    const npcObj = createChromeNPC(spec, mats);
    const ny = world.physics.getSupportHeight(spec.x, spec.z, 12.0, 20.0);
    npcObj.mesh.position.set(spec.x, ny, spec.z);
    npcObj.mesh.rotation.y = spec.rotY;
    scene.add(npcObj.mesh);
    return { spec, obj: npcObj };
  });

  // Real-Time Local CubeCamera Reflection Probe in Sun-Dial Plaza
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    type: THREE.HalfFloatType,
  });
  const cubeCam = new THREE.CubeCamera(0.5, 450, cubeRT);
  cubeCam.position.set(0, 3.8, 2);
  player.mesh.visible = false;
  cubeCam.update(renderer, scene);
  player.mesh.visible = true;
  mats.mirrorChrome.envMap = cubeRT.texture;
  mats.mirrorChrome.needsUpdate = true;

  // Spawn 2 Articulated Mechanical Frontier Hounds ("IRONHOUND" patrol & player-investigation FSM!)
  const hound1 = createMechanicalHound(mats, { x: 5.2, z: -8.2, patrolRadius: 5.5 });
  hound1.mesh.position.y = world.physics.getSupportHeight(5.2, -8.2, 4, 8);
  scene.add(hound1.mesh);
  const hound2 = createMechanicalHound(mats, { x: 18.5, z: 7.5, patrolRadius: 6.0 });
  hound2.mesh.position.y = world.physics.getSupportHeight(18.5, 7.5, 4, 8);
  scene.add(hound2.mesh);
  hounds.push(hound1, hound2);

  // Re-apply initial lighting mood now that all town practical lamps & interiors exist
  atmosphere.applyMood(initialMood);

  loadingFill.style.width = '100%';
  setTimeout(() => {
    loadingScreen.classList.remove('active');
    titleScreen.classList.add('active');
  }, 240);
}

initEngine();

// --- Save / Load ---
function saveProgress(silent = false) {
  if (!player || !horse) return;
  const activePos = state.isRiding ? horse.mesh.position : player.mesh.position;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      questStep: state.questStep,
      horseUnlocked: state.horseUnlocked,
      collectedIds: state.collectedIds,
      inspectedAnomalies: world?.anomalies ? world.anomalies.filter((a) => a.inspected).map((a) => a.id) : [],
      inventory: state.inventory,
      relicCount: state.relicCount,
      playerPos: { x: activePos.x, z: activePos.z },
      horsePos: { x: horse.mesh.position.x, z: horse.mesh.position.z },
    }));
    if (!silent) showToast('SAVED');
  } catch { /* ignore */ }
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw || !world) return false;
    const data = JSON.parse(raw);
    state.questStep = data.questStep ?? 0;
    state.horseUnlocked = !!data.horseUnlocked;
    state.collectedIds = data.collectedIds || [];
    state.inventory = data.inventory || state.inventory;
    state.relicCount = data.relicCount || 0;
    if (data.playerPos) player.mesh.position.set(data.playerPos.x, world.physics.getSupportHeight(data.playerPos.x, data.playerPos.z, 12, 20), data.playerPos.z);
    if (data.horsePos) horse.mesh.position.set(data.horsePos.x, world.physics.getSupportHeight(data.horsePos.x, data.horsePos.z, 12, 20), data.horsePos.z);
    for (const c of world.collectibles) {
      if (state.collectedIds.includes(c.id)) { c.collected = true; c.mesh.visible = false; }
    }
    if (world.anomalies && Array.isArray(data.inspectedAnomalies)) {
      for (const a of world.anomalies) {
        if (data.inspectedAnomalies.includes(a.id)) a.inspected = true;
      }
    }
    updateQuestHUD();
    return true;
  } catch { return false; }
}

if (localStorage.getItem(SAVE_KEY)) btnContinue.style.display = 'block';

// --- Dialogue System ---
let activeDialogue = null;

function openDialogue(npc) {
  const dlg = npc.spec.getDialogue(state);
  activeDialogue = { npc, lines: [...dlg.lines], lineIdx: 0, choices: dlg.choices || null };
  state.mode = 'dialogue';
  if (document.pointerLockElement) document.exitPointerLock();
  elInteract.style.display = 'none';
  dlgOverlay.style.display = 'block';
  dlgSpeaker.textContent = npc.spec.name;
  dlgRole.textContent = npc.spec.role;
  audio.playChime(523.25, 0.22);
  renderDialogueLine();
}

function handleDialogueAction(action) {
  if (action === 'advance_to_1' && state.questStep < 1) {
    state.questStep = 1; showToast('MISSION 2 STARTED: THE MISSING MECHANISM'); saveProgress(true);
  } else if (action === 'advance_to_2' && state.questStep < 2) {
    state.questStep = 2; showToast('OBJECTIVE UPDATED: SEARCH SULPHUR DUNES WRECKAGE'); saveProgress(true);
  } else if (action === 'advance_to_4' && state.questStep < 4) {
    state.questStep = 4; state.horseUnlocked = true;
    showToast('ARGENTUM UNLOCKED • MISSION 3: THE STRANGER'); audio.playMeridianChord(); saveProgress(true);
  } else if (action === 'unlock_horse') {
    state.horseUnlocked = true;
    showToast('CHROME HORSE ARGENTUM UNLOCKED — PRESS [E] NEAR HORSE TO MOUNT'); audio.playChime(659.25, 0.35); saveProgress(true);
  } else if (action === 'advance_to_5' && state.questStep < 5) {
    state.questStep = 5; state.horseUnlocked = true;
    showToast('MISSION 4: RIDE TO MIRAGE RELAY & THE SILVER MERIDIAN'); audio.playMeridianChord(); saveProgress(true);
  }
  updateQuestHUD();
}

function renderDialogueLine() {
  if (!activeDialogue) return;
  dlgText.textContent = activeDialogue.lines[activeDialogue.lineIdx];
  dlgChoices.innerHTML = '';
  const isLast = activeDialogue.lineIdx >= activeDialogue.lines.length - 1;
  if (isLast && activeDialogue.choices && activeDialogue.choices.length > 0) {
    dlgHint.style.display = 'none';
    for (const ch of activeDialogue.choices) {
      const btn = document.createElement('button');
      btn.className = 'dlg-choice-btn';
      btn.textContent = `▸ ${ch.label}`;
      btn.addEventListener('click', () => {
        if (ch.reply) {
          activeDialogue.lines.push(ch.reply);
          activeDialogue.lineIdx++;
          activeDialogue.choices = activeDialogue.choices.filter((c) => c !== ch);
          renderDialogueLine();
        } else {
          if (ch.action) handleDialogueAction(ch.action);
          closeDialogue();
        }
      });
      dlgChoices.appendChild(btn);
    }
  } else {
    dlgHint.style.display = 'block';
  }
}

function advanceDialogue() {
  if (!activeDialogue) return;
  if (activeDialogue.lineIdx < activeDialogue.lines.length - 1) {
    activeDialogue.lineIdx++; audio.playChime(440, 0.14); renderDialogueLine();
  } else if (!activeDialogue.choices || activeDialogue.choices.length === 0) {
    closeDialogue();
  }
}

function closeDialogue() {
  activeDialogue = null; dlgOverlay.style.display = 'none'; state.mode = 'playing';
}

dlgOverlay.addEventListener('click', (e) => {
  if (e.target.classList.contains('dlg-choice-btn')) return;
  advanceDialogue();
});

// --- Controls & Physics (InputManager handles Keyboard + PlayStation Gamepad) ---
let camYaw = 0, camPitch = 0.11, velY = 0, isGrounded = true;
let isDragging = false, lastMouseX = 0, lastMouseY = 0, stepTimer = 0;

function handleHorseAction() {
  if (!world || !player || !horse) return;
  if (state.isRiding) {
    state.isRiding = false;
    const dx = horse.mesh.position.x + 1.8;
    const dz = horse.mesh.position.z;
    player.mesh.position.set(dx, world.physics.getSupportHeight(dx, dz, horse.mesh.position.y + 1.5, 2.0), dz);
    world.physics.resolveHorizontal(player.mesh.position, 0.65, player.mesh.position.y, 0.65);
    updateQuestHUD();
    return;
  }
  const distToHorse = Math.hypot(player.mesh.position.x - horse.mesh.position.x, player.mesh.position.z - horse.mesh.position.z);
  if (distToHorse < 4.2) {
    if (!state.horseUnlocked) { showToast('SEE JEBEDIAH AT STABLES'); return; }
    state.isRiding = true; horseCalled = false;
    audio.playChime(440, 0.2);
    showToast('MOUNTED · ARGENTUM');
    updateQuestHUD();
  } else {
    if (!state.horseUnlocked) {
      showToast('UNLOCK ARGENTUM AT STABLES');
      return;
    }
    horseCalled = true;
    audio.playWhistle();
    showToast('ARGENTUM CALLED');
  }
}

function handleGuidingWind() {
  if (!world || !worldLife || !player || !horse) return;
  const q = QUESTS[Math.min(state.questStep, QUESTS.length - 1)];
  const target = q.targetPos || { x: 115, z: -105 };
  const actorPos = state.isRiding ? horse.mesh.position : player.mesh.position;
  worldLife.triggerGuidingWind(actorPos, target);
  audio.playGuidingWind();
  camRumble.trigger(clock.elapsedTime, 0.35, 'pulse');
  showToast('GUIDING WIND');
}

function fireGoldenSpin() {
  if (!frontierVfx || !world || !player || shotCooldown > 0 || state.isRiding) return;
  shotCooldown = 0.36;
  player.triggerAction('DRAW_AIM', 0.55);
  const origin = player.mesh.position.clone().add(new THREE.Vector3(0, 1.55, 0));
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  origin.addScaledVector(dir, 0.8);
  audio.playChime(880, 0.14);
  camRumble.trigger(clock.elapsedTime, 0.38, 'pulse');
  poseFlash = Math.max(poseFlash, 0.45);
  frontierVfx.spawnGoldenSpinShot(origin, dir, world.shootables || [], (target, msg) => {
    audio.playChime(target.id === 'belfry_bell' ? 523.25 : 1046.5, 0.42);
    camRumble.trigger(clock.elapsedTime, 0.65, 'land');
    poseFlash = 0.85;
    if (msg) showToast(msg);
  });
}

window.addEventListener('keydown', (e) => {
  if (state.mode === 'playing' && e.code === 'KeyQ' && !e.repeat) {
    fireGoldenSpin();
  }
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (state.mode !== 'playing') return;
  audio.init();
  if (e.button === 0 && input.aim) {
    fireGoldenSpin();
    return;
  }
  isDragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY;
  if (!document.pointerLockElement && renderer.domElement.requestPointerLock) {
    try {
      const p = renderer.domElement.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* fallback to smooth drag orbit */ }
  }
});
window.addEventListener('mouseup', () => { isDragging = false; });
window.addEventListener('mousemove', (e) => {
  if (state.mode !== 'playing') return;
  if (document.pointerLockElement === renderer.domElement) {
    camYaw -= e.movementX * 0.0024;
    camPitch = Math.max(-0.25, Math.min(1.05, camPitch + e.movementY * 0.0020));
  } else if (isDragging) {
    const dx = e.clientX - lastMouseX, dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX; lastMouseY = e.clientY;
    camYaw -= dx * 0.004; camPitch = Math.max(-0.25, Math.min(1.05, camPitch + dy * 0.003));
  }
});
window.addEventListener('wheel', (e) => {
  if (state.mode !== 'playing') return;
  state.camDistance = Math.max(4.0, Math.min(11.5, state.camDistance + e.deltaY * 0.004));
});

function findNearestInteractable() {
  if (!world || !player || !horse) return null;
  const actorPos = state.isRiding ? horse.mesh.position : player.mesh.position;
  if (Math.hypot(actorPos.x - world.obeliskPos.x, actorPos.z - world.obeliskPos.z) < 9.5 && state.questStep >= 5 && state.questStep < 6) {
    return { type: 'meridian', label: 'Inspect the Silver Meridian Obelisk' };
  }
  for (const col of world.collectibles) {
    if (!col.collected && Math.hypot(actorPos.x - col.x, actorPos.z - col.z) < 3.4) {
      return { type: 'collectible', target: col, label: `Collect ${col.name}` };
    }
  }
  if (world.anomalies) {
    for (const an of world.anomalies) {
      if (!an.inspected && Math.hypot(actorPos.x - an.x, actorPos.z - an.z) < 3.8) {
        return { type: 'anomaly', target: an, label: `Investigate ${an.name}` };
      }
    }
  }
  if (world.interactiveProps) {
    for (const pr of world.interactiveProps) {
      if (Math.hypot(actorPos.x - pr.x, actorPos.z - pr.z) < 3.2) {
        return { type: 'prop', target: pr, label: pr.label };
      }
    }
  }
  if (!state.isRiding) {
    for (const npc of npcs) {
      if (Math.hypot(actorPos.x - npc.obj.mesh.position.x, actorPos.z - npc.obj.mesh.position.z) < 4.0) {
        return { type: 'npc', target: npc, label: `Talk to ${npc.spec.name}` };
      }
    }
    if (Math.hypot(actorPos.x - horse.mesh.position.x, actorPos.z - horse.mesh.position.z) < 4.0) {
      return {
        type: 'mount',
        label: state.horseUnlocked ? 'Mount Argentum (Chrome Horse)' : 'Argentum (Talk to Jebediah or Gideon to unlock)',
      };
    }
  } else if (smoothSpeed < 1.2) {
    return { type: 'dismount', label: 'Dismount Argentum' };
  }
  return null;
}

function tryInteract() {
  if (!currentInteractTarget) return;
  const it = currentInteractTarget;
  if (it.type === 'npc') openDialogue(it.target);
  else if (it.type === 'collectible') {
    const col = it.target;
    col.collected = true; col.mesh.visible = false;
    state.collectedIds.push(col.id);
    state.inventory.push({ id: col.id, name: col.name, desc: col.desc });
    audio.playChime(784, 0.36);
    if (col.isQuestItem && state.questStep <= 2) {
      state.questStep = 3; showToast('RECOVERED: MERIDIAN CHRONOMETER GEAR — RETURN TO GIDEON FORGE');
    } else {
      state.relicCount++; showToast(`COLLECTED ${col.name.toUpperCase()} (${state.relicCount}/4)`);
    }
    updateQuestHUD(); saveProgress(true);
  } else if (it.type === 'anomaly') {
    const an = it.target;
    an.inspected = true;
    if (player) player.triggerAction('INTERACT', 1.2);
    state.inventory.push({ id: an.id, name: `Field Clue: ${an.name}`, desc: an.clue });
    audio.playMeridianChord();
    camRumble.trigger(clock.elapsedTime, 0.65, 'pulse');
    showToast(an.clue);
    saveProgress(true);
  } else if (it.type === 'prop') {
    const pr = it.target;
    if (player) player.triggerAction('INTERACT', 1.1);
    audio.playChime(pr.soundFreq || 587, 0.35);
    showToast(pr.toastMsg);
  } else if (it.type === 'mount') {
    if (!state.horseUnlocked) { showToast('TALK TO JEBEDIAH OR GIDEON TO UNLOCK ARGENTUM'); return; }
    state.isRiding = true; audio.playChime(440, 0.2);
    showToast('MOUNTED ARGENTUM — HOLD [SHIFT] TO GALLOP'); updateQuestHUD();
  } else if (it.type === 'dismount') {
    state.isRiding = false;
    const dx = horse.mesh.position.x + 1.8;
    const dz = horse.mesh.position.z;
    player.mesh.position.set(dx, world.physics.getSupportHeight(dx, dz, horse.mesh.position.y + 1.5, 2.0), dz);
    updateQuestHUD();
  } else if (it.type === 'meridian') {
    state.questStep = 6; state.mode = 'ending';
    if (document.pointerLockElement) document.exitPointerLock();
    audio.playMeridianChord(); updateQuestHUD(); saveProgress(true);
    endingModal.style.display = 'flex';
  }
}

// --- Menus & UI Wiring ---
function renderInventory() {
  invList.innerHTML = '';
  for (const item of state.inventory) {
    const div = document.createElement('div');
    div.className = 'inv-item';
    div.innerHTML = `<div class="inv-item-title">✦ ${item.name}</div><div class="inv-item-desc">${item.desc}</div>`;
    invList.appendChild(div);
  }
}
function startGame(isContinue = false) {
  audio.init(); if (isContinue) loadProgress();
  titleScreen.classList.remove('active'); hud.style.display = 'block';
  elTutorial.style.display = 'block'; setTimeout(() => { elTutorial.style.display = 'none'; }, 10000);
  state.mode = 'playing';
  introTimer = 0; // Trigger authored NSP speedField camera fly-in hand-off!
  updateQuestHUD();
}
function openInventory() { state.mode = 'inventory'; if (document.pointerLockElement) document.exitPointerLock(); renderInventory(); invModal.style.display = 'flex'; }
function closeInventory() { invModal.style.display = 'none'; state.mode = 'playing'; }
function openPause(subView = 'main') {
  if (state.mode === 'playing') state.mode = 'paused';
  if (document.pointerLockElement) document.exitPointerLock();
  pauseModal.style.display = 'flex';
  pauseMainView.style.display = subView === 'main' ? 'flex' : 'none';
  pauseSettingsView.style.display = subView === 'settings' ? 'flex' : 'none';
  pauseControlsView.style.display = subView === 'controls' ? 'flex' : 'none';
}
function closePause() { pauseModal.style.display = 'none'; if (state.mode === 'paused') state.mode = 'playing'; }

btnStart.addEventListener('click', () => startGame(false));
btnContinue.addEventListener('click', () => startGame(true));
btnTitleControls.addEventListener('click', () => openPause('controls'));
btnTitleSettings.addEventListener('click', () => openPause('settings'));
document.getElementById('btn-close-inv').addEventListener('click', closeInventory);
document.getElementById('btn-close-pause').addEventListener('click', closePause);
document.getElementById('btn-resume').addEventListener('click', closePause);
document.getElementById('btn-save').addEventListener('click', () => saveProgress(false));
document.getElementById('btn-open-settings').addEventListener('click', () => openPause('settings'));
document.getElementById('btn-open-controls').addEventListener('click', () => openPause('controls'));
document.getElementById('btn-settings-back').addEventListener('click', () => { state.mode === 'title' ? closePause() : openPause('main'); });
document.getElementById('btn-controls-back').addEventListener('click', () => { state.mode === 'title' ? closePause() : openPause('main'); });
document.getElementById('btn-restart').addEventListener('click', () => { localStorage.removeItem(SAVE_KEY); window.location.reload(); });
document.getElementById('btn-keep-exploring').addEventListener('click', () => { endingModal.style.display = 'none'; state.mode = 'playing'; });
document.getElementById('btn-play-again').addEventListener('click', () => { localStorage.removeItem(SAVE_KEY); window.location.reload(); });

document.getElementById('sel-quality').addEventListener('change', (e) => {
  state.quality = e.target.value;
  const isHigh = state.quality === 'high';
  renderer.setPixelRatio(isHigh ? Math.min(window.devicePixelRatio, 2) : 1);
  gtaoPass.enabled = isHigh;
  bloomPass.enabled = isHigh;
  sunLight.shadow.mapSize.set(isHigh ? 2048 : 1024, isHigh ? 2048 : 1024);
  sunLight.shadow.map?.dispose(); sunLight.shadow.map = null;
  showToast(`GRAPHICS SET TO ${state.quality.toUpperCase()}`);
});
document.getElementById('rng-camdist').addEventListener('input', (e) => { state.camDistance = parseFloat(e.target.value); });
document.getElementById('chk-audio').addEventListener('change', (e) => { audio.setEnabled(e.target.checked); });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  gtaoPass.setSize(Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5));
});

// --- Main Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (state.mode === 'benchmark') {
    if (BENCHMARK_MODE === 'approval') {
      if (worldLife) worldLife.update(dt, elapsed, player ? player.mesh.position : new THREE.Vector3());
      if (player) player.updateAnimation(dt, 0, true, false, 0, false, 0.55);
      if (horse) horse.updateAnimation(dt, 0);
      for (let i = 0; i < npcs.length; i++) npcs[i].obj.updateIdle(elapsed, i, player ? player.mesh.position : null);
      camera.position.set(0.0, 3.2, 10.4);
      camera.lookAt(0.0, 1.9, -2.5);
      composer.render();
      return;
    }
    if (BENCHMARK_MODE === 'worldlife' || BENCHMARK_MODE === 'curated') {
      if (worldLife) worldLife.update(dt, elapsed, player ? player.mesh.position : new THREE.Vector3());
      if (player) player.updateAnimation(dt, 6.2, true, false, 0);
      if (horse) horse.updateAnimation(dt, 16.5);
      for (let i = 0; i < npcs.length; i++) npcs[i].obj.updateIdle(elapsed, i, player ? player.mesh.position : null);
      const a = Math.sin(elapsed * 0.22) * 0.28;
      camera.position.set(Math.sin(a) * 10.8, 3.0, Math.cos(a) * 10.8);
      camera.lookAt(0.0, 1.9, -2.5);
      composer.render();
      return;
    }
    const a = elapsed * 0.22;
    camera.position.set(1.2 + Math.sin(a) * 5.6, 2.05, 1.3 + Math.cos(a) * 5.6);
    camera.lookAt(1.2, 1.05, 1.0);
    composer.render();
    return;
  }

  let activeNPCCount = 0;
  if (world) {
    for (const fn of world.animatables) fn(dt, elapsed);
    const focusPos = state.mode === 'playing' && player
      ? (state.isRiding ? horse.mesh.position : player.mesh.position)
      : new THREE.Vector3(0, 0, 0);

    // Adaptive Distance-Scaled NPC Simulation:
    //  < 45m: full 60Hz skeletal animation + patrol + shadow casting
    //  45..95m: throttled 15Hz animation + shadow casting disabled
    //  > 95m: suspended skeletal skinning + hidden (massive CPU/GPU savings!)
    const pPos = player ? player.mesh.position : null;
    const throttleTick = Math.floor(elapsed * 15) !== Math.floor((elapsed - dt) * 15);
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const nPos = npc.obj.mesh.position;
      const dist = Math.hypot(nPos.x - focusPos.x, nPos.z - focusPos.z);
      const isTalking = state.mode === 'dialogue' && activeDialogue && activeDialogue.npc === npc;
      if (dist > 95 && !isTalking) {
        npc.obj.mesh.visible = false;
        continue;
      }
      npc.obj.mesh.visible = true;
      activeNPCCount++;
      if (dist <= 45 || isTalking || throttleTick) {
        npc.obj.updateIdle(elapsed, i, pPos, world.physics, isTalking);
      }
    }

    // Selective dynamic shadow culling for photogrammetry geology/props outside +/-36m frustum
    perf.updateShadowCulling(focusPos, 36);

    if (worldLife) {
      worldLife.update(dt, elapsed, focusPos);
      const moodWind = atmosphere.getCurrentMood().windMul ?? 1.0;
      const clampedWind = Math.max(0.1, Math.min(2.2, worldLife.windUniforms.uWindStrength.value * moodWind));
      // Muffle outdoor desert wind acoustics when Silas steps inside Saloon, Store, or Sheriff's Office!
      const isIndoors =
        Math.hypot(focusPos.x + 24, focusPos.z - 6) < 5.5 ||
        Math.hypot(focusPos.x + 19, focusPos.z + 20) < 5.2 ||
        Math.hypot(focusPos.x - 16, focusPos.z + 22) < 4.2;
      audio.setIndoor(isIndoors);
      audio.updateWind(clampedWind);
      if (frontierVfx) {
        frontierVfx.update(dt, elapsed, clampedWind, atmosphere.getCurrentMood().sunCol);
        // Wind-choreographed chimney smoke (Sheriff's Station) & industrial foundry sparks!
        smokeTimer -= dt;
        if (smokeTimer <= 0) {
          smokeTimer = 0.42;
          frontierVfx.spawnDustBurst(new THREE.Vector3(18.6, 12.6, -23.2), 1, 1.35, 0x5c5854);
          frontierVfx.spawnDustBurst(new THREE.Vector3(29.8, 16.0, 15.8), 1, 1.65, 0xff9a44);
        }
      }
    }
    // Update Articulated Mechanical Frontier Hounds (patrol, scent-track, investigate & react to Silas!)
    for (let hi = 0; hi < hounds.length; hi++) {
      hounds[hi].update(dt, elapsed, pPos, smoothSpeed, world.physics);
    }
    atmosphere.update(elapsed, focusPos);
  }
  if (shotCooldown > 0) shotCooldown -= dt;
  if (poseCamTimer > 0) poseCamTimer = Math.max(0, poseCamTimer - dt);
  if (poseFlash > 0) poseFlash = Math.max(0, poseFlash - dt * 2.4);
  frontierGradePass.uniforms.uTime.value = elapsed;
  frontierGradePass.uniforms.uPoseFlash.value = poseFlash;

  // Poll unified Keyboard + PlayStation Gamepad input!
  input.poll(dt);

  // Global menu/modal edge actions (Pause / Inventory / Dialogue Advance / Cancel)
  if (input.consume('pause')) {
    if (state.mode === 'playing') openPause('main');
    else if (state.mode === 'paused') closePause();
    else if (state.mode === 'inventory') closeInventory();
    else if (state.mode === 'dialogue') closeDialogue();
  }
  if (input.consume('inventory')) {
    if (state.mode === 'playing') openInventory();
    else if (state.mode === 'inventory') closeInventory();
  }
  if (state.mode === 'dialogue') {
    if (input.consume('interact')) advanceDialogue();
    if (input.consume('dodge')) closeDialogue();
    // Cinematic Over-the-Shoulder Dialogue Framing Camera!
    if (activeDialogue && player) {
      const npcPos = activeDialogue.npc.obj.mesh.position;
      const pPos = player.mesh.position;
      const toNpc = new THREE.Vector3().subVectors(npcPos, pPos).setY(0).normalize();
      const side = new THREE.Vector3(-toNpc.z, 0, toNpc.x);
      const dlgCam = new THREE.Vector3()
        .copy(pPos)
        .addScaledVector(toNpc, -2.1)
        .addScaledVector(side, 1.35);
      dlgCam.y = pPos.y + 1.85;
      const dlgLook = new THREE.Vector3(
        (pPos.x + npcPos.x * 2) / 3,
        npcPos.y + 1.55,
        (pPos.z + npcPos.z * 2) / 3
      );
      camera.position.lerp(dlgCam, Math.min(1, dt * 5.5));
      camera.lookAt(dlgLook);
    }
    input.clearEdges();
    composer.render();
    return;
  }

  if (state.mode === 'title') {
    if (player) player.updateAnimation(dt, 0, true, false, 0);
    if (horse) horse.updateAnimation(dt, 0);
    const a = elapsed * 0.12;
    camera.position.set(Math.sin(a) * 28, 10.5 + Math.sin(a * 0.6) * 1.5, 24 + Math.cos(a) * 16);
    camera.lookAt(0, 5.2, -4);
    input.clearEdges();
    composer.render();
    return;
  }

  if (state.mode === 'playing' && world && player && horse) {
    // Dynamic HUD button prompts matching active input device (PlayStation vs Keyboard)
    if (elMiniHints) {
      elMiniHints.innerHTML = `[${input.prompt('wind')}] WIND &nbsp;·&nbsp; [M] TOD &nbsp;·&nbsp; [X] STANDOFF &nbsp;·&nbsp; [ESC] MENU`;
    }
    if (elHudAtmos) elHudAtmos.textContent = atmosphere.getCurrentMood().name;
    if (elHudCoords) {
      const aP = state.isRiding ? horse.mesh.position : player.mesh.position;
      elHudCoords.textContent = `${aP.x >= 0 ? '+' : ''}${aP.x.toFixed(1)} / ${aP.z >= 0 ? '+' : ''}${aP.z.toFixed(1)}`;
    }

    // Analog Right-Stick Camera Orbit
    if (input.camDeltaX !== 0 || input.camDeltaY !== 0) {
      camYaw -= input.camDeltaX;
      camPitch = Math.max(-0.22, Math.min(1.02, camPitch + input.camDeltaY));
    }

    // Context-sensitive button actions + Character Action Engine gestures (Crouch, Wave, Pose, Draw/Aim)
    if (input.consume('interact')) tryInteract();
    if (input.consume('horseAction')) handleHorseAction();
    if (input.consume('guidingWind')) handleGuidingWind();
    if (input.consume('crouch') && !state.isRiding) {
      isCrouching = !isCrouching;
      showToast(isCrouching ? 'CROUCH' : 'STAND');
    }
    if (input.consume('wave') && !state.isRiding) {
      player.triggerAction('WAVE', 1.5);
      showToast('WAVE');
      // Nearby NPCs notice and wave back; mechanical hounds sit & wag their brass tails!
      for (const n of npcs) {
        if (Math.hypot(player.mesh.position.x - n.obj.mesh.position.x, player.mesh.position.z - n.obj.mesh.position.z) < 14) {
          n.obj.reactToPlayerWave();
        }
      }
      for (const h of hounds) {
        if (Math.hypot(player.mesh.position.x - h.mesh.position.x, player.mesh.position.z - h.mesh.position.z) < 14) {
          h.onPlayerWave();
        }
      }
    }
    if (input.consume('emote') && !state.isRiding) {
      player.triggerJoJoPose(2.4);
      poseCamTimer = 2.2;
      poseFlash = 0.95;
      audio.playChime(659.25, 0.35);
      audio.playChime(987.77, 0.28);
      camRumble.trigger(elapsed, 0.48, 'pulse');
      if (frontierVfx) frontierVfx.spawnDustBurst(player.mesh.position, 6, 1.25, 0xffd66b);
      showToast('✦ GOLDEN SPIN POSE ✦');
    }

    const isAiming = input.aim && !state.isRiding;

    // Auto-open hinged & swinging interior doors when player walks up to them!
    if (world.doors) {
      const aPos = state.isRiding ? horse.mesh.position : player.mesh.position;
      for (const d of world.doors) {
        d.isOpen = Math.hypot(aPos.x - d.x, aPos.z - d.z) < 3.4;
      }
    }

    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const moveDir = new THREE.Vector3()
      .addScaledVector(forward, input.moveY)
      .addScaledVector(right, input.moveX);

    const inputMag = Math.min(1, moveDir.length());
    const hasInput = inputMag > 0.05;
    const isSprinting = input.sprint && !isCrouching && !isAiming;
    const maxSpeed = state.isRiding
      ? (isSprinting ? 23.0 : 12.5 * inputMag)
      : (isCrouching ? 3.1 * inputMag : isAiming ? 3.8 * inputMag : (isSprinting ? 11.2 : 6.2 * inputMag));
    const actor = state.isRiding ? horse.mesh : player.mesh;

    // Frontier Dodge / Dash-Step (Circle / C key)
    if (dodgeCooldown > 0) dodgeCooldown -= dt;
    if (dodgeTimer > 0) dodgeTimer -= dt;
    if (input.consume('dodge') && !state.isRiding && isGrounded && dodgeCooldown <= 0) {
      dodgeTimer = 0.30;
      dodgeCooldown = 0.72;
      if (hasInput) dodgeDir.copy(moveDir).normalize();
      else dodgeDir.set(Math.sin(actor.rotation.y), 0, Math.cos(actor.rotation.y));
      audio.playDodge();
      camRumble.trigger(elapsed, 0.45, 'land');
      if (frontierVfx) frontierVfx.spawnDustBurst(actor.position, 5, 1.15);
    }

    const isDodging = dodgeTimer > 0;
    const targetSpeed = isDodging ? 15.5 : (hasInput ? maxSpeed : 0);
    const accelRate = isDodging ? 22.0 : (hasInput ? (state.isRiding ? 5.2 : 9.5) : (state.isRiding ? 6.5 : 13.0));
    smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, targetSpeed, 1 - Math.exp(-accelRate * dt));

    let turnRate = 0;
    const activeDir = isDodging ? dodgeDir : moveDir;
    if (isDodging || hasInput) {
      const normDir = activeDir.clone().normalize();
      const targetYaw = Math.atan2(normDir.x, normDir.z);
      let diff = targetYaw - actor.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const yawStep = diff * Math.min(1, dt * (state.isRiding ? 6.5 : 11.5));
      actor.rotation.y += yawStep;
      turnRate = yawStep / Math.max(0.001, dt);
    }

    if (smoothSpeed > 0.08) {
      const fDirX = (isDodging || hasInput) ? activeDir.x / (activeDir.length() || 1) : Math.sin(actor.rotation.y);
      const fDirZ = (isDodging || hasInput) ? activeDir.z / (activeDir.length() || 1) : Math.cos(actor.rotation.y);
      actor.position.x += fDirX * smoothSpeed * dt;
      actor.position.z += fDirZ * smoothSpeed * dt;

      stepTimer -= dt;
      if (stepTimer <= 0 && isGrounded && smoothSpeed > 0.6 && !isDodging) {
        // Surface-aware audio detection: 'metal' (decks/plaza) | 'rock' (canyon) | 'sand' (desert)
        const terrY = getTerrainHeight(actor.position.x, actor.position.z);
        const surface = (actor.position.y - terrY > 0.12)
          ? 'metal'
          : (Math.hypot(actor.position.x + 95, actor.position.z + 95) < 55 ? 'rock' : 'sand');
        audio.playStep(state.isRiding, surface);
        if (frontierVfx && surface !== 'metal') {
          frontierVfx.spawnDustBurst(actor.position, state.isRiding ? 3 : 2, state.isRiding ? 1.05 : 0.65);
        }
        stepTimer = state.isRiding ? (smoothSpeed > 15 ? 0.22 : 0.36) : (smoothSpeed > 8 ? 0.28 : 0.44);
      }
    }

    const actorRadius = state.isRiding ? 1.05 : 0.62;
    const stepUpH = state.isRiding ? 0.75 : 0.65;
    world.physics.resolveHorizontal(actor.position, actorRadius, actor.position.y, stepUpH);

    const groundY = world.physics.getSupportHeight(actor.position.x, actor.position.z, actor.position.y, stepUpH);
    if (input.consume('jump') && isGrounded) { isCrouching = false; velY = state.isRiding ? 9.5 : 8.2; isGrounded = false; fallPeakY = actor.position.y; }
    velY -= 22.0 * dt;
    actor.position.y += velY * dt;
    if (!isGrounded && actor.position.y > fallPeakY) fallPeakY = actor.position.y;
    if (actor.position.y <= groundY) {
      if (!wasGroundedMain) {
        const dropH = fallPeakY - groundY;
        if (!state.isRiding && dropH > 2.2) {
          player.triggerStumble(0.65);
          showToast('STUMBLE · RECOVER');
          camRumble.trigger(elapsed, 1.35, 'land');
        } else {
          camRumble.trigger(elapsed, state.isRiding ? 1.1 : 0.75, 'land');
        }
        if (frontierVfx) frontierVfx.spawnDustBurst(actor.position, 5, state.isRiding ? 1.4 : 0.95);
      }
      actor.position.y = groundY; velY = 0; isGrounded = true; fallPeakY = groundY;
    }
    wasGroundedMain = isGrounded;

    // Autonomous Horse Whistle-to-Call navigation when horseCalled === true!
    let horseAutoSpeed = 0;
    if (!state.isRiding && horseCalled) {
      const hdx = player.mesh.position.x - horse.mesh.position.x;
      const hdz = player.mesh.position.z - horse.mesh.position.z;
      const hd = Math.hypot(hdx, hdz);
      if (hd < 3.4) {
        horseCalled = false;
      } else {
        horseAutoSpeed = hd > 12 ? 15.5 : 8.5;
        horse.mesh.position.x += (hdx / hd) * horseAutoSpeed * dt;
        horse.mesh.position.z += (hdz / hd) * horseAutoSpeed * dt;
        world.physics.resolveHorizontal(horse.mesh.position, 1.05, horse.mesh.position.y, 0.75);
        horse.mesh.position.y = world.physics.getSupportHeight(horse.mesh.position.x, horse.mesh.position.z, horse.mesh.position.y, 0.75);
        const hYaw = Math.atan2(hdx, hdz);
        let hDiff = hYaw - horse.mesh.rotation.y;
        while (hDiff > Math.PI) hDiff -= Math.PI * 2;
        while (hDiff < -Math.PI) hDiff += Math.PI * 2;
        horse.mesh.rotation.y += hDiff * Math.min(1, dt * 6.5);
      }
    }

    horse.adaptToTerrain(getTerrainHeight, horse.mesh.rotation.y, state.isRiding ? turnRate : 0, dt);

    const windStr = worldLife ? worldLife.windUniforms.uWindStrength.value : 0.55;
    if (state.isRiding) {
      player.mesh.position.copy(horse.mesh.position);
      player.mesh.position.y += horse.seatOffset.y;
      player.mesh.rotation.y = horse.mesh.rotation.y;
      horse.updateAnimation(dt, smoothSpeed);
      player.updateAnimation(dt, smoothSpeed, true, true, turnRate, false, windStr, false, false);
    } else {
      horse.updateAnimation(dt, horseAutoSpeed);
      player.updateAnimation(dt, smoothSpeed, isGrounded, false, turnRate, isDodging, windStr, isCrouching, isAiming);
    }

    // Landmark discovery check + NSP Meridian Pulse camera rumble!
    for (const lm of world.landmarks) {
      if (!lm.discovered && Math.hypot(actor.position.x - lm.x, actor.position.z - lm.z) < lm.radius) {
        lm.discovered = true;
        showToast(`DISCOVERED: ${lm.name} — ${lm.subtitle.toUpperCase()}`);
        camRumble.trigger(elapsed, 0.55, 'pulse');
        audio.playChime(659.25, 0.28);
      }
    }

    sunLight.position.copy(sunPos).multiplyScalar(95).add(actor.position);
    sunLight.target.position.copy(actor.position);

    const isPosing = poseCamTimer > 0 && !state.isRiding;
    const isStandoff = standoffMode && !state.isRiding;
    if (elCinemaBars) {
      elCinemaBars.classList.toggle('active', isPosing || isStandoff || (introTimer >= 0 && introTimer < INTRO_DURATION));
    }
    const dist = (isStandoff ? 3.2 : isPosing ? 3.9 : isAiming ? 2.8 : state.camDistance) + (state.isRiding ? 2.4 : 0.0);
    const aimSide = isStandoff ? 0.78 : isAiming ? 0.65 : isPosing ? -0.45 : 0.0;
    const lookTarget = new THREE.Vector3(
      actor.position.x + Math.cos(camYaw) * aimSide,
      actor.position.y + (state.isRiding ? 2.6 : isCrouching ? 1.45 : isStandoff ? 1.72 : isPosing ? 1.65 : 2.0),
      actor.position.z - Math.sin(camYaw) * aimSide
    );
    const effPitch = isStandoff ? -0.10 : isPosing ? -0.06 : camPitch;
    const rawCam = new THREE.Vector3(
      lookTarget.x + Math.sin(camYaw) * Math.cos(effPitch) * dist,
      lookTarget.y + Math.sin(effPitch) * dist,
      lookTarget.z + Math.cos(camYaw) * Math.cos(effPitch) * dist
    );
    const desiredCam = world.physics.clampCamera(lookTarget, rawCam);

    // Dynamic AAA Cinematic FOV (38° Leone telephoto standoff, 40° aim, 46° pose, 52°–61.5° desert exploration!)
    const targetFov = isStandoff ? 38 : isAiming ? 40 : isPosing ? 46 : (52 + Math.min(9.5, smoothSpeed * 0.48));
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6.5));
      camera.updateProjectionMatrix();
    }

    // Silky-smooth, rock-steady third-person camera (ZERO shaky cams, ZERO sprint bob jitter, ZERO jarring roll!)
    if (introTimer >= 0 && introTimer < INTRO_DURATION) {
      introTimer += dt;
      const intro = sampleIntroCamera(introTimer, INTRO_DURATION, desiredCam, lookTarget);
      camera.position.copy(intro.pos);
      smoothLook.copy(intro.look);
      smoothLookReady = true;
      camera.lookAt(smoothLook);
      if (intro.done) introTimer = -1;
    } else {
      if (!smoothLookReady) { smoothLook.copy(lookTarget); smoothLookReady = true; }
      const camAlpha = 1 - Math.exp(-8.5 * dt);
      const lookAlpha = 1 - Math.exp(-12.0 * dt);
      camera.position.lerp(desiredCam, camAlpha);
      smoothLook.lerp(lookTarget, lookAlpha);
      camera.lookAt(smoothLook);
    }

    elRegion.textContent = getRegionName(actor.position.x, actor.position.z);
    const q = QUESTS[Math.min(state.questStep, QUESTS.length - 1)];
    elObjDist.textContent = q.targetPos
      ? `${Math.round(Math.hypot(actor.position.x - q.targetPos.x, actor.position.z - q.targetPos.z))} m`
      : 'FREE ROAM';

    currentInteractTarget = findNearestInteractable();
    if (currentInteractTarget) {
      elInteract.style.display = 'flex';
      if (elInteractKey) {
        elInteractKey.textContent = (currentInteractTarget.type === 'mount' || currentInteractTarget.type === 'dismount')
          ? input.prompt('horse')
          : input.prompt('interact');
      }
      elInteractLabel.textContent = currentInteractTarget.label;
    } else {
      elInteract.style.display = 'none';
    }
    input.clearEdges();
  }

  renderer.info.reset();
  composer.render();
  perf.recordFrame(dt, elapsed, activeNPCCount);
}

animate();

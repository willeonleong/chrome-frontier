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
import { createCombatVfx } from '../systems/combatVfx.js';
import { CombatDirector } from '../systems/combatDirector.js';
import { RaceDirector } from '../systems/raceDirector.js';
import { createDaliInterstellarMoon } from '../systems/daliSky.js';
import { buildGoldRushAndSpiritWorld, adornSpiritualWarrior } from '../world/goldRushAndSpirit.js';
import { buildBurningHorseEffigy } from '../world/burningHorseEffigy.js';
import { buildHorizonWorld } from '../world/horizonWorld.js';
import { createFocusScanner } from '../systems/focusScanner.js';
import { createMicroActionsController } from '../systems/microActions.js';
import { EcstasyScore } from '../audio/ecstasyScore.js';
import { AtmosphereSystem } from '../systems/atmosphere.js';
import { InputManager } from '../systems/input.js';
import { PerformanceManager } from '../systems/performance.js';
import { EventRumble, sampleIntroCamera } from '../motion/nspMotion.js';
import { getTerrainHeight, getRegionName } from '../world/terrain.js';
import { buildWorld, loadGeologyAssets } from '../world/buildWorld.js';
import { StageManager } from '../world/stageManager.js';
import { createPorchBay, createMullionedWindow, createWesternParapet } from '../world/modularArchitectureKit.js';
import { createPlayerCharacter, createChromeHorse, createChromeNPC } from '../characters/buildCharacters.js';
import { applySBRHorseMold } from '../characters/sbrCoutureMold.js';
import { createMechanicalHound } from '../characters/buildMechanicalHound.js';
import {
  createMechStag, createMechBear, createMechScorpion, createMechRaptor,
  createMechMammoth, createMechSabretooth, createMechRam, createMechEagle, createMechBull,
} from '../characters/buildFrontierBeasts.js';
import { QUESTS, NPC_SPECS } from '../data/npcsAndQuests.js';
import { FrontierAudio } from '../audio/soundscape.js';

const SAVE_KEY = 'chrome_frontier_save_v1';
const BENCHMARK_MODE = new URLSearchParams(window.location.search).get('benchmark');
const IS_BENCHMARK = BENCHMARK_MODE === '1' || BENCHMARK_MODE === 'worldlife' || BENCHMARK_MODE === 'curated' || BENCHMARK_MODE === 'approval' || BENCHMARK_MODE === 'pipeline' || BENCHMARK_MODE === 'beasts';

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
const elCompassArrow = document.getElementById('compass-arrow');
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
const elMangaCallout = document.getElementById('manga-callout');
const elEnemyBar = document.getElementById('enemy-bar');
const elEnemyName = document.getElementById('enemy-name');
const elEnemyState = document.getElementById('enemy-state');
const elEnemyHpFill = document.getElementById('enemy-hp-fill');
const elEnemyPostureFill = document.getElementById('enemy-posture-fill');
const elStyleRank = document.getElementById('style-rank');
const elStyleLetter = document.getElementById('style-letter');
const elStyleLabel = document.getElementById('style-label');
const elStyleCombo = document.getElementById('style-combo');
const elVitalHpFill = document.getElementById('vital-hp-fill');
const elVitalSpinFill = document.getElementById('vital-spin-fill');
const elVitalStaminaFill = document.getElementById('vital-stamina-fill');
const elSpinReadyTag = document.getElementById('spin-ready-tag');
const elDockTusk = document.getElementById('dock-tusk');
const elDockRace = document.getElementById('dock-race');
const elRaceHud = document.getElementById('race-hud');
const elRaceGate = document.getElementById('race-gate');
const elRaceTimer = document.getElementById('race-timer');
const elRacePos = document.getElementById('race-pos');
const elRacePb = document.getElementById('race-pb');
const elPipelineHud = document.getElementById('pipeline-hud');
const elPipelineCards = document.getElementById('pipeline-cards');
const elPipelineHdriName = document.getElementById('pipeline-hdri-name');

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
const ecstasyScore = new EcstasyScore();
let burningEffigy = null;
let horizonWorld = null;
let focusScanner = null;
let microActions = null;
let sbrHorseMold = null;
let raceDirector = null;
let stageManager = null;
let showcaseBeasts = [];
let pipeOrbitPaused = false;
let pipeOrbitAngle = 0;
let introWindTriggered = false;
let clayMode = false;
const clayOverrideMat = new THREE.MeshStandardMaterial({ color: 0x9ea2a8, roughness: 0.72, metalness: 0.08 });
let tripLevel = 0; // 0 = CONTROLLED CINEMA (default — surges on combat/parry!), 1 = TRIP // PRISM, 2 = TRIP // MELT
let inkMode = 0;   // 0 = CLEAN ART (default — zero clashing world outlines; SF6 ink bursts ONLY on impact!), 1 = DEBUG INK
const TRIP_LABELS = ['CLEAN FILM', 'TRIP // PRISM', 'TRIP // MELT'];

// --- WebGL2 Renderer + ACESFilmic Tone Mapping + Post-Processing Composer ---
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.90;
renderer.info.autoReset = false;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5288c4);
scene.fog = new THREE.FogExp2(0xd8b888, 0.0024);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 1750);

// Aligned to goegap_2k.hdr high-noon sun azimuth/elevation for coherent shadows & reflections
const sunPos = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 58);
const theta = THREE.MathUtils.degToRad(132);
sunPos.setFromSphericalCoords(1, phi, theta);

// Post-Processing: RenderPass -> Real-Time GTAO Contact AO -> High-Threshold Glint Bloom -> OutputPass
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Quarter-to-third-res GTAOPass (soft contact AO grounding with massive FPS boost!)
const gtaoPass = new GTAOPass(scene, camera, Math.floor(window.innerWidth * 0.35), Math.floor(window.innerHeight * 0.35));
gtaoPass.output = GTAOPass.OUTPUT.Default;
gtaoPass.blendIntensity = 0.68;
gtaoPass.updateGtaoMaterial({ radius: 0.60, distanceExponent: 1.8, thickness: 1.3, samples: 4 });
composer.addPass(gtaoPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.06, // ultra-subtle glint only — zero harsh chrome washout!
  0.28,
  1.85
);
composer.addPass(bloomPass);

// Silky Hallucinogenic Prism / Double-Exposure Araki × Leone Post-Processing Shader
// RGB prism smearing + liquid breathing warp + ghostly double-exposure echo + golden halation!
const FrontierGradeShader = {
  uniforms: {
    tDiffuse:     { value: null },
    uTime:        { value: 0 },
    uPoseFlash:   { value: 0 },
    uShiftPulse:  { value: 0 },
    uArakiAmt:    { value: 0.35 },
    uTripLevel:   { value: 0.0 },
    uInkAmt:      { value: 0.0 },
    uBeat:        { value: 0.0 },
    uImpactLines: { value: 0.0 },
    uAccentCol:   { value: new THREE.Color(0xff3b8d) },
    uResolution:  { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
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
    uniform float uShiftPulse;
    uniform float uArakiAmt;
    uniform float uTripLevel;
    uniform float uInkAmt;
    uniform float uBeat;
    uniform float uImpactLines;
    uniform vec3 uAccentCol;
    uniform vec2 uResolution;
    varying vec2 vUv;
    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      float trip = uTripLevel * 0.5; // 0.0, 0.5, 1.0

      // 1. Subtle liquid hallucinogenic breathing UV melt (stronger on FULL MELT & beats!)
      float waveX = sin(vUv.y * 10.0 + uTime * 1.4) * 0.0022 * trip * (0.4 + uBeat * 0.9 + uShiftPulse * 1.5);
      float waveY = cos(vUv.x * 8.0 - uTime * 1.1) * 0.0016 * trip * (0.4 + uBeat * 0.9 + uShiftPulse * 1.5);
      vec2 uvW = clamp(vUv + vec2(waveX, waveY) * smoothstep(0.15, 0.85, dist), 0.001, 0.999);

      // 2. Hallucinogenic RGB / Violet / Acid-Green Horizontal Prism Smear!
      float ab = (uShiftPulse * 0.011 + uPoseFlash * 0.004 + trip * (0.0045 + uBeat * 0.0045)) * (0.28 + dist * 1.15);
      vec2 prismDir = normalize(centered + vec2(0.0001));
      vec2 horiz = vec2(ab * 0.85, 0.0);
      vec3 col;
      col.r = texture2D(tDiffuse, clamp(uvW + horiz + prismDir * ab * 0.5, 0.001, 0.999)).r;
      col.g = texture2D(tDiffuse, uvW).g;
      col.b = texture2D(tDiffuse, clamp(uvW - horiz - prismDir * ab * 0.5, 0.001, 0.999)).b;

      // 3. Psychedelic Double-Exposure Ghost Echo (exact fever-dream cinema reference vibe!)
      if (trip > 0.05) {
        vec2 echoUv = clamp(0.5 + centered * (0.968 - 0.014 * sin(uTime * 0.8)), 0.001, 0.999);
        vec3 echoCol = texture2D(tDiffuse, echoUv).rgb;
        float echoLuma = dot(echoCol, vec3(0.2126, 0.7152, 0.0722));
        // Only ghost bright highlights into iridescent cyan/magenta trails!
        vec3 irid = mix(vec3(0.22, 1.0, 0.65), vec3(1.0, 0.22, 0.72), sin(uTime * 0.7 + vUv.x * 4.5) * 0.5 + 0.5);
        col += echoCol * irid * smoothstep(0.45, 0.95, echoLuma) * trip * (0.19 + uBeat * 0.14);
      }

      // 4. Clean Art-Appreciative Cinema Grade (zero jarring full-screen outlines unless [U] toggled!)
      vec2 px = 1.0 / max(uResolution, vec2(1.0));
      float lC = dot(col, vec3(0.2126, 0.7152, 0.0722));
      if (uInkAmt > 0.01) {
        float lR = dot(texture2D(tDiffuse, clamp(uvW + vec2(px.x * 1.4, 0.0), 0.001, 0.999)).rgb, vec3(0.2126, 0.7152, 0.0722));
        float lL = dot(texture2D(tDiffuse, clamp(uvW - vec2(px.x * 1.4, 0.0), 0.001, 0.999)).rgb, vec3(0.2126, 0.7152, 0.0722));
        float lU = dot(texture2D(tDiffuse, clamp(uvW + vec2(0.0, px.y * 1.4), 0.001, 0.999)).rgb, vec3(0.2126, 0.7152, 0.0722));
        float lD = dot(texture2D(tDiffuse, clamp(uvW - vec2(0.0, px.y * 1.4), 0.001, 0.999)).rgb, vec3(0.2126, 0.7152, 0.0722));
        float inkEdge = smoothstep(0.14, 0.34, abs(lR - lL) + abs(lU - lD));
        col *= (1.0 - inkEdge * 0.45 * uInkAmt);
      }

      // 5. Lush Street Fighter 6 × Sergio Leone warm-highlight / cool-shadow split-tone
      vec3 shadowTint = mix(vec3(0.96, 0.98, 1.03), vec3(0.95, 0.92, 1.06), uArakiAmt);
      vec3 highTint   = mix(vec3(1.03, 1.00, 0.95), vec3(1.07, 1.01, 0.93), uArakiAmt);
      col *= mix(shadowTint, highTint, smoothstep(0.18, 0.78, lC));

      // 6. Controlled richness — vibrant without clipping or jarring washout
      vec3 grey = vec3(lC);
      col = mix(grey, col, 1.0 + 0.14 * uArakiAmt + 0.16 * trip + 0.24 * uShiftPulse);

      // Subtle impact-only chromatic flash on Perfect Parry / Break / TUSK / Color Shift!
      col = mix(col, mix(uAccentCol, vec3(1.0) - col, 0.18), clamp(uShiftPulse * 0.20, 0.0, 0.24));

      // 7. Peripheral Manga Impact Speedlines (Color Shift / Parry / TUSK / Pose)
      if (uImpactLines > 0.02) {
        float ang = atan(centered.y, centered.x);
        float streak = pow(max(0.0, sin(ang * 44.0 + uTime * 22.0) * sin(ang * 19.0 - uTime * 11.0)), 3.0);
        float radialMask = smoothstep(0.32, 0.78, dist);
        col += mix(vec3(1.0, 0.96, 0.85), uAccentCol, 0.55) * streak * radialMask * uImpactLines * 0.42;
      }

      // 8. Fine 35mm Organic Film Grain
      float grain = fract(sin(dot(vUv * uResolution + fract(uTime * 17.3) * 100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += grain * 0.022;

      // Filmic S-curve + soft comfortable cinema vignette
      col = mix(col, col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0)), 0.10);
      float vig = smoothstep(0.99, 0.38, dist);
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

// 11-Condition Time-of-Day Director (defaults to cohesive DARK INDUSTRIAL Western; [B] Araki Shift, [M] All!)
const atmosphere = new AtmosphereSystem(scene, renderer, sunLight, hemiLight, sunPos);
const initialMood = new URLSearchParams(window.location.search).get('mood') || 'golden';
atmosphere.applyMood(initialMood);

// Colossal Interstellar Salvador Dalí Moon suspended subtly above the desert canyon
const daliMoon = createDaliInterstellarMoon(scene);
daliMoon.syncMood(atmosphere.getCurrentMood());
let goldRushWorld = null;

let standoffMode = false;
let shiftPulse = 0;
let calloutTimer = null;

function showMangaCallout(text, colorHex = '#d9ff4d') {
  if (!elMangaCallout) return;
  elMangaCallout.textContent = text;
  elMangaCallout.style.color = colorHex;
  elMangaCallout.style.display = 'none';
  void elMangaCallout.offsetWidth; // Restart slam animation!
  elMangaCallout.style.display = 'block';
  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => { elMangaCallout.style.display = 'none'; }, 620);
}

function triggerArakiColorShift(silent = false) {
  const m = atmosphere.cycleArakiMood();
  if (daliMoon) daliMoon.syncMood(m);
  if (goldRushWorld) goldRushWorld.syncMood(m);
  if (horizonWorld) horizonWorld.syncMood(m);
  if (elHudAtmos) {
    elHudAtmos.style.color = m.accentHex || '#d9ff4d';
    elHudAtmos.style.borderColor = m.accentHex || 'rgba(217,255,77,0.5)';
  }
  frontierGradePass.uniforms.uAccentCol.value.set(m.secondaryHex || '#ff3b8d');
  shiftPulse = 1.0;
  audio.playArakiShift();
  camRumble.trigger(clock.elapsedTime, 0.55, 'pulse');
  if (!silent) {
    showMangaCallout('COLOR SHIFT!', m.accentHex || '#d9ff4d');
    showToast(`ARAKI // ${m.name}`);
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) {
    const m = atmosphere.cycleMood();
    if (daliMoon) daliMoon.syncMood(m);
    if (goldRushWorld) goldRushWorld.syncMood(m);
    if (horizonWorld) horizonWorld.syncMood(m);
    if (elHudAtmos) {
    elHudAtmos.style.color = m.accentHex || '#d9ff4d';
    elHudAtmos.style.borderColor = m.accentHex || 'rgba(217,255,77,0.5)';
  }
    frontierGradePass.uniforms.uAccentCol.value.set(m.secondaryHex || '#ff3b8d');
    shiftPulse = 0.65;
    showToast(m.name);
    audio.playChime(493.88, 0.25);
  } else if (state.mode === 'playing' && e.code === 'KeyX' && !e.repeat) {
    standoffMode = !standoffMode;
    showToast(standoffMode ? 'STANDOFF // 2.35:1' : 'EXPLORE // WIDE');
  } else if (state.mode === 'playing' && e.code === 'KeyH' && !e.repeat) {
    tripLevel = (tripLevel + 1) % 3;
    shiftPulse = tripLevel === 2 ? 0.95 : 0.45;
    showMangaCallout(TRIP_LABELS[tripLevel], tripLevel === 2 ? '#ff3b8d' : '#d9ff4d');
    showToast(`HALLUCINATION // ${TRIP_LABELS[tripLevel]}`);
  } else if (e.code === 'KeyN' && !e.repeat) {
    const on = ecstasyScore.toggle();
    showToast(on ? 'SCORE // ECSTASY OF GOLD ON' : 'SCORE // MUTED');
  } else if (e.code === 'KeyU' && !e.repeat) {
    inkMode = inkMode ? 0 : 1;
    shiftPulse = Math.max(shiftPulse, 0.55);
    showMangaCallout(inkMode ? 'SUMI-E INK!' : 'SMOOTH FILM', inkMode ? '#ffd23f' : '#9db2c7');
    showToast(inkMode ? 'ART STYLE // SF4 SUMI-E INK & BRUSH' : 'ART STYLE // CLEAN CINEMA');
  } else if (e.code === 'KeyO' && !e.repeat) {
    if (world && world.physics) {
      const on = world.physics.buildDebugWireframes(scene);
      showToast(on ? '▦ ON' : '▦ OFF');
    }
  } else if (e.code === 'KeyY' && !e.repeat) {
    toggleClayMode();
  } else if (state.mode === 'playing' && e.code === 'Tab' && !e.repeat) {
    e.preventDefault();
    triggerHorizonFocus();
    handleGuidingWind();
  }
});

function toggleClayMode() {
  clayMode = !clayMode;
  scene.traverse((obj) => {
    if (!obj.isMesh || obj === atmosphere.skyDome) return;
    if (obj.material && obj.material.isShaderMaterial && !obj.castShadow) return;
    if (clayMode) {
      if (obj.userData._origMat === undefined) obj.userData._origMat = obj.material;
      obj.material = clayOverrideMat;
    } else if (obj.userData._origMat !== undefined) {
      obj.material = obj.userData._origMat;
      delete obj.userData._origMat;
    }
  });
  const btnPipeClay = document.getElementById('btn-pipe-clay');
  if (btnPipeClay) btnPipeClay.classList.toggle('is-active', clayMode);
  showMangaCallout(clayMode ? 'CLAY MOLD!' : 'FULL PBR', clayMode ? '#d8dce2' : '#d9ff4d');
  showToast(clayMode ? '◐ CLAY MOLD' : '◐ FULL PBR');
}

function triggerHorizonFocus() {
  if (!focusScanner || !player || !horse) return;
  const originPos = state.isRiding ? horse.mesh.position : player.mesh.position;
  const mNow = atmosphere.getCurrentMood();
  const poiTargets = [];
  if (world?.collectibles) {
    for (const c of world.collectibles) {
      if (!c.collected && c.mesh) poiTargets.push({ mesh: c.mesh, yOff: 1.6, isDone: () => c.collected });
    }
  }
  if (world?.anomalies) {
    for (const a of world.anomalies) {
      if (!a.inspected && a.mesh) poiTargets.push({ mesh: a.mesh, yOff: 2.0, isDone: () => a.inspected });
    }
  }
  if (world?.beacon && world.beacon.visible) {
    poiTargets.push({ mesh: world.beacon, yOff: 3.4, isDone: () => !world.beacon.visible });
  }
  focusScanner.trigger(
    originPos,
    combatDirector ? combatDirector.enemies : [],
    poiTargets,
    new THREE.Color(mNow.accentHex || '#28e6ff').getHex()
  );
  shiftPulse = Math.max(shiftPulse, 0.42);
  audio.playChime(1046.5, 0.55);
  audio.playChime(523.25, 0.65);
  showMangaCallout('FOCUS!', '#28e6ff');
  showToast('HORIZON FOCUS // SCANNING SECTOR');
}

// --- Async Initialization: CC0 Desert HDRI + PBR Materials + GLB Hero Assets + World Life ---
let world, worldLife, frontierVfx, combatVfx, combatDirector, player, horse, npcs = [], hounds = [];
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
  elQuestStage.textContent = q.stage.replace(/\s+/g, '');
  if (elQuestTitle) elQuestTitle.textContent = q.objective.toUpperCase();
  if (elMountStatus) {
    elMountStatus.style.borderColor = state.isRiding ? 'rgba(217, 255, 77, 0.85)' : 'rgba(255, 255, 255, 0.18)';
    elMountStatus.style.color = state.isRiding ? '#d9ff4d' : 'rgba(255, 255, 255, 0.82)';
    elMountStatus.classList.toggle('is-active', state.isRiding);
    elMountStatus.classList.toggle('is-ready', state.horseUnlocked && !state.isRiding);
  }
  if (elDockTusk && combatDirector) {
    elDockTusk.classList.toggle('is-ready', combatDirector.spin >= 65);
  }
  elRelicCounter.textContent = `✦ ${state.relicCount}`;
  if (world.beacon) {
    if (q.targetPos) {
      const by = world.physics.getSupportHeight(q.targetPos.x, q.targetPos.z, 10, 20);
      world.beacon.position.set(q.targetPos.x, by + 2.8, q.targetPos.z);
      world.beacon.visible = true;
    } else {
      world.beacon.visible = false;
    }
  }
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

  if (BENCHMARK_MODE === 'beasts') {
    // 2x5 White-Mold Biomechanical Beast Studio Diorama (matching user reference sheet!)
    const benchGrp = new THREE.Group();
    scene.add(benchGrp);
    scene.background = new THREE.Color(0xd8dae0);
    scene.fog = null;
    atmosphere.skyDome.visible = false;
    if (daliMoon) daliMoon.mesh.visible = false;
    const studioFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 26),
      new THREE.MeshStandardMaterial({ color: 0xe6e7eb, roughness: 0.85, metalness: 0.04 })
    );
    studioFloor.rotation.x = -Math.PI * 0.5;
    studioFloor.receiveShadow = true;
    benchGrp.add(studioFloor);

    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xd4d6dc, roughness: 0.72, metalness: 0.08 });
    const specs = [
      // Back row (elevated shelf): Stag, Scorpion, Mammoth, Ram, Bull
      { fn: createMechStag,       x: -8.0, z: -2.6, y: 0.8, s: 1.05, ry: 0.45 },
      { fn: createMechScorpion,   x: -4.0, z: -2.6, y: 0.8, s: 1.05, ry: 0.35 },
      { fn: createMechMammoth,    x:  0.0, z: -2.6, y: 0.8, s: 0.85, ry: 0.30 },
      { fn: createMechRam,        x:  4.0, z: -2.6, y: 0.8, s: 1.10, ry: -0.35 },
      { fn: createMechBull,       x:  8.0, z: -2.6, y: 0.8, s: 1.00, ry: -0.45 },
      // Front row: Bear, Raptor, Sabretooth, Eagle
      { fn: createMechBear,       x: -6.0, z:  2.4, y: 0.0, s: 1.00, ry: 0.45 },
      { fn: createMechRaptor,     x: -2.0, z:  2.4, y: 0.0, s: 1.05, ry: 0.40 },
      { fn: createMechSabretooth, x:  2.0, z:  2.4, y: 0.0, s: 1.10, ry: -0.35 },
      { fn: createMechEagle,      x:  6.0, z:  2.4, y: 1.35, s: 0.95, ry: -0.40 },
    ];
    for (const sp of specs) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.32, 3.0), plinthMat);
      plinth.position.set(sp.x, sp.y + 0.16, sp.z);
      plinth.receiveShadow = true;
      benchGrp.add(plinth);
      const b = sp.fn(mats, { x: 0, z: 0, scale: sp.s, height: 0, patrolRadius: 0, speed: 0 });
      b.mesh.position.set(sp.x, sp.y + 0.32, sp.z);
      b.mesh.rotation.y = sp.ry;
      benchGrp.add(b.mesh);
      showcaseBeasts.push(b);
    }

    loadingFill.style.width = '100%';
    loadingScreen.classList.remove('active');
    camera.position.set(0.0, 5.4, 13.8);
    camera.lookAt(0.0, 1.8, -0.2);
    return;
  }

  if (BENCHMARK_MODE === 'pipeline') {
    // === ZERO-BUDGET CC0 ASSET PIPELINE PREVIEW (?benchmark=pipeline) ===
    // Displays fetched pipeline_preview assets when present, or verified repository CC0 HDRI/PBR/GLB fallbacks!
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
    const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js');
    const pipeDraco = new DRACOLoader();
    pipeDraco.setDecoderPath('./draco/');
    const gl = new GLTFLoader();
    gl.setDRACOLoader(pipeDraco);

    const benchGrp = new THREE.Group();
    scene.add(benchGrp);

    if (elPipelineHud) elPipelineHud.style.display = 'flex';
    const cardEls = {};
    const updateCard = (id, name, badge, ok = true) => {
      if (!elPipelineCards) return;
      if (!cardEls[id]) {
        const row = document.createElement('div');
        row.className = 'pipe-item';
        row.innerHTML = `<span class="pipe-item-name"></span><span class="pipe-item-meta"></span>`;
        elPipelineCards.appendChild(row);
        cardEls[id] = {
          nameEl: row.querySelector('.pipe-item-name'),
          metaEl: row.querySelector('.pipe-item-meta'),
        };
      }
      cardEls[id].nameEl.textContent = name;
      cardEls[id].metaEl.textContent = badge;
      cardEls[id].metaEl.className = `pipe-item-meta ${ok ? 'pipe-badge-ok' : 'pipe-badge-fb'}`;
    };

    const rgbe = new RGBELoader();
    const hdriCatalog = [
      { id: 'rogland_sunset_2k', label: 'ROGLAND SUNSET 2K (FETCHED)', url: './assets/pipeline_preview/hdris/rogland_sunset_2k.hdr', fetched: true },
      { id: 'rogland_overcast_2k', label: 'ROGLAND OVERCAST 2K (LIB)', url: './assets/library/materials/rogland_overcast_2k.hdr', fetched: false },
      { id: 'goegap_2k', label: 'GOEGAP DESERT 2K (LIB)', url: './assets/hdri/goegap_2k.hdr', fetched: false },
    ];
    let activeHdriIdx = 0;
    let activeEnvMap = null;
    const applyPipeHDRI = (idx) => {
      const spec = hdriCatalog[idx % hdriCatalog.length];
      if (elPipelineHdriName) elPipelineHdriName.textContent = `HDRI: ${spec.label}`;
      rgbe.load(
        spec.url,
        (hdr) => {
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          const pmrem = new THREE.PMREMGenerator(renderer);
          const envMap = pmrem.fromEquirectangular(hdr).texture;
          if (activeEnvMap) activeEnvMap.dispose();
          activeEnvMap = envMap;
          scene.environment = envMap;
          scene.background = hdr;
          scene.backgroundBlurriness = 0.08;
          pmrem.dispose();
          updateCard('hdri', spec.label.split(' (')[0], spec.fetched ? '2K HDRI OK' : 'LIB FALLBACK', spec.fetched);
        },
        undefined,
        () => {
          // Fetched preview HDRI missing -> cascade cleanly to repository CC0 HDRI
          if (idx + 1 < hdriCatalog.length) {
            activeHdriIdx = idx + 1;
            applyPipeHDRI(activeHdriIdx);
          } else {
            updateCard('hdri', 'Desert IBL', 'BUILTIN IBL', false);
          }
        }
      );
    };
    updateCard('hdri', 'HDRI Environment', 'LOADING...', false);
    applyPipeHDRI(0);

    // Turntable ground plinth
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x3b3632, roughness: 0.88, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    benchGrp.add(floor);

    // 3 PBR Material Preview Spheres with primary pipeline_preview + verified library fallback textures
    const texLoader = new THREE.TextureLoader();
    const matDefs = [
      {
        id: 'mat_timber',
        label: 'Weathered Timber',
        fbLabel: 'Peeling Planks (Lib)',
        x: -3.2,
        diff: './assets/pipeline_preview/textures/weathered_peeling_timber/diff.jpg',
        nor: './assets/pipeline_preview/textures/weathered_peeling_timber/nor.jpg',
        rough: './assets/pipeline_preview/textures/weathered_peeling_timber/rough.jpg',
        fbDiff: './assets/library/materials/peeling_painted_planks/diff.jpg',
        fbNor: './assets/library/materials/peeling_painted_planks/nor.jpg',
        fbRough: './assets/library/materials/peeling_painted_planks/rough.jpg',
      },
      {
        id: 'mat_concrete',
        label: 'Concrete 044D',
        fbLabel: 'Cracked Concrete (Lib)',
        x: 0.0,
        diff: './assets/pipeline_preview/textures/Concrete044D/Concrete044D_2K-JPG_Color.jpg',
        nor: './assets/pipeline_preview/textures/Concrete044D/Concrete044D_2K-JPG_NormalGL.jpg',
        rough: './assets/pipeline_preview/textures/Concrete044D/Concrete044D_2K-JPG_Roughness.jpg',
        fbDiff: './assets/library/materials/cracked_concrete_wall/diff.jpg',
        fbNor: './assets/library/materials/cracked_concrete_wall/nor_gl.jpg',
        fbRough: './assets/library/materials/cracked_concrete_wall/rough.jpg',
      },
      {
        id: 'mat_rust',
        label: 'Rust 009',
        fbLabel: 'Rusty Metal 03 (Lib)',
        x: 3.2,
        metal: 0.65,
        diff: './assets/pipeline_preview/textures/Rust009/Rust009_2K-JPG_Color.jpg',
        nor: './assets/pipeline_preview/textures/Rust009/Rust009_2K-JPG_NormalGL.jpg',
        rough: './assets/pipeline_preview/textures/Rust009/Rust009_2K-JPG_Roughness.jpg',
        fbDiff: './assets/library/materials/rusty_metal_03/diff.jpg',
        fbNor: './assets/library/materials/rusty_metal_03/nor_gl.jpg',
        fbRough: './assets/library/materials/rusty_metal_03/rough.jpg',
      },
    ];
    for (const md of matDefs) {
      updateCard(md.id, md.label, 'LOADING...', false);
      const sphMat = new THREE.MeshStandardMaterial({ metalness: md.metal || 0.08, roughness: 1.0 });
      const loadMap = (primaryUrl, fallbackUrl, slot, isColor) => {
        const tex = texLoader.load(
          primaryUrl,
          () => {
            if (slot === 'map') updateCard(md.id, md.label, '2K PBR OK', true);
          },
          undefined,
          () => {
            const fbTex = texLoader.load(fallbackUrl, () => {
              if (slot === 'map') updateCard(md.id, md.fbLabel, 'LIB FALLBACK', false);
            });
            if (isColor) fbTex.colorSpace = THREE.SRGBColorSpace;
            sphMat[slot] = fbTex;
            sphMat.needsUpdate = true;
          }
        );
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        sphMat[slot] = tex;
      };
      loadMap(md.diff, md.fbDiff, 'map', true);
      loadMap(md.nor, md.fbNor, 'normalMap', false);
      loadMap(md.rough, md.fbRough, 'roughnessMap', false);

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.36, 20), mats.darkGunmetal);
      ped.position.set(md.x, 0.18, -1.8);
      ped.castShadow = true; ped.receiveShadow = true;
      benchGrp.add(ped);

      const sph = new THREE.Mesh(new THREE.SphereGeometry(0.95, 48, 36), sphMat);
      sph.position.set(md.x, 1.35, -1.8);
      sph.castShadow = true; sph.receiveShadow = true;
      benchGrp.add(sph);
    }

    // 2 Photorealistic Props (primary pipeline_preview with verified Draco GLB / GLTF repository fallbacks)
    const propDefs = [
      {
        id: 'prop_vice',
        label: 'Bench Vice 01',
        url: './assets/pipeline_preview/models/bench_vice_01/bench_vice_01_2k.gltf',
        fbLabel: 'Compressor LOD1 (Lib)',
        fbUrl: './assets/library/machinery/old_military_compressor_lod1.glb',
        x: -1.8, z: 1.8, targetH: 0.85, fbTargetH: 1.45,
      },
      {
        id: 'prop_shelves',
        label: 'Steel Shelves 01',
        url: './assets/pipeline_preview/models/steel_frame_shelves_01/steel_frame_shelves_01_2k.gltf',
        fbLabel: 'Tool Chest 1K (Lib)',
        fbUrl: './assets/library/props/metal_tool_chest/metal_tool_chest_1k.gltf',
        x: 2.2, z: 1.4, targetH: 2.1, fbTargetH: 1.15,
      },
    ];
    const mountPipeModel = (gltf, pd, targetHeight) => {
      const root = gltf.scene;
      root.traverse((c) => {
        if (!c.isMesh) return;
        c.castShadow = true;
        c.receiveShadow = true;
        const mList = Array.isArray(c.material) ? c.material : [c.material];
        for (const m of mList) {
          if (m && typeof m.roughness === 'number' && m.roughness < 0.06) m.roughness = 0.06;
          if (m && typeof m.transmission === 'number' && m.transmission > 0) {
            m.transmission = 0; m.transparent = true; m.opacity = 0.45;
          }
        }
      });
      root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(root);
      const s = new THREE.Vector3(); b.getSize(s);
      const c = new THREE.Vector3(); b.getCenter(c);
      const sc = targetHeight / Math.max(0.05, s.y);
      const wrap = new THREE.Group();
      root.scale.setScalar(sc);
      root.position.set(-c.x * sc, -b.min.y * sc, -c.z * sc);
      wrap.add(root);
      wrap.position.set(pd.x, 0, pd.z);
      benchGrp.add(wrap);
    };
    for (const pd of propDefs) {
      updateCard(pd.id, pd.label, 'LOADING...', false);
      gl.load(
        pd.url,
        (gltf) => {
          mountPipeModel(gltf, pd, pd.targetH);
          updateCard(pd.id, pd.label, '2K GLTF OK', true);
        },
        undefined,
        () => {
          gl.load(
            pd.fbUrl,
            (fbGltf) => {
              mountPipeModel(fbGltf, pd, pd.fbTargetH);
              updateCard(pd.id, pd.fbLabel, 'LIB FALLBACK', false);
            },
            undefined,
            () => updateCard(pd.id, pd.label, 'LOAD ERR', false)
          );
        }
      );
    }

    document.getElementById('btn-pipe-hdri')?.addEventListener('click', () => {
      activeHdriIdx = (activeHdriIdx + 1) % hdriCatalog.length;
      if (hdriCatalog[activeHdriIdx].fetched) activeHdriIdx = 1;
      applyPipeHDRI(activeHdriIdx);
    });
    const btnPipeOrbit = document.getElementById('btn-pipe-orbit');
    btnPipeOrbit?.addEventListener('click', () => {
      pipeOrbitPaused = !pipeOrbitPaused;
      btnPipeOrbit.textContent = pipeOrbitPaused ? 'RESUME ORBIT' : 'PAUSE ORBIT';
    });
    document.getElementById('btn-pipe-clay')?.addEventListener('click', () => toggleClayMode());

    loadingFill.style.width = '100%';
    loadingScreen.classList.remove('active');
    camera.position.set(0.0, 2.6, 8.2);
    camera.lookAt(0.0, 1.3, 0.0);
    return;
  }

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
  world = await buildWorld(scene, mats, state.quality, perf, (p) => {
    loadingFill.style.width = `${Math.round(45 + p * 35)}%`;
  });
  worldLife = createWorldLife(scene, state.quality);
  frontierVfx = createFrontierVfx(scene, sunPos);
  goldRushWorld = buildGoldRushAndSpiritWorld(scene, world.physics);
  goldRushWorld.syncMood(atmosphere.getCurrentMood());
  burningEffigy = buildBurningHorseEffigy(scene, mats, { x: 9.6, z: 23.5 }, world.physics);
  horizonWorld = buildHorizonWorld(scene, mats);
  horizonWorld.syncMood(atmosphere.getCurrentMood());
  focusScanner = createFocusScanner(scene);
  combatVfx = createCombatVfx(scene);
  combatDirector = new CombatDirector({
    scene,
    combatVfx,
    audio,
    onCallout: showMangaCallout,
    onToast: showToast,
    onColorShiftPulse: (amt) => { shiftPulse = Math.max(shiftPulse, amt); },
    onCameraShake: (amt, type) => { camRumble.trigger(clock.elapsedTime, amt, type); },
  });
  raceDirector = new RaceDirector({
    scene,
    terrainHeightFn: getTerrainHeight,
    audio,
    onCallout: showMangaCallout,
    onToast: showToast,
    onBoost: () => {
      shiftPulse = Math.max(shiftPulse, 0.55);
      if (combatDirector) combatDirector.spin = Math.min(combatDirector.maxSpin, combatDirector.spin + 20);
      camRumble.trigger(clock.elapsedTime, 0.45, 'pulse');
    },
    onFinish: ({ time, bestTime, isPB, rank }) => {
      state.relicCount += 2;
      if (combatDirector) combatDirector.spin = combatDirector.maxSpin;
      updateQuestHUD();
      saveProgress(true);
      showToast(`FINISH (${rank === 1 ? '1ST' : `${rank}ND`}) · ${time.toFixed(2)}s${isPB ? ' // NEW BEST!' : ` · BEST ${bestTime.toFixed(2)}s`} (+2✦)`);
      if (elDockRace) elDockRace.classList.remove('is-active');
    },
  });
  loadingFill.style.width = '82%';

  // Load Mixamo Skeletal Chrome Gunslinger & Sculpted Galloping Chrome Horse
  player = await createPlayerCharacter(mats);
  const startX = 0, startZ = 25;
  player.mesh.position.set(startX, world.physics.getSupportHeight(startX, startZ, 5, 10), startZ);
  player.mesh.rotation.y = Math.PI;
  scene.add(player.mesh);
  microActions = createMicroActionsController(player.mesh);

  horse = await createChromeHorse(mats);
  sbrHorseMold = applySBRHorseMold(horse.mesh, mats);
  const hx0 = 34.0, hz0 = -14.0;
  horse.mesh.position.set(hx0, world.physics.getSupportHeight(hx0, hz0, 5, 10), hz0);
  horse.mesh.rotation.y = -Math.PI * 0.68;
  scene.add(horse.mesh);

  // Build 8 Distinct NPCs — adorn 2 plaza guardians as Heroic Spiritual Warriors (eagle-feather war-bonnet & woven spirit mantle!)
  npcs = NPC_SPECS.map((spec, idx) => {
    const npcObj = createChromeNPC(spec, mats);
    const ny = world.physics.getSupportHeight(spec.x, spec.z, 12.0, 20.0);
    npcObj.mesh.position.set(spec.x, ny, spec.z);
    npcObj.mesh.rotation.y = spec.rotY;
    if (idx === 1 || idx === 5) {
      adornSpiritualWarrior(npcObj.mesh, idx === 1 ? 'keeper' : 'scout');
    }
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

  // Friendly Town Sentinel Hound (patrols Plaza calmly; reacts to [1] Wave)
  const townHound = createMechanicalHound(mats, { x: 6.0, z: -18.5, patrolRadius: 3.5 });
  townHound.mesh.position.y = world.physics.getSupportHeight(6.0, -18.5, 4, 8);
  scene.add(townHound.mesh);

  // 3 Hostile Mechanical Frontier Duelists stationed along landmark approaches ([T] summons full duel wave anytime)
  const hound1 = createMechanicalHound(mats, { x: 63.0, z: 31.0, patrolRadius: 6.5 });
  hound1.mesh.position.y = world.physics.getSupportHeight(63.0, 31.0, 4, 8);
  scene.add(hound1.mesh);
  const hound2 = createMechanicalHound(mats, { x: -12.0, z: -57.0, patrolRadius: 6.5 });
  hound2.mesh.position.y = world.physics.getSupportHeight(-12.0, -57.0, 4, 8);
  scene.add(hound2.mesh);
  const bossHound = createMechanicalHound(mats, { x: -36.0, z: -70.0, patrolRadius: 7.5 });
  bossHound.mesh.scale.setScalar(1.38);
  bossHound.mesh.position.y = world.physics.getSupportHeight(-36.0, -70.0, 4, 8);
  scene.add(bossHound.mesh);
  hounds.push(townHound, hound1, hound2, bossHound);

    if (combatDirector) {
      combatDirector.registerEnemy(hound1, { name: 'SULPHUR STALKER', maxHp: 115, maxPosture: 90, baseScale: 1.0 });
      combatDirector.registerEnemy(hound2, { name: 'CANYON INTERCEPTOR', maxHp: 115, maxPosture: 90, baseScale: 1.0 });
      combatDirector.registerEnemy(bossHound, { name: 'EL DORADO // GOLD BARON', isBoss: true, maxHp: 240, maxPosture: 130, baseScale: 1.38 });
    }

    // Multi-Stage Biome Portal Manager (Desert Frontier <-> Chrome Jungle <-> Aztec Sun-Citadel <-> Mars Meridian)
    stageManager = new StageManager({
      scene,
      world,
      mats,
      atmosphere,
      horizonWorld,
      burningEffigy,
      goldRushWorld,
      daliMoon,
      worldLife,
      getNpcs: () => npcs,
      getHounds: () => hounds,
      onStageChange: (stageDef) => {
        if (raceDirector && raceDirector.active) raceDirector.stop(false);
        camYaw = 0;
        camPitch = 0.08;
        smoothLookReady = false;
        velY = 0;
        shiftPulse = 1.0;
        audio.playMeridianChord();
        camRumble.trigger(clock.elapsedTime, 0.75, 'pulse');
        showMangaCallout(stageDef.name, stageDef.accentHex);
        showToast(`${stageDef.name} // ${stageDef.subtitle}${stageDef.id === 'mars' ? ' (LOW GRAVITY)' : ''}`);
      },
      onRelicCollect: (relic) => {
        state.relicCount++;
        state.inventory.push({ id: relic.id, name: relic.name, desc: 'Recovered via Meridian Portal run-through.' });
        if (combatDirector) combatDirector.spin = Math.min(combatDirector.maxSpin, combatDirector.spin + 22);
        audio.playChime(880, 0.28);
        poseFlash = Math.max(poseFlash, 0.45);
        showMangaCallout('+1 RELIC ✦', stageManager.getActiveStageDef().accentHex);
        showToast(`COLLECTED ${relic.name.toUpperCase()}`);
        updateQuestHUD();
        saveProgress(true);
      },
    });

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
    showToast('ARGENTUM UNLOCKED · [F]'); audio.playChime(659.25, 0.35); saveProgress(true);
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
let camYaw = 0, camPitch = 0.01, velY = 0, isGrounded = true;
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
  state.horseUnlocked = true; // Instant mount/whistle ergonomics (no artificial lockout)
  if (distToHorse < 4.5) {
    state.isRiding = true; horseCalled = false;
    audio.playChime(440, 0.2);
    showToast('MOUNTED · ARGENTUM');
    updateQuestHUD();
  } else {
    horseCalled = true;
    audio.playWhistle();
    showToast('ARGENTUM CALLED');
  }
}

function triggerDesertRace() {
  if (!raceDirector || !world || !player || !horse) return;
  if (stageManager && stageManager.currentStage !== 'desert') {
    stageManager.enterStage('desert', state.isRiding ? horse.mesh : player.mesh, player.mesh, horse.mesh, state.isRiding);
  }
  const started = raceDirector.toggle(horse.mesh, player.mesh, world.physics, () => {
    state.horseUnlocked = true;
    state.isRiding = true;
    horseCalled = false;
    isCrouching = false;
    smoothSpeed = 0;
    velY = 0;
    isGrounded = true;
    updateQuestHUD();
  });
  if (elDockRace) elDockRace.classList.toggle('is-active', started);
  if (started) {
    camYaw = horse.mesh.rotation.y + Math.PI;
    camPitch = 0.09;
    smoothLookReady = false;
  } else if (elRaceHud) {
    elRaceHud.style.display = 'none';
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
  if (!frontierVfx || !world || !player || !horse || shotCooldown > 0) return;
  shotCooldown = 0.34;
  player.triggerAction('DRAW_AIM', 0.55);
  const actorPos = (state.isRiding ? horse.mesh : player.mesh).position;
  const origin = actorPos.clone();
  origin.y += state.isRiding ? 2.15 : 1.55;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  // Subtle homing assist toward nearest active enemy for effortless Steel Ball Run curve shots!
  const aimTarget = combatDirector ? combatDirector.getActiveTarget(actorPos) : null;
  if (aimTarget) {
    const toE = aimTarget.obj.mesh.position.clone().add(new THREE.Vector3(0, 0.9, 0)).sub(origin).normalize();
    if (toE.dot(dir) > 0.35) dir.copy(toE);
  }
  origin.addScaledVector(dir, 0.8);
  audio.playChime(880, 0.14);
  camRumble.trigger(clock.elapsedTime, 0.38, 'pulse');
  poseFlash = Math.max(poseFlash, 0.45);
  const enemyTargets = combatDirector
    ? combatDirector.enemies.filter((e) => !e.dead && e.state !== 'DYING').map((e) => ({
      id: e.id,
      mesh: e.obj.mesh,
      radius: e.isBoss ? 1.85 : 1.35,
      onHit: (isRicochetHit) => {
        combatDirector.applySpinShotHit(e, dir, isRicochetHit);
        return null;
      },
    }))
    : [];
  const allTargets = [...(world.shootables || []), ...enemyTargets];
  frontierVfx.spawnGoldenSpinShot(origin, dir, allTargets, (target, msg, isRicochet) => {
    if (isRicochet) {
      audio.playRicochet();
      showMangaCallout('RICOCHET!', '#28e6ff');
    }
    audio.playChime(target.id === 'belfry_bell' ? 523.25 : 1046.5, 0.42);
    camRumble.trigger(clock.elapsedTime, 0.65, 'land');
    poseFlash = 0.85;
    if (msg) showToast(msg);
  });
}

renderer.domElement.addEventListener('mousedown', (e) => {
  if (state.mode !== 'playing') return;
  audio.init();
  if (e.button === 0 && combatDirector && player && horse) {
    const mood = atmosphere.getCurrentMood();
    const actorMesh = state.isRiding ? horse.mesh : player.mesh;
    combatDirector.triggerAttack(actorMesh, player, camera, mood.accentHex, mood.secondaryHex, state.isRiding);
  } else if (e.button === 2 && !state.isRiding && combatDirector) {
    combatDirector.triggerParry(player);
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
  const inDesert = !stageManager || stageManager.currentStage === 'desert';
  if (inDesert && Math.hypot(actorPos.x - world.obeliskPos.x, actorPos.z - world.obeliskPos.z) < 9.5 && state.questStep >= 5 && state.questStep < 6) {
    return { type: 'meridian', label: 'Inspect the Silver Meridian Obelisk' };
  }
  if (inDesert && world.interactiveProps) {
    for (const pr of world.interactiveProps) {
      if (Math.hypot(actorPos.x - pr.x, actorPos.z - pr.z) < 3.2) {
        return { type: 'prop', target: pr, label: pr.label };
      }
    }
  }
  if (!state.isRiding) {
    if (inDesert) {
      for (const npc of npcs) {
        if (Math.hypot(actorPos.x - npc.obj.mesh.position.x, actorPos.z - npc.obj.mesh.position.z) < 4.0) {
          return { type: 'npc', target: npc, label: `Talk to ${npc.spec.name}` };
        }
      }
    }
    if (Math.hypot(actorPos.x - horse.mesh.position.x, actorPos.z - horse.mesh.position.z) < 4.2) {
      return { type: 'mount', label: 'Mount Argentum' };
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
    if (pr.isPiano && audio.playPianoRiff) {
      audio.playPianoRiff();
    } else {
      audio.playChime(pr.soundFreq || 587, 0.35);
    }
    showToast(pr.toastMsg);
  } else if (it.type === 'mount' || it.type === 'dismount') {
    handleHorseAction();
  } else if (it.type === 'meridian') {
    state.questStep = 6; state.mode = 'ending';
    if (document.pointerLockElement) document.exitPointerLock();
    audio.playMeridianChord(); updateQuestHUD(); saveProgress(true);
    endingModal.style.display = 'flex';
  }
}

function triggerJoJoPose(elapsedNow = clock.elapsedTime) {
  if (!player || state.isRiding) return;
  player.triggerJoJoPose(2.4);
  poseCamTimer = 2.2;
  poseFlash = 0.95;
  audio.playChime(659.25, 0.35);
  audio.playChime(987.77, 0.28);
  camRumble.trigger(elapsedNow, 0.48, 'pulse');
  if (frontierVfx) frontierVfx.spawnDustBurst(player.mesh.position, 6, 1.25, 0xffd66b);
  showToast('✦ GOLDEN SPIN POSE ✦');
}

const _respawnCamFwd = new THREE.Vector3();
function triggerDuelTrial() {
  if (!combatDirector || !player || !horse || !world) return;
  const originPos = state.isRiding ? horse.mesh.position : player.mesh.position;
  camera.getWorldDirection(_respawnCamFwd);
  combatDirector.respawnWave(
    originPos,
    _respawnCamFwd,
    (x, z, y, step) => world.physics.getSupportHeight(x, z, y, step)
  );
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
  audio.init();
  ecstasyScore.start();
  if (isContinue) loadProgress();
  titleScreen.classList.remove('active'); hud.style.display = 'block';
  elTutorial.style.display = 'block'; setTimeout(() => { elTutorial.style.display = 'none'; }, 10000);
  state.mode = 'playing';
  introTimer = 0; // Trigger authored NSP speedField camera fly-in hand-off!
  introWindTriggered = false;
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

elHudAtmos?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.mode === 'playing') triggerArakiColorShift(false);
});
elMountStatus?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.mode === 'playing') handleHorseAction();
});
elRelicCounter?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.mode === 'playing') openInventory();
});
document.querySelectorAll('.icon-dock .ico-cap[data-action]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.mode !== 'playing') return;
    audio.init();
    const act = btn.dataset.action;
    if (act === 'attack' && combatDirector && player && horse) {
      const mNow = atmosphere.getCurrentMood();
      const actorMesh = state.isRiding ? horse.mesh : player.mesh;
      combatDirector.triggerAttack(actorMesh, player, camera, mNow.accentHex, mNow.secondaryHex, state.isRiding);
    } else if (act === 'parry' && !state.isRiding && combatDirector && player) {
      combatDirector.triggerParry(player);
    } else if (act === 'spin') {
      if (!state.isRiding && combatDirector && combatDirector.spin >= 65) {
        combatDirector.triggerInfiniteRotation(player, () => triggerArakiColorShift(true));
      } else {
        fireGoldenSpin();
      }
    } else if (act === 'focus') {
      triggerHorizonFocus();
      handleGuidingWind();
    } else if (act === 'race') {
      triggerDesertRace();
    } else if (act === 'duel') {
      triggerDuelTrial();
    } else if (act === 'palette') {
      triggerArakiColorShift(false);
    } else if (act === 'score') {
      const on = ecstasyScore.toggle();
      showToast(on ? 'SCORE // ECSTASY OF GOLD ON' : 'SCORE // MUTED');
    }
  });
});

document.getElementById('sel-quality').addEventListener('change', (e) => {
  state.quality = e.target.value;
  const isHigh = state.quality === 'high';
  renderer.setPixelRatio(isHigh ? Math.min(window.devicePixelRatio, 1.25) : 1);
  gtaoPass.enabled = isHigh;
  bloomPass.enabled = isHigh;
  sunLight.shadow.mapSize.set(isHigh ? 2048 : 1024, isHigh ? 2048 : 1024);
  sunLight.shadow.map?.dispose(); sunLight.shadow.map = null;
  showToast(`GRAPHICS SET TO ${state.quality.toUpperCase()}`);
});
document.getElementById('rng-camdist').addEventListener('input', (e) => { state.camDistance = parseFloat(e.target.value); });
document.getElementById('chk-audio').addEventListener('change', (e) => {
  state.audioEnabled = e.target.checked;
  audio.setEnabled(e.target.checked);
  ecstasyScore.setEnabled(e.target.checked);
});

const _origGtaoSetSize = gtaoPass.setSize.bind(gtaoPass);
gtaoPass.setSize = (w, h) => _origGtaoSetSize(Math.floor(w * 0.35), Math.floor(h * 0.35));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  frontierGradePass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});

// --- Main Loop ---
const clock = new THREE.Clock();
const _tmpZeroOrigin = new THREE.Vector3(0, 0, 0);
const _tmpChimneyPos = new THREE.Vector3(18.6, 12.6, -23.2);
const _tmpFoundryPos = new THREE.Vector3(29.8, 16.0, 15.8);
const _tmpDlgToNpc = new THREE.Vector3();
const _tmpDlgSide = new THREE.Vector3();
const _tmpDlgCam = new THREE.Vector3();
const _tmpDlgLook = new THREE.Vector3();
const _tmpFwd = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpMoveDir = new THREE.Vector3();
const _tmpNormDir = new THREE.Vector3();
const _tmpLookTarget = new THREE.Vector3();
const _tmpRawCam = new THREE.Vector3();

function renderAndRecord(frameDt, elapsed, activeNPCCount = 0) {
  renderer.info.reset();
  composer.render();
  perf.recordFrame(frameDt, elapsed, activeNPCCount);
}

function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  const timeScale = combatDirector && state.mode === 'playing' ? combatDirector.getTimeScale(rawDt) : 1.0;
  const dt = rawDt * timeScale;
  const elapsed = clock.elapsedTime;

  if (state.mode === 'benchmark') {
    if (BENCHMARK_MODE === 'beasts') {
      for (let i = 0; i < showcaseBeasts.length; i++) showcaseBeasts[i].update(rawDt, elapsed, true);
      camera.position.set(Math.sin(elapsed * 0.16) * 2.2, 5.2, 13.6);
      camera.lookAt(0.0, 1.8, -0.2);
      renderAndRecord(rawDt, elapsed, 0);
      return;
    }

    if (BENCHMARK_MODE === 'pipeline') {
      if (!pipeOrbitPaused) pipeOrbitAngle += rawDt * 0.18;
      camera.position.set(Math.sin(pipeOrbitAngle) * 8.4, 2.4, Math.cos(pipeOrbitAngle) * 8.4);
      camera.lookAt(0.0, 1.25, -0.2);
      if (daliMoon) daliMoon.update(elapsed, _tmpZeroOrigin, camera.position);
      renderAndRecord(rawDt, elapsed, 0);
      return;
    }

    if (BENCHMARK_MODE === 'approval') {
      if (worldLife) worldLife.update(dt, elapsed, player ? player.mesh.position : _tmpZeroOrigin);
      if (player) player.updateAnimation(dt, 0, true, false, 0, false, 0.55);
      if (horse) horse.updateAnimation(dt, 0);
      for (let i = 0; i < npcs.length; i++) npcs[i].obj.updateIdle(elapsed, i, player ? player.mesh.position : null);
      camera.position.set(0.0, 3.2, 10.4);
      camera.lookAt(0.0, 1.9, -2.5);
      renderAndRecord(rawDt, elapsed, npcs.length);
      return;
    }
    if (BENCHMARK_MODE === 'worldlife' || BENCHMARK_MODE === 'curated') {
      if (worldLife) worldLife.update(dt, elapsed, player ? player.mesh.position : _tmpZeroOrigin);
      if (player) player.updateAnimation(dt, 6.2, true, false, 0);
      if (horse) horse.updateAnimation(dt, 16.5);
      for (let i = 0; i < npcs.length; i++) npcs[i].obj.updateIdle(elapsed, i, player ? player.mesh.position : null);
      const a = Math.sin(elapsed * 0.22) * 0.28;
      camera.position.set(Math.sin(a) * 10.8, 3.0, Math.cos(a) * 10.8);
      camera.lookAt(0.0, 1.9, -2.5);
      renderAndRecord(rawDt, elapsed, npcs.length);
      return;
    }
    const a = elapsed * 0.22;
    camera.position.set(1.2 + Math.sin(a) * 5.6, 2.05, 1.3 + Math.cos(a) * 5.6);
    camera.lookAt(1.2, 1.05, 1.0);
    renderAndRecord(rawDt, elapsed, 0);
    return;
  }

  let activeNPCCount = 0;
  if (world) {
    for (const fn of world.animatables) fn(dt, elapsed);
    const focusPos = state.mode === 'playing' && player && horse
      ? (state.isRiding ? horse.mesh.position : player.mesh.position)
      : _tmpZeroOrigin;

    // Adaptive Distance-Scaled NPC Simulation:
    //  < 45m: full 60Hz skeletal animation + patrol + shadow casting
    //  45..95m: throttled 15Hz animation + shadow casting disabled
    //  > 95m: suspended skeletal skinning + hidden (massive CPU/GPU savings!)
    const pPos = player ? player.mesh.position : null;
    const inDesertStage = !stageManager || stageManager.currentStage === 'desert';
    const throttleTick = Math.floor(elapsed * 15) !== Math.floor((elapsed - dt) * 15);
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (!inDesertStage) {
        npc.obj.mesh.visible = false;
        continue;
      }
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
          frontierVfx.spawnDustBurst(_tmpChimneyPos, 1, 1.35, 0x5c5854);
          frontierVfx.spawnDustBurst(_tmpFoundryPos, 1, 1.65, 0xff9a44);
        }
      }
    }
    // Update Articulated Mechanical Frontier Hounds (patrol, scent-track, investigate & react to Silas!)
    for (let hi = 0; hi < hounds.length; hi++) {
      hounds[hi].update(dt, elapsed, focusPos, smoothSpeed, world.physics);
    }
    atmosphere.update(elapsed, focusPos);
    if (daliMoon) daliMoon.update(elapsed, focusPos, camera.position);
    if (goldRushWorld) goldRushWorld.update(elapsed);
  }
  if (shotCooldown > 0) shotCooldown -= rawDt;
  if (poseCamTimer > 0) poseCamTimer = Math.max(0, poseCamTimer - rawDt);
  if (poseFlash > 0) poseFlash = Math.max(0, poseFlash - rawDt * 2.4);
  if (shiftPulse > 0) shiftPulse = Math.max(0, shiftPulse - rawDt * 2.1);
  if (combatVfx) combatVfx.update(dt);
  const activeMoodNow = atmosphere.getCurrentMood();
  const beatPulse = ecstasyScore.getBeatPulse();
  if (burningEffigy) burningEffigy.update(dt, elapsed, beatPulse);
  if (sbrHorseMold) sbrHorseMold.update(elapsed, state.isRiding ? smoothSpeed : 0);
  if (horizonWorld) horizonWorld.update(dt, elapsed, beatPulse);
  if (focusScanner) focusScanner.update(dt, elapsed);
  frontierGradePass.uniforms.uTime.value = elapsed;
  frontierGradePass.uniforms.uPoseFlash.value = poseFlash;
  frontierGradePass.uniforms.uShiftPulse.value = shiftPulse;
  frontierGradePass.uniforms.uArakiAmt.value = activeMoodNow.isAraki ? 0.55 : 0.0;
  frontierGradePass.uniforms.uTripLevel.value = tripLevel;
  frontierGradePass.uniforms.uInkAmt.value = inkMode;
  frontierGradePass.uniforms.uBeat.value = beatPulse;
  frontierGradePass.uniforms.uImpactLines.value = Math.min(1.0, Math.max(shiftPulse, poseFlash));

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
      _tmpDlgToNpc.subVectors(npcPos, pPos).setY(0).normalize();
      _tmpDlgSide.set(-_tmpDlgToNpc.z, 0, _tmpDlgToNpc.x);
      _tmpDlgCam
        .copy(pPos)
        .addScaledVector(_tmpDlgToNpc, -2.1)
        .addScaledVector(_tmpDlgSide, 1.35);
      _tmpDlgCam.y = pPos.y + 1.85;
      _tmpDlgLook.set(
        (pPos.x + npcPos.x * 2) / 3,
        npcPos.y + 1.55,
        (pPos.z + npcPos.z * 2) / 3
      );
      camera.position.lerp(_tmpDlgCam, Math.min(1, dt * 5.5));
      camera.lookAt(_tmpDlgLook);
    }
    input.clearEdges();
    renderAndRecord(rawDt, elapsed, activeNPCCount);
    return;
  }

  if (state.mode === 'title') {
    if (player) player.updateAnimation(dt, 0, true, false, 0);
    if (horse) horse.updateAnimation(dt, 0);
    const a = elapsed * 0.12;
    camera.position.set(Math.sin(a) * 28, 10.5 + Math.sin(a * 0.6) * 1.5, 24 + Math.cos(a) * 16);
    camera.lookAt(0, 5.2, -4);
    input.clearEdges();
    renderAndRecord(rawDt, elapsed, activeNPCCount);
    return;
  }

  if (state.mode === 'playing' && world && player && horse) {
    // Keep symbol-based HUD icon badges tinted cleanly (zero redundant text overwrite!)
    if (elHudAtmos) {
      const mNow = atmosphere.getCurrentMood();
      elHudAtmos.style.color = mNow.accentHex || '#d9ff4d';
      elHudAtmos.style.borderColor = mNow.accentHex || 'rgba(217,255,77,0.5)';
    }

    // Analog Right-Stick Camera Orbit
    if (input.camDeltaX !== 0 || input.camDeltaY !== 0) {
      camYaw -= input.camDeltaX;
      camPitch = Math.max(-0.22, Math.min(1.02, camPitch + input.camDeltaY));
    }

    // Context-sensitive button actions + Phantom Blade Zero × Steel Ball Run combat controls!
    if (input.consume('interact')) tryInteract();
    if (input.consume('horseAction')) handleHorseAction();
    if (input.consume('guidingWind')) handleGuidingWind();
    if (input.consume('arakiShift')) triggerArakiColorShift(false);
    if (input.consume('respawnWave')) triggerDuelTrial();
    if (input.consume('race')) triggerDesertRace();
    if (input.consume('attack') && combatDirector) {
      const mNow = atmosphere.getCurrentMood();
      const actorMesh = state.isRiding ? horse.mesh : player.mesh;
      combatDirector.triggerAttack(actorMesh, player, camera, mNow.accentHex, mNow.secondaryHex, state.isRiding);
    }
    if (input.consume('parry') && !state.isRiding && combatDirector) {
      combatDirector.triggerParry(player);
    }
    if (input.consume('spin')) {
      if (!state.isRiding && combatDirector && combatDirector.spin >= 65) {
        combatDirector.triggerInfiniteRotation(player, () => triggerArakiColorShift(true));
      } else {
        fireGoldenSpin();
      }
    }
    if (input.consume('ultimate') && !state.isRiding && combatDirector) {
      combatDirector.triggerInfiniteRotation(player, () => triggerArakiColorShift(true));
    }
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
      triggerJoJoPose(elapsed);
    }

    const isAiming = input.aim && !state.isRiding;

    // Auto-open hinged & swinging interior doors when player walks up to them!
    if (world.doors) {
      const aPos = state.isRiding ? horse.mesh.position : player.mesh.position;
      for (const d of world.doors) {
        d.isOpen = Math.hypot(aPos.x - d.x, aPos.z - d.z) < 3.4;
      }
    }

    _tmpFwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    _tmpRight.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
    _tmpMoveDir.set(0, 0, 0)
      .addScaledVector(_tmpFwd, input.moveY)
      .addScaledVector(_tmpRight, input.moveX);

    const inputMag = Math.min(1, _tmpMoveDir.length());
    const hasInput = inputMag > 0.05;
    const raceBoostAdd = (raceDirector && raceDirector.active && raceDirector.boostTimer > 0) ? 8.5 : 0;
    // Always-Run Ergonomics: WASD immediately runs briskly on foot & gallops smoothly on horseback (no Shift toggle!)
    const maxSpeed = state.isRiding
      ? (22.5 * inputMag + raceBoostAdd)
      : (isCrouching ? 3.4 * inputMag : isAiming ? 4.2 * inputMag : 10.6 * inputMag);
    const actor = state.isRiding ? horse.mesh : player.mesh;

    // Frontier Ghoststep Dodge (on foot) & Mounted Spur Dash ([C] / Circle)
    if (dodgeCooldown > 0) dodgeCooldown -= dt;
    if (dodgeTimer > 0) dodgeTimer -= dt;
    if (input.consume('dodge') && isGrounded && dodgeCooldown <= 0) {
      if (combatDirector && !combatDirector.consumeDodgeStamina()) {
        showToast('LOW STAMINA');
      } else {
        dodgeTimer = state.isRiding ? 0.34 : 0.30;
        dodgeCooldown = state.isRiding ? 0.72 : 0.62;
        if (hasInput) dodgeDir.copy(_tmpMoveDir).normalize();
        else dodgeDir.set(Math.sin(actor.rotation.y), 0, Math.cos(actor.rotation.y));
        audio.playDodge();
        camRumble.trigger(elapsed, state.isRiding ? 0.58 : 0.45, 'land');
        if (frontierVfx) frontierVfx.spawnDustBurst(actor.position, state.isRiding ? 8 : 5, state.isRiding ? 1.45 : 1.15);
        if (state.isRiding) showMangaCallout('SPUR DASH!', '#d9ff4d');
        if (combatDirector) {
          const mNow = atmosphere.getCurrentMood();
          combatDirector.onPlayerDodge(actor.position, actor.rotation.y, mNow.secondaryHex || '#28d6e8');
        }
      }
    }

    const isDodging = dodgeTimer > 0;
    const targetSpeed = isDodging ? (state.isRiding ? 28.5 : 15.5) : (hasInput ? maxSpeed : 0);
    const accelRate = isDodging ? 22.0 : (hasInput ? (state.isRiding ? 5.2 : 9.5) : (state.isRiding ? 6.5 : 13.0));
    smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, targetSpeed, 1 - Math.exp(-accelRate * dt));

    let turnRate = 0;
    const activeDir = isDodging ? dodgeDir : _tmpMoveDir;
    if (isDodging || hasInput) {
      _tmpNormDir.copy(activeDir).normalize();
      const targetYaw = Math.atan2(_tmpNormDir.x, _tmpNormDir.z);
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
    if ((!stageManager || stageManager.currentStage === 'desert') && horizonWorld && horizonWorld.resolveCollision) {
      horizonWorld.resolveCollision(actor.position, actorRadius);
    }

    const stageDefNow = stageManager ? stageManager.getActiveStageDef() : { gravity: 22.0, jumpImpulse: 8.4, horseJump: 9.8 };
    const groundY = world.physics.getSupportHeight(actor.position.x, actor.position.z, actor.position.y, stepUpH);
    if (input.consume('jump') && isGrounded) {
      isCrouching = false;
      velY = state.isRiding ? stageDefNow.horseJump : stageDefNow.jumpImpulse;
      isGrounded = false;
      fallPeakY = actor.position.y;
    }
    velY -= stageDefNow.gravity * dt;
    actor.position.y += velY * dt;
    if (!isGrounded && actor.position.y > fallPeakY) fallPeakY = actor.position.y;
    if (actor.position.y <= groundY) {
      if (!wasGroundedMain) {
        const dropH = fallPeakY - groundY;
        if (!state.isRiding && dropH > 2.2) {
          player.triggerStumble(0.65);
          showToast('STUMBLE · RECOVER');
          camRumble.trigger(elapsed, 1.35, 'land');
          if (microActions) microActions.onLand(1.4);
        } else {
          camRumble.trigger(elapsed, state.isRiding ? 1.1 : 0.75, 'land');
          if (microActions) microActions.onLand(Math.min(1.0, Math.max(0.35, dropH * 0.6)));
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
    if (player.setSpinCharge && combatDirector) {
      player.setSpinCharge(combatDirector.spin / combatDirector.maxSpin);
    }
    if (state.isRiding) {
      horse.updateAnimation(dt, smoothSpeed, true, 0);
      const rm = horse.getRiderMotion ? horse.getRiderMotion() : { yOff: 0, pitch: 0, roll: 0 };
      player.mesh.position.copy(horse.mesh.position);
      player.mesh.position.y += horse.seatOffset.y + rm.yOff;
      player.mesh.rotation.y = horse.mesh.rotation.y;
      player.updateAnimation(dt, smoothSpeed, true, true, turnRate, isDodging, windStr, false, false, beatPulse);
    } else {
      horse.updateAnimation(dt, horseAutoSpeed);
      player.updateAnimation(dt, smoothSpeed, isGrounded, false, turnRate, isDodging, windStr, isCrouching, isAiming, beatPulse);
      if (microActions) {
        const nearThreat = combatDirector ? combatDirector.getActiveTarget(player.mesh.position) : null;
        let lookPos = nearThreat ? nearThreat.obj.mesh.position : null;
        if (!lookPos && npcs.length > 0) {
          let bestD = 12;
          for (const n of npcs) {
            const d = n.obj.mesh.position.distanceTo(player.mesh.position);
            if (d < bestD) { bestD = d; lookPos = n.obj.mesh.position; }
          }
        }
        microActions.update(dt, elapsed, {
          speed: smoothSpeed,
          turnRate,
          isGrounded,
          isRiding: false,
          lookTargetPos: lookPos,
        });
      }
    }

    // Update Phantom Blade Zero × Steel Ball Run combat director & live HUD gauges (foot or mounted!)
    if (combatDirector) {
      combatDirector.update(dt, elapsed, actor, camera, world.physics);
      if (elVitalHpFill) elVitalHpFill.style.width = `${Math.max(0, (combatDirector.hp / combatDirector.maxHp) * 100)}%`;
      const spinPct = Math.max(0, (combatDirector.spin / combatDirector.maxSpin) * 100);
      if (elVitalSpinFill) elVitalSpinFill.style.width = `${spinPct}%`;
      if (elVitalStaminaFill) elVitalStaminaFill.style.width = `${Math.max(0, (combatDirector.stamina / combatDirector.maxStamina) * 100)}%`;
      const spinReady = combatDirector.spin >= 65;
      if (elSpinReadyTag) elSpinReadyTag.style.display = spinReady ? 'inline-block' : 'none';
      if (elDockTusk) elDockTusk.classList.toggle('is-ready', spinReady);

      const sr = combatDirector.getStyleRank();
      if (elStyleRank) {
        const showStyle = combatDirector.stylePoints > 20 || combatDirector.hitCombo > 0;
        elStyleRank.style.display = showStyle ? 'flex' : 'none';
        if (showStyle) {
          elStyleLetter.textContent = sr.rank;
          elStyleLetter.style.color = sr.color;
          elStyleLabel.textContent = sr.label;
          elStyleCombo.textContent = `${combatDirector.hitCombo} HIT`;
        }
      }

      const activeEnemy = (raceDirector && raceDirector.active) ? null : combatDirector.getActiveTarget(actor.position);
      if (elEnemyBar) {
        if (activeEnemy) {
          elEnemyBar.style.display = 'block';
          elEnemyName.textContent = activeEnemy.name;
          elEnemyState.textContent = activeEnemy.state === 'STAGGERED' ? 'BREAK!' : activeEnemy.state === 'TELEGRAPH' ? 'DEFLECT!' : '';
          elEnemyHpFill.style.width = `${Math.max(0, (activeEnemy.hp / activeEnemy.maxHp) * 100)}%`;
          elEnemyPostureFill.style.width = `${Math.max(0, (activeEnemy.posture / activeEnemy.maxPosture) * 100)}%`;
        } else {
          elEnemyBar.style.display = 'none';
        }
      }
    }

    // Automatic Run-Through Collection for Desert Collectibles & Anomalies (zero stop-and-press-E!)
    if (!stageManager || stageManager.currentStage === 'desert') {
      for (const col of world.collectibles) {
        if (!col.collected && Math.hypot(actor.position.x - col.x, actor.position.z - col.z) < 2.8) {
          col.collected = true; col.mesh.visible = false;
          state.collectedIds.push(col.id);
          state.inventory.push({ id: col.id, name: col.name, desc: col.desc });
          if (combatDirector) combatDirector.spin = Math.min(combatDirector.maxSpin, combatDirector.spin + 20);
          audio.playChime(784, 0.32);
          poseFlash = Math.max(poseFlash, 0.45);
          if (col.isQuestItem && state.questStep <= 2) {
            state.questStep = 3;
            showMangaCallout('GEAR RECOVERED!', '#28e6ff');
            showToast('RECOVERED: MERIDIAN CHRONOMETER GEAR');
          } else {
            state.relicCount++;
            showMangaCallout('+1 SHARD ✦', '#d9ff4d');
            showToast(`COLLECTED ${col.name.toUpperCase()}`);
          }
          updateQuestHUD(); saveProgress(true);
        }
      }
      if (world.anomalies) {
        for (const an of world.anomalies) {
          if (!an.inspected && Math.hypot(actor.position.x - an.x, actor.position.z - an.z) < 2.8) {
            an.inspected = true;
            state.inventory.push({ id: an.id, name: `Field Clue: ${an.name}`, desc: an.clue });
            audio.playMeridianChord();
            camRumble.trigger(elapsed, 0.5, 'pulse');
            showMangaCallout('CLUE FOUND!', '#28e6ff');
            showToast(an.clue);
            saveProgress(true);
          }
        }
      }
    }

    // Update Multi-Stage Portals & Stage Relics (run straight through portals to warp biomes!)
    if (stageManager) {
      stageManager.update(dt, elapsed, actor, player.mesh, horse.mesh, state.isRiding);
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
    const effYaw = isPosing ? camYaw + Math.sin(elapsed * 1.4) * 0.14 : camYaw;
    _tmpLookTarget.set(
      actor.position.x + Math.cos(effYaw) * aimSide,
      actor.position.y + (state.isRiding ? 2.6 : isCrouching ? 1.45 : isStandoff ? 1.72 : isPosing ? 1.65 : 2.0),
      actor.position.z - Math.sin(effYaw) * aimSide
    );
    const effPitch = isStandoff ? -0.10 : isPosing ? -0.06 : camPitch;
    _tmpRawCam.set(
      _tmpLookTarget.x + Math.sin(effYaw) * Math.cos(effPitch) * dist,
      _tmpLookTarget.y + Math.sin(effPitch) * dist,
      _tmpLookTarget.z + Math.cos(effYaw) * Math.cos(effPitch) * dist
    );
    const desiredCam = world.physics.clampCamera(_tmpLookTarget, _tmpRawCam);

    // Dynamic AAA Cinematic FOV (38° Leone telephoto standoff, 40° aim, 46° pose, 52°–61.5° desert exploration!)
    const targetFov = isStandoff ? 38 : isAiming ? 40 : isPosing ? 46 : (52 + Math.min(9.5, smoothSpeed * 0.48));
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6.5));
      camera.updateProjectionMatrix();
    }

    // Silky-smooth third-person camera + subtle NSP EventRumble & JoJo Pose Dutch tilt
    if (introTimer >= 0 && introTimer < INTRO_DURATION) {
      introTimer += dt;
      const intro = sampleIntroCamera(introTimer, INTRO_DURATION, desiredCam, _tmpLookTarget);
      camera.position.copy(intro.pos);
      smoothLook.copy(intro.look);
      smoothLookReady = true;
      camera.lookAt(smoothLook);
      if (intro.done) {
        introTimer = -1;
        if (!introWindTriggered && worldLife) {
          introWindTriggered = true;
          const q0 = QUESTS[Math.min(state.questStep, QUESTS.length - 1)];
          if (q0.targetPos) worldLife.triggerGuidingWind(actor.position, q0.targetPos);
        }
      }
    } else {
      if (!smoothLookReady) { smoothLook.copy(_tmpLookTarget); smoothLookReady = true; }
      const camAlpha = 1 - Math.exp(-8.5 * dt);
      const lookAlpha = 1 - Math.exp(-12.0 * dt);
      camera.position.lerp(desiredCam, camAlpha);
      smoothLook.lerp(_tmpLookTarget, lookAlpha);
      const rumble = camRumble.sample(elapsed);
      camera.position.x += _tmpRight.x * rumble.dx;
      camera.position.y += rumble.dy;
      camera.position.z += _tmpRight.z * rumble.dx;
      camera.lookAt(smoothLook);
      const poseRoll = isPosing ? Math.sin(elapsed * 1.4) * 0.055 : 0;
      const totalRoll = poseRoll + rumble.roll * 0.45;
      if (Math.abs(totalRoll) > 0.0005) camera.rotateZ(totalRoll);
    }

    // Update Meridian Desert Sprint race checkpoints & HUD
    if (raceDirector) {
      raceDirector.update(dt, elapsed, actor.position);
      if (elRaceHud) {
        if (raceDirector.active) {
          const rs = raceDirector.getHudState();
          elRaceHud.style.display = 'flex';
          if (elRaceGate) elRaceGate.textContent = `GATE ${rs.gateIndex}/${rs.gateCount}`;
          if (elRaceTimer) {
            elRaceTimer.textContent = rs.phase === 'COUNTDOWN'
              ? `START ${rs.countdown.toFixed(1)}`
              : `${rs.time.toFixed(2)}s`;
          }
          if (elRacePos) {
            elRacePos.textContent = rs.boostActive ? 'BOOST!' : (rs.rank === 1 ? '1ST' : rs.rank === 2 ? '2ND' : '3RD');
          }
          if (elRacePb) {
            elRacePb.textContent = rs.bestTime > 0 ? `PB ${rs.bestTime.toFixed(2)}s` : 'PB --';
          }
        } else {
          elRaceHud.style.display = 'none';
          if (elDockRace) elDockRace.classList.remove('is-active');
        }
      }
    }

    elRegion.textContent = (stageManager && stageManager.currentStage !== 'desert')
      ? stageManager.getActiveStageDef().name
      : getRegionName(actor.position.x, actor.position.z);
    const q = QUESTS[Math.min(state.questStep, QUESTS.length - 1)];
    const activeRacePos = raceDirector ? raceDirector.getActiveGatePos() : null;
    const navTarget = activeRacePos || q.targetPos;
    if (navTarget) {
      const tdx = navTarget.x - actor.position.x;
      const tdz = navTarget.z - actor.position.z;
      const tDist = Math.hypot(tdx, tdz);
      elObjDist.textContent = `${Math.round(tDist)}m`;
      if (world.beacon) {
        if (activeRacePos || tDist <= 9.0) world.beacon.visible = false;
        else if (tDist >= 11.0) world.beacon.visible = true;
      }
      if (elCompassArrow) {
        const fwdDot = tdx * _tmpFwd.x + tdz * _tmpFwd.z;
        const rightDot = tdx * _tmpRight.x + tdz * _tmpRight.z;
        const deg = Math.atan2(rightDot, fwdDot) * (180 / Math.PI);
        elCompassArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      }
    } else {
      elObjDist.textContent = '∞';
      if (world.beacon) world.beacon.visible = false;
    }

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

  renderAndRecord(rawDt, elapsed, activeNPCCount);
}

animate();

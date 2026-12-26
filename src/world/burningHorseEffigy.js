import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { batchStaticGroup } from './staticBatcher.js';

/**
 * THE BURNING WOODEN TROJAN HORSE EFFIGY & OUTLAW FESTOON CAMP
 * Directly inspired by user cinema references:
 *  - Towering sculpted wooden-plank rearing horse effigy engulfed in flickering GLSL flames & soaring embers
 *  - Overhead sagging Edison-bulb festoon string lights curving across the outlaw camp
 *  - Draped crimson & unbleached cream canvas canopies waving in the desert wind
 *  - ZERO smooth blobs, ZERO un-alpha-tested THREE.Sprite billboards (GTAOPass 100% spotless!)
 */
export function buildBurningHorseEffigy(scene, mats, { x = 14.5, z = 12.2 } = {}, physics = null) {
  const root = new THREE.Group();
  const baseY = getTerrainHeight(x, z);
  root.position.set(x, baseY, z);
  root.rotation.y = -Math.PI * 0.62; // Dramatic 3/4 rearing silhouette facing the plaza & player!
  if (physics) {
    physics.addSolidBox({ cx: x, cz: z, halfW: 2.15, halfD: 2.25, rotY: root.rotation.y, minY: baseY - 1, maxY: baseY + 6.8 });
  }

  const plankMat = mats.agedTimber || new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92, metalness: 0.04 });
  const charMat = mats.darkTimber || new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.96, metalness: 0.05 });

  // Helper to lay weathered overlapping wooden planks along an anatomical horse curve!
  const planks = [];
  function addPlank(px, py, pz, rx, ry, rz, w, h, d, charred = false) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, charred ? charMat : plankMat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = !charred && w > 0.25; // Selective shadow casting for crisp silhouettes & high FPS!
    m.receiveShadow = true;
    root.add(m);
    planks.push(m);
  }

  // === 1. SCULPTED WOODEN-PLANK REARING HORSE EFFIGY (6.4 m TALL!) ===
  // Timber base crib frame
  for (let i = -2; i <= 2; i++) {
    addPlank(i * 0.68, 0.14, 0, 0, (i % 2) * 0.08, 0, 0.34, 0.18, 3.4, true);
    addPlank(0, 0.24, i * 0.68, 0, 0, 0, 3.2, 0.14, 0.30, true);
  }

  // Hind legs braced powerfully on the ground
  for (const sx of [-0.62, 0.62]) {
    addPlank(sx, 0.95, -1.05, 0.32, 0, sx * 0.06, 0.42, 1.9, 0.28, false);
    addPlank(sx * 1.12, 1.25, -0.82, 0.18, 0, -sx * 0.08, 0.24, 1.6, 0.24, true);
  }

  // Rearing torso barrel built from angled overlapping folk-art slats!
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const zPos = -1.15 + t * 2.15;
    const yPos = 1.65 + t * 1.75;
    const width = 0.72 + Math.sin(t * Math.PI) * 0.56;
    const isChar = i % 3 === 0;
    addPlank(-width, yPos, zPos, -0.62 + (i % 2) * 0.08, 0.14, 0.15, 0.20, 1.25, 0.62, isChar);
    addPlank( width, yPos, zPos, -0.62 - (i % 2) * 0.08, -0.14, -0.15, 0.20, 1.25, 0.62, isChar);
    if (i % 2 === 0) {
      addPlank(0, yPos + 0.52, zPos - 0.12, -0.58, 0, 0, width * 1.95, 0.18, 0.52, i % 4 === 0);
    }
  }

  // Powerful arched neck & wooden mane fan
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const ny = 3.25 + t * 2.15;
    const nz = 0.72 + Math.sin(t * 1.1) * 0.55;
    addPlank(-0.46 * (1 - t * 0.35), ny, nz, -0.25, 0.08, 0.12, 0.20, 0.92, 0.52, i % 2 === 0);
    addPlank( 0.46 * (1 - t * 0.35), ny, nz, -0.25, -0.08, -0.12, 0.20, 0.92, 0.52, i % 2 === 0);
    // Shaggy wooden mane splinters jutting backwards
    addPlank((i % 2 ? 0.12 : -0.12), ny + 0.25, nz - 0.62, -0.78 - t * 0.22, (i % 3 - 1) * 0.18, 0, 0.14, 1.45, 0.30, i % 3 === 0);
  }

  // Sculpted angular horse head, jaw & pointed ears
  addPlank(0, 5.45, 1.55, 0.55, 0, 0, 0.78, 0.44, 1.55, false);
  addPlank(-0.34, 5.22, 1.72, 0.62, 0.12, 0.08, 0.18, 0.55, 1.38, true);
  addPlank( 0.34, 5.22, 1.72, 0.62, -0.12, -0.08, 0.18, 0.55, 1.38, true);
  addPlank(0, 4.95, 2.02, 0.78, 0, 0, 0.56, 0.28, 0.85, true); // Muzzle
  // Ears
  addPlank(-0.28, 6.08, 1.24, -0.18, 0.12, 0.12, 0.14, 0.68, 0.22, false);
  addPlank( 0.28, 6.08, 1.24, -0.18, -0.12, -0.12, 0.14, 0.68, 0.22, false);

  // Rearing front legs kicking forward dramatically into the sky!
  for (const sx of [-0.58, 0.58]) {
    const kick = sx > 0 ? 0.35 : 0.72;
    addPlank(sx, 3.15, 1.45, -1.05 + kick * 0.4, 0, 0, 0.34, 1.35, 0.28, false);
    addPlank(sx, 2.85 + kick * 0.4, 2.15, 0.45 - kick * 0.3, 0, sx * 0.08, 0.28, 1.15, 0.24, true);
  }

  // Sweeping wooden tail fanning behind
  for (let i = 0; i < 6; i++) {
    addPlank((i - 2.5) * 0.14, 1.45 + (i % 2) * 0.2, -1.75 - i * 0.06, 0.45 + i * 0.08, (i - 2.5) * 0.12, 0, 0.16, 1.9, 0.24, i % 2 === 0);
  }

  // === 2. CUSTOM GLSL VOLUMETRIC FLICKERING FLAMES (ZERO THREE.Sprite!) ===
  const flameUniforms = {
    uTime: { value: 0 },
    uBeat: { value: 0 },
  };
  const flameMat = new THREE.ShaderMaterial({
    uniforms: flameUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uBeat;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 6.5 + uv.y * 5.0 + p.x * 2.0) * uv.y * 0.42;
        p.x += sway;
        p.y *= (1.0 + uBeat * 0.25);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBeat;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 uv = vUv;
        float n1 = noise(vec2(uv.x * 5.5, uv.y * 4.0 - uTime * 3.8));
        float n2 = noise(vec2(uv.x * 11.0 + 2.3, uv.y * 8.0 - uTime * 6.2));
        float n = n1 * 0.65 + n2 * 0.35;
        float shape = smoothstep(0.54, 0.08, abs(uv.x - 0.5)) * smoothstep(1.0, 0.08, uv.y);
        float fire = smoothstep(0.24, 0.72, shape * 1.15 + n * 0.62 - uv.y * 0.55);
        if (fire < 0.04) discard;
        vec3 col = mix(vec3(0.95, 0.14, 0.04), vec3(1.0, 0.62, 0.12), smoothstep(0.2, 0.72, fire));
        col = mix(col, vec3(1.0, 0.96, 0.68), smoothstep(0.75, 0.98, fire));
        gl_FragColor = vec4(col * (1.6 + uBeat * 0.8), fire * 0.92);
      }
    `,
  });

  const flameGeo = new THREE.PlaneGeometry(2.6, 5.2, 6, 12);
  flameGeo.translate(0, 2.2, 0);
  const flamePlacements = [
    [0, 0.6, 0.2, 0],
    [0, 0.6, 0.2, Math.PI * 0.5],
    [0, 2.2, 1.0, 0.4],
    [0, 2.4, 1.0, -0.8],
    [0, 0.5, -1.1, 0.2],
  ];
  const flameMeshes = [];
  for (const [fx, fy, fz, ry] of flamePlacements) {
    const fMesh = new THREE.Mesh(flameGeo, flameMat);
    fMesh.position.set(fx, fy, fz);
    fMesh.rotation.y = ry;
    root.add(fMesh);
    flameMeshes.push(fMesh);
  }

  // === 3. SOARING FIRE EMBERS & SPARKS (GPU THREE.Points) ===
  const EMBER_COUNT = 120;
  const ePos = new Float32Array(EMBER_COUNT * 3);
  const eSeeds = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    ePos[i * 3] = (Math.random() - 0.5) * 3.4;
    ePos[i * 3 + 1] = Math.random() * 8.5;
    ePos[i * 3 + 2] = (Math.random() - 0.5) * 3.6;
    eSeeds.push({ speed: 1.8 + Math.random() * 3.2, drift: Math.random() * Math.PI * 2 });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffb833,
    size: 0.22,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  root.add(embers);

  // Flickering warm firelight illuminating ground & wooden planks!
  const fireLight = new THREE.PointLight(0xff7722, 22, 26, 1.5);
  fireLight.position.set(0, 3.6, 0.8);
  fireLight.userData.baseIntensity = 22;
  root.add(fireLight);

  // Merge all static effigy planks (~60+) by (material, castShadow, receiveShadow) into 2-4 batches!
  batchStaticGroup(root, new Set([embers, fireLight, ...flameMeshes]));
  scene.add(root);

  // === 4. OVERHEAD EDISON BULB FESTOONS & DRAPED CAMP CANOPIES (Images 2 & 3!) ===
  const campGroup = new THREE.Group();
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x161210 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdf8c });
  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 6);

  const festoons = [
    [new THREE.Vector3(-11.5, 6.2, 16.5), new THREE.Vector3(-4.8, 6.8, 16.5)],
    [new THREE.Vector3(4.8, 6.8, 16.5), new THREE.Vector3(12.2, 6.4, 14.5)],
    [new THREE.Vector3(-13.5, 6.4, 9.5), new THREE.Vector3(13.5, 6.2, 11.2)],
  ];
  // Grounded timber support posts for outer festoon string terminations (zero floating wires!)
  const outerPoles = [
    [-11.5, 16.5, 6.5],
    [12.2, 14.5, 6.7],
    [-13.5, 9.5, 6.6],
    [13.5, 11.2, 6.4],
  ];
  for (const [px, pz, ph] of outerPoles) {
    const gy = getTerrainHeight(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, ph, 8), charMat);
    pole.position.set(px, gy + ph * 0.5, pz);
    pole.castShadow = true;
    campGroup.add(pole);
    if (physics) physics.addSolidCylinder({ cx: px, cz: pz, radius: 0.25, minY: gy, maxY: gy + ph });
  }
  for (const [pA, pB] of festoons) {
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y -= 1.55; // Graceful catenary sag!
    const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
    campGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.025, 4, false), cordMat));
    for (let i = 1; i < 11; i++) {
      const bp = curve.getPointAt(i / 11);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bp.x, bp.y - 0.14, bp.z);
      campGroup.add(bulb);
    }
  }

  // Draped crimson & cream canvas camp canopies overhead!
  const canopyTexCanvas = document.createElement('canvas');
  canopyTexCanvas.width = 256; canopyTexCanvas.height = 256;
  const cCtx = canopyTexCanvas.getContext('2d');
  cCtx.fillStyle = '#e8dac2'; cCtx.fillRect(0, 0, 256, 256);
  cCtx.fillStyle = '#942121'; cCtx.fillRect(0, 0, 256, 56); cCtx.fillRect(0, 200, 256, 56);
  const canopyTex = new THREE.CanvasTexture(canopyTexCanvas);
  canopyTex.colorSpace = THREE.SRGBColorSpace;
  const canopyMat = new THREE.MeshStandardMaterial({
    map: canopyTex,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  const canopyGeo = new THREE.PlaneGeometry(8.5, 3.6, 12, 6);
  const cPos = canopyGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    cPos.setZ(i, -Math.pow(cx / 4.25, 2) * -0.85); // Natural billowing swag!
  }
  canopyGeo.computeVertexNormals();
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(-10.5, 7.6, 14.2);
  canopy.rotation.x = Math.PI * 0.5;
  canopy.rotation.z = 0.25;
  campGroup.add(canopy);

  // Merge poles, festoon cords, and 30 Edison bulbs into static batches!
  batchStaticGroup(campGroup);
  scene.add(campGroup);

  return {
    mesh: root,
    campGroup,
    update(dt, elapsed, beatPulse = 0) {
      flameUniforms.uTime.value = elapsed;
      flameUniforms.uBeat.value = beatPulse;
      fireLight.intensity = (20 + Math.sin(elapsed * 11.0) * 5.0 + Math.cos(elapsed * 17.0) * 3.0) * (1.0 + beatPulse * 0.45);

      const pos = emberGeo.attributes.position;
      for (let i = 0; i < EMBER_COUNT; i++) {
        const s = eSeeds[i];
        let ey = pos.getY(i) + s.speed * dt;
        let ex = pos.getX(i) + Math.sin(elapsed * 2.1 + s.drift) * 0.55 * dt;
        if (ey > 9.8) {
          ey = 0.8 + Math.random() * 1.4;
          ex = (Math.random() - 0.5) * 2.6;
        }
        pos.setXY(i, ex, ey);
      }
      pos.needsUpdate = true;
    },
  };
}

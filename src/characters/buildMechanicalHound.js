import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const houndDraco = new DRACOLoader();
houndDraco.setDecoderPath('./draco/');
const houndLoader = new GLTFLoader();
houndLoader.setDRACOLoader(houndDraco);
let cachedHoundGlb = null;

/**
 * Articulated Gothic-Industrial Biomechanical Frontier Hound ("IRONHOUND") — Section 04
 * Uses Blender-sculpted Draco anatomical skull/ribcage/vertebrae/overlapping armor chassis
 * (hero_biomech_hound.glb — ZERO boxy prism bodies!) + articulated 4-leg quadruped gait & FSM.
 */
export function createMechanicalHound(mats, { x = 6.5, z = -12.0, patrolRadius = 7.5 } = {}) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const body = new THREE.Group();
  body.position.y = 0.64;
  root.add(body);

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xffb84d,
    emissive: 0xff9a2e,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.4,
  });

  // Load sculpted Blender Biomechanical Hound Chassis (anatomical skull, curved ribcage, spine vertebrae, armor cowls!)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.10, 0.45);
  body.add(neckPivot);
  const jaw = new THREE.Group();
  const ears = [];

  const attachSculptedChassis = (gltfScene) => {
    const chassis = gltfScene.clone(true);
    chassis.traverse((c) => {
      if (!c.isMesh) return;
      c.castShadow = true;
      c.receiveShadow = true;
      if (c.name.startsWith('OpticEye')) c.material = visorMat;
    });
    body.add(chassis);
  };

  if (cachedHoundGlb) {
    attachSculptedChassis(cachedHoundGlb);
  } else {
    houndLoader.load('./assets/models/hero_biomech_hound.glb', (gltf) => {
      cachedHoundGlb = gltf.scene;
      attachSculptedChassis(cachedHoundGlb);
    });
  }

  // 3. Four Multi-Segment Articulated Mechanical Legs (Shoulder -> Upper -> Knee -> Lower -> Paw)
  const legs = [];
  const legSpecs = [
    { x: -0.22, z:  0.34, phase: 0.0, isFront: true },
    { x:  0.22, z:  0.34, phase: Math.PI, isFront: true },
    { x: -0.20, z: -0.44, phase: Math.PI, isFront: false },
    { x:  0.20, z: -0.44, phase: 0.0, isFront: false },
  ];
  for (const ls of legSpecs) {
    const hip = new THREE.Group();
    hip.position.set(ls.x, -0.04, ls.z);
    const jointBall = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.oxidisedBrass);
    hip.add(jointBall);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.11), mats.darkGunmetal);
    upper.position.y = -0.17; upper.castShadow = true; hip.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.34;
    const kneeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.10, 8), mats.satinChrome);
    kneeCap.rotation.z = Math.PI / 2; knee.add(kneeCap);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.30, 0.085), mats.satinSteel);
    lower.position.y = -0.15; lower.castShadow = true; knee.add(lower);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.15), mats.darkGunmetal);
    paw.position.set(0, -0.30, 0.03); knee.add(paw);

    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee, phase: ls.phase, isFront: ls.isFront });
  }

  // 4. Segmented Mechanical Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.10, -0.60);
  const tailSeg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.44, 6), mats.oxidisedBrass);
  tailSeg.rotation.x = -0.85; tailSeg.position.set(0, 0.12, -0.18);
  tailPivot.add(tailSeg);
  body.add(tailPivot);

  // Perception & Behaviour FSM state
  const home = new THREE.Vector3(x, 0, z);
  const patrolTarget = new THREE.Vector3(x + 3.0, 0, z - 2.0);
  let state = 'PATROL';
  let stateTimer = 0;
  let gaitPhase = 0;
  let smoothSpeed = 0;
  let friendlyTimer = 0;
  let patrolAngle = 0;

  return {
    mesh: root,
    get state() { return state; },
    onPlayerWave() {
      friendlyTimer = 6.5;
      state = 'FRIENDLY_SIT';
      stateTimer = 0;
    },
    update(dt, elapsed, playerPos, playerSpeed = 0, physics = null) {
      stateTimer += dt;
      if (friendlyTimer > 0) friendlyTimer -= dt;

      const pDist = playerPos ? Math.hypot(playerPos.x - root.position.x, playerPos.z - root.position.z) : 999;

      // Perception transitions
      if (friendlyTimer > 0 && pDist < 12) {
        state = 'FRIENDLY_SIT';
      } else if (pDist < 3.0 && playerSpeed > 6.5) {
        state = 'ALERT_DEFENSIVE';
        stateTimer = 0;
      } else if (state === 'ALERT_DEFENSIVE') {
        if (stateTimer > 2.4 && pDist > 3.5) { state = 'INVESTIGATE_PLAYER'; stateTimer = 0; }
      } else if (pDist < 11.5 && pDist > 2.8) {
        state = 'INVESTIGATE_PLAYER';
      } else if (pDist <= 2.8) {
        state = 'SCENT_TRACK';
      } else {
        if (state === 'INVESTIGATE_PLAYER' || state === 'SCENT_TRACK') {
          if (stateTimer > 4.0) { state = 'PATROL'; stateTimer = 0; }
        } else if (state === 'PATROL' && stateTimer > 5.5) {
          state = 'SCENT_TRACK';
          stateTimer = 0;
        } else if (state === 'SCENT_TRACK' && stateTimer > 3.5) {
          state = 'PATROL';
          stateTimer = 0;
          patrolAngle += 1.85;
          patrolTarget.set(
            home.x + Math.cos(patrolAngle) * patrolRadius,
            0,
            home.z + Math.sin(patrolAngle) * patrolRadius
          );
        }
      }

      // Locomotion & Steering
      let targetSpd = 0;
      let moveDest = null;
      if (state === 'PATROL') {
        moveDest = patrolTarget;
        const d = Math.hypot(moveDest.x - root.position.x, moveDest.z - root.position.z);
        targetSpd = d > 0.8 ? 2.6 : 0;
      } else if (state === 'INVESTIGATE_PLAYER' && playerPos) {
        moveDest = playerPos;
        targetSpd = pDist > 3.4 ? 3.2 : 0;
      }

      smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, targetSpd, Math.min(1, dt * 6));
      if (moveDest && smoothSpeed > 0.1) {
        const dx = moveDest.x - root.position.x;
        const dz = moveDest.z - root.position.z;
        const d = Math.hypot(dx, dz) || 1;
        root.position.x += (dx / d) * smoothSpeed * dt;
        root.position.z += (dz / d) * smoothSpeed * dt;
        if (physics) {
          physics.resolveHorizontal(root.position, 0.52, root.position.y, 0.65);
          root.position.y = physics.getSupportHeight(root.position.x, root.position.z, root.position.y, 0.65);
        }
        const yaw = Math.atan2(dx, dz);
        let diff = yaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 6.5);
      } else if (playerPos && (state === 'ALERT_DEFENSIVE' || state === 'FRIENDLY_SIT' || pDist < 8)) {
        const yaw = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
        let diff = yaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 6.0);
      }

      // Articulated Quadruped Gait, Sniffing, Crouch-Alert & Tail Wag!
      gaitPhase += dt * (smoothSpeed * 3.4 + 0.5);
      const isSit = state === 'FRIENDLY_SIT';
      const isAlert = state === 'ALERT_DEFENSIVE';
      const isSniff = state === 'SCENT_TRACK';

      // Visor color feedback per perception state
      visorMat.emissive.setHex(isAlert ? 0xff2a2a : isSit ? 0x4de8ff : 0xff9a2e);

      const targetBodyY = isSit ? 0.46 : isAlert ? 0.50 : 0.64 + Math.sin(gaitPhase * 2) * (smoothSpeed > 0.2 ? 0.03 : 0.008);
      body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, Math.min(1, dt * 7));
      body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, isSit ? -0.32 : isAlert ? 0.14 : 0, Math.min(1, dt * 7));

      const targetNeckX = isSniff ? 0.68 + Math.sin(elapsed * 5.2) * 0.08 : isAlert ? 0.24 : isSit ? -0.18 : 0.04;
      neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, targetNeckX, Math.min(1, dt * 6));
      neckPivot.rotation.y = Math.sin(elapsed * (isSniff ? 3.5 : 1.1)) * (isSniff ? 0.22 : 0.08);
      jaw.rotation.x = isAlert ? 0.28 + Math.sin(elapsed * 12) * 0.06 : 0;

      for (const e of ears) {
        e.rotation.x = THREE.MathUtils.lerp(e.rotation.x, isAlert ? -0.45 : isSniff ? 0.18 : 0, Math.min(1, dt * 8));
      }

      tailPivot.rotation.y = Math.sin(elapsed * (isSit ? 11.0 : isAlert ? 2.0 : 4.2)) * (isSit ? 0.48 : 0.18);

      for (const leg of legs) {
        if (isSit && !leg.isFront) {
          leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, -1.15, Math.min(1, dt * 8));
          leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, 1.35, Math.min(1, dt * 8));
        } else if (smoothSpeed > 0.15) {
          const swing = Math.sin(gaitPhase + leg.phase);
          leg.hip.rotation.x = swing * 0.48;
          leg.knee.rotation.x = Math.max(0, -swing) * 0.62;
        } else {
          leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, isAlert ? 0.25 : 0, Math.min(1, dt * 7));
          leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, isAlert ? -0.35 : 0, Math.min(1, dt * 7));
        }
      }
    },
  };
}

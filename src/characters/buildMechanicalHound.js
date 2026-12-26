import * as THREE from 'three';

/**
 * Helper: creates an organic tapered muscle/limb segment via LatheGeometry
 * (ZERO BoxGeometry sticks! Gives authentic biological curvature & silhouette.)
 */
function createTaperedLimb(topR, midR, botR, length, radialSegs = 10) {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(topR * 0.85, -length * 0.04),
    new THREE.Vector2(topR, -length * 0.16),
    new THREE.Vector2(midR, -length * 0.50),
    new THREE.Vector2(botR * 1.12, -length * 0.86),
    new THREE.Vector2(botR, -length * 0.96),
    new THREE.Vector2(0.001, -length),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: sculpted 3-toed predatory canine paw pad
 */
function createCaninePaw(mat) {
  const paw = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat);
  pad.scale.set(1.05, 0.58, 1.35);
  pad.position.set(0, -0.02, 0.03);
  paw.add(pad);
  for (const tx of [-0.036, 0, 0.036]) {
    const toe = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 5), mat);
    toe.rotation.x = Math.PI * 0.48;
    toe.position.set(tx, -0.028, 0.095 + (tx === 0 ? 0.015 : 0));
    paw.add(toe);
  }
  return paw;
}

/**
 * Anatomically Crafted Biomechanical Frontier Hound (Canine / Sighthound Osteology × HZD Ravager)
 *  - Deep curved thoracic ribcage tapering cleanly into tucked greyhound loins
 *  - Sculpted arched neck, tapered wolf/hound skull, snout, hinged fanged mandible & swept ears
 *  - TRUE 3-segment digitigrade legs:
 *      Front: Scapula -> Humerus (angled back) -> Radius/Ulna -> Pastern -> 3-toed Paw
 *      Rear:  Pelvis/Haunch -> Femur (forward) -> Tibia (sharp back angle) -> High Hock -> Metatarsal -> Paw
 *  - 5-segment curved articulated brass/steel whip tail
 *  - Natural 4-beat canine trot gait with spine pitch, ear pinning, jaw snapping & eye state shifts
 */
export function createMechanicalHound(mats, { x = 6.5, z = -12.0, patrolRadius = 7.5 } = {}) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const body = new THREE.Group();
  body.position.y = 0.72;
  root.add(body);

  const armorMat = (mats.oxidisedSteel || mats.darkGunmetal || new THREE.MeshStandardMaterial({ color: 0x262930, metalness: 0.78, roughness: 0.42 })).clone();
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xe6e3d8,
    metalness: 0.24,
    roughness: 0.44,
  });
  const muscleMat = (mats.darkGunmetal || new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.55, roughness: 0.58 })).clone();
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x16181c, metalness: 0.35, roughness: 0.72 });
  const blazeMat = new THREE.MeshStandardMaterial({
    color: 0x38d890,
    emissive: 0x188855,
    emissiveIntensity: 0.85,
    metalness: 0.45,
    roughness: 0.25,
  });
  const brassMat = (mats.oxidisedBrass || new THREE.MeshStandardMaterial({ color: 0xc29348, metalness: 0.85, roughness: 0.34 })).clone();
  const trimMat = (mats.satinChrome || mats.satinSteel || new THREE.MeshStandardMaterial({ color: 0xb5bcc4, metalness: 0.88, roughness: 0.28 })).clone();
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xffb84d,
    emissive: 0xff4522,
    emissiveIntensity: 2.6,
    roughness: 0.16,
    metalness: 0.30,
  });

  // === 1. TRUE CANINE TORSO: Deep Ribcage -> Tucked Loins -> Pelvis (HZD Titanium + Ceramic Carapace) ===
  const chestPts = [
    new THREE.Vector2(0.001, -0.58), // Pelvis rear cap
    new THREE.Vector2(0.145, -0.46), // Narrow muscular haunch
    new THREE.Vector2(0.125, -0.24), // Deeply tucked greyhound waist/loins!
    new THREE.Vector2(0.175, -0.02), // Lower ribcage flare
    new THREE.Vector2(0.245,  0.24), // Broad deep canine chest/sternum!
    new THREE.Vector2(0.215,  0.42), // Shoulder girdle
    new THREE.Vector2(0.001,  0.48), // Front sternum cap
  ];
  const torsoGeo = new THREE.LatheGeometry(chestPts, 14);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(0.84, 1.08, 1.0); // Narrow athletic side-to-side, deep chest top-to-bottom!
  const torso = new THREE.Mesh(torsoGeo, muscleMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Overlapping HZD Ceramic-White Modular Dorsal Carapace Plates & Titanium Spine Ribs
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const pz = 0.32 - t * 0.72;
    const py = 0.21 - Math.abs(t - 0.32) * 0.10;
    const plateMat = (i % 2 === 0 || i === 1) ? ceramicMat : armorMat;
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.185 - t * 0.038, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), plateMat);
    plate.scale.set(0.95, 0.48, 0.96);
    plate.position.set(0, py, pz);
    plate.rotation.x = 0.2 - t * 0.35;
    plate.castShadow = i < 4;
    body.add(plate);

    // Swept dorsal radiator blade (Scorcher spine fin!)
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 4), i < 3 ? ceramicMat : brassMat);
    fin.position.set(0, py + 0.092, pz);
    fin.rotation.x = -0.52;
    body.add(fin);
  }

  // Twin HZD Dorsal Hip-Mine / Exhaust Turbine Pods & Sternum Blaze Canister
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.28), ceramicMat);
    pod.position.set(s * 0.20, 0.19, -0.26);
    pod.rotation.set(0.18, s * 0.16, -s * 0.22);
    body.add(pod);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.14, 8), brassMat);
    intake.rotation.x = Math.PI * 0.5;
    intake.position.set(s * 0.20, 0.19, -0.14);
    body.add(intake);
  }
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), blazeMat);
  canister.rotation.x = Math.PI * 0.5;
  canister.position.set(0, -0.12, -0.05);
  body.add(canister);

  // Sculpted HZD Ceramic-Armored Shoulder Blades & Muscular Hip Haunches
  for (const s of [-1, 1]) {
    const scap = new THREE.Mesh(createTaperedLimb(0.095, 0.078, 0.058, 0.29, 8), ceramicMat);
    scap.position.set(s * 0.19, 0.14, 0.29);
    scap.rotation.set(0.42, 0, s * 0.14);
    scap.castShadow = true;
    body.add(scap);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.138, 10, 8), armorMat);
    haunch.scale.set(0.66, 1.12, 1.25);
    haunch.position.set(s * 0.165, 0.04, -0.42);
    haunch.castShadow = true;
    body.add(haunch);
    const haunchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.19, 0.22), ceramicMat);
    haunchPlate.position.set(s * 0.22, 0.06, -0.42);
    haunchPlate.rotation.z = -s * 0.18;
    body.add(haunchPlate);
  }

  // === 2. ARCHED NECK, HYDRAULIC CABLES & MULTI-LENS SCORCHER SKULL ===
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.12, 0.38);
  body.add(neckPivot);

  const neckPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.155, 0.04),
    new THREE.Vector2(0.128, 0.18),
    new THREE.Vector2(0.095, 0.34),
    new THREE.Vector2(0.001, 0.37),
  ];
  const neckGeo = new THREE.LatheGeometry(neckPts, 10);
  neckGeo.rotateX(0.68);
  neckGeo.scale(0.82, 1.0, 1.0);
  const neck = new THREE.Mesh(neckGeo, muscleMat);
  neck.castShadow = true;
  neckPivot.add(neck);

  // Twin thick braided HZD hydraulic cables draping from behind the jaw down to the chest!
  for (const s of [-1, 1]) {
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.10, 0.22, 0.22),
      new THREE.Vector3(s * 0.17, 0.04, 0.26),
      new THREE.Vector3(s * 0.13, -0.14, 0.12),
      new THREE.Vector3(s * 0.08, -0.18, -0.06),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.024, 6, false), cableMat);
    neckPivot.add(cable);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.28, 0.24);
  neckPivot.add(headPivot);

  // Ceramic-White HZD Cranial Hood over Dark Titanium Subframe
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 10), ceramicMat);
  cranium.scale.set(0.88, 0.78, 1.24);
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Cheek-Flare Blade Guards (signature Scorcher jowl plates!)
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.22), ceramicMat);
    cheek.position.set(s * 0.105, -0.025, 0.09);
    cheek.rotation.set(0.12, s * 0.24, s * 0.35);
    headPivot.add(cheek);
  }

  // Tapered elongated hound snout / muzzle with white ceramic dorsal cowl
  const snoutGeo = createTaperedLimb(0.088, 0.068, 0.042, 0.28, 8);
  snoutGeo.rotateX(-Math.PI * 0.5 + 0.08);
  const snout = new THREE.Mesh(snoutGeo, armorMat);
  snout.scale.set(0.88, 0.76, 1.0);
  snout.position.set(0, -0.012, 0.06);
  snout.castShadow = true;
  headPivot.add(snout);

  const bridgeCowl = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.24), ceramicMat);
  bridgeCowl.position.set(0, 0.048, 0.17);
  bridgeCowl.rotation.x = 0.08;
  headPivot.add(bridgeCowl);

  // Dark metallic nose pad
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), muscleMat);
  nose.scale.set(1.1, 0.75, 0.9);
  nose.position.set(0, -0.015, 0.335);
  headPivot.add(nose);

  // Multi-lens HZD Optical Cluster + Swept Ceramic Sensor Fins
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), visorMat);
    eye.position.set(s * 0.062, 0.026, 0.118);
    headPivot.add(eye);
    const subEye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), visorMat);
    subEye.position.set(s * 0.042, 0.016, 0.145);
    headPivot.add(subEye);

    const earPivot = new THREE.Group();
    earPivot.position.set(s * 0.072, 0.075, -0.025);
    const earBlade = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.18, 4), ceramicMat);
    earBlade.scale.set(0.55, 1.0, 1.0);
    earBlade.position.y = 0.075;
    earBlade.rotation.set(-0.28, s * 0.28, -s * 0.20);
    earPivot.add(earBlade);
    headPivot.add(earPivot);
  }
  const ears = headPivot.children.filter((c) => c.type === 'Group');

  // Hinged lower jaw with sharp metallic canine fangs!
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.052, 0.05);
  const mandible = new THREE.Mesh(createTaperedLimb(0.062, 0.046, 0.028, 0.24, 6), muscleMat);
  mandible.rotation.x = -Math.PI * 0.5 + 0.08;
  mandible.scale.set(0.85, 0.55, 1.0);
  jaw.add(mandible);
  for (const s of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.048, 5), trimMat);
    fang.position.set(s * 0.030, 0.022, 0.18);
    jaw.add(fang);
  }
  headPivot.add(jaw);

  // === 3. TRUE DIGITIGRADE 3-SEGMENT CANINE LEGS ===
  const legs = [];
  const frontLegMat = trimMat;

  // Front pair: Shoulder -> Humerus (angled back) -> Forearm (straight down) -> Paw
  for (const [sx, phase] of [[-0.185, 0.0], [0.185, Math.PI]]) {
    const hip = new THREE.Group();
    hip.position.set(sx, 0.04, 0.30);
    hip.add(new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), brassMat));

    const humerus = new THREE.Mesh(createTaperedLimb(0.068, 0.052, 0.042, 0.30, 8), armorMat);
    humerus.rotation.x = 0.34; // Slopes backward to elbow!
    humerus.castShadow = true;
    hip.add(humerus);

    const knee = new THREE.Group();
    knee.position.set(0, -0.28, -0.10);
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), brassMat));
    const forearm = new THREE.Mesh(createTaperedLimb(0.048, 0.036, 0.028, 0.36, 8), frontLegMat);
    forearm.rotation.x = -0.12;
    forearm.castShadow = true;
    knee.add(forearm);
    const paw = createCaninePaw(muscleMat);
    paw.position.set(0, -0.36, 0.04);
    knee.add(paw);

    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee, hock: null, phase, isFront: true });
  }

  // Rear pair: Pelvis -> Femur (forward) -> Tibia (sharp back angle) -> High Hock Joint -> Metatarsal -> Paw!
  for (const [sx, phase] of [[-0.175, Math.PI], [0.175, 0.0]]) {
    const hip = new THREE.Group();
    hip.position.set(sx, 0.04, -0.44);
    hip.add(new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), brassMat));

    const femur = new THREE.Mesh(createTaperedLimb(0.088, 0.066, 0.048, 0.32, 8), armorMat);
    femur.rotation.x = -0.38; // Slopes FORWARD to stifle/knee!
    femur.castShadow = true;
    hip.add(femur);

    const knee = new THREE.Group();
    knee.position.set(0, -0.29, 0.12);
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), brassMat));
    const tibia = new THREE.Mesh(createTaperedLimb(0.052, 0.038, 0.030, 0.30, 8), muscleMat);
    tibia.rotation.x = 0.72; // Sweeps sharply BACKWARD to high canine hock!
    tibia.castShadow = true;
    knee.add(tibia);

    const hock = new THREE.Group();
    hock.position.set(0, -0.22, -0.20);
    hock.add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), brassMat));
    const meta = new THREE.Mesh(createTaperedLimb(0.032, 0.026, 0.022, 0.28, 8), ceramicMat);
    meta.castShadow = true;
    hock.add(meta);
    const paw = createCaninePaw(muscleMat);
    paw.position.set(0, -0.28, 0.01);
    hock.add(paw);

    knee.add(hock);
    hip.add(knee);
    body.add(hip);
    legs.push({ hip, knee, hock, phase, isFront: false });
  }

  // === 4. CURVED 5-SEGMENT ARTICULATED WHIP TAIL ===
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.10, -0.54);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.06, -0.18),
    new THREE.Vector3(0, 0.16, -0.36),
    new THREE.Vector3(0, 0.12, -0.52),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 18, 0.028, 7, false);
  const tp = tailGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const z = tp.getZ(i);
    const t = Math.min(1, Math.abs(z) / 0.52);
    const center = tailCurve.getPointAt(t);
    const scale = Math.max(0.28, 1.0 - t * 0.72);
    tp.setXYZ(
      i,
      center.x + (tp.getX(i) - center.x) * scale,
      center.y + (tp.getY(i) - center.y) * scale,
      center.z + (tp.getZ(i) - center.z) * scale
    );
  }
  tailGeo.computeVertexNormals();
  const tailMesh = new THREE.Mesh(tailGeo, brassMat);
  tailMesh.castShadow = true;
  tailPivot.add(tailMesh);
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
  let hitFlashTimer = 0;
  let combatCtrl = null;

  return {
    mesh: root,
    home,
    get state() { return state; },
    setHitFlash(dur = 0.18) {
      hitFlashTimer = Math.max(hitFlashTimer, dur);
    },
    setCombatOverride(ctrl) {
      combatCtrl = ctrl;
    },
    onPlayerWave() {
      friendlyTimer = 6.5;
      state = 'FRIENDLY_SIT';
      stateTimer = 0;
    },
    update(dt, elapsed, playerPos, playerSpeed = 0, physics = null) {
      stateTimer += dt;
      if (friendlyTimer > 0) friendlyTimer -= dt;
      if (hitFlashTimer > 0) {
        hitFlashTimer = Math.max(0, hitFlashTimer - dt);
        const f = hitFlashTimer / 0.18;
        armorMat.emissive.setHex(0xffd26b);
        armorMat.emissiveIntensity = f * 1.4;
      } else {
        armorMat.emissiveIntensity = 0;
      }

      const pDist = playerPos ? Math.hypot(playerPos.x - root.position.x, playerPos.z - root.position.z) : 999;

      if (combatCtrl && combatCtrl.active) {
        // CombatDirector owns hostile locomotion & tactical duel state!
        state = combatCtrl.state;
        smoothSpeed = THREE.MathUtils.lerp(smoothSpeed, combatCtrl.moveSpeed || 0, Math.min(1, dt * 10));
      } else {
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
      }

      // Organic 4-beat canine trot gait, breathing, ear pinning & snapping jaw!
      gaitPhase += dt * (smoothSpeed * 3.8 + 0.6);
      const isSit = state === 'FRIENDLY_SIT';
      const isAlert = state === 'ALERT_DEFENSIVE' || state === 'TELEGRAPH' || state === 'STRIKE';
      const isStaggered = state === 'STAGGERED' || state === 'DYING';
      const isSniff = state === 'SCENT_TRACK';

      visorMat.emissive.setHex(
        state === 'STAGGERED' || state === 'DYING' ? 0xff3b8d
          : isAlert ? 0xff2a2a
            : isSit ? 0x4de8ff : 0xff9a2e
      );

      const strideBounce = smoothSpeed > 0.2 ? Math.sin(gaitPhase * 2) * 0.042 : Math.sin(elapsed * 2.2) * 0.008;
      const targetBodyY = isStaggered ? 0.44 : isSit ? 0.50 : state === 'TELEGRAPH' ? 0.56 : isAlert ? 0.62 : 0.72 + strideBounce;
      body.position.y = THREE.MathUtils.lerp(body.position.y, targetBodyY, Math.min(1, dt * 8));
      const spinePitch = isStaggered ? 0.25 : isSit ? -0.34 : state === 'TELEGRAPH' ? 0.18 : isAlert ? 0.10 : (smoothSpeed > 0.2 ? Math.cos(gaitPhase * 2) * 0.055 : 0);
      body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, spinePitch, Math.min(1, dt * 7));
      body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, isStaggered ? Math.sin(elapsed * 18) * 0.22 : 0, Math.min(1, dt * 9));

      const targetNeckX = isStaggered ? 0.65 : isSniff ? 0.62 + Math.sin(elapsed * 5.2) * 0.08 : isAlert ? 0.28 : isSit ? -0.22 : 0.06;
      neckPivot.rotation.x = THREE.MathUtils.lerp(neckPivot.rotation.x, targetNeckX, Math.min(1, dt * 6));
      neckPivot.rotation.y = Math.sin(elapsed * (isSniff ? 3.5 : 1.1)) * (isSniff ? 0.22 : 0.08);
      jaw.rotation.x = isAlert ? 0.36 + Math.sin(elapsed * 14) * 0.10 : (isSniff ? 0.08 : 0);

      for (const e of ears) {
        e.rotation.x = THREE.MathUtils.lerp(e.rotation.x, isAlert ? -0.52 : isSniff ? 0.22 : 0.05, Math.min(1, dt * 8));
      }

      tailPivot.rotation.y = Math.sin(elapsed * (isSit ? 10.5 : isAlert ? 2.8 : 4.2)) * (isSit ? 0.48 : 0.18);
      tailPivot.rotation.x = THREE.MathUtils.lerp(tailPivot.rotation.x, isAlert ? 0.25 : isSit ? -0.15 : 0.05, Math.min(1, dt * 6));

      for (const leg of legs) {
        if (isSit && !leg.isFront) {
          leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, -1.05, Math.min(1, dt * 8));
          leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, 1.25, Math.min(1, dt * 8));
          if (leg.hock) leg.hock.rotation.x = THREE.MathUtils.lerp(leg.hock.rotation.x, -0.45, Math.min(1, dt * 8));
        } else if (state === 'STRIKE') {
          leg.hip.rotation.x = leg.isFront ? -0.65 : 0.65;
          leg.knee.rotation.x = leg.isFront ? 0.22 : -0.35;
          if (leg.hock) leg.hock.rotation.x = 0.2;
        } else if (smoothSpeed > 0.15) {
          const swing = Math.sin(gaitPhase + leg.phase);
          leg.hip.rotation.x = swing * 0.52;
          leg.knee.rotation.x = Math.max(0, -swing) * 0.58;
          if (leg.hock) leg.hock.rotation.x = -Math.max(0, -swing) * 0.42;
        } else {
          leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, isAlert ? 0.24 : 0, Math.min(1, dt * 7));
          leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, isAlert ? -0.30 : 0, Math.min(1, dt * 7));
          if (leg.hock) leg.hock.rotation.x = THREE.MathUtils.lerp(leg.hock.rotation.x, 0, Math.min(1, dt * 7));
        }
      }
    },
  };
}

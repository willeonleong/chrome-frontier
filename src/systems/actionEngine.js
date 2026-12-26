import * as THREE from 'three';

function damp(cur, target, lambda, dt) {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Reusable State-Driven Character Action Engine (shared by Protagonist Silas & all 8 NPCs).
 *
 * Locomotion FSM states:
 *   IDLE | WALK | RUN | CROUCH_IDLE | CROUCH_WALK | JUMP | FALL | STUMBLE_RECOVER | DODGE | RIDING
 *
 * Layered Upper-Body Action Overlays (blend cleanly on top of legs without interrupting movement!):
 *   NONE | DRAW_AIM | WAVE | INTERACT | EMOTE_POSE
 */
export class CharacterActionController {
  constructor(model, animations, { isPlayer = false, pal = null } = {}) {
    this.model = model;
    this.isPlayer = isPlayer;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const clip of animations) {
      this.actions[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
    }

    this.state = 'IDLE';
    this.upperAction = 'NONE';
    this.upperTimer = 0;
    this.upperDuration = 0.4;
    this.stumbleTimer = 0;
    this.activeClipName = '';
    this.activeAction = null;

    // Cache Mixamo bones for upper/lower-body procedural layering!
    this.bones = {
      hips:      model.getObjectByName('mixamorigHips'),
      spine:     model.getObjectByName('mixamorigSpine2'),
      head:      model.getObjectByName('mixamorigHead'),
      armR:      model.getObjectByName('mixamorigRightArm'),
      foreArmR:  model.getObjectByName('mixamorigRightForeArm'),
      handR:     model.getObjectByName('mixamorigRightHand'),
      armL:      model.getObjectByName('mixamorigLeftArm'),
      foreArmL:  model.getObjectByName('mixamorigLeftForeArm'),
      upLegL:    model.getObjectByName('mixamorigLeftUpLeg'),
      upLegR:    model.getObjectByName('mixamorigRightUpLeg'),
      lowLegL:   model.getObjectByName('mixamorigLeftLeg'),
      lowLegR:   model.getObjectByName('mixamorigRightLeg'),
    };

    // Mount sculpted Chrome Frontier Revolver to RightHand (visible when aiming or drawing!)
    this.revolver = null;
    if (isPlayer && this.bones.handR) {
      const gun = new THREE.Group();
      const metalMat = pal?.mirrorChrome || new THREE.MeshStandardMaterial({ color: 0xecf2f8, metalness: 1.0, roughness: 0.08 });
      const gripMat  = pal?.saddleLeather || new THREE.MeshStandardMaterial({ color: 0x52311c, metalness: 0.1, roughness: 0.55 });
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 22, 8), metalMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 3, 14);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 7.5, 10), metalMat);
      cyl.rotation.x = Math.PI / 2;
      cyl.position.set(0, 2, 4);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 10.5, 4.5), gripMat);
      grip.position.set(0, -3.5, -2);
      grip.rotation.x = -0.35;
      gun.add(barrel, cyl, grip);
      gun.position.set(0, 6, 3);
      gun.visible = false;
      this.bones.handR.add(gun);
      this.revolver = gun;
    }

    // Start in idle
    this._fadeTo('idle', 0.05);
    this.aimWeight = 0;
    this.crouchWeight = 0;
    this.smoothBank = 0;
    this.baseHipsY = this.bones.hips ? this.bones.hips.position.y : 96;
  }

  _fadeTo(name, dur = 0.18) {
    const next = this.actions[name] || this.actions.idle || Object.values(this.actions)[0];
    if (!next || name === this.activeClipName) return;
    if (this.activeAction) this.activeAction.fadeOut(dur);
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(dur).play();
    this.activeAction = next;
    this.activeClipName = name;
  }

  /** Trigger a timed upper-body gesture (DRAW_AIM, SLASH_1..3, PARRY, WAVE, INTERACT, EMOTE_POSE) without stopping legs */
  triggerUpperAction(actionName, duration = 1.4) {
    if (this.state === 'STUMBLE_RECOVER') return;
    this.upperAction = actionName;
    this.upperDuration = Math.max(0.1, duration);
    this.upperTimer = duration;
  }

  /** Trigger stumble & recovery state (e.g. heavy landing drop > 2.2m) */
  triggerStumble(duration = 0.65) {
    this.state = 'STUMBLE_RECOVER';
    this.stumbleTimer = duration;
    this.upperAction = 'NONE';
  }

  /**
   * Advances FSM, skeletal AnimationMixer, and upper/lower-body procedural bone layering.
   */
  update(dt, {
    speed = 0,
    isGrounded = true,
    isCrouching = false,
    isRiding = false,
    isDodging = false,
    isAiming = false,
    turnRate = 0,
    lookYaw = 0,
  } = {}) {
    const t = performance.now() * 0.001;

    // 1. Update Stumble Recovery timer
    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= dt;
      this.state = 'STUMBLE_RECOVER';
      if (this.stumbleTimer <= 0) this.state = 'IDLE';
    } else if (isRiding) {
      this.state = 'RIDING';
    } else if (isDodging) {
      this.state = 'DODGE';
    } else if (!isGrounded) {
      this.state = speed > 0.1 ? 'JUMP' : 'FALL';
    } else if (isCrouching) {
      this.state = speed > 0.3 ? 'CROUCH_WALK' : 'CROUCH_IDLE';
    } else if (speed > 7.4) {
      this.state = 'RUN';
    } else if (speed > 0.32) {
      this.state = 'WALK';
    } else {
      this.state = 'IDLE';
    }

    // 2. Drive base skeletal clip for current FSM state
    switch (this.state) {
      case 'RUN':
        this._fadeTo('run', 0.16);
        this.mixer.update(dt * Math.max(0.9, speed / 7.2));
        break;
      case 'WALK':
        this._fadeTo('walk', 0.16);
        this.mixer.update(dt * Math.max(0.65, speed / 4.2));
        break;
      case 'CROUCH_WALK':
        this._fadeTo('walk', 0.18);
        this.mixer.update(dt * Math.max(0.55, speed / 3.2));
        break;
      case 'CROUCH_IDLE':
        this._fadeTo(this.actions.sneak_pose ? 'sneak_pose' : 'idle', 0.20);
        this.mixer.update(dt * 0.8);
        break;
      case 'DODGE':
        this._fadeTo('run', 0.09);
        this.mixer.update(dt * 2.1);
        break;
      case 'JUMP':
      case 'FALL':
        this._fadeTo('run', 0.14);
        this.mixer.update(dt * 0.35);
        break;
      case 'STUMBLE_RECOVER':
        this._fadeTo(this.actions.sneak_pose ? 'sneak_pose' : 'idle', 0.10);
        this.mixer.update(dt * 0.6);
        break;
      case 'RIDING':
        this._fadeTo('idle', 0.22);
        this.mixer.update(dt * 0.65);
        break;
      default:
        this._fadeTo('idle', 0.22);
        this.mixer.update(dt * 0.95);
        break;
    }

    // 3. Lower-body crouch / stumble / riding posture layering (applied AFTER mixer.update!)
    const targetCrouch = (this.state === 'CROUCH_IDLE' || this.state === 'CROUCH_WALK')
      ? 1.0
      : (this.state === 'STUMBLE_RECOVER' ? 1.25 : 0.0);
    this.crouchWeight = damp(this.crouchWeight, targetCrouch, 11, dt);

    if (this.bones.hips && this.crouchWeight > 0.01) {
      this.bones.hips.position.y = this.baseHipsY - this.crouchWeight * 24;
    }
    if (this.bones.spine && this.crouchWeight > 0.01) {
      this.bones.spine.rotation.x += this.crouchWeight * 0.32;
    }
    if (this.state === 'RIDING') {
      // Deep poised cowboy seat straddling the Western saddle cleanly into stirrups!
      if (this.bones.upLegL) { this.bones.upLegL.rotation.x += 0.52; this.bones.upLegL.rotation.z += 0.42; }
      if (this.bones.upLegR) { this.bones.upLegR.rotation.x += 0.52; this.bones.upLegR.rotation.z -= 0.42; }
      if (this.bones.lowLegL) this.bones.lowLegL.rotation.x -= 0.58;
      if (this.bones.lowLegR) this.bones.lowLegR.rotation.x -= 0.58;
      // Confident reins grip + athletic forward lean scaling smoothly with gallop speed
      if (this.bones.spine) this.bones.spine.rotation.x += Math.min(0.28, 0.06 + speed * 0.012);
      if (this.bones.armL) this.bones.armL.rotation.x += 0.36;
      if (this.bones.armR) this.bones.armR.rotation.x += 0.36;
    }

    // Lean & bank into turns/dodge
    this.smoothBank = damp(this.smoothBank, THREE.MathUtils.clamp(-turnRate * 0.09, -0.18, 0.18), 9, dt);
    this.model.rotation.z = this.smoothBank;
    const targetLean = this.state === 'DODGE' ? 0.36 : (this.state === 'RIDING' && speed > 10 ? 0.20 : 0);
    this.model.rotation.x = damp(this.model.rotation.x, targetLean, 11, dt);

    // 4. Layered Upper-Body Actions (Draw/Aim Gun, 3-Hit Combo, Parry, Wave, Interact, Theatrical Pose)
    if (this.upperTimer > 0) {
      this.upperTimer -= dt;
      if (this.upperTimer <= 0) this.upperAction = 'NONE';
    }
    const effectiveAim = (isAiming || this.upperAction === 'DRAW_AIM')
      && this.state !== 'DODGE' && this.state !== 'STUMBLE_RECOVER';
    this.aimWeight = damp(this.aimWeight, effectiveAim ? 1.0 : 0.0, 18, dt);

    if (this.revolver) {
      this.revolver.visible = this.aimWeight > 0.15 || this.upperAction === 'DRAW_AIM';
    }

    const uFrac = 1.0 - Math.max(0, this.upperTimer / Math.max(0.05, this.upperDuration));

    if (this.aimWeight > 0.05 && this.bones.armR) {
      // Gunslinger Draw & Aim layering on Right Arm + slight torso twist!
      this.bones.armR.rotation.x = THREE.MathUtils.lerp(this.bones.armR.rotation.x, -1.42, this.aimWeight);
      this.bones.armR.rotation.y = THREE.MathUtils.lerp(this.bones.armR.rotation.y,  0.18, this.aimWeight);
      if (this.bones.foreArmR) this.bones.foreArmR.rotation.x = THREE.MathUtils.lerp(this.bones.foreArmR.rotation.x, -0.12, this.aimWeight);
      if (this.bones.spine) this.bones.spine.rotation.y += 0.24 * this.aimWeight;
    } else if (this.upperAction === 'SLASH_1' && this.bones.armR) {
      const swing = Math.sin(Math.min(1, uFrac * 1.4) * Math.PI);
      this.bones.armR.rotation.set(-1.35 + swing * 0.55, -0.6 + swing * 1.45, -0.35);
      if (this.bones.foreArmR) this.bones.foreArmR.rotation.x = -0.35;
      if (this.bones.spine) this.bones.spine.rotation.y += -0.32 + swing * 0.72;
    } else if (this.upperAction === 'SLASH_2' && this.bones.armL) {
      const swing = Math.sin(Math.min(1, uFrac * 1.4) * Math.PI);
      this.bones.armL.rotation.set(-1.25 + swing * 0.45, 0.75 - swing * 1.5, 0.35);
      if (this.bones.foreArmL) this.bones.foreArmL.rotation.x = -0.35;
      if (this.bones.spine) this.bones.spine.rotation.y += 0.35 - swing * 0.75;
    } else if (this.upperAction === 'SLASH_3' && this.bones.armR && this.bones.armL) {
      const swing = Math.sin(Math.min(1, uFrac * 1.3) * Math.PI);
      this.bones.armR.rotation.set(-1.65 + swing * 1.15, 0.25, -0.55);
      this.bones.armL.rotation.set(-1.10, -0.35, 0.65);
      if (this.bones.spine) { this.bones.spine.rotation.x += 0.24 * swing; this.bones.spine.rotation.y += 0.45 * swing; }
    } else if (this.upperAction === 'PARRY' && this.bones.armR && this.bones.armL) {
      this.bones.armR.rotation.set(-1.35, 0.65, 0.25);
      if (this.bones.foreArmR) this.bones.foreArmR.rotation.set(-0.95, 0, 0.4);
      this.bones.armL.rotation.set(-0.95, -0.45, 0.35);
      if (this.bones.spine) this.bones.spine.rotation.y -= 0.28;
    } else if (this.upperAction === 'WAVE' && this.bones.armR) {
      // Friendly Frontier Wave / Hat-Tip Gesture
      const w = Math.sin(t * 9.5) * 0.35;
      this.bones.armR.rotation.set(-2.2, 0.15, -0.45 + w);
      if (this.bones.foreArmR) this.bones.foreArmR.rotation.set(-0.35, 0, w * 0.8);
    } else if (this.upperAction === 'INTERACT' && this.bones.armR) {
      // Reaching / Inspecting Object Gesture
      this.bones.armR.rotation.set(-1.15, 0.2, -0.15);
      if (this.bones.spine) this.bones.spine.rotation.x += 0.22;
    } else if (this.upperAction === 'EMOTE_POSE' && this.bones.armR && this.bones.armL) {
      // Theatrical Steel-Ball-Run-Inspired Frontier Pose (hand on hat brim + poised hip!)
      this.bones.armR.rotation.set(-2.35, 0.45, -0.25);
      if (this.bones.foreArmR) this.bones.foreArmR.rotation.set(-1.1, 0, 0);
      this.bones.armL.rotation.set(-0.25, 0, 0.65);
      if (this.bones.spine) this.bones.spine.rotation.y += 0.35;
    }

    // 5. Head look-at tracking (applied LAST so AnimationMixer never overwrites it!)
    if (this.bones.head && Math.abs(lookYaw) > 0.001) {
      this.bones.head.rotation.y = THREE.MathUtils.clamp(lookYaw, -0.68, 0.68);
    }
  }
}

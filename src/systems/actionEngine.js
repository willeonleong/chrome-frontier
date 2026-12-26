import * as THREE from 'three';

function damp(cur, target, lambda, dt) {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

// Reusable temporaries for zero-allocation model-space quaternion bone layering
const _axX = new THREE.Vector3(1, 0, 0);
const _axY = new THREE.Vector3(0, 1, 0);
const _axZ = new THREE.Vector3(0, 0, 1);
const _qParent = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _vAxis = new THREE.Vector3();

/**
 * Rotates a skeletal bone around a character-model-space axis (+X Left, +Y Up, +Z Forward)
 * so left/right mirrored Mixamo bones behave identically with zero Euler gimbal flips!
 */
function rotateBoneModelAxis(bone, modelRoot, axisVec, angleRad) {
  if (!bone || !bone.parent || Math.abs(angleRad) < 1e-4) return;
  bone.parent.updateWorldMatrix(true, false);
  modelRoot.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(_qParent);
  modelRoot.getWorldQuaternion(_qRoot);
  _qInv.copy(_qParent).invert().multiply(_qRoot);
  _vAxis.copy(axisVec).applyQuaternion(_qInv);
  _qDelta.setFromAxisAngle(_vAxis, angleRad);
  bone.quaternion.premultiply(_qDelta);
  bone.updateMatrixWorld(true);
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
    this.lastUpperAction = 'NONE';
    this.upperTimer = 0;
    this.upperDuration = 0.4;
    this.upperWeight = 0;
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
      footL:     model.getObjectByName('mixamorigLeftFoot'),
      footR:     model.getObjectByName('mixamorigRightFoot'),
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

    // Auto-detect rig facing axis (Soldier.glb faces -Z while Xbot.glb faces +Z)
    this.fwdSign = this.actions.tpose ? -1 : 1;
    // Character-centric basis: axLeft (+Left), axUp (+Up), axFwd (+Forward)
    this.axLeft = new THREE.Vector3(this.fwdSign, 0, 0);
    this.axUp   = new THREE.Vector3(0, 1, 0);
    this.axFwd  = new THREE.Vector3(0, 0, this.fwdSign);

    // Snapshot clean symmetrical TPose / bind quaternions so RIDING never accumulates frame-over-frame!
    this.restQuats = {};
    if (this.actions.tpose) {
      this.actions.tpose.reset().play();
      this.mixer.setTime(0);
      for (const [k, bone] of Object.entries(this.bones)) {
        if (bone) this.restQuats[k] = bone.quaternion.clone();
      }
      this.actions.tpose.stop();
    } else {
      for (const [k, bone] of Object.entries(this.bones)) {
        if (bone) this.restQuats[k] = bone.quaternion.clone();
      }
    }

    // Start in idle
    this._fadeTo('idle', 0.05);
    this.aimWeight = 0;
    this.crouchWeight = 0;
    this.rideWeight = 0;
    this.smoothLookYaw = 0;
    this.smoothBank = 0;
    this.phaseOffset = Math.random() * 6.28;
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
    this.lastUpperAction = actionName;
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
        // Use symmetrical TPose (when available on Soldier.glb) at full mixer dt so fade completes in 0.16s!
        this._fadeTo(this.actions.tpose ? 'tpose' : 'idle', 0.16);
        this.mixer.update(dt);
        break;
      default:
        this._fadeTo('idle', 0.22);
        this.mixer.update(dt * 0.95);
        break;
    }

    // 3. Lower-body crouch / stumble / riding posture layering (model-space quaternions — zero gimbal flips!)
    const targetCrouch = (this.state === 'CROUCH_IDLE' || this.state === 'CROUCH_WALK')
      ? 1.0
      : (this.state === 'STUMBLE_RECOVER' ? 1.15 : 0.0);
    this.crouchWeight = damp(this.crouchWeight, targetCrouch, 11, dt);
    this.rideWeight = damp(this.rideWeight, this.state === 'RIDING' ? 1.0 : 0.0, 10, dt);

    // Sync world matrices once after mixer.update so model-space axis conversions are exact
    this.model.updateMatrixWorld(true);
    const axL = this.axLeft;
    const axU = this.axUp;
    const axF = this.axFwd;

    if (this.crouchWeight > 0.01) {
      const cw = this.crouchWeight;
      if (this.bones.hips) this.bones.hips.position.y = this.baseHipsY - cw * 22;
      // Verified crouch: thighs forward (-axL), knees bent back (+axL), torso pitched forward (+axL)
      rotateBoneModelAxis(this.bones.upLegL, this.model, axL, -0.78 * cw);
      rotateBoneModelAxis(this.bones.upLegR, this.model, axL, -0.78 * cw);
      rotateBoneModelAxis(this.bones.lowLegL, this.model, axL, 1.42 * cw);
      rotateBoneModelAxis(this.bones.lowLegR, this.model, axL, 1.42 * cw);
      rotateBoneModelAxis(this.bones.spine, this.model, axL, 0.24 * cw);
    }

    if (this.rideWeight > 0.01) {
      const rw = this.rideWeight;
      const gallopFreq = speed > 14 ? 12.5 : speed > 7 ? 8.8 : 3.6;
      const gallopBob = speed > 0.5 ? Math.sin(t * gallopFreq) : 0;
      const sway = speed > 0.5 ? Math.cos(t * gallopFreq * 0.5) * 0.03 : 0;
      const isTPoseBase = !!this.actions.tpose;

      // Always reset posed bones cleanly to symmetrical rest/TPose before applying riding pose (zero frame accumulation!)
      if (isTPoseBase && this.state === 'RIDING') {
        for (const [k, q] of Object.entries(this.restQuats)) {
          if (this.bones[k]) this.bones[k].quaternion.copy(q);
        }
        this.model.updateMatrixWorld(true);
      }

      // Seated pelvis flush on Western saddle
      if (this.bones.hips) {
        this.bones.hips.position.y = this.baseHipsY - rw * (10 - gallopBob * Math.min(2.5, speed * 0.12));
      }
      // Symmetrical equestrian straddle: thighs forward (-axL) & splayed cleanly outside saddle (+axF L / -axF R)
      rotateBoneModelAxis(this.bones.upLegL, this.model, axL, -0.92 * rw);
      rotateBoneModelAxis(this.bones.upLegL, this.model, axF,  0.42 * rw);
      rotateBoneModelAxis(this.bones.upLegR, this.model, axL, -0.92 * rw);
      rotateBoneModelAxis(this.bones.upLegR, this.model, axF, -0.42 * rw);
      // Knees bent backward (+axL) so boots sit squarely inside the brass stirrups
      rotateBoneModelAxis(this.bones.lowLegL, this.model, axL, 1.32 * rw);
      rotateBoneModelAxis(this.bones.lowLegR, this.model, axL, 1.32 * rw);

      // Athletic forward lean scaling with gallop speed
      const leanPitch = Math.min(0.30, 0.12 + speed * 0.011) - gallopBob * Math.min(0.05, speed * 0.0025);
      rotateBoneModelAxis(this.bones.spine, this.model, axL, leanPitch * rw);
      rotateBoneModelAxis(this.bones.spine, this.model, axF, sway * rw);

      // BOTH arms reach symmetrically forward gripping reins with natural bent elbows!
      const rBusy = Math.max(this.aimWeight, this.upperWeight);
      if (isTPoseBase) {
        // From horizontal T-pose: drop arms down to sides (-axF L / +axF R), reach forward (-axL), bend elbows forward!
        rotateBoneModelAxis(this.bones.armL, this.model, axF, -1.16 * rw);
        rotateBoneModelAxis(this.bones.armL, this.model, axL, (-0.72 + gallopBob * 0.04) * rw);
        rotateBoneModelAxis(this.bones.armL, this.model, axU, -0.22 * rw);
        rotateBoneModelAxis(this.bones.foreArmL, this.model, axL, -0.68 * rw);
        if (rBusy < 0.85) {
          const rWeight = rw * (1 - rBusy);
          rotateBoneModelAxis(this.bones.armR, this.model, axF,  1.16 * rWeight);
          rotateBoneModelAxis(this.bones.armR, this.model, axL, (-0.72 + gallopBob * 0.04) * rWeight);
          rotateBoneModelAxis(this.bones.armR, this.model, axU,  0.22 * rWeight);
          rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.68 * rWeight);
        }
      } else {
        rotateBoneModelAxis(this.bones.armL, this.model, axL, (-0.64 + gallopBob * 0.04) * rw);
        rotateBoneModelAxis(this.bones.armL, this.model, axF, -0.18 * rw);
        rotateBoneModelAxis(this.bones.foreArmL, this.model, axL, -0.78 * rw);
        if (rBusy < 0.85) {
          const rWeight = rw * (1 - rBusy);
          rotateBoneModelAxis(this.bones.armR, this.model, axL, (-0.64 + gallopBob * 0.04) * rWeight);
          rotateBoneModelAxis(this.bones.armR, this.model, axF,  0.18 * rWeight);
          rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.78 * rWeight);
        }
      }
    }

    // Subtle biological breathing & torso weight shift when idling
    if (this.state === 'IDLE' && this.bones.spine) {
      rotateBoneModelAxis(this.bones.spine, this.model, axL, Math.sin(t * 1.85 + this.phaseOffset) * 0.022);
      rotateBoneModelAxis(this.bones.spine, this.model, axF, Math.cos(t * 0.92 + this.phaseOffset) * 0.015);
    }

    // Lean & bank into turns/dodge
    this.smoothBank = damp(this.smoothBank, THREE.MathUtils.clamp(-turnRate * 0.09, -0.18, 0.18), 9, dt);
    this.model.rotation.z = this.smoothBank;
    const targetLean = this.state === 'DODGE' ? 0.34 : (this.state === 'RIDING' && speed > 12 ? 0.14 : 0);
    this.model.rotation.x = damp(this.model.rotation.x, targetLean * this.fwdSign, 11, dt);

    // 4. Smoothly Blended Upper-Body Actions (Model-space quaternions — natural human joint limits!)
    if (this.upperTimer > 0) {
      this.upperTimer -= dt;
      if (this.upperTimer <= 0) this.upperAction = 'NONE';
    }
    const wantUpper = this.upperAction !== 'NONE' && this.upperAction !== 'DRAW_AIM';
    this.upperWeight = damp(this.upperWeight, wantUpper ? 1.0 : 0.0, wantUpper ? 16 : 10, dt);

    const effectiveAim = (isAiming || this.upperAction === 'DRAW_AIM')
      && this.state !== 'DODGE' && this.state !== 'STUMBLE_RECOVER';
    this.aimWeight = damp(this.aimWeight, effectiveAim ? 1.0 : 0.0, 18, dt);

    if (this.revolver) {
      this.revolver.visible = this.aimWeight > 0.15 || this.upperAction === 'DRAW_AIM';
    }

    const uFrac = 1.0 - Math.max(0, this.upperTimer / Math.max(0.05, this.upperDuration));
    const activeUpper = this.upperAction !== 'NONE' ? this.upperAction : this.lastUpperAction;
    const uw = this.upperWeight;

    if (this.aimWeight > 0.05 && this.bones.armR) {
      // Crisp Gunslinger Draw & Aim: right arm level forward (-1.45 axL), slight torso twist
      rotateBoneModelAxis(this.bones.armR, this.model, axL, -1.45 * this.aimWeight);
      rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.14 * this.aimWeight);
      rotateBoneModelAxis(this.bones.spine, this.model, axU, 0.22 * this.aimWeight);
    } else if (uw > 0.02) {
      if (activeUpper === 'SLASH_1' && this.bones.armR) {
        const swing = Math.sin(Math.min(1, uFrac * 1.4) * Math.PI);
        rotateBoneModelAxis(this.bones.armR, this.model, axL, (-1.15 - swing * 0.45) * uw);
        rotateBoneModelAxis(this.bones.armR, this.model, axU, (-0.55 + swing * 1.25) * uw);
        rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.45 * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axU, (-0.28 + swing * 0.62) * uw);
      } else if (activeUpper === 'SLASH_2' && this.bones.armL) {
        const swing = Math.sin(Math.min(1, uFrac * 1.4) * Math.PI);
        rotateBoneModelAxis(this.bones.armL, this.model, axL, (-1.10 - swing * 0.45) * uw);
        rotateBoneModelAxis(this.bones.armL, this.model, axU, (0.55 - swing * 1.25) * uw);
        rotateBoneModelAxis(this.bones.foreArmL, this.model, axL, -0.45 * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axU, (0.28 - swing * 0.62) * uw);
      } else if (activeUpper === 'SLASH_3' && this.bones.armR && this.bones.armL) {
        const swing = Math.sin(Math.min(1, uFrac * 1.3) * Math.PI);
        rotateBoneModelAxis(this.bones.armR, this.model, axL, (-1.55 + swing * 0.95) * uw);
        rotateBoneModelAxis(this.bones.armL, this.model, axL, -0.95 * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axL, 0.22 * swing * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axU, 0.38 * swing * uw);
      } else if (activeUpper === 'PARRY' && this.bones.armR && this.bones.armL) {
        rotateBoneModelAxis(this.bones.armR, this.model, axL, -1.15 * uw);
        rotateBoneModelAxis(this.bones.armR, this.model, axF, 0.35 * uw);
        rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.85 * uw);
        rotateBoneModelAxis(this.bones.armL, this.model, axL, -0.85 * uw);
        rotateBoneModelAxis(this.bones.foreArmL, this.model, axL, -0.65 * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axU, -0.24 * uw);
      } else if (activeUpper === 'WAVE' && this.bones.armR) {
        // Natural Frontier Hat-Tip / Greeting Wave (forward & up in front of shoulder, bent elbow, gentle sway!)
        const sway = Math.sin(t * 7.2) * 0.16;
        rotateBoneModelAxis(this.bones.armR, this.model, axL, -1.85 * uw);
        rotateBoneModelAxis(this.bones.armR, this.model, axF, -0.28 * uw);
        rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.65 * uw);
        rotateBoneModelAxis(this.bones.foreArmR, this.model, axF, (0.48 + sway) * uw);
      } else if (activeUpper === 'INTERACT' && this.bones.armR) {
        // Controlled Work / Reach Gesture forward
        const work = Math.sin(t * 4.5) * 0.12;
        rotateBoneModelAxis(this.bones.armR, this.model, axL, (-0.92 + work) * uw);
        rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -0.62 * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axL, 0.14 * uw);
      } else if (activeUpper === 'EMOTE_POSE' && this.bones.armR && this.bones.armL) {
        // Poised Steel-Ball-Run Frontier Stance (right hand raised near hat brim, left hand braced on hip)
        rotateBoneModelAxis(this.bones.armR, this.model, axL, -1.75 * uw);
        rotateBoneModelAxis(this.bones.armR, this.model, axF, -0.22 * uw);
        rotateBoneModelAxis(this.bones.foreArmR, this.model, axL, -1.15 * uw);
        rotateBoneModelAxis(this.bones.armL, this.model, axF, 0.42 * uw);
        rotateBoneModelAxis(this.bones.foreArmL, this.model, axF, -0.75 * uw);
        rotateBoneModelAxis(this.bones.spine, this.model, axU, 0.28 * uw);
      }
    }

    // 5. Damped biomechanical head + upper-spine look-at tracking
    const targetLook = THREE.MathUtils.clamp(lookYaw, -0.75, 0.75);
    this.smoothLookYaw = damp(this.smoothLookYaw, targetLook, 8.5, dt);
    if (Math.abs(this.smoothLookYaw) > 0.002) {
      rotateBoneModelAxis(this.bones.spine, this.model, axU, this.smoothLookYaw * 0.26);
      rotateBoneModelAxis(this.bones.head, this.model, axU, this.smoothLookYaw * 0.74);
    }
  }
}

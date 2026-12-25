import * as THREE from 'three';

/**
 * AAA PROCEDURAL MICRO-ACTIONS ENGINE (Relational Character & NPC Life)
 * What separates Triple-A characters (Ghost of Tsushima, Phantom Blade Zero, RDR2, HZD)
 * from stiff mannequins:
 *  1. Living idle breathing & asymmetric lateral weight-shift (never frozen!)
 *  2. Anticipation & follow-through lean on acceleration, deceleration & rapid turns
 *  3. Landing crouch-spring squash & recover
 *  4. Relational head/shoulder tracking toward the nearest threat, NPC, or horse
 *  5. Reactive micro-flinch when nearby blades clash or parries detonate!
 */
export function createMicroActionsController(playerMesh) {
  const spineLower = playerMesh.getObjectByName('mixamorigSpine');
  const spineUpper = playerMesh.getObjectByName('mixamorigSpine2');
  const shoulderL = playerMesh.getObjectByName('mixamorigLeftShoulder');
  const shoulderR = playerMesh.getObjectByName('mixamorigRightShoulder');
  const head = playerMesh.getObjectByName('mixamorigHead');
  const hips = playerMesh.getObjectByName('mixamorigHips');

  const baseHipsY = hips ? hips.position.y : 0;
  let smoothAccelLean = 0;
  let smoothBank = 0;
  let spineLagYaw = 0;
  let chestLagYaw = 0;
  let guardWeight = 0;
  let landingSpring = 0;
  let landingVel = 0;
  let prevSpeed = 0;
  let flinchTimer = 0;
  let headLookYaw = 0;
  let headLookPitch = 0;

  return {
    /** Trigger a subtle landing squash/spring impulse proportional to impact speed */
    onLand(impactStrength = 1.0) {
      landingVel = -Math.min(1.4, impactStrength * 0.85);
    },
    /** Trigger a relational micro-flinch / brace when a nearby explosion or parry occurs */
    onNearbyShockwave(strength = 1.0) {
      flinchTimer = Math.max(flinchTimer, Math.min(0.42, strength * 0.35));
    },
    /**
     * FromSoftware-inspired hierarchical joint kinematics (Hips -> Spine -> Chest -> Shoulders -> Head)
     * applied AFTER AnimationMixer updates each frame.
     */
    update(dt, elapsed, {
      speed = 0,
      turnRate = 0,
      isGrounded = true,
      isRiding = false,
      lookTargetPos = null,
    } = {}) {
      // 1. Damped landing spring (weighted squash & recover!)
      const springK = 140;
      const dampC = 15;
      landingVel += (-springK * landingSpring - dampC * landingVel) * dt;
      landingSpring += landingVel * dt;

      // 2. Acceleration anticipation & follow-through forward/back lean
      const accel = (speed - prevSpeed) / Math.max(0.008, dt);
      prevSpeed = speed;
      const targetLean = THREE.MathUtils.clamp(accel * 0.007 + (speed / 12.0) * 0.085, -0.09, 0.14);
      smoothAccelLean = THREE.MathUtils.lerp(smoothAccelLean, targetLean, Math.min(1, dt * 8.0));

      // 3. Hierarchical delayed joint follow-through (Hips lead -> Spine lags -> Chest lags more!)
      const targetTurn = THREE.MathUtils.clamp(turnRate * 0.055, -0.22, 0.22);
      spineLagYaw = THREE.MathUtils.lerp(spineLagYaw, targetTurn * 0.65, Math.min(1, dt * 7.5));
      chestLagYaw = THREE.MathUtils.lerp(chestLagYaw, spineLagYaw * 0.85, Math.min(1, dt * 5.8));
      const targetBank = THREE.MathUtils.clamp(-turnRate * 0.04, -0.12, 0.12);
      smoothBank = THREE.MathUtils.lerp(smoothBank, targetBank, Math.min(1, dt * 8.5));

      // 4. Proximity FromSoft / Sekiro Combat Guard Stance when an outlaw is within 14m!
      let threatDist = 999;
      if (lookTargetPos && !isRiding) {
        threatDist = Math.hypot(lookTargetPos.x - playerMesh.position.x, lookTargetPos.z - playerMesh.position.z);
      }
      const wantGuard = (threatDist < 14 && speed < 8.5 && isGrounded && !isRiding) ? 1.0 : 0.0;
      guardWeight = THREE.MathUtils.lerp(guardWeight, wantGuard, Math.min(1, dt * 4.5));

      // 5. Living idle breathing & asymmetric weight-shift
      const isIdle = speed < 0.35 && isGrounded;
      const breathRate = speed > 6.5 ? 4.2 : (guardWeight > 0.3 ? 1.45 : 1.75);
      const breathAmp = speed > 6.5 ? 0.030 : 0.020;
      const breath = Math.sin(elapsed * breathRate) * breathAmp;
      const weightShift = isIdle ? Math.sin(elapsed * 0.58) * 0.034 : 0;

      // 6. Micro-flinch brace
      let flinch = 0;
      if (flinchTimer > 0) {
        flinchTimer = Math.max(0, flinchTimer - dt);
        flinch = Math.sin(flinchTimer * 26.0) * flinchTimer * 0.42;
      }

      // Low-center weighted hip drop in combat guard + landing spring
      if (hips && isGrounded) {
        const yScale = hips.position.y > 10 ? 22 : 0.22; // Supports cm-scaled Mixamo skeletons!
        const guardDrop = -guardWeight * 0.28;
        hips.position.y = baseHipsY + (landingSpring * 0.34 + guardDrop + (isIdle ? breath * 0.12 : 0)) * yScale;
      }

      if (spineLower) {
        spineLower.rotation.y += spineLagYaw;
        spineLower.rotation.x += guardWeight * 0.08;
      }
      if (spineUpper) {
        spineUpper.rotation.x += smoothAccelLean + breath + flinch + guardWeight * 0.10;
        spineUpper.rotation.z += smoothBank + weightShift;
        spineUpper.rotation.y += chestLagYaw - guardWeight * 0.22; // Asymmetric duelist shoulder angle!
      }
      if (shoulderL && guardWeight > 0.02) {
        shoulderL.rotation.z += guardWeight * 0.08;
      }
      if (shoulderR && guardWeight > 0.02) {
        shoulderR.rotation.z -= guardWeight * 0.10;
      }

      // 7. Relational Head & Gaze Lock toward nearest threat/NPC
      if (head && !isRiding) {
        let tgtYaw = isIdle ? Math.sin(elapsed * 0.46) * 0.13 : 0;
        let tgtPitch = 0;
        if (lookTargetPos && threatDist < 16 && threatDist > 0.8) {
          const dx = lookTargetPos.x - playerMesh.position.x;
          const dz = lookTargetPos.z - playerMesh.position.z;
          const worldYaw = Math.atan2(dx, dz);
          let rel = worldYaw - playerMesh.rotation.y;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          if (Math.abs(rel) < 1.35) {
            tgtYaw = THREE.MathUtils.clamp(rel * 0.78, -0.68, 0.68);
            tgtPitch = THREE.MathUtils.clamp((lookTargetPos.y - (playerMesh.position.y + 1.5)) * 0.08, -0.22, 0.22);
          }
        }
        headLookYaw = THREE.MathUtils.lerp(headLookYaw, tgtYaw, Math.min(1, dt * 6.5));
        headLookPitch = THREE.MathUtils.lerp(headLookPitch, tgtPitch, Math.min(1, dt * 6.5));
        head.rotation.y += headLookYaw;
        head.rotation.x += headLookPitch;
      }
    },
  };
}

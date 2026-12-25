import * as THREE from 'three';

/**
 * Dedicated Equine Behaviour & Gait State Machine (Section 4)
 * Treats Argentum as a living mechanical steed rather than a rigid vehicle prop:
 *  - Autonomous Idle FSM: IDLE_BREATHE -> GRAZE_DIP -> ALERT_SCAN -> HOOF_PAW -> SNORT_SHAKE
 *  - 4-Gait Ridden Transitions: WALK (<4.5) -> TROT (<10) -> CANTER (<16) -> GALLOP (>=16) + BACK_UP
 */
export class HorseBrain {
  constructor() {
    this.state = 'IDLE_BREATHE';
    this.timer = 0;
    this.duration = 4.5;
    this.gait = 'IDLE';
    this.grazePitch = 0;
    this.alertYaw = 0;
  }

  update(dt, elapsed, speed, isRiding, playerDist = 99) {
    if (speed >= 0.35) {
      this.state = 'MOVING';
      if (speed < 4.5) this.gait = 'WALK';
      else if (speed < 10.0) this.gait = 'TROT';
      else if (speed < 16.0) this.gait = 'CANTER';
      else this.gait = 'GALLOP';
      this.grazePitch = THREE.MathUtils.lerp(this.grazePitch, 0, Math.min(1, dt * 6));
      this.alertYaw = THREE.MathUtils.lerp(this.alertYaw, 0, Math.min(1, dt * 6));
      const timeScale = this.gait === 'WALK' ? 0.36 + speed * 0.04
        : this.gait === 'TROT' ? 0.52 + (speed - 4.5) * 0.038
        : this.gait === 'CANTER' ? 0.72 + (speed - 10.0) * 0.034
        : 0.92 + Math.min(0.32, (speed - 16.0) * 0.025);
      return { gait: this.gait, timeScale, pitchBias: 0, yawBias: 0, rollBias: 0, breathe: 0, pawAnim: 0 };
    }

    this.gait = 'IDLE';
    this.timer += dt;
    if (this.timer >= this.duration) {
      this.timer = 0;
      // Rotate naturally through authentic equine idle behaviors (skip grazing while rider mounted!)
      const nextMap = isRiding
        ? { IDLE_BREATHE: ['ALERT_SCAN', 3.5], ALERT_SCAN: ['HOOF_PAW', 1.8], HOOF_PAW: ['SNORT_SHAKE', 1.6], SNORT_SHAKE: ['IDLE_BREATHE', 4.0] }
        : { IDLE_BREATHE: ['GRAZE_DIP', 4.8], GRAZE_DIP: ['ALERT_SCAN', 3.5], ALERT_SCAN: ['HOOF_PAW', 1.8], HOOF_PAW: ['SNORT_SHAKE', 1.6], SNORT_SHAKE: ['IDLE_BREATHE', 4.2] };
      const [nState, nDur] = nextMap[this.state] || ['IDLE_BREATHE', 4.0];
      this.state = nState;
      this.duration = nDur;
    }

    const k = Math.min(1, this.timer / Math.max(0.1, this.duration));
    const breathe = Math.sin(elapsed * 1.45);
    let targetPitch = Math.sin(elapsed * 0.85) * 0.022;
    let targetYaw = Math.sin(elapsed * 0.52) * 0.045;
    let rollBias = Math.cos(elapsed * 0.42) * 0.018;
    let pawAnim = 0;

    if (this.state === 'GRAZE_DIP') {
      // Smoothly lowers head/shoulders toward desert floor/trough, then lifts back up
      targetPitch = Math.sin(k * Math.PI) * 0.20;
      targetYaw = Math.sin(elapsed * 1.8) * 0.03;
    } else if (this.state === 'ALERT_SCAN') {
      targetPitch = -0.04;
      targetYaw = Math.sin(k * Math.PI * 2.0) * 0.14;
    } else if (this.state === 'HOOF_PAW') {
      pawAnim = Math.sin(k * Math.PI) * 0.22;
      targetPitch = Math.sin(k * Math.PI) * 0.06;
    } else if (this.state === 'SNORT_SHAKE') {
      targetYaw = Math.sin(k * Math.PI * 6.0) * 0.08 * Math.sin(k * Math.PI);
      rollBias = Math.sin(k * Math.PI * 6.0) * 0.035 * Math.sin(k * Math.PI);
    }

    // Subtle acknowledgement when Silas walks close
    if (!isRiding && playerDist < 4.5) {
      targetPitch = Math.min(targetPitch, -0.02);
    }

    this.grazePitch = THREE.MathUtils.lerp(this.grazePitch, targetPitch, Math.min(1, dt * 3.8));
    this.alertYaw = THREE.MathUtils.lerp(this.alertYaw, targetYaw, Math.min(1, dt * 4.5));

    return {
      gait: this.state,
      timeScale: 0,
      pitchBias: this.grazePitch,
      yawBias: this.alertYaw,
      rollBias,
      breathe,
      pawAnim,
    };
  }
}

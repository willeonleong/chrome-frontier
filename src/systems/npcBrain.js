import * as THREE from 'three';

/**
 * Yuka-Inspired State-Driven NPC Acting & Daily Schedule Engine (Section 3)
 * Replaces simple patrol loops with distinct, contextual, living frontier routines:
 *  - Sheriff Vance Alloy: PATROL -> LEAN_OBSERVE (scans plaza, hand-on-belt) -> GREET_PLAYER (salute/nod)
 *  - Blacksmith Gideon Forge: WORK_HAMMER (rhythmic smithing) -> WIPE_BROW_REST -> GREET_PLAYER
 *  - Drifter Dusty Nickel: STROLL -> SIT_REST / INSPECT_TABLE -> SOCIAL_GESTURE -> WAVE_PLAYER
 *  - Saloon Keeper / Merchant / Bounty Hunter / Stable Keeper: distinct work, lean & social routines!
 */

const ROLE_SCHEDULES = {
  sheriff: [
    { state: 'PATROL', duration: 6.5, target: { x: 11.4, z: -14.2 } },
    { state: 'LEAN_OBSERVE', duration: 5.5, lookAt: { x: 0, z: 0 } },
    { state: 'PATROL', duration: 6.0, target: { x: 6.2, z: -9.5 } },
    { state: 'INSPECT_AREA', duration: 4.5, lookAt: { x: -4, z: -48 } },
  ],
  blacksmith: [
    { state: 'WORK_HAMMER', duration: 7.5 },
    { state: 'REST_BREATHE', duration: 4.0 },
    { state: 'INSPECT_AREA', duration: 4.5, lookAt: { x: 24, z: 15 } },
  ],
  drifter: [
    { state: 'PATROL', duration: 6.0, target: { x: -12.5, z: 3.2 } },
    { state: 'SOCIAL_GESTURE', duration: 5.0, lookAt: { x: -16.2, z: 1.8 } },
    { state: 'PATROL', duration: 6.5, target: { x: 4.8, z: 4.2 } },
    { state: 'LEAN_OBSERVE', duration: 5.0, lookAt: { x: 0, z: -3.5 } },
  ],
  saloon_keeper: [
    { state: 'WORK_WIPE', duration: 6.5 },
    { state: 'LEAN_OBSERVE', duration: 5.0, lookAt: { x: 0, z: 0 } },
  ],
  merchant: [
    { state: 'INSPECT_AREA', duration: 6.0, lookAt: { x: -14, z: -16 } },
    { state: 'SOCIAL_GESTURE', duration: 4.5, lookAt: { x: 0, z: 0 } },
  ],
  bounty_hunter: [
    { state: 'PATROL', duration: 6.0, target: { x: -7.5, z: -24.0 } },
    { state: 'LEAN_OBSERVE', duration: 6.0, lookAt: { x: 0, z: 0 } },
    { state: 'PATROL', duration: 6.0, target: { x: -2.0, z: -30.5 } },
  ],
  stable_keeper: [
    { state: 'WORK_HAMMER', duration: 6.0 },
    { state: 'REST_BREATHE', duration: 4.5 },
  ],
};

export class NPCBrain {
  constructor(roleId, homePos) {
    this.roleId = roleId;
    this.home = homePos.clone();
    this.schedule = ROLE_SCHEDULES[roleId] || [
      { state: 'LEAN_OBSERVE', duration: 6.0 },
      { state: 'REST_BREATHE', duration: 4.0 },
    ];
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.greetCooldown = 0;
    this.currentState = this.schedule[0].state;
  }

  /**
   * Advances the NPC's daily activity FSM and returns locomotion + upper-body acting directives.
   */
  update(dt, elapsed, npcPos, playerPos, isTalking) {
    this.stepTimer += dt;
    if (this.greetCooldown > 0) this.greetCooldown -= dt;

    const pDist = playerPos ? Math.hypot(playerPos.x - npcPos.x, playerPos.z - npcPos.z) : 999;

    // Highest-priority reactive state: active conversation or player proximity acknowledgement
    if (isTalking) {
      this.currentState = 'CONVERSE';
      return {
        state: 'CONVERSE',
        moveTarget: null,
        lookPos: playerPos,
        headYawBias: Math.sin(elapsed * 1.4) * 0.14,
        torsoLean: 0.06,
        armAction: 'GESTURE',
        speed: 0,
      };
    }

    if (pDist < 5.2 && this.greetCooldown <= 0) {
      this.currentState = 'GREET_PLAYER';
      return {
        state: 'GREET_PLAYER',
        moveTarget: null,
        lookPos: playerPos,
        headYawBias: 0,
        torsoLean: 0.04,
        armAction: this.roleId === 'sheriff' ? 'SALUTE' : 'WAVE',
        speed: 0,
      };
    }

    const step = this.schedule[this.stepIdx];
    this.currentState = step.state;

    if (step.state === 'PATROL' && step.target) {
      const dx = step.target.x - npcPos.x;
      const dz = step.target.z - npcPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.85 || this.stepTimer > step.duration + 4.0) {
        this._nextStep();
      } else {
        return {
          state: 'PATROL',
          moveTarget: step.target,
          lookPos: null,
          headYawBias: Math.sin(elapsed * 0.9) * 0.12,
          torsoLean: 0.02,
          armAction: null,
          speed: 1.85,
        };
      }
    } else if (this.stepTimer >= step.duration) {
      this._nextStep();
    }

    // Contextual acting postures & upper-body work/social gestures
    if (step.state === 'WORK_HAMMER' || step.state === 'WORK_WIPE') {
      return {
        state: step.state,
        moveTarget: null,
        lookPos: step.lookAt || null,
        headYawBias: Math.sin(elapsed * 1.6) * 0.12,
        torsoLean: 0.14 + Math.sin(elapsed * 3.8) * 0.05,
        armAction: 'WORK',
        speed: 0,
      };
    }

    if (step.state === 'SOCIAL_GESTURE') {
      return {
        state: 'SOCIAL_GESTURE',
        moveTarget: null,
        lookPos: step.lookAt || (pDist < 12 ? playerPos : null),
        headYawBias: Math.sin(elapsed * 1.2) * 0.22,
        torsoLean: -0.02,
        armAction: 'GESTURE',
        speed: 0,
      };
    }

    if (step.state === 'REST_BREATHE') {
      return {
        state: 'REST_BREATHE',
        moveTarget: null,
        lookPos: pDist < 10 ? playerPos : null,
        headYawBias: Math.sin(elapsed * 0.55) * 0.18,
        torsoLean: -0.05,
        armAction: null,
        speed: 0,
      };
    }

    // Default: LEAN_OBSERVE / INSPECT_AREA
    return {
      state: step.state,
      moveTarget: null,
      lookPos: step.lookAt || (pDist < 11 ? playerPos : null),
      headYawBias: Math.sin(elapsed * 0.65) * 0.28,
      torsoLean: 0.03,
      armAction: null,
      speed: 0,
    };
  }

  _nextStep() {
    this.stepIdx = (this.stepIdx + 1) % this.schedule.length;
    this.stepTimer = 0;
  }
}

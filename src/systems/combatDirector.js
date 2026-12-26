import * as THREE from 'three';

const STYLE_RANKS = [
  { rank: 'D',   label: 'DRIFTER',       min: 0,    color: '#9db2c7' },
  { rank: 'C',   label: 'CHROME',        min: 180,  color: '#4de8ff' },
  { rank: 'B',   label: 'BRUTAL',        min: 420,  color: '#9dff2e' },
  { rank: 'A',   label: 'ARAKI',         min: 760,  color: '#ffd23f' },
  { rank: 'S',   label: 'SPIN',          min: 1180, color: '#ff7b29' },
  { rank: 'SS',  label: 'STAND MASTER',  min: 1750, color: '#ff3b8d' },
  { rank: 'SSS', label: 'GOLDEN RATIO',  min: 2500, color: '#d9ff4d' },
];

const _tmpCamDir = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();

/**
 * Phantom Blade Zero × Steel Ball Run Combat Director
 * - 3-Hit Snappy Steel-Ball / Blade Combo (works on foot AND on horseback!)
 * - Phantom Deflect / Perfect Parry (timed against telegraphed glints)
 * - Ghoststep Perfect Dodge with afterimages & stamina rhythm
 * - Golden Spin Meter & INFINITE ROTATION // TUSK Ultimate
 * - Style Rank Meter (D -> SSS // GOLDEN RATIO) + Second Wind Recovery
 */
export class CombatDirector {
  constructor({ scene, combatVfx, audio, onCallout, onToast, onColorShiftPulse, onCameraShake }) {
    this.scene = scene;
    this.vfx = combatVfx;
    this.audio = audio;
    this.onCallout = onCallout || (() => {});
    this.onToast = onToast || (() => {});
    this.onColorShiftPulse = onColorShiftPulse || (() => {});
    this.onCameraShake = onCameraShake || (() => {});

    // Player stats
    this.hp = 100;
    this.maxHp = 100;
    this.stamina = 100;
    this.maxStamina = 100;
    this.spin = 45;
    this.maxSpin = 100;

    // Combat timers & states
    this.comboStep = 0;
    this.comboWindow = 0;
    this.attackCooldown = 0;
    this.parryTimer = 0;
    this.parryCooldown = 0;
    this.hitstopTimer = 0;
    this.invulnTimer = 0;
    this.lungeTimer = 0;
    this.lungeDir = new THREE.Vector3();

    // Style ranking
    this.stylePoints = 0;
    this.hitCombo = 0;
    this.comboDecayTimer = 0;
    this.waveNumber = 1;
    this.prevRankIdx = 0;

    // Active combat enemies
    this.enemies = [];
    this.glintGeo = new THREE.RingGeometry(0.28, 0.44, 6);
  }

  registerEnemy(houndObj, { name = 'IRONHOUND', isBoss = false, maxHp = 120, maxPosture = 100, baseScale = 1.0 } = {}) {
    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glintMesh = new THREE.Mesh(this.glintGeo, glintMat);
    glintMesh.position.set(0, 1.45, 0.65);
    houndObj.mesh.add(glintMesh);

    const combatCtrl = { active: false, state: 'IDLE', moveSpeed: 0 };
    if (houndObj.setCombatOverride) houndObj.setCombatOverride(combatCtrl);

    const entry = {
      id: `enemy_${this.enemies.length}_${Date.now()}`,
      name,
      isBoss,
      baseScale,
      obj: houndObj,
      combatCtrl,
      hp: maxHp,
      maxHp,
      posture: maxPosture,
      maxPosture,
      state: 'IDLE', // IDLE | TELEGRAPH | STRIKE | RECOVER | STAGGERED | DYING | DEAD
      stateTimer: 0,
      attackCooldown: 1.4 + Math.random() * 1.4,
      dyingTimer: 0,
      strafeSign: this.enemies.length % 2 === 0 ? 1 : -1,
      glintMesh,
      glintMat,
      strikeDir: new THREE.Vector3(),
      dead: false,
    };
    this.enemies.push(entry);
    return entry;
  }

  /** Reset / Respawn all registered enemies cleanly in front of player for instant high-speed duels */
  respawnWave(playerPos, camForward, getSupportHeight) {
    this.waveNumber++;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.spin = Math.max(this.spin, 50);

    const fx = camForward ? camForward.x : 0;
    const fz = camForward ? camForward.z : -1;
    const fLen = Math.hypot(fx, fz) || 1;
    const fwdX = fx / fLen;
    const fwdZ = fz / fLen;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const slots = [
      { fwd: 9.5, side: -4.2 },
      { fwd: 9.5, side:  4.2 },
      { fwd: 12.8, side: 0.0 },
    ];

    this.enemies.forEach((e, idx) => {
      e.dead = false;
      e.hp = e.maxHp;
      e.posture = e.maxPosture;
      e.state = 'IDLE';
      e.dyingTimer = 0;
      e.attackCooldown = 1.2 + idx * 0.55;
      e.obj.mesh.visible = true;
      e.obj.mesh.scale.setScalar(e.baseScale);
      const slot = slots[idx % slots.length];
      const tx = playerPos.x + fwdX * slot.fwd + rightX * slot.side;
      const tz = playerPos.z + fwdZ * slot.fwd + rightZ * slot.side;
      const ty = getSupportHeight(tx, tz, playerPos.y + 4, 8);
      e.obj.mesh.position.set(tx, ty, tz);
      e.obj.mesh.rotation.y = Math.atan2(playerPos.x - tx, playerPos.z - tz);
      if (e.obj.home) e.obj.home.set(tx, ty, tz);
      e.combatCtrl.active = true;
      e.combatCtrl.state = 'IDLE';
      this.vfx.spawnShockwave(e.obj.mesh.position, e.isBoss ? 0xff3b8d : 0xd9ff4d, 3.8, 0.45);
    });
    this.audio.playArakiShift();
    this.onCallout(`DUEL WAVE ${this.waveNumber}!`, '#d9ff4d');
    this.onToast(`DUEL WAVE ${this.waveNumber} // [LMB/J] SLASH · [RMB/K] PARRY`);
  }

  /** Returns live hitstop time scale (0.08 during crunchy parry/execution freeze-frames!) */
  getTimeScale(rawDt) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      return 0.08;
    }
    return 1.0;
  }

  getStyleRank() {
    let idx = 0;
    for (let i = 0; i < STYLE_RANKS.length; i++) {
      if (this.stylePoints >= STYLE_RANKS[i].min) idx = i;
    }
    return { ...STYLE_RANKS[idx], idx };
  }

  getActiveTarget(actorPos) {
    let best = null;
    let bestDist = 24;
    for (const e of this.enemies) {
      if (e.dead || e.state === 'DYING') continue;
      const d = Math.hypot(e.obj.mesh.position.x - actorPos.x, e.obj.mesh.position.z - actorPos.z);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    return best;
  }

  _addStyle(points, addCombo = true) {
    this.stylePoints = Math.min(3200, this.stylePoints + points);
    if (addCombo) {
      this.hitCombo++;
      this.comboDecayTimer = 4.5;
    }
    const nowRank = this.getStyleRank();
    if (nowRank.idx > this.prevRankIdx) {
      this.prevRankIdx = nowRank.idx;
      if (nowRank.idx >= 3 && this.audio.playRankUp) {
        this.audio.playRankUp();
        this.onCallout(`${nowRank.rank}! ${nowRank.label}`, nowRank.color);
      }
    }
  }

  /** Execute 3-hit Phantom Blade Zero Steel-Ball / Blade combo (foot or horseback!) */
  triggerAttack(actorMesh, actorCtrl, camera, accentHex = '#d9ff4d', secondaryHex = '#ff3b8d', isRiding = false) {
    if (this.attackCooldown > 0) return false;
    this.comboStep = this.comboWindow > 0 ? (this.comboStep % 3) + 1 : 1;
    this.comboWindow = 0.88;
    this.attackCooldown = this.comboStep === 3 ? 0.34 : 0.21;

    const pPos = actorMesh.position;
    const target = this.getActiveTarget(pPos);
    if (target && Math.hypot(target.obj.mesh.position.x - pPos.x, target.obj.mesh.position.z - pPos.z) < 8.5) {
      const dx = target.obj.mesh.position.x - pPos.x;
      const dz = target.obj.mesh.position.z - pPos.z;
      if (!isRiding) actorMesh.rotation.y = Math.atan2(dx, dz);
      this.lungeDir.set(dx, 0, dz).normalize();
    } else {
      camera.getWorldDirection(_tmpCamDir);
      _tmpCamDir.y = 0;
      if (_tmpCamDir.lengthSq() > 0.001) {
        _tmpCamDir.normalize();
        if (!isRiding) actorMesh.rotation.y = Math.atan2(_tmpCamDir.x, _tmpCamDir.z);
        this.lungeDir.copy(_tmpCamDir);
      } else {
        this.lungeDir.set(Math.sin(actorMesh.rotation.y), 0, Math.cos(actorMesh.rotation.y));
      }
    }
    this.lungeTimer = isRiding ? 0.08 : (this.comboStep === 3 ? 0.19 : 0.13);

    const strikeYaw = Math.atan2(this.lungeDir.x, this.lungeDir.z);
    if (actorCtrl) {
      actorCtrl.triggerAction(`SLASH_${this.comboStep}`, this.comboStep === 3 ? 0.38 : 0.28);
    }
    this.vfx.spawnSlashArc(
      pPos,
      strikeYaw,
      this.comboStep,
      new THREE.Color(accentHex).getHex(),
      new THREE.Color(secondaryHex).getHex()
    );
    if (this.vfx.spawnInkSplash) this.vfx.spawnInkSplash(pPos, this.comboStep === 3 ? 22 : 10, 7.8);
    this.audio.playSlash(this.comboStep);

    const reach = (isRiding ? 5.6 : 4.2) + (this.comboStep === 3 ? 0.8 : 0);
    let landedAny = false;
    for (const e of this.enemies) {
      if (e.dead || e.state === 'DYING') continue;
      const ex = e.obj.mesh.position.x - pPos.x;
      const ez = e.obj.mesh.position.z - pPos.z;
      const dist = Math.hypot(ex, ez);
      if (dist > reach) continue;

      const dot = (ex * this.lungeDir.x + ez * this.lungeDir.z) / Math.max(0.01, dist);
      if (dot < -0.20) continue;

      landedAny = true;
      const isExecution = e.state === 'STAGGERED';
      const dmg = isExecution ? 88 : (this.comboStep === 3 ? 36 : 20) + (isRiding ? 12 : 0);
      const postureDmg = isExecution ? 0 : (this.comboStep === 3 ? 40 : 18);
      this._damageEnemy(e, dmg, postureDmg, this.lungeDir, isExecution || this.comboStep === 3);
    }

    if (landedAny) {
      this.hitstopTimer = this.comboStep === 3 ? 0.068 : 0.038;
      this.onCameraShake(this.comboStep === 3 ? 0.72 : 0.36, 'land');
    }
    return true;
  }

  /** Phantom Deflect / Perfect Parry stance (0.28s deflect window!) */
  triggerParry(player) {
    if (this.parryCooldown > 0) return false;
    this.parryTimer = 0.28;
    this.parryCooldown = 0.40;
    player.triggerAction('PARRY', 0.28);
    this.vfx.spawnShockwave(player.mesh.position, 0x28d6e8, 1.9, 0.22, true);
    this.audio.playSlash(1);
    return true;
  }

  /** Consumes dodge stamina cleanly (never locks out if slightly low — scales gracefully) */
  consumeDodgeStamina() {
    if (this.stamina < 14) return false;
    this.stamina = Math.max(0, this.stamina - 22);
    return true;
  }

  /** Ghoststep Perfect Dodge check when dodging right through an incoming strike */
  onPlayerDodge(playerPos, playerYaw, accentHex = '#28d6e8') {
    this.invulnTimer = 0.36;
    const col = new THREE.Color(accentHex).getHex();
    this.vfx.spawnAfterimage(playerPos, playerYaw, col);
    for (const e of this.enemies) {
      if (e.dead || e.state === 'DYING') continue;
      const dist = Math.hypot(e.obj.mesh.position.x - playerPos.x, e.obj.mesh.position.z - playerPos.z);
      if ((e.state === 'TELEGRAPH' || e.state === 'STRIKE') && dist < 6.2) {
        this.spin = Math.min(this.maxSpin, this.spin + 24);
        this.stamina = Math.min(this.maxStamina, this.stamina + 30);
        this._addStyle(260, true);
        this.hitstopTimer = 0.06;
        this.onCallout('GHOSTSTEP!', '#28d6e8');
        this.onColorShiftPulse(0.48);
        break;
      }
    }
  }

  /** INFINITE ROTATION // TUSK — consumes 65% Spin meter for massive AoE shockwave + color-shift */
  triggerInfiniteRotation(player, onCycleAraki) {
    if (this.spin < 65) {
      this.onToast('NEED 65% GOLDEN SPIN FOR OVERDRIVE [R]');
      return false;
    }
    this.spin = Math.max(0, this.spin - 65);
    const pPos = player.mesh.position;
    player.triggerJoJoPose(2.2);
    this.hitstopTimer = 0.12;
    this.onColorShiftPulse(1.0);
    this.onCameraShake(1.2, 'land');
    this.audio.playBreak();
    if (onCycleAraki) onCycleAraki();
    this.vfx.spawnShockwave(pPos, 0xffd23f, 12.0, 0.65, false);
    this.vfx.spawnShockwave(pPos, 0xff3b8d, 8.8, 0.50, false);
    this.vfx.spawnSparkBurst(pPos, 48, 0xffd23f, 14, 0.34);
    this.onCallout('INFINITE ROTATION!', '#ffd23f');
    this.onToast('✦ TUSK // INFINITE ROTATION ✦');
    this._addStyle(520, true);

    for (const e of this.enemies) {
      if (e.dead || e.state === 'DYING') continue;
      const dx = e.obj.mesh.position.x - pPos.x;
      const dz = e.obj.mesh.position.z - pPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 13.5) {
        _tmpDir.set(dx, 0, dz).normalize();
        this._damageEnemy(e, 76, 100, _tmpDir, true);
      }
    }
    return true;
  }

  /** Called when Golden Spin [Q] projectile strikes an enemy */
  applySpinShotHit(enemy, dir, isRicochet = false) {
    if (!enemy || enemy.dead || enemy.state === 'DYING') return;
    this.spin = Math.min(this.maxSpin, this.spin + (isRicochet ? 16 : 10));
    this._damageEnemy(enemy, isRicochet ? 42 : 32, isRicochet ? 44 : 34, dir, isRicochet);
    this.hitstopTimer = isRicochet ? 0.055 : 0.042;
    this.onCameraShake(isRicochet ? 0.62 : 0.45, 'pulse');
  }

  _damageEnemy(e, dmg, postureDmg, dir, heavy) {
    e.hp = Math.max(0, e.hp - dmg);
    e.posture = Math.max(0, e.posture - postureDmg);
    if (e.obj.setHitFlash) e.obj.setHitFlash(0.18);
    this.spin = Math.min(this.maxSpin, this.spin + (heavy ? 18 : 11));
    this._addStyle(heavy ? 220 : 105, true);

    // Knockback
    e.obj.mesh.position.x += dir.x * (heavy ? 1.35 : 0.65);
    e.obj.mesh.position.z += dir.z * (heavy ? 1.35 : 0.65);

    this.vfx.spawnSparkBurst(
      e.obj.mesh.position,
      heavy ? 32 : 16,
      heavy ? 0xff3b8d : 0xffd23f,
      heavy ? 11.5 : 8.2,
      heavy ? 0.30 : 0.22
    );
    this.audio.playHit(heavy, this.hitCombo);

    if (e.hp <= 0) {
      e.state = 'DYING';
      e.dyingTimer = 0.42;
      e.glintMat.opacity = 0;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.085);
      this.vfx.spawnShockwave(e.obj.mesh.position, 0xffd23f, 6.4, 0.50);
      this.vfx.spawnSparkBurst(e.obj.mesh.position, 44, 0xd9ff4d, 13.0, 0.32);
      this.audio.playBreak();
      this.onColorShiftPulse(0.75);
      this.onCallout(e.isBoss ? 'RETIRED!' : 'SHATTER!', '#ff3b8d');
      this.onToast(`${e.name} // RETIRED`);
      this._addStyle(e.isBoss ? 680 : 320, true);
      if (this.enemies.every((x) => x.dead || x.state === 'DYING')) {
        this.onToast('WAVE CLEARED // [T] NEXT DUEL WAVE');
      }
    } else if (e.posture <= 0 && e.state !== 'STAGGERED') {
      e.state = 'STAGGERED';
      e.stateTimer = 3.2;
      e.posture = e.maxPosture;
      this.vfx.spawnShockwave(e.obj.mesh.position, 0xff3b8d, 3.6, 0.36);
      this.audio.playParry(false);
      this.onCallout('BREAK!', '#ff3b8d');
      this.onToast(`${e.name} STAGGERED // EXECUTE!`);
    } else if (heavy) {
      this.onCallout('ゴゴゴ!', '#ffd23f');
    }
  }

  _triggerSecondWind(playerPos) {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.spin = Math.min(this.maxSpin, Math.max(this.spin, 65));
    this.invulnTimer = 2.0;
    this.hitstopTimer = 0.14;
    this.hitCombo = 0;
    this.onColorShiftPulse(0.95);
    this.onCameraShake(1.25, 'land');
    if (this.audio.playSecondWind) this.audio.playSecondWind();
    this.vfx.spawnShockwave(playerPos, 0xff3b8d, 9.5, 0.55, false);
    this.vfx.spawnSparkBurst(playerPos, 40, 0xff3b8d, 13.0, 0.30);
    this.onCallout('SECOND WIND!', '#ff3b8d');
    this.onToast('SECOND WIND // MERIDIAN SURGE RESTORED HP & SPIN');

    // Push aggressive enemies back to give breathing room
    for (const e of this.enemies) {
      if (e.dead || e.state === 'DYING') continue;
      const dx = e.obj.mesh.position.x - playerPos.x;
      const dz = e.obj.mesh.position.z - playerPos.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < 8.5) {
        e.obj.mesh.position.x += (dx / d) * 4.5;
        e.obj.mesh.position.z += (dz / d) * 4.5;
        e.state = 'RECOVER';
        e.stateTimer = 1.4;
      }
    }
  }

  update(dt, elapsed, actorMesh, camera, physics) {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.comboWindow > 0) {
      this.comboWindow -= dt;
      if (this.comboWindow <= 0) this.comboStep = 0;
    }
    if (this.parryTimer > 0) this.parryTimer -= dt;
    if (this.parryCooldown > 0) this.parryCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    if (this.lungeTimer > 0) {
      this.lungeTimer -= dt;
      actorMesh.position.x += this.lungeDir.x * 11.5 * dt;
      actorMesh.position.z += this.lungeDir.z * 11.5 * dt;
      if (physics) physics.resolveHorizontal(actorMesh.position, 0.62, actorMesh.position.y, 0.65);
    }

    // Regenerate stamina swiftly
    this.stamina = Math.min(this.maxStamina, this.stamina + dt * 26);

    // Style & combo decay
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.hitCombo = 0;
    }
    this.stylePoints = Math.max(0, this.stylePoints - dt * (this.hitCombo > 0 ? 18 : 65));
    const currentRank = this.getStyleRank();
    if (currentRank.idx < this.prevRankIdx) this.prevRankIdx = currentRank.idx;

    const pPos = actorMesh.position;

    for (const e of this.enemies) {
      if (e.dead) {
        e.combatCtrl.active = false;
        continue;
      }

      if (e.state === 'DYING') {
        e.dyingTimer -= dt;
        e.combatCtrl.active = true;
        e.combatCtrl.state = 'DYING';
        e.combatCtrl.moveSpeed = 0;
        const frac = Math.max(0, e.dyingTimer / 0.42);
        e.obj.mesh.scale.setScalar(e.baseScale * Math.max(0.05, frac));
        e.obj.mesh.rotation.y += dt * 14.0;
        if (e.dyingTimer <= 0) {
          e.dead = true;
          e.state = 'DEAD';
          e.obj.mesh.visible = false;
          e.combatCtrl.active = false;
        }
        continue;
      }

      const ePos = e.obj.mesh.position;
      const dist = Math.hypot(pPos.x - ePos.x, pPos.z - ePos.z);

      // Engage within 24m (outside 24m, let hound patrol calmly at its landmark!)
      const engaged = dist < 24.0;
      e.combatCtrl.active = engaged;
      e.combatCtrl.state = e.state;
      e.combatCtrl.moveSpeed = 0;

      if (!engaged) {
        e.glintMat.opacity = Math.max(0, e.glintMat.opacity - dt * 4);
        continue;
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      e.glintMesh.lookAt(camera.position);

      if (e.state === 'STAGGERED') {
        e.stateTimer -= dt;
        e.glintMat.color.setHex(0xff3b8d);
        e.glintMat.opacity = 0.55 + Math.sin(elapsed * 18) * 0.3;
        e.glintMesh.scale.setScalar(1.3);
        if (e.stateTimer <= 0) e.state = 'IDLE';
        continue;
      }

      if (e.state === 'TELEGRAPH') {
        e.stateTimer -= dt;
        e.glintMat.color.setHex(e.isBoss ? 0xff2957 : 0xffd23f);
        e.glintMat.opacity = 0.95;
        e.glintMesh.scale.setScalar(0.8 + (1 - Math.max(0, e.stateTimer / 0.62)) * 1.45);
        e.obj.mesh.rotation.y = Math.atan2(pPos.x - ePos.x, pPos.z - ePos.z);
        if (e.stateTimer <= 0) {
          e.state = 'STRIKE';
          e.stateTimer = 0.26;
          e.strikeDir.set(pPos.x - ePos.x, 0, pPos.z - ePos.z).normalize();
        }
        continue;
      }

      if (e.state === 'STRIKE') {
        e.stateTimer -= dt;
        e.glintMat.opacity = 0.85;
        const strikeSpd = e.isBoss ? 14.0 : 11.0;
        e.combatCtrl.moveSpeed = strikeSpd;
        ePos.x += e.strikeDir.x * strikeSpd * dt;
        ePos.z += e.strikeDir.z * strikeSpd * dt;
        if (physics) {
          physics.resolveHorizontal(ePos, 0.55, ePos.y, 0.65);
          ePos.y = physics.getSupportHeight(ePos.x, ePos.z, ePos.y, 0.65);
        }

        const hitDist = Math.hypot(pPos.x - ePos.x, pPos.z - ePos.z);
        if (hitDist < 2.25) {
          if (this.parryTimer > 0) {
            this.parryTimer = 0;
            this.hitstopTimer = 0.115;
            this.spin = Math.min(this.maxSpin, this.spin + 35);
            this.hp = Math.min(this.maxHp, this.hp + 8);
            this.stamina = Math.min(this.maxStamina, this.stamina + 35);
            this._addStyle(420, true);
            this.onColorShiftPulse(0.95);
            this.onCameraShake(0.95, 'land');
            this.audio.playParry(true);
            this.vfx.spawnShockwave(pPos, 0x28d6e8, 5.2, 0.38, true);
            this.vfx.spawnShockwave(pPos, 0xffd23f, 6.4, 0.44, false);
            this.vfx.spawnSparkBurst(pPos, 40, 0xfff58a, 13.5, 0.30);
            if (this.vfx.spawnInkSplash) this.vfx.spawnInkSplash(pPos, 32, 11.2);
            this.onCallout('PARRY!', '#28d6e8');
            this.onToast('✦ PERFECT DEFLECT // SPIN +35% ✦');

            e.posture = Math.max(0, e.posture - 68);
            if (e.posture <= 0) {
              e.state = 'STAGGERED';
              e.stateTimer = 3.4;
              e.posture = e.maxPosture;
              this.onCallout('BREAK!', '#ff3b8d');
            } else {
              e.state = 'RECOVER';
              e.stateTimer = 1.25;
            }
          } else if (this.invulnTimer <= 0) {
            this.invulnTimer = 0.58;
            const dmg = e.isBoss ? 18 : 11;
            this.hp = Math.max(0, this.hp - dmg);
            this.hitCombo = 0;
            this.audio.playHit(true, 1);
            this.onCameraShake(0.75, 'land');
            this.vfx.spawnSparkBurst(pPos, 20, 0xff2957, 9.5, 0.24);
            if (this.hp <= 0) {
              this._triggerSecondWind(pPos);
            } else {
              this.onCallout('CLANG!', '#ff2957');
            }
            e.state = 'RECOVER';
            e.stateTimer = 0.95;
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'RECOVER';
          e.stateTimer = 0.85;
        }
        continue;
      }

      if (e.state === 'RECOVER') {
        e.stateTimer -= dt;
        e.glintMat.opacity = Math.max(0, e.glintMat.opacity - dt * 4);
        if (e.stateTimer <= 0) {
          e.state = 'IDLE';
          e.attackCooldown = e.isBoss ? 1.45 : 1.95;
        }
        continue;
      }

      // IDLE (Engaged!): Stalk / Strafe toward optimal duel range, then TELEGRAPH!
      e.glintMat.opacity = Math.max(0, e.glintMat.opacity - dt * 4);
      const dx = pPos.x - ePos.x;
      const dz = pPos.z - ePos.z;
      const nx = dx / Math.max(0.01, dist);
      const nz = dz / Math.max(0.01, dist);

      // Smoothly face player
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - e.obj.mesh.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.obj.mesh.rotation.y += diff * Math.min(1, dt * 7.5);

      if (dist > 4.6) {
        const chaseSpd = e.isBoss ? 5.8 : 5.2;
        e.combatCtrl.moveSpeed = chaseSpd;
        ePos.x += nx * chaseSpd * dt;
        ePos.z += nz * chaseSpd * dt;
        if (physics) {
          physics.resolveHorizontal(ePos, 0.55, ePos.y, 0.65);
          ePos.y = physics.getSupportHeight(ePos.x, ePos.z, ePos.y, 0.65);
        }
      } else if (dist > 2.4) {
        // Predatory lateral circle-strafe while awaiting attack window!
        const strafeSpd = 2.6;
        e.combatCtrl.moveSpeed = strafeSpd;
        ePos.x += (-nz * e.strafeSign) * strafeSpd * dt;
        ePos.z += (nx * e.strafeSign) * strafeSpd * dt;
        if (physics) {
          physics.resolveHorizontal(ePos, 0.55, ePos.y, 0.65);
          ePos.y = physics.getSupportHeight(ePos.x, ePos.z, ePos.y, 0.65);
        }
      }

      if (dist < 6.6 && dist > 1.3 && e.attackCooldown <= 0) {
        e.state = 'TELEGRAPH';
        e.stateTimer = e.isBoss ? 0.58 : 0.68;
        this.audio.playChime(e.isBoss ? 987.77 : 783.99, 0.16);
      }
    }

    // === REAL ACTOR-TO-ACTOR SEPARATION PHYSICS ===
    const alive = this.enemies.filter((x) => !x.dead && x.state !== 'DYING');
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i].obj.mesh.position;
        const b = alive[j].obj.mesh.position;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const minD = (alive[i].isBoss || alive[j].isBoss) ? 2.25 : 1.75;
        if (d < minD && d > 0.001) {
          const push = (minD - d) * 0.5;
          const sx = (dx / d) * push;
          const sz = (dz / d) * push;
          a.x -= sx; a.z -= sz;
          b.x += sx; b.z += sz;
        }
      }
    }
    for (const e of alive) {
      const ep = e.obj.mesh.position;
      const dx = ep.x - pPos.x;
      const dz = ep.z - pPos.z;
      const d = Math.hypot(dx, dz);
      const minD = e.isBoss ? 2.15 : 1.75;
      if (d < minD) {
        const nx = d > 0.001 ? dx / d : 1;
        const nz = d > 0.001 ? dz / d : 0;
        const push = minD - d;
        ep.x += nx * push;
        ep.z += nz * push;
        if (physics) {
          physics.resolveHorizontal(ep, 0.58, ep.y, 0.65);
          ep.y = physics.getSupportHeight(ep.x, ep.z, ep.y, 0.65);
        }
      }
    }
  }
}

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

/**
 * Phantom Blade Zero × Steel Ball Run Combat Director
 * - 3-Hit Snappy Steel-Ball / Blade Combo with lunge, slash arcs, and hitstop
 * - Phantom Deflect / Perfect Parry (timed against telegraphed glints)
 * - Ghoststep Perfect Dodge with afterimages
 * - Golden Spin Meter & INFINITE ROTATION // TUSK Ultimate
 * - Style Rank Meter (D -> SSS // GOLDEN RATIO) + Manga Onomatopoeia popups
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
    this.spin = 45; // Start partially charged so player can feel Golden Spin immediately!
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

    // Active combat enemies
    this.enemies = [];
    this.glintGeo = new THREE.RingGeometry(0.28, 0.44, 6);
    this.bossHaloGeo = new THREE.TorusGeometry(1.15, 0.045, 8, 32);
  }

  registerEnemy(houndObj, { name = 'IRONHOUND', isBoss = false, maxHp = 120, maxPosture = 100 } = {}) {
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

    let bossHalo = null;
    // Giant floating pink torus halo removed for clean unified grounded silhouettes!

    const entry = {
      id: `enemy_${this.enemies.length}_${Date.now()}`,
      name,
      isBoss,
      obj: houndObj,
      hp: maxHp,
      maxHp,
      posture: maxPosture,
      maxPosture,
      state: 'IDLE', // IDLE | TELEGRAPH | STRIKE | RECOVER | STAGGERED | DEAD
      stateTimer: 0,
      attackCooldown: 1.4 + Math.random() * 1.4,
      hitFlash: 0,
      glintMesh,
      glintMat,
      bossHalo,
      dead: false,
    };
    this.enemies.push(entry);
    return entry;
  }

  /** Reset / Respawn all registered enemies for endless high-speed duels */
  respawnWave(playerPos, getSupportHeight) {
    this.waveNumber++;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.spin = Math.max(this.spin, 50);
    const offsets = [
      [6.5, -10.0],
      [-7.0, -9.5],
      [0.5, -13.5],
    ];
    this.enemies.forEach((e, idx) => {
      e.dead = false;
      e.hp = e.maxHp;
      e.posture = e.maxPosture;
      e.state = 'IDLE';
      e.attackCooldown = 1.2 + idx * 0.6;
      e.obj.mesh.visible = true;
      const [ox, oz] = offsets[idx % offsets.length];
      const tx = playerPos.x + ox;
      const tz = playerPos.z + oz;
      e.obj.mesh.position.set(tx, getSupportHeight(tx, tz, 4, 8), tz);
      if (e.bossHalo) e.bossHalo.visible = true;
      this.vfx.spawnShockwave(e.obj.mesh.position, e.isBoss ? 0xff3b8d : 0xd9ff4d, 3.8, 0.45);
    });
    this.audio.playArakiShift();
    this.onCallout(`WAVE ${this.waveNumber}!`, '#d9ff4d');
    this.onToast(`DUEL WAVE ${this.waveNumber} // ENGAGE`);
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
    let chosen = STYLE_RANKS[0];
    for (const r of STYLE_RANKS) {
      if (this.stylePoints >= r.min) chosen = r;
    }
    return chosen;
  }

  getActiveTarget(playerPos) {
    let best = null;
    let bestDist = 22;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.obj.mesh.position.x - playerPos.x, e.obj.mesh.position.z - playerPos.z);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    return best;
  }

  _addStyle(points, addCombo = true) {
    this.stylePoints = Math.min(3200, this.stylePoints + points);
    if (addCombo) {
      this.hitCombo++;
      this.comboDecayTimer = 4.2;
    }
  }

  /** Execute 3-hit Phantom Blade Zero Steel-Ball / Blade combo */
  triggerAttack(player, camera, accentHex = '#d9ff4d', secondaryHex = '#ff3b8d') {
    if (this.attackCooldown > 0) return false;
    this.comboStep = this.comboWindow > 0 ? (this.comboStep % 3) + 1 : 1;
    this.comboWindow = 0.85;
    this.attackCooldown = this.comboStep === 3 ? 0.36 : 0.22;

    const pPos = player.mesh.position;
    // Soft magnetism toward nearest enemy within 7m (feels ultra-responsive like PBZ!)
    const target = this.getActiveTarget(pPos);
    if (target && Math.hypot(target.obj.mesh.position.x - pPos.x, target.obj.mesh.position.z - pPos.z) < 7.5) {
      const dx = target.obj.mesh.position.x - pPos.x;
      const dz = target.obj.mesh.position.z - pPos.z;
      player.mesh.rotation.y = Math.atan2(dx, dz);
      this.lungeDir.set(dx, 0, dz).normalize();
    } else {
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() > 0.001) {
        camDir.normalize();
        player.mesh.rotation.y = Math.atan2(camDir.x, camDir.z);
        this.lungeDir.copy(camDir);
      } else {
        this.lungeDir.set(Math.sin(player.mesh.rotation.y), 0, Math.cos(player.mesh.rotation.y));
      }
    }
    this.lungeTimer = this.comboStep === 3 ? 0.19 : 0.13;

    // Trigger upper-body strike animation + glowing slash ribbon!
    player.triggerAction(this.comboStep === 3 ? 'EMOTE_POSE' : 'DRAW_AIM', 0.36);
    this.vfx.spawnSlashArc(
      pPos,
      player.mesh.rotation.y,
      this.comboStep,
      new THREE.Color(accentHex).getHex(),
      new THREE.Color(secondaryHex).getHex()
    );
    if (this.vfx.spawnInkSplash) this.vfx.spawnInkSplash(pPos, this.comboStep === 3 ? 22 : 10, 7.8);
    this.audio.playSlash(this.comboStep);

    // Hit detection in generous forward combat arc
    const reach = this.comboStep === 3 ? 4.8 : 4.1;
    let landedAny = false;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const ex = e.obj.mesh.position.x - pPos.x;
      const ez = e.obj.mesh.position.z - pPos.z;
      const dist = Math.hypot(ex, ez);
      if (dist > reach) continue;

      const dot = (ex * this.lungeDir.x + ez * this.lungeDir.z) / Math.max(0.01, dist);
      if (dot < -0.15) continue;

      landedAny = true;
      const isExecution = e.state === 'STAGGERED';
      const dmg = isExecution ? 85 : (this.comboStep === 3 ? 34 : 18);
      const postureDmg = isExecution ? 0 : (this.comboStep === 3 ? 38 : 16);
      this._damageEnemy(e, dmg, postureDmg, this.lungeDir, isExecution);
    }

    if (landedAny) {
      this.hitstopTimer = this.comboStep === 3 ? 0.068 : 0.038;
      this.onCameraShake(this.comboStep === 3 ? 0.72 : 0.34, 'land');
    }
    return true;
  }

  /** Phantom Deflect / Perfect Parry stance (0.24s deflect window!) */
  triggerParry(player) {
    if (this.parryCooldown > 0) return false;
    this.parryTimer = 0.28;
    this.parryCooldown = 0.42;
    player.triggerAction('DRAW_AIM', 0.28);
    this.vfx.spawnShockwave(player.mesh.position, 0x28d6e8, 1.9, 0.22, true);
    this.audio.playSlash(1);
    return true;
  }

  /** Ghoststep Perfect Dodge check when dodging right through an incoming strike */
  onPlayerDodge(playerPos, playerYaw, accentHex = '#28d6e8') {
    this.invulnTimer = 0.34;
    const col = new THREE.Color(accentHex).getHex();
    this.vfx.spawnAfterimage(playerPos, playerYaw, col);
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dist = Math.hypot(e.obj.mesh.position.x - playerPos.x, e.obj.mesh.position.z - playerPos.z);
      if (e.state === 'TELEGRAPH' && dist < 5.5) {
        this.spin = Math.min(this.maxSpin, this.spin + 22);
        this._addStyle(240, true);
        this.hitstopTimer = 0.055;
        this.onCallout('STEP!', '#28d6e8');
        this.onColorShiftPulse(0.45);
        break;
      }
    }
  }

  /** INFINITE ROTATION // TUSK — consumes 100% Spin meter for massive AoE shockwave + color-shift */
  triggerInfiniteRotation(player, onCycleAraki) {
    if (this.spin < 65) {
      this.onToast('NEED 65% SPIN FOR OVERDRIVE');
      return false;
    }
    this.spin = Math.max(0, this.spin - 65);
    const pPos = player.mesh.position;
    player.triggerJoJoPose(2.2);
    this.hitstopTimer = 0.11;
    this.onColorShiftPulse(1.0);
    this.onCameraShake(1.15, 'land');
    this.audio.playBreak();
    if (onCycleAraki) onCycleAraki();
    this.vfx.spawnShockwave(pPos, 0xffd23f, 11.5, 0.62, false);
    this.vfx.spawnShockwave(pPos, 0xff3b8d, 8.5, 0.48, false);
    this.vfx.spawnSparkBurst(pPos, 48, 0xffd23f, 14, 0.34);
    this.onCallout('INFINITE ROTATION!', '#ffd23f');
    this.onToast('✦ TUSK // INFINITE ROTATION ✦');
    this._addStyle(520, true);

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.obj.mesh.position.x - pPos.x;
      const dz = e.obj.mesh.position.z - pPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 13.0) {
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        this._damageEnemy(e, 72, 100, dir, true);
      }
    }
    return true;
  }

  /** Called when Golden Spin [Q] projectile strikes an enemy */
  applySpinShotHit(enemy, dir) {
    if (!enemy || enemy.dead) return;
    this.spin = Math.min(this.maxSpin, this.spin + 10);
    this._damageEnemy(enemy, 32, 34, dir, false);
    this.hitstopTimer = 0.042;
    this.onCameraShake(0.45, 'pulse');
  }

  _damageEnemy(e, dmg, postureDmg, dir, heavy) {
    e.hp = Math.max(0, e.hp - dmg);
    e.posture = Math.max(0, e.posture - postureDmg);
    e.hitFlash = 0.22;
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
      e.dead = true;
      e.state = 'DEAD';
      e.obj.mesh.visible = false;
      e.glintMat.opacity = 0;
      if (e.bossHalo) e.bossHalo.visible = false;
      this.vfx.spawnShockwave(e.obj.mesh.position, 0xffd23f, 6.2, 0.50);
      this.vfx.spawnSparkBurst(e.obj.mesh.position, 44, 0xd9ff4d, 13.0, 0.32);
      this.audio.playBreak();
      this.onColorShiftPulse(0.75);
      this.onCallout(e.isBoss ? 'RETIRED!' : 'SHATTER!', '#ff3b8d');
      this.onToast(`${e.name} // RETIRED`);
      this._addStyle(e.isBoss ? 680 : 320, true);
      if (this.enemies.every((x) => x.dead)) {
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

  update(dt, elapsed, player, camera, physics) {
    // Player timers & lunge impulse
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
      player.mesh.position.x += this.lungeDir.x * 11.5 * dt;
      player.mesh.position.z += this.lungeDir.z * 11.5 * dt;
      if (physics) physics.resolveHorizontal(player.mesh.position, 0.62, player.mesh.position.y, 0.65);
    }

    // Regenerate stamina slowly
    this.stamina = Math.min(this.maxStamina, this.stamina + dt * 16);

    // Style & combo decay
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.hitCombo = 0;
    }
    this.stylePoints = Math.max(0, this.stylePoints - dt * (this.hitCombo > 0 ? 18 : 65));

    // Update enemy AI duel states
    const pPos = player.mesh.position;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const ePos = e.obj.mesh.position;
      const dist = Math.hypot(pPos.x - ePos.x, pPos.z - ePos.z);

      if (e.bossHalo) {
        e.bossHalo.rotation.y += dt * 2.2;
        e.bossHalo.rotation.x = Math.sin(elapsed * 2.0) * 0.35;
      }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      // Billboard glint toward camera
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
        // Face player intensely
        e.obj.mesh.rotation.y = Math.atan2(pPos.x - ePos.x, pPos.z - ePos.z);
        if (e.stateTimer <= 0) {
          e.state = 'STRIKE';
          e.stateTimer = 0.24;
          const dir = new THREE.Vector3(pPos.x - ePos.x, 0, pPos.z - ePos.z).normalize();
          e.strikeDir = dir;
        }
        continue;
      }

      if (e.state === 'STRIKE') {
        e.stateTimer -= dt;
        e.glintMat.opacity = 0.85;
        if (e.strikeDir) {
          ePos.x += e.strikeDir.x * (e.isBoss ? 13.5 : 10.5) * dt;
          ePos.z += e.strikeDir.z * (e.isBoss ? 13.5 : 10.5) * dt;
          if (physics) physics.resolveHorizontal(ePos, 0.55, ePos.y, 0.65);
        }

        // Check strike collision against player!
        const hitDist = Math.hypot(pPos.x - ePos.x, pPos.z - ePos.z);
        if (hitDist < 2.25) {
          if (this.parryTimer > 0) {
            // PERFECT PARRY / PHANTOM DEFLECT!
            this.parryTimer = 0;
            this.hitstopTimer = 0.115;
            this.spin = Math.min(this.maxSpin, this.spin + 35);
            this.hp = Math.min(this.maxHp, this.hp + 6);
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
            this.invulnTimer = 0.55;
            const dmg = e.isBoss ? 14 : 9;
            this.hp = Math.max(10, this.hp - dmg); // Never frustrating instant-death — keeps duel flow wild!
            this.hitCombo = 0;
            this.audio.playHit(true, 1);
            this.onCameraShake(0.65, 'land');
            this.vfx.spawnSparkBurst(pPos, 18, 0xff2957, 9.0, 0.22);
            this.onCallout('CLANG!', '#ff2957');
            e.state = 'RECOVER';
            e.stateTimer = 0.9;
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
          e.attackCooldown = e.isBoss ? 1.55 : 2.1;
        }
        continue;
      }

      // IDLE -> Enter TELEGRAPH when close & cooldown ready!
      e.glintMat.opacity = Math.max(0, e.glintMat.opacity - dt * 4);
      if (dist < 6.4 && dist > 1.4 && e.attackCooldown <= 0) {
        e.state = 'TELEGRAPH';
        e.stateTimer = e.isBoss ? 0.58 : 0.68;
        this.audio.playChime(e.isBoss ? 987.77 : 783.99, 0.16);
      }
    }

    // === REAL ACTOR-TO-ACTOR SEPARATION PHYSICS (Zero overlapping blobs!) ===
    const alive = this.enemies.filter((x) => !x.dead);
    // 1. Enemy-vs-Enemy separation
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
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push; a.z -= nz * push;
          b.x += nx * push; b.z += nz * push;
        }
      }
    }
    // 2. Enemy-vs-Player separation (prevents hounds from walking inside Silas's torso!)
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

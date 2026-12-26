import * as THREE from 'three';

const PB_KEY = 'chrome_frontier_race_pb_v1';

/**
 * MERIDIAN DESERT SPRINT — Steel Ball Run Mounted Checkpoint Race System ([L])
 *  - 8 open-desert checkpoint rings looping around Sun-Dial Plaza, Windmill Flats,
 *    Mirage Relay Rim, North Precursor Arch & Redchrome Corridor
 *  - 4 Slipstream Boost Gates triggering instant speed & Golden Spin surge
 *  - 2 AI Rival SBR Jockeys riding the circuit spline in real time
 *  - Clean toggle & zero per-frame garbage allocations when inactive
 */
export class RaceDirector {
  constructor({
    scene,
    terrainHeightFn,
    audio = null,
    onCallout = null,
    onToast = null,
    onBoost = null,
    onFinish = null,
  }) {
    this.scene = scene;
    this.getH = terrainHeightFn;
    this.audio = audio;
    this.onCallout = onCallout;
    this.onToast = onToast;
    this.onBoost = onBoost;
    this.onFinish = onFinish;

    this.active = false;
    this.phase = 'IDLE'; // 'IDLE' | 'COUNTDOWN' | 'RACING' | 'FINISHED'
    this.countdown = 0;
    this.lastBeep = 4;
    this.raceTime = 0;
    this.finishDisplayTimer = 0;
    this.boostTimer = 0;
    this.gateIndex = 0;
    this.rank = 1;
    this.bestTime = parseFloat(localStorage.getItem(PB_KEY) || '0') || 0;

    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._tmpTan = new THREE.Vector3();

    // 8 wide, collision-clean open-desert gates forming a sweeping Steel Ball Run circuit
    this.gateCoords = [
      [20, 30],
      [60, 34],
      [96, 2],
      [88, -68],
      [78, -118],
      [-22, -124],
      [-68, -18],
      [-18, 42],
    ];
    this.gates = this.gateCoords.map(([x, z], i) => {
      const y = this.getH(x, z);
      return { idx: i, x, y, z, pos: new THREE.Vector3(x, y, z) };
    });

    const curvePts = [
      new THREE.Vector3(6, this.getH(6, 30) + 0.1, 30),
      ...this.gates.map((g) => new THREE.Vector3(g.x, g.y + 0.1, g.z)),
    ];
    this.spline = new THREE.CatmullRomCurve3(curvePts, true, 'catmullrom', 0.4);

    // Active Checkpoint Arch Mesh
    this.activeGateMesh = this._buildGateArch(0xd9ff4d, 0xffd23f, 4.6, true);
    this.group.add(this.activeGateMesh);

    // Next-Gate Preview Ring Mesh
    this.nextGateMesh = this._buildGateArch(0x28e6ff, 0x3a6490, 4.1, false);
    this.group.add(this.nextGateMesh);

    // 4 Mid-Segment Slipstream Boost Gates
    this.boostMat = new THREE.MeshBasicMaterial({ color: 0xd9ff4d, transparent: true, opacity: 0.78 });
    this.boostPads = [0.22, 0.46, 0.68, 0.89].map((u) => {
      const p = this.spline.getPointAt(u);
      const t = this.spline.getTangentAt(u).setY(0).normalize();
      const y = this.getH(p.x, p.z);
      const mesh = new THREE.Group();
      mesh.position.set(p.x, y + 2.2, p.z);
      mesh.lookAt(p.x + t.x, y + 2.2, p.z + t.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.11, 6, 22), this.boostMat);
      const chev = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.boostMat);
      chev.scale.set(0.7, 1.4, 0.4);
      chev.position.y = 0.2;
      mesh.add(ring, chev);
      this.group.add(mesh);
      return { x: p.x, z: p.z, mesh, chev, cooldown: 0 };
    });

    // 2 AI Rival SBR Jockeys
    this.rivals = [
      this._buildRival('GYRO // COBALT', 0x2654c8, 0xd9ff4d, 16.4, 0.014, -2.1),
      this._buildRival('DIEGO // CRIMSON', 0xaa2030, 0xffd23f, 17.5, 0.020, 2.2),
    ];
    for (const r of this.rivals) this.group.add(r.mesh);
  }

  _buildGateArch(glowHex, frameHex, radius, isPrimary) {
    const grp = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: isPrimary ? 0.92 : 0.42,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameHex,
      metalness: 0.85,
      roughness: 0.28,
      emissive: isPrimary ? glowHex : 0x000000,
      emissiveIntensity: isPrimary ? 0.45 : 0,
    });

    const outer = new THREE.Mesh(new THREE.TorusGeometry(radius, isPrimary ? 0.16 : 0.10, 8, 28), frameMat);
    outer.position.y = radius * 0.88;
    grp.add(outer);

    const inner = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.86, 0.07, 6, 26), ringMat);
    inner.position.y = radius * 0.88;
    grp.add(inner);

    if (isPrimary) {
      const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), ringMat);
      crown.position.y = radius * 1.92;
      grp.add(crown);
      grp.userData.crown = crown;
    }

    for (const s of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 2.2, 6), frameMat);
      pylon.position.set(s * radius, 1.1, 0);
      grp.add(pylon);
    }
    return grp;
  }

  _buildRival(name, primaryHex, trimHex, speed, startU, latOffset) {
    const grp = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.72, metalness: 0.14 });
    const brassMat = new THREE.MeshStandardMaterial({ color: trimHex, metalness: 0.85, roughness: 0.28 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d2028, metalness: 0.68, roughness: 0.42 });

    // Sculpted Biomechanical Outrider Steed (sleek titanium chest + equine neck + tapered limbs!)
    const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 1.32, 6, 10), darkMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 1.28, 0);
    grp.add(barrel);

    const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), coatMat);
    carapace.scale.set(0.92, 0.68, 2.05);
    carapace.position.set(0, 1.40, 0.08);
    grp.add(carapace);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.92, 8), darkMat);
    neck.rotation.x = 0.55;
    neck.position.set(0, 1.72, 0.82);
    grp.add(neck);

    const skull = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.54, 6), brassMat);
    skull.rotation.x = 1.98;
    skull.position.set(0, 2.04, 1.15);
    grp.add(skull);

    const legs = [];
    for (const [lx, lz, ph] of [[-0.20, 0.56, 0], [0.20, 0.56, Math.PI], [-0.20, -0.58, Math.PI], [0.20, -0.58, 0]]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, 1.12, lz);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.042, 1.12, 7), darkMat);
      limb.position.y = -0.56;
      const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), brassMat);
      fetlock.position.y = -0.95;
      legPivot.add(limb, fetlock);
      grp.add(legPivot);
      legs.push({ pivot: legPivot, ph });
    }

    // Tailored Frontier Jockey Rider + Draped Half-Cape + Authentic Wide-Brim Western Hat!
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 0.72, 8), coatMat);
    torso.position.set(0, 1.92, -0.04);
    torso.rotation.x = 0.28;
    grp.add(torso);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.055, 6, 12), brassMat);
    scarf.rotation.x = Math.PI * 0.42;
    scarf.position.set(0, 2.24, 0.08);
    grp.add(scarf);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), darkMat);
    head.position.set(0, 2.38, 0.12);
    grp.add(head);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.035, 12), coatMat);
    hatBrim.position.set(0, 2.46, 0.12);
    hatBrim.rotation.x = -0.10;
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.18, 10), coatMat);
    hatCrown.position.set(0, 2.55, 0.11);
    grp.add(hatBrim, hatCrown);

    return { name, mesh: grp, legs, baseSpeed: speed, startU, u: startU, latOffset };
  }

  _positionGates() {
    const cur = this.gates[this.gateIndex];
    const nextIdx = (this.gateIndex + 1) % this.gates.length;
    const nxt = this.gates[nextIdx];

    this.activeGateMesh.position.set(cur.x, cur.y, cur.z);
    this.activeGateMesh.lookAt(nxt.x, cur.y, nxt.z);

    const after = this.gates[(nextIdx + 1) % this.gates.length];
    this.nextGateMesh.position.set(nxt.x, nxt.y, nxt.z);
    this.nextGateMesh.lookAt(after.x, nxt.y, after.z);
    this.nextGateMesh.visible = this.gateIndex < this.gates.length - 1;
  }

  toggle(horseMesh, playerMesh, physics, ensureMountedFn) {
    if (this.active) {
      this.stop(true);
      return false;
    }
    this.start(horseMesh, playerMesh, physics, ensureMountedFn);
    return true;
  }

  start(horseMesh, playerMesh, physics, ensureMountedFn) {
    if (ensureMountedFn) ensureMountedFn();
    const sx = 6.0;
    const sz = 30.0;
    const sy = physics ? physics.getSupportHeight(sx, sz, 5, 10) : this.getH(sx, sz);
    const yawToGate1 = Math.atan2(this.gates[0].x - sx, this.gates[0].z - sz);

    if (horseMesh) {
      horseMesh.position.set(sx, sy, sz);
      horseMesh.rotation.y = yawToGate1;
    }
    if (playerMesh) {
      playerMesh.position.set(sx, sy + 0.65, sz);
      playerMesh.rotation.y = yawToGate1;
    }

    this.active = true;
    this.phase = 'COUNTDOWN';
    this.countdown = 1.65;
    this.lastBeep = 4;
    this.raceTime = 0;
    this.boostTimer = 0;
    this.gateIndex = 0;
    this.rank = 1;
    this.group.visible = true;

    for (const bp of this.boostPads) bp.cooldown = 0;
    this.rivals.forEach((r, idx) => {
      r.u = r.startU;
      this._placeRival(r, idx, 0);
    });
    this._positionGates();
    if (this.onCallout) this.onCallout('DESERT SPRINT!', '#d9ff4d');
    if (this.onToast) this.onToast('MERIDIAN SPRINT // 8 GATES — HOLD SHIFT TO GALLOP!');
  }

  stop(cancelled = false) {
    this.active = false;
    this.phase = 'IDLE';
    this.boostTimer = 0;
    this.group.visible = false;
    if (cancelled && this.onToast) this.onToast('RACE ENDED');
  }

  _placeRival(rival, idx, elapsed) {
    this.spline.getPointAt(rival.u % 1.0, this._tmpA);
    this.spline.getTangentAt(rival.u % 1.0, this._tmpTan);
    const rx = -this._tmpTan.z;
    const rz = this._tmpTan.x;
    const px = this._tmpA.x + rx * rival.latOffset;
    const pz = this._tmpA.z + rz * rival.latOffset;
    const py = this.getH(px, pz);
    rival.mesh.position.set(px, py, pz);
    rival.mesh.lookAt(px + this._tmpTan.x * 4, py, pz + this._tmpTan.z * 4);
    const stride = elapsed * 12.5 + idx * 1.4;
    for (const l of rival.legs) {
      l.pivot.rotation.x = Math.sin(stride + l.ph) * 0.65;
    }
  }

  update(dt, elapsed, actorPos) {
    if (!this.active) return;

    // Spin & pulse active gate visuals
    if (this.activeGateMesh.userData.crown) {
      const c = this.activeGateMesh.userData.crown;
      c.rotation.y = elapsed * 2.8;
      c.position.y = 4.6 * 1.92 + Math.sin(elapsed * 4.5) * 0.28;
    }
    for (let i = 0; i < this.boostPads.length; i++) {
      const bp = this.boostPads[i];
      if (bp.cooldown > 0) bp.cooldown = Math.max(0, bp.cooldown - dt);
      bp.chev.rotation.y = elapsed * 3.5 + i;
    }

    if (this.phase === 'COUNTDOWN') {
      this.countdown -= dt;
      const step = Math.ceil(this.countdown / 0.55);
      if (step < this.lastBeep && step > 0) {
        this.lastBeep = step;
        if (this.audio) this.audio.playChime(step === 1 ? 660 : 520, 0.14);
        if (this.onCallout) this.onCallout(step === 1 ? 'READY!' : `${step}`, '#ffd23f');
      }
      if (this.countdown <= 0) {
        this.phase = 'RACING';
        if (this.audio) this.audio.playChime(880, 0.28);
        if (this.onCallout) this.onCallout('SPIN! GO!', '#d9ff4d');
      }
      return;
    }

    if (this.phase === 'FINISHED') {
      this.finishDisplayTimer -= dt;
      if (this.finishDisplayTimer <= 0) this.stop(false);
      return;
    }

    this.raceTime += dt;
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);

    // Advance AI Rivals smoothly along circuit spline
    const playerProgress = (this.gateIndex + 0.35) / this.gates.length;
    const splineLen = this.spline.getLength() || 520;
    let aheadCount = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      const deltaProg = (r.u % 1.0) - playerProgress;
      const rubber = THREE.MathUtils.clamp(-deltaProg * 9.0, -2.4, 2.8);
      const spd = r.baseSpeed + rubber;
      r.u = Math.min(0.995, r.u + (spd * dt) / splineLen);
      this._placeRival(r, i, elapsed);
      if (r.u > playerProgress) aheadCount++;
    }
    this.rank = 1 + aheadCount;

    if (!actorPos) return;

    // Check Slipstream Boost Gates
    for (const bp of this.boostPads) {
      if (bp.cooldown <= 0 && Math.hypot(actorPos.x - bp.x, actorPos.z - bp.z) < 5.6) {
        bp.cooldown = 5.0;
        this.boostTimer = 1.85;
        if (this.audio) this.audio.playRicochet();
        if (this.onCallout) this.onCallout('SLIPSTREAM!', '#28e6ff');
        if (this.onBoost) this.onBoost();
      }
    }

    // Check Active Checkpoint Gate
    const g = this.gates[this.gateIndex];
    if (Math.hypot(actorPos.x - g.x, actorPos.z - g.z) < 8.2) {
      this.gateIndex++;
      if (this.gateIndex >= this.gates.length) {
        this.phase = 'FINISHED';
        this.finishDisplayTimer = 4.5;
        const prevPB = this.bestTime;
        const isPB = prevPB <= 0 || this.raceTime < prevPB;
        if (isPB) {
          this.bestTime = this.raceTime;
          localStorage.setItem(PB_KEY, this.raceTime.toFixed(2));
        }
        if (this.audio) this.audio.playRankUp?.('S') || this.audio.playChime(1046.5, 0.5);
        if (this.onCallout) this.onCallout(this.rank === 1 ? '1ST // FINISH!' : `${this.rank}ND // FINISH!`, '#ffd23f');
        if (this.onFinish) {
          this.onFinish({
            time: this.raceTime,
            bestTime: this.bestTime,
            isPB,
            rank: this.rank,
          });
        }
      } else {
        if (this.audio) this.audio.playChime(740 + this.gateIndex * 38, 0.18);
        if (this.onCallout) {
          this.onCallout(this.gateIndex === this.gates.length - 1 ? 'FINAL GATE!' : `GATE ${this.gateIndex}/${this.gates.length}`, '#d9ff4d');
        }
        this._positionGates();
      }
    }
  }

  getActiveGatePos() {
    if (!this.active || this.phase !== 'RACING') return null;
    return this.gates[Math.min(this.gateIndex, this.gates.length - 1)].pos;
  }

  getHudState() {
    return {
      active: this.active,
      phase: this.phase,
      countdown: Math.max(0, this.countdown),
      time: this.raceTime,
      bestTime: this.bestTime,
      gateIndex: Math.min(this.gateIndex + 1, this.gates.length),
      gateCount: this.gates.length,
      rank: this.rank,
      boostActive: this.boostTimer > 0,
    };
  }
}

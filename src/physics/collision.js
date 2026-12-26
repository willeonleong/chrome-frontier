import * as THREE from 'three';

/**
 * Physical World Integrity Engine for Chrome Frontier.
 * Supports:
 *  - Arbitrarily rotated walkable elevated decks (porches, terraces, plazas, bridges)
 *    with automatic solid-side blocking when topY > actorY + stepUp (prevents clipping!)
 *  - Arbitrarily rotated walkable ramps & stairs (smooth continuous elevation)
 *  - Rotated solid OBB walls/buildings & solid cylinders
 *  - World boundary clamping + third-person camera solid-collision clamping
 */
export class PhysicsWorld {
  constructor(terrainHeightFn, worldRadius = 212) {
    this.terrainHeightFn = terrainHeightFn;
    this.worldRadius = worldRadius;
    this.activeStage = 'desert';
    this.registerStage = 'desert';
    this.decks = [];
    this.ramps = [];
    this.solids = [];
    this.cylinders = [];
  }

  setActiveStage(stageId) {
    this.activeStage = stageId || 'desert';
  }

  /**
   * Adds a walkable horizontal deck (e.g., porch, elevated terrace, plaza tier, bridge).
   * If a character approaches from below (actorY + stepUp < topY), it acts as a solid wall.
   */
  addWalkableDeck({ cx, cz, halfW, halfD, rotY = 0, topY, baseY = -10, solidSides = true, stage = this.registerStage }) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    this.decks.push({ cx, cz, halfW, halfD, rotY, cos, sin, topY, baseY, solidSides, stage });
  }

  /**
   * Adds a walkable sloped ramp or staircase in local OBB coordinates.
   * Local +Z (dir = 1) or -Z (dir = -1) interpolates linearly from lowY to highY.
   */
  addRamp({ cx, cz, halfW, halfD, rotY = 0, lowY, highY, dir = 1, stage = this.registerStage }) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    this.ramps.push({ cx, cz, halfW, halfD, rotY, cos, sin, lowY, highY, dir, stage });
  }

  /**
   * Adds a solid 3D oriented bounding box (building core, wall, counter, railing).
   */
  addSolidBox({ cx, cz, halfW, halfD, rotY = 0, minY = -10, maxY = 60, stage = this.registerStage }) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    this.solids.push({ cx, cz, halfW, halfD, rotY, cos, sin, minY, maxY, stage });
  }

  /**
   * Adds a solid vertical cylinder (silo, clock tower plinth, rock spire, pillar).
   */
  addSolidCylinder({ cx, cz, radius, minY = -10, maxY = 60, stage = this.registerStage }) {
    this.cylinders.push({ cx, cz, radius, minY, maxY, stage });
  }

  /**
   * Transforms world (x, z) into an OBB's local (lx, lz).
   */
  _toLocal(x, z, obb) {
    const dx = x - obb.cx;
    const dz = z - obb.cz;
    return {
      lx: dx * obb.cos - dz * obb.sin,
      lz: dx * obb.sin + dz * obb.cos,
    };
  }

  /**
   * Computes the highest walkable support surface at (x, z) reachable from actorY.
   * Ignores elevated decks higher than actorY + stepUp (those block horizontally instead).
   */
  getSupportHeight(x, z, actorY, stepUp = 0.65) {
    let bestY = this.terrainHeightFn(x, z);

    // Check ramps & stairs first (continuous slope)
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (r.stage && r.stage !== this.activeStage) continue;
      const { lx, lz } = this._toLocal(x, z, r);
      if (Math.abs(lx) <= r.halfW + 0.15 && Math.abs(lz) <= r.halfD + 0.15) {
        const rawT = (lz / (r.halfD * 2)) + 0.5; // 0 at -halfD, 1 at +halfD
        const t = Math.max(0, Math.min(1, r.dir > 0 ? rawT : 1 - rawT));
        const rampY = r.lowY + t * (r.highY - r.lowY);
        if (rampY <= actorY + stepUp + 0.35 && rampY > bestY) {
          bestY = rampY;
        }
      }
    }

    // Check walkable decks
    for (let i = 0; i < this.decks.length; i++) {
      const d = this.decks[i];
      if (d.stage && d.stage !== this.activeStage) continue;
      const { lx, lz } = this._toLocal(x, z, d);
      if (Math.abs(lx) <= d.halfW + 0.08 && Math.abs(lz) <= d.halfD + 0.08) {
        if (d.topY <= actorY + stepUp && d.topY > bestY) {
          bestY = d.topY;
        }
      }
    }

    return bestY;
  }

  /**
   * Helper: resolves 2D circle-vs-OBB penetration in-place on `pos`.
   */
  _pushOutOBB(pos, radius, obb) {
    const { lx, lz } = this._toLocal(pos.x, pos.z, obb);
    const clampedX = Math.max(-obb.halfW, Math.min(obb.halfW, lx));
    const clampedZ = Math.max(-obb.halfD, Math.min(obb.halfD, lz));
    const dx = lx - clampedX;
    const dz = lz - clampedZ;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) return false;

    let pushLX = 0;
    let pushLZ = 0;
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const pen = radius - dist;
      pushLX = (dx / dist) * pen;
      pushLZ = (dz / dist) * pen;
    } else {
      // Circle center is inside OBB: push out along nearest edge
      const penX = obb.halfW - Math.abs(lx);
      const penZ = obb.halfD - Math.abs(lz);
      if (penX < penZ) {
        pushLX = (lx >= 0 ? 1 : -1) * (penX + radius);
      } else {
        pushLZ = (lz >= 0 ? 1 : -1) * (penZ + radius);
      }
    }

    // Rotate local push vector back to world space (+rotY in Three.js right-handed Y-up)
    const cosW = obb.cos;
    const sinW = obb.sin;
    pos.x += pushLX * cosW + pushLZ * sinW;
    pos.z += -pushLX * sinW + pushLZ * cosW;
    return true;
  }

  /**
   * Resolves horizontal collisions against solid boxes, cylinders, high deck edges,
   * and the outer desert boundary. Runs 4 solver iterations for rock-solid corner sliding & zero tunneling.
   */
  resolveHorizontal(pos, radius, actorY, stepUp = 0.65, actorHeight = 1.9) {
    for (let iter = 0; iter < 4; iter++) {
      // 1. Solid OBB walls & buildings
      for (let i = 0; i < this.solids.length; i++) {
        const s = this.solids[i];
        if (s.stage && s.stage !== this.activeStage) continue;
        if (actorY + actorHeight < s.minY || actorY > s.maxY - 0.1) continue;
        this._pushOutOBB(pos, radius, s);
      }

      // 2. Elevated decks that are TOO HIGH to step up onto (blocks walking through porches!)
      for (let i = 0; i < this.decks.length; i++) {
        const d = this.decks[i];
        if (d.stage && d.stage !== this.activeStage) continue;
        if (!d.solidSides) continue;
        if (actorY + stepUp >= d.topY) continue; // character can step on top
        if (actorY + actorHeight < d.baseY) continue;
        this._pushOutOBB(pos, radius, d);
      }

      // 3. Solid cylinders
      for (let i = 0; i < this.cylinders.length; i++) {
        const c = this.cylinders[i];
        if (c.stage && c.stage !== this.activeStage) continue;
        if (actorY + actorHeight < c.minY || actorY > c.maxY - 0.1) continue;
        const dx = pos.x - c.cx;
        const dz = pos.z - c.cz;
        const minD = c.radius + radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const pen = minD - dist;
          pos.x += (dx / dist) * pen;
          pos.z += (dz / dist) * pen;
        }
      }
    }

    // 4. Outer world boundary
    const r = Math.hypot(pos.x, pos.z);
    if (r > this.worldRadius) {
      const s = this.worldRadius / r;
      pos.x *= s;
      pos.z *= s;
    }
  }

  /**
   * Builds a toggleable 3D wireframe debug group showing every solid box & cylinder collider mold.
   */
  buildDebugWireframes(scene) {
    if (this._debugGroup) {
      this._debugGroup.visible = !this._debugGroup.visible;
      return this._debugGroup.visible;
    }
    const grp = new THREE.Group();
    const boxMat = new THREE.MeshBasicMaterial({ color: 0xff3b8d, wireframe: true, transparent: true, opacity: 0.72 });
    const cylMat = new THREE.MeshBasicMaterial({ color: 0x28e6ff, wireframe: true, transparent: true, opacity: 0.72 });

    for (const s of this.solids) {
      const h = Math.max(0.5, Math.min(8, s.maxY - Math.max(0, s.minY)));
      const geo = new THREE.BoxGeometry(s.halfW * 2, h, s.halfD * 2);
      const m = new THREE.Mesh(geo, boxMat);
      m.position.set(s.cx, Math.max(0, s.minY) + h * 0.5, s.cz);
      m.rotation.y = s.rotY;
      grp.add(m);
    }
    for (const c of this.cylinders) {
      const h = Math.max(0.5, Math.min(8, c.maxY - Math.max(0, c.minY)));
      const geo = new THREE.CylinderGeometry(c.radius, c.radius, h, 10, 1);
      const m = new THREE.Mesh(geo, cylMat);
      m.position.set(c.cx, Math.max(0, c.minY) + h * 0.5, c.cz);
      grp.add(m);
    }
    scene.add(grp);
    this._debugGroup = grp;
    return true;
  }

  /**
   * Prevents the third-person camera from clipping inside solid buildings, silos, or terrain.
   */
  clampCamera(lookTarget, desiredCam) {
    const out = desiredCam.clone();
    const dir = new THREE.Vector3().subVectors(desiredCam, lookTarget);
    const maxDist = dir.length();
    if (maxDist < 0.1) return out;
    dir.divideScalar(maxDist);

    const steps = 14;
    let safeDist = maxDist;
    const probe = new THREE.Vector3();

    for (let s = 1; s <= steps; s++) {
      const d = (s / steps) * maxDist;
      probe.copy(lookTarget).addScaledVector(dir, d);

      let blocked = false;
      for (let i = 0; i < this.solids.length; i++) {
        const b = this.solids[i];
        if (b.stage && b.stage !== this.activeStage) continue;
        if (probe.y < b.minY || probe.y > b.maxY) continue;
        const { lx, lz } = this._toLocal(probe.x, probe.z, b);
        if (Math.abs(lx) < b.halfW + 0.35 && Math.abs(lz) < b.halfD + 0.35) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (let i = 0; i < this.cylinders.length; i++) {
          const c = this.cylinders[i];
          if (c.stage && c.stage !== this.activeStage) continue;
          if (probe.y < c.minY || probe.y > c.maxY) continue;
          if (Math.hypot(probe.x - c.cx, probe.z - c.cz) < c.radius + 0.35) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) {
        safeDist = Math.max(1.4, d - 0.55);
        break;
      }
    }

    out.copy(lookTarget).addScaledVector(dir, safeDist);
    const floorY = this.terrainHeightFn(out.x, out.z) + 0.85;
    if (out.y < floorY) out.y = floorY;
    return out;
  }
}

import * as THREE from 'three';
import { createSoftDustTexture } from './proceduralTextures.js';
import { getTerrainHeight } from '../world/terrain.js';

/**
 * AAA Frontier Atmospheric VFX & Interactive Combat FX:
 *  1. Rolling Ground-Skimming Desert Sandflows (GPU scrolling wispy sand sheets)
 *  2. Dynamic Footstep, Hoofbeat, Landing & Dodge Dusty Trails (pooled volumetric puffs)
 *  3. Subtle Volumetric Sun-Shaft God Rays slanting through town & Canyon Gate
 *  4. JoJo Steel-Ball-Run Golden Spin Shots (spinning chrome spheres + trail + target hits!)
 */
export function createFrontierVfx(scene, sunPosVec) {
  const dustTex = createSoftDustTexture();

  // Ground-skimming sand sheets disabled for maximum visual comfort (zero ground shimmer/jitter!)
  const sandUniforms = { uTime: { value: 0 }, uWind: { value: 1.0 } };

  // =========================================================================
  // 2. POOLED VOLUMETRIC FOOTSTEP / HOOFBEAT / DODGE DUSTY TRAILS (1-Draw-Call GPU Points — ZERO GTAO boxes!)
  // =========================================================================
  const POOL_SIZE = 96;
  const dustPool = [];
  const dPos = new Float32Array(POOL_SIZE * 3);
  const dSize = new Float32Array(POOL_SIZE);
  const dAlpha = new Float32Array(POOL_SIZE);
  const dCol = new Float32Array(POOL_SIZE * 3);
  for (let i = 0; i < POOL_SIZE; i++) {
    dPos[i * 3 + 1] = -999;
    dustPool.push({
      active: false, age: 0, life: 1.0,
      x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
      startScale: 0.4, endScale: 2.2, maxOpacity: 0.55,
      r: 0.88, g: 0.75, b: 0.54,
    });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dCol, 3));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uMap: { value: dustTex } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((aSize * 260.0) / max(1.0, -mvPos.z), 0.0, 140.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a <= 0.01) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);
  let dustCursor = 0;
  const tmpDustCol = new THREE.Color();

  function spawnDustBurst(pos, count = 3, scale = 1.0, colorHex = 0xe2be88) {
    tmpDustCol.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const p = dustPool[dustCursor];
      dustCursor = (dustCursor + 1) % POOL_SIZE;
      p.active = true;
      p.age = 0;
      p.life = (0.75 + Math.random() * 0.65) * Math.max(0.8, scale * 0.85);
      p.startScale = (0.55 + Math.random() * 0.35) * scale;
      p.endScale = (1.95 + Math.random() * 1.1) * scale;
      p.maxOpacity = Math.min(0.62, 0.36 * scale);
      p.vx = (Math.random() - 0.5) * 1.2 + 1.35;
      p.vy = 0.35 + Math.random() * 0.55;
      p.vz = (Math.random() - 0.5) * 1.2 - 0.65;
      p.x = pos.x + (Math.random() - 0.5) * 0.45 * scale;
      p.y = pos.y + 0.14 + Math.random() * 0.15;
      p.z = pos.z + (Math.random() - 0.5) * 0.45 * scale;
      p.r = tmpDustCol.r; p.g = tmpDustCol.g; p.b = tmpDustCol.b;
    }
  }

  // =========================================================================
  // 3. VOLUMETRIC SLANTED SUN-SHAFT GOD RAYS (Soft Additive Atmospheric Cones)
  // =========================================================================
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffe6b3) },
      uOpacity: { value: 0.065 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float fresnel = pow(abs(dot(vNormalV, vViewDir)), 1.7);
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float a = fresnel * verticalFade * uOpacity;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  const rayGrp = new THREE.Group();
  const rayGeo = new THREE.CylinderGeometry(2.2, 6.8, 36, 16, 1, true);
  const rayPositions = [
    [-4, 14, -46], // Through Canyon Gate!
    [10, 15, -16], // Beside Sheriff's Station!
    [-12, 16, 4],  // Over Mercury Saloon Plaza!
    [4, 17, 14],   // Over South Arrival Road!
  ];
  const rayMeshes = [];
  for (const [rx, ry, rz] of rayPositions) {
    const rMesh = new THREE.Mesh(rayGeo, rayMat);
    rMesh.position.set(rx, ry, rz);
    rayGrp.add(rMesh);
    rayMeshes.push(rMesh);
  }
  scene.add(rayGrp);

  // =========================================================================
  // 4. JOJO GOLDEN-SPIN REVOLVER / STEEL-SPHERE PROJECTILES
  // =========================================================================
  const projectiles = [];
  const sphereGeo = new THREE.SphereGeometry(0.14, 14, 12);
  const spinHaloGeo = new THREE.TorusGeometry(0.24, 0.025, 8, 20);
  const spinCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffd86b,
    emissive: 0xffa822,
    emissiveIntensity: 1.4,
    metalness: 0.96,
    roughness: 0.08,
  });
  const spinHaloMat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.85 });

  function spawnGoldenSpinShot(origin, dir, shootables = [], onHitCallback = null) {
    const grp = new THREE.Group();
    const core = new THREE.Mesh(sphereGeo, spinCoreMat);
    const halo = new THREE.Mesh(spinHaloGeo, spinHaloMat);
    grp.add(core, halo);
    grp.position.copy(origin);
    scene.add(grp);
    spawnDustBurst(origin, 2, 0.65, 0xffdf99);
    projectiles.push({
      mesh: grp,
      halo,
      vel: dir.clone().normalize().multiplyScalar(54.0),
      age: 0,
      maxAge: 2.0,
      shootables,
      onHitCallback,
      trailTimer: 0,
      bouncesLeft: 1,
      hitIds: new Set(),
    });
  }

  const tmpPos = new THREE.Vector3();
  const tmpNextPos = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const rayQuat = new THREE.Quaternion();

  return {
    spawnDustBurst,
    spawnGoldenSpinShot,
    update(dt, elapsed, windStrength = 1.0, sunColHex = null) {
      sandUniforms.uTime.value = elapsed;
      sandUniforms.uWind.value = windStrength;

      // Orient god-ray shafts cleanly along current sun direction
      if (sunPosVec && sunPosVec.lengthSq() > 0.001) {
        rayQuat.setFromUnitVectors(upVec, sunPosVec.clone().normalize());
        for (const rm of rayMeshes) rm.quaternion.copy(rayQuat);
      }
      if (sunColHex) rayMat.uniforms.uColor.value.copy(sunColHex);

      // Update pooled GPU Points volumetric dust puffs (zero GTAO quad shadow boxes!)
      for (let i = 0; i < POOL_SIZE; i++) {
        const p = dustPool[i];
        if (!p.active) {
          dAlpha[i] = 0;
          dSize[i] = 0;
          continue;
        }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          dAlpha[i] = 0;
          dSize[i] = 0;
          dPos[i * 3 + 1] = -999;
          continue;
        }
        const k = p.age / p.life;
        p.x += p.vx * windStrength * dt;
        p.y += p.vy * (1 - k * 0.6) * dt;
        p.z += p.vz * windStrength * dt;
        dPos[i * 3] = p.x;
        dPos[i * 3 + 1] = p.y;
        dPos[i * 3 + 2] = p.z;
        dCol[i * 3] = p.r;
        dCol[i * 3 + 1] = p.g;
        dCol[i * 3 + 2] = p.b;
        dSize[i] = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.pow(k, 0.65));
        dAlpha[i] = p.maxOpacity * Math.sin(k * Math.PI);
      }
      dustGeo.attributes.position.needsUpdate = true;
      dustGeo.attributes.aSize.needsUpdate = true;
      dustGeo.attributes.aAlpha.needsUpdate = true;
      dustGeo.attributes.aColor.needsUpdate = true;

      // Update Golden Spin projectiles & hit detection (with 1-bounce Steel Ball Ricochet!)
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        pr.age += dt;
        pr.mesh.position.addScaledVector(pr.vel, dt);
        pr.halo.rotation.x += dt * 20;
        pr.halo.rotation.y += dt * 15;
        pr.trailTimer -= dt;
        if (pr.trailTimer <= 0) {
          spawnDustBurst(pr.mesh.position, 1, 0.35, 0xffe49c);
          pr.trailTimer = 0.032;
        }

        let done = false;
        for (const target of pr.shootables) {
          if (!target.mesh || !target.mesh.visible || pr.hitIds.has(target.id)) continue;
          target.mesh.getWorldPosition(tmpPos);
          if (pr.mesh.position.distanceTo(tmpPos) < (target.radius || 1.0)) {
            pr.hitIds.add(target.id);
            const isRicochetHit = pr.bouncesLeft === 0;
            const msg = target.onHit ? target.onHit(isRicochetHit) : null;
            spawnDustBurst(tmpPos, 6, 1.15, 0xffd66b);
            if (pr.onHitCallback) pr.onHitCallback(target, msg, isRicochetHit);

            // Attempt Steel Ball Ricochet to closest next target within 11.5m!
            if (pr.bouncesLeft > 0) {
              let bestNext = null;
              let bestD = 11.5;
              for (const cand of pr.shootables) {
                if (!cand.mesh || !cand.mesh.visible || pr.hitIds.has(cand.id)) continue;
                cand.mesh.getWorldPosition(tmpNextPos);
                const d = pr.mesh.position.distanceTo(tmpNextPos);
                if (d < bestD) { bestD = d; bestNext = cand; }
              }
              if (bestNext) {
                bestNext.mesh.getWorldPosition(tmpNextPos);
                if (!bestNext.isStaticWorld) tmpNextPos.y += 0.9;
                pr.bouncesLeft--;
                pr.vel.copy(tmpNextPos).sub(pr.mesh.position).normalize().multiplyScalar(58.0);
                pr.age = Math.min(pr.age, 1.2);
                break;
              }
            }
            done = true;
            break;
          }
        }

        // Ground impact dust
        const gy = getTerrainHeight(pr.mesh.position.x, pr.mesh.position.z);
        if (!done && pr.mesh.position.y <= gy + 0.15) {
          spawnDustBurst(pr.mesh.position, 5, 1.05, 0xe2be88);
          done = true;
        }

        if (done || pr.age >= pr.maxAge) {
          scene.remove(pr.mesh);
          projectiles.splice(i, 1);
        }
      }
    },
  };
}

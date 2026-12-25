import * as THREE from 'three';

/**
 * Phantom Blade Zero × Steel Ball Run Combat VFX Engine
 * ZERO un-alpha-tested THREE.Sprite billboards — keeps half-res GTAOPass 100% spotless!
 *  - Additive Curved Slash Arcs (custom GLSL crescent sweep ribbons)
 *  - Expanding Parry / Break / Infinite Rotation Shockwave Rings
 *  - Ghoststep / Phantom Dash Afterimages
 *  - GPU-batched Spark & Shard Burst Pool (THREE.Points)
 */
export function createCombatVfx(scene) {
  // === 1. CURVED SLASH ARC RIBBONS ===
  const slashGeo = new THREE.RingGeometry(1.15, 2.35, 32, 1, -Math.PI * 0.62, Math.PI * 1.24);
  const slashArcs = [];

  function spawnSlashArc(origin, yaw, comboStep = 1, primaryHex = 0xd9ff4d, secondaryHex = 0xff3b8d) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColorA: { value: new THREE.Color(comboStep === 3 ? 0xffd23f : primaryHex) },
        uColorB: { value: new THREE.Color(secondaryHex) },
        uProgress: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uProgress;
        varying vec2 vUv;
        void main() {
          float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.15, vUv.x);
          float band = smoothstep(0.35, 0.72, vUv.y) * smoothstep(1.0, 0.76, vUv.y);
          float sweep = smoothstep(uProgress - 0.55, uProgress + 0.08, vUv.x) * smoothstep(uProgress + 0.22, uProgress - 0.05, vUv.x);
          float core = max(edge * band * (1.0 - uProgress), sweep * 1.4);
          float alpha = clamp(core * (1.0 - uProgress * 0.92), 0.0, 1.0);
          if (alpha < 0.02) discard;
          vec3 col = mix(uColorB, uColorA, smoothstep(0.15, 0.85, vUv.x));
          col += vec3(0.45) * smoothstep(0.65, 0.95, core);
          gl_FragColor = vec4(col * 1.8, alpha);
        }
      `,
    });

    const mesh = new THREE.Mesh(slashGeo, mat);
    mesh.position.set(origin.x, origin.y + 1.25, origin.z);
    // Orient along facing yaw, tilted dramatically per combo hit!
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.rotation.x = Math.PI * 0.5 + (comboStep === 1 ? -0.45 : comboStep === 2 ? 0.42 : 0.08);
    mesh.rotation.z = comboStep === 2 ? -0.55 : comboStep === 3 ? 0.0 : 0.25;
    const baseScale = comboStep === 3 ? 1.55 : 1.15;
    mesh.scale.setScalar(baseScale);
    scene.add(mesh);

    slashArcs.push({
      mesh,
      mat,
      age: 0,
      life: comboStep === 3 ? 0.28 : 0.20,
      spinDir: comboStep === 2 ? -1 : 1,
      baseScale,
    });
  }

  // === 2. ORGANIC LIQUID-GOLD / INK SHOCKWAVE DISCS (Polar fBM SDF Shader — ZERO base torus!) ===
  const waveGeo = new THREE.PlaneGeometry(2.6, 2.6, 1, 1);
  const shockwaves = [];

  function spawnShockwave(pos, colorHex = 0xff3b8d, maxScale = 6.5, life = 0.42, vertical = false) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uProgress: { value: 0 },
        uSeed: { value: Math.random() * 10.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uProgress;
        uniform float uSeed;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv * 2.0 - 1.0;
          float r = length(c);
          float a = atan(c.y, c.x);
          float ripple = sin(a * 8.0 + uSeed) * 0.06 + sin(a * 13.0 - uSeed * 1.7) * 0.035;
          float ringR = mix(0.18, 0.90, uProgress) + ripple;
          float band = exp(-pow((r - ringR) * 14.0, 2.0));
          float alpha = band * (1.0 - uProgress);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(uColor * (1.5 + band * 0.8), alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.position.set(pos.x, pos.y + (vertical ? 1.2 : 0.25), pos.z);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    else mesh.rotation.y = Math.random() * Math.PI;
    mesh.scale.setScalar(0.5);
    scene.add(mesh);
    shockwaves.push({ mesh, mat, age: 0, life, maxScale });
  }

  // === 3. GHOSTSTEP FLOWING SILK/INK SPIRIT TRAIL (Swept Curve Ribbon — ZERO cylinders!) ===
  const afterimages = [];

  function spawnAfterimage(pos, yaw, colorHex = 0x28d6e8) {
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(pos.x - sideX * 0.15, pos.y + 0.15, pos.z - sideZ * 0.15),
      new THREE.Vector3(pos.x + sideX * 0.22 - dirX * 0.4, pos.y + 0.95, pos.z + sideZ * 0.22 - dirZ * 0.4),
      new THREE.Vector3(pos.x - sideX * 0.18 - dirX * 0.85, pos.y + 1.85, pos.z - sideZ * 0.18 - dirZ * 0.85),
    ]);
    const geo = new THREE.TubeGeometry(curve, 16, 0.08, 6, false);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
    afterimages.push({ mesh, mat, geo, age: 0, life: 0.42 });
  }

  // === 4. GPU-BATCHED SPARK & METALLIC SHARD POOL (THREE.Points — ZERO AO quads!) ===
  const SPARK_MAX = 220;
  const sPos = new Float32Array(SPARK_MAX * 3);
  const sCol = new Float32Array(SPARK_MAX * 3);
  const sSize = new Float32Array(SPARK_MAX);
  const sAlpha = new Float32Array(SPARK_MAX);
  const sparks = [];
  for (let i = 0; i < SPARK_MAX; i++) {
    sPos[i * 3 + 1] = -999;
    sparks.push({ active: false, age: 0, life: 0.5, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, size: 1 });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sAlpha, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((aSize * 210.0) / max(1.0, -mv.z), 0.0, 48.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float core = smoothstep(0.5, 0.0, d);
        if (core <= 0.02) discard;
        gl_FragColor = vec4(vColor * (1.2 + core), core * vAlpha);
      }
    `,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  scene.add(sparkPoints);
  let sparkCursor = 0;
  const tmpCol = new THREE.Color();

  function spawnSparkBurst(pos, count = 18, colorHex = 0xffd23f, speed = 9.0, size = 0.24) {
    tmpCol.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const p = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % SPARK_MAX;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.25) * Math.PI * 0.85;
      const spd = speed * (0.45 + Math.random() * 0.95);
      p.active = true;
      p.age = 0;
      p.life = 0.26 + Math.random() * 0.34;
      p.x = pos.x;
      p.y = pos.y + 0.9;
      p.z = pos.z;
      p.vx = Math.cos(theta) * Math.cos(phi) * spd;
      p.vy = Math.abs(Math.sin(phi)) * spd + 1.8;
      p.vz = Math.sin(theta) * Math.cos(phi) * spd;
      p.r = tmpCol.r;
      p.g = tmpCol.g;
      p.b = tmpCol.b;
      p.size = size * (0.7 + Math.random() * 0.8);
    }
  }

  // === 5. STREET FIGHTER 6 COBALT-BLUE / GOLD / INK IMPACT PAINT SPLASHES (ONLY on combat hits!) ===
  const INK_MAX = 140;
  const iPos = new Float32Array(INK_MAX * 3);
  const iCol = new Float32Array(INK_MAX * 3);
  const iSize = new Float32Array(INK_MAX);
  const iAlpha = new Float32Array(INK_MAX);
  const inkPool = [];
  for (let i = 0; i < INK_MAX; i++) {
    iPos[i * 3 + 1] = -999;
    inkPool.push({ active: false, age: 0, life: 0.45, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, size: 0.5 });
  }
  const inkGeo = new THREE.BufferGeometry();
  inkGeo.setAttribute('position', new THREE.BufferAttribute(iPos, 3));
  inkGeo.setAttribute('aColor', new THREE.BufferAttribute(iCol, 3));
  inkGeo.setAttribute('aSize', new THREE.BufferAttribute(iSize, 1));
  inkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(iAlpha, 1));
  const inkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((aSize * 250.0) / max(1.0, -mv.z), 0.0, 92.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 c = gl_PointCoord - 0.5;
        float a = atan(c.y, c.x);
        float d = length(c) + sin(a * 7.0) * 0.09 + cos(a * 11.0) * 0.05;
        float blot = smoothstep(0.46, 0.16, d);
        if (blot <= 0.04) discard;
        gl_FragColor = vec4(vColor, blot * vAlpha);
      }
    `,
  });
  const inkPoints = new THREE.Points(inkGeo, inkMat);
  inkPoints.frustumCulled = false;
  scene.add(inkPoints);
  let inkCursor = 0;
  const sfPalette = [
    new THREE.Color(0x166dff), // SF6 Drive-Impact Cobalt Blue
    new THREE.Color(0xffd426), // SF6 Acid Gold
    new THREE.Color(0x140d1d), // Sumi-e Ink Black
  ];

  function spawnInkSplash(pos, count = 20, speed = 8.5) {
    for (let i = 0; i < count; i++) {
      const p = inkPool[inkCursor];
      const idx = inkCursor;
      inkCursor = (inkCursor + 1) % INK_MAX;
      const th = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.95);
      const c = sfPalette[i % sfPalette.length];
      iCol[idx * 3] = c.r; iCol[idx * 3 + 1] = c.g; iCol[idx * 3 + 2] = c.b;
      p.active = true; p.age = 0; p.life = 0.36 + Math.random() * 0.34;
      p.x = pos.x; p.y = pos.y + 1.05; p.z = pos.z;
      p.vx = Math.cos(th) * sp;
      p.vy = 1.8 + Math.random() * 5.2;
      p.vz = Math.sin(th) * sp;
      p.size = 0.38 + Math.random() * 0.68;
    }
    inkGeo.attributes.aColor.needsUpdate = true;
  }

  return {
    spawnSlashArc,
    spawnShockwave,
    spawnAfterimage,
    spawnSparkBurst,
    spawnInkSplash,
    update(dt) {
      // Slash arcs
      for (let i = slashArcs.length - 1; i >= 0; i--) {
        const s = slashArcs[i];
        s.age += dt;
        const k = Math.min(1, s.age / s.life);
        s.mat.uniforms.uProgress.value = k;
        s.mesh.rotation.y += s.spinDir * dt * 8.5;
        s.mesh.scale.setScalar(s.baseScale * (1.0 + k * 0.28));
        if (s.age >= s.life) {
          scene.remove(s.mesh);
          s.mat.dispose();
          slashArcs.splice(i, 1);
        }
      }

      // Organic SDF Shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const w = shockwaves[i];
        w.age += dt;
        const k = Math.min(1, w.age / w.life);
        const eased = 1 - Math.pow(1 - k, 3);
        w.mesh.scale.setScalar(0.45 + eased * w.maxScale);
        w.mat.uniforms.uProgress.value = k;
        if (w.age >= w.life) {
          scene.remove(w.mesh);
          w.mat.dispose();
          shockwaves.splice(i, 1);
        }
      }

      // Organic Ghoststep Ribbon Trails
      for (let i = afterimages.length - 1; i >= 0; i--) {
        const g = afterimages[i];
        g.age += dt;
        const k = Math.min(1, g.age / g.life);
        g.mat.opacity = (1 - k) * 0.65;
        g.mesh.position.y += dt * 0.4;
        if (g.age >= g.life) {
          scene.remove(g.mesh);
          g.mat.dispose();
          g.geo.dispose();
          afterimages.splice(i, 1);
        }
      }

      // Sparks
      for (let i = 0; i < SPARK_MAX; i++) {
        const p = sparks[i];
        if (!p.active) {
          sAlpha[i] = 0;
          sSize[i] = 0;
          continue;
        }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          sAlpha[i] = 0;
          sSize[i] = 0;
          sPos[i * 3 + 1] = -999;
          continue;
        }
        const k = p.age / p.life;
        p.vy -= 18.0 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        sPos[i * 3] = p.x;
        sPos[i * 3 + 1] = p.y;
        sPos[i * 3 + 2] = p.z;
        sCol[i * 3] = p.r;
        sCol[i * 3 + 1] = p.g;
        sCol[i * 3 + 2] = p.b;
        sSize[i] = p.size * (1 - k * 0.55);
        sAlpha[i] = 1 - k;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.aColor.needsUpdate = true;
      sparkGeo.attributes.aSize.needsUpdate = true;
      sparkGeo.attributes.aAlpha.needsUpdate = true;

      // Update SF4 Sumi-e black ink splatters
      for (let i = 0; i < INK_MAX; i++) {
        const p = inkPool[i];
        if (!p.active) { iAlpha[i] = 0; iSize[i] = 0; continue; }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false; iAlpha[i] = 0; iSize[i] = 0; iPos[i * 3 + 1] = -999; continue;
        }
        const k = p.age / p.life;
        p.vy -= 14.0 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        iPos[i * 3] = p.x; iPos[i * 3 + 1] = p.y; iPos[i * 3 + 2] = p.z;
        iSize[i] = p.size * (0.85 + k * 0.75);
        iAlpha[i] = (1 - k) * 0.88;
      }
      inkGeo.attributes.position.needsUpdate = true;
      inkGeo.attributes.aSize.needsUpdate = true;
      inkGeo.attributes.aAlpha.needsUpdate = true;
    },
  };
}

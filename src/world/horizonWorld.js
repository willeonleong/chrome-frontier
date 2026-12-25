import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';

/**
 * HORIZON ZERO DAWN × STEEL BALL RUN ENVIRONMENTAL CRAFT LAYER
 *  - Monumental shattered Precursor Orbital Mega-Arch thrusting from the desert horizon
 *  - Layered ancient mesa spires & tilted ruined pylons for Decima-grade aerial perspective
 *  - 1,800 GPU wind-swaying curved red-gold tall grass blades (1-draw-call InstancedMesh!)
 *  - 3 articulated soaring mechanical Sky-Raptors (Glinthawk/Stormbird inspired) circling the Dali Moon
 *  - Drifting bioluminescent spores & sunlit golden pollen motes (THREE.Points — GTAOPass safe!)
 */
export function buildHorizonWorld(scene, mats) {
  const root = new THREE.Group();

  const conduitUniforms = {
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uGlow: { value: new THREE.Color(0x28e6ff) },
  };

  // === 1. MONUMENTAL SHATTERED PRECURSOR ORBITAL MEGA-ARCH ===
  // Frames the Colossal Interstellar Dali Moon with breathtaking Horizon Zero Dawn scale!
  const archSteelMat = mats.heavyRustIron || mats.oxidisedSteel || new THREE.MeshStandardMaterial({
    color: 0x3b3532,
    metalness: 0.72,
    roughness: 0.62,
  });
  const concreteMat = mats.crackedConcrete || new THREE.MeshStandardMaterial({
    color: 0x625a52,
    roughness: 0.92,
    metalness: 0.08,
  });
  const conduitMat = new THREE.ShaderMaterial({
    uniforms: conduitUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBeat;
      uniform vec3 uGlow;
      varying vec2 vUv;
      void main() {
        float pulse = sin(vUv.x * 28.0 - uTime * 3.2) * 0.5 + 0.5;
        float core = smoothstep(0.1, 0.5, pulse);
        gl_FragColor = vec4(uGlow * (1.2 + core * 1.1 + uBeat * 0.7), 0.35 + core * 0.55);
      }
    `,
  });

  // Sweeping broken orbital arc curving high across the northern canyon
  const megaArcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-92, -6, -98),
    new THREE.Vector3(-76, 28, -96),
    new THREE.Vector3(-42, 54, -92),
    new THREE.Vector3(-6, 62, -90),
    new THREE.Vector3(24, 56, -88), // Fractured snapped end!
  ]);
  const megaArcGeo = new THREE.TubeGeometry(megaArcCurve, 56, 3.1, 8, false);
  const megaArc = new THREE.Mesh(megaArcGeo, archSteelMat);
  megaArc.castShadow = false;
  megaArc.receiveShadow = true;
  root.add(megaArc);

  // Glowing HZD Focus energy conduit tracing the inner spine of the shattered mega-arch!
  const conduitGeo = new THREE.TubeGeometry(megaArcCurve, 56, 0.42, 6, false);
  const conduitMesh = new THREE.Mesh(conduitGeo, conduitMat);
  conduitMesh.position.y -= 3.2;
  root.add(conduitMesh);

  // Counter-side fractured lower stump jutting diagonally on the eastern ridge
  const eastStumpCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(96, -8, -88),
    new THREE.Vector3(78, 16, -86),
    new THREE.Vector3(58, 34, -84),
  ]);
  const eastStump = new THREE.Mesh(new THREE.TubeGeometry(eastStumpCurve, 28, 2.8, 7, false), concreteMat);
  eastStump.receiveShadow = true;
  root.add(eastStump);

  // Structural diagonal truss ribs & weathered precursor fins along the mega-arch
  const ribGeo = new THREE.BoxGeometry(1.1, 10.5, 5.2);
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const pt = megaArcCurve.getPointAt(t);
    const tang = megaArcCurve.getTangentAt(t);
    const rib = new THREE.Mesh(ribGeo, i % 2 === 0 ? concreteMat : archSteelMat);
    rib.position.copy(pt);
    rib.lookAt(pt.clone().add(tang));
    rib.rotateZ(0.25);
    root.add(rib);
  }

  // Orbiting fractured precursor monolith shards suspended in magnetic drift!
  const shards = [];
  const shardBaseGeo = new THREE.OctahedronGeometry(2.6, 1);
  const sp = shardBaseGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    sp.setXYZ(i, x * (0.7 + Math.abs(Math.sin(y)) * 0.4), y * 2.1, z * 0.55);
  }
  shardBaseGeo.computeVertexNormals();
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(shardBaseGeo, i % 2 === 0 ? archSteelMat : concreteMat);
    const angle = (i / 6) * Math.PI * 2;
    s.position.set(Math.cos(angle) * 28 + 38, 44 + (i % 3) * 5, -90 + Math.sin(angle) * 8);
    s.rotation.set(i * 0.5, i * 0.9, 0.35);
    root.add(s);
    shards.push({ mesh: s, baseY: s.position.y, phase: i * 1.15, speed: 0.4 + (i % 3) * 0.18 });
  }

  // === 2. MULTI-LAYERED PAINTERLY MESA SPIRES & DEEP AERIAL-PERSPECTIVE CANYON RIDGES ===
  const mesaSpecs = [
    // Mid-distance dramatic sandstone spires
    [-125, -135, 22, 46], [-68, -148, 28, 34], [18, -155, 24, 38],
    [82, -142, 32, 52],   [138, -118, 26, 42], [-142, -55, 24, 32], [146, -42, 22, 36],
    // Deep far-horizon towering Citadel/Butte silhouettes (Images 2 & 4 depth!)
    [-195, -210, 46, 86], [-115, -230, 52, 74], [48, -235, 58, 92],
    [168, -215, 48, 78],  [-210, -115, 42, 64], [212, -108, 44, 68],
    [-160, 125, 38, 52],  [175, 130, 42, 58],   [0, 195, 56, 62],
  ];
  const farMesaMat = new THREE.MeshStandardMaterial({
    color: 0x8b6a58,
    roughness: 0.96,
    metalness: 0.04,
  });
  for (let mi = 0; mi < mesaSpecs.length; mi++) {
    const [mx, mz, mr, mh] = mesaSpecs[mi];
    // Organic stepped canyon spire via displaced cone/lathe profile
    const mGeo = new THREE.CylinderGeometry(mr * 0.34, mr, mh, 14, 7);
    const mp = mGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const vx = mp.getX(i), vy = mp.getY(i), vz = mp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const strata = 1.0 + Math.sin(vy * 0.28) * 0.16 + Math.cos(ang * 5.0 + mx) * 0.20;
      mp.setXYZ(i, vx * strata, vy, vz * strata);
    }
    mGeo.computeVertexNormals();
    const mesa = new THREE.Mesh(mGeo, mi >= 7 ? farMesaMat : concreteMat);
    mesa.position.set(mx, mh * 0.42 - 6, mz);
    root.add(mesa);
  }

  // === 3. 1,800 GPU WIND-SWAYING HORIZON RED-GOLD TALL GRASS BLADES (1-Draw-Call InstancedMesh!) ===
  const bladeGeo = new THREE.PlaneGeometry(0.18, 1.35, 1, 4);
  bladeGeo.translate(0, 0.675, 0);
  const bPos = bladeGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i);
    const t = y / 1.35;
    bPos.setX(i, bPos.getX(i) * (1.0 - t * 0.88)); // Taper to razor tip!
    bPos.setZ(i, Math.pow(t, 2.0) * 0.24); // Graceful curve!
  }
  bladeGeo.computeVertexNormals();

  const grassUniforms = {
    uTime: { value: 0 },
    uBaseCol: { value: new THREE.Color(0x521d14) },
    uTipCol:  { value: new THREE.Color(0xe8a838) },
    uGlowTip: { value: new THREE.Color(0x28e6ff) },
    // Relational wake interactors: Silas, Argentum Horse, and nearest Outlaw!
    uInteractor0: { value: new THREE.Vector3(0, -999, 0) },
    uInteractor1: { value: new THREE.Vector3(0, -999, 0) },
    uInteractor2: { value: new THREE.Vector3(0, -999, 0) },
  };
  const grassMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform vec3 uInteractor0;
      uniform vec3 uInteractor1;
      uniform vec3 uInteractor2;
      varying float vH;
      varying float vRand;

      vec2 pushAway(vec2 bladeXZ, vec3 actorPos, float radius) {
        vec2 diff = bladeXZ - actorPos.xz;
        float d = length(diff);
        if (d < radius && d > 0.001) {
          float push = pow(1.0 - d / radius, 1.6) * 0.92;
          return normalize(diff) * push;
        }
        return vec2(0.0);
      }

      void main() {
        vH = clamp(position.y / 1.35, 0.0, 1.0);
        vec4 wOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vRand = fract(sin(dot(wOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 p = position;
        float sway = sin(uTime * 1.9 + wOrigin.x * 0.45 + wOrigin.z * 0.35 + vRand * 6.28) * 0.34;
        float gust = sin(uTime * 0.7 - wOrigin.x * 0.14) * 0.18;
        vec2 wake = pushAway(wOrigin.xz, uInteractor0, 2.6)
                  + pushAway(wOrigin.xz, uInteractor1, 3.0)
                  + pushAway(wOrigin.xz, uInteractor2, 2.3);
        float bend = vH * vH;
        p.x += (sway + gust + wake.x * 1.45) * bend;
        p.z += (cos(uTime * 1.5 + wOrigin.z * 0.4) * 0.14 + wake.y * 1.45) * bend;
        p.y -= length(wake) * 0.38 * bend;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseCol;
      uniform vec3 uTipCol;
      uniform vec3 uGlowTip;
      varying float vH;
      varying float vRand;
      void main() {
        vec3 col = mix(uBaseCol, uTipCol, pow(vH, 0.85));
        // Subtle bioluminescent Horizon-style rim tips on rare blades!
        float bio = step(0.84, vRand) * smoothstep(0.68, 1.0, vH);
        col = mix(col, uGlowTip * 1.25, bio * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const GRASS_COUNT = 1600;
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
  grassInst.visible = false; // Hidden: flat neon-yellow strips clashed with real PBR desert sand & rocks!
  const dummy = new THREE.Object3D();
  // Natural lush red-gold Horizon stealth patches flanking the road & burning effigy (never blocking center walkway!)
  const patches = [
    [-9.5, 21.0, 5.5], [9.5, 20.5, 5.5],
    [-12.5, 13.5, 4.8], [16.5, 14.5, 5.2],
    [-14.5, -2.5, 5.0], [14.5, -3.5, 5.0],
    [-8.5, -18.5, 5.5], [9.5, -17.5, 5.5],
  ];
  for (let i = 0; i < GRASS_COUNT; i++) {
    const patch = patches[i % patches.length];
    const r = Math.sqrt(Math.random()) * patch[2];
    const a = Math.random() * Math.PI * 2;
    const gx = patch[0] + Math.cos(a) * r;
    const gz = patch[1] + Math.sin(a) * r;
    const gy = getTerrainHeight(gx, gz);
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const sc = 0.7 + Math.random() * 0.85;
    dummy.scale.set(sc, sc * (0.75 + Math.random() * 0.55), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  root.add(grassInst);

  // === 4. SOARING MECHANICAL SKY-RAPTORS (Glinthawk / Stormbird silhouettes circling the Dali Moon!) ===
  const raptors = [];
  const raptorBodyMat = archSteelMat;
  const raptorEyeMat = new THREE.MeshBasicMaterial({ color: 0x28e6ff });

  function makeSkyRaptor(orbitRadius, height, speed, phase) {
    const grp = new THREE.Group();
    // Sleek swept fuselage + angular tail fins
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 5), raptorBodyMat);
    body.rotation.x = Math.PI * 0.5;
    grp.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), raptorEyeMat);
    eye.position.set(0, 0.1, 1.35);
    grp.add(eye);

    // Swept articulated metal wings
    const wingGeo = new THREE.BufferGeometry();
    const wVerts = new Float32Array([
      0, 0, 0.8,   4.8, 0.25, -0.5,   0, 0, -0.9,
      0, 0, 0.8,   4.8, 0.25, -0.5,   3.2, 0.4, -1.5,
    ]);
    wingGeo.setAttribute('position', new THREE.BufferAttribute(wVerts, 3));
    wingGeo.computeVertexNormals();
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x2f3842, metalness: 0.82, roughness: 0.35, side: THREE.DoubleSide });

    const wingL = new THREE.Mesh(wingGeo, wingMat);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.scale.x = -1;
    grp.add(wingL, wingR);

    root.add(grp);
    return { grp, wingL, wingR, orbitRadius, height, speed, phase };
  }

  raptors.push(
    makeSkyRaptor(36, 26, 0.28, 0.0),
    makeSkyRaptor(48, 34, 0.21, 2.2),
    makeSkyRaptor(29, 21, 0.34, 4.3)
  );

  // === 5. DRIFTING BIOLUMINESCENT SPORES & SUNLIT POLLEN (THREE.Points — ZERO AO quads!) ===
  const SPORE_COUNT = 260;
  const sPos = new Float32Array(SPORE_COUNT * 3);
  const sPhase = new Float32Array(SPORE_COUNT);
  for (let i = 0; i < SPORE_COUNT; i++) {
    sPos[i * 3] = (Math.random() - 0.5) * 68;
    sPos[i * 3 + 1] = 0.8 + Math.random() * 14;
    sPos[i * 3 + 2] = (Math.random() - 0.5) * 68;
    sPhase[i] = Math.random() * Math.PI * 2;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sporeMat = new THREE.PointsMaterial({
    color: 0xd9ff7a,
    size: 0.16,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spores = new THREE.Points(sporeGeo, sporeMat);
  root.add(spores);

  scene.add(root);

  return {
    mesh: root,
    syncMood(mood) {
      if (!mood) return;
      conduitUniforms.uGlow.value.set(mood.accentHex || '#28e6ff');
      grassUniforms.uGlowTip.value.set(mood.secondaryHex || '#28e6ff');
      grassUniforms.uTipCol.value.set(mood.accentHex || '#e8a838');
      sporeMat.color.set(mood.accentHex || '#d9ff7a');
    },
    update(dt, elapsed, beatPulse = 0, interactors = null) {
      conduitUniforms.uTime.value = elapsed;
      conduitUniforms.uBeat.value = beatPulse;
      grassUniforms.uTime.value = elapsed;
      if (interactors) {
        if (interactors[0]) grassUniforms.uInteractor0.value.copy(interactors[0]);
        if (interactors[1]) grassUniforms.uInteractor1.value.copy(interactors[1]);
        if (interactors[2]) grassUniforms.uInteractor2.value.copy(interactors[2]);
      }

      for (const sh of shards) {
        sh.mesh.position.y = sh.baseY + Math.sin(elapsed * sh.speed + sh.phase) * 1.45;
        sh.mesh.rotation.y += dt * 0.14;
      }

      for (const r of raptors) {
        const a = elapsed * r.speed + r.phase;
        const nx = Math.cos(a) * r.orbitRadius;
        const nz = Math.sin(a) * r.orbitRadius - 12;
        const ny = r.height + Math.sin(a * 2.0) * 3.2;
        r.grp.position.set(nx, ny, nz);
        r.grp.rotation.y = -a;
        r.grp.rotation.z = Math.sin(a) * 0.18;
        const flap = Math.sin(elapsed * 4.2 + r.phase * 2.0) * 0.36;
        r.wingL.rotation.z = flap;
        r.wingR.rotation.z = -flap;
      }

      const spAttr = sporeGeo.attributes.position;
      for (let i = 0; i < SPORE_COUNT; i++) {
        let sx = spAttr.getX(i) + Math.sin(elapsed * 0.55 + sPhase[i]) * 0.45 * dt;
        let sy = spAttr.getY(i) + Math.cos(elapsed * 0.42 + sPhase[i]) * 0.25 * dt;
        if (sy > 15.5) sy = 1.0;
        spAttr.setXY(i, sx, sy);
      }
      spAttr.needsUpdate = true;
    },
  };
}

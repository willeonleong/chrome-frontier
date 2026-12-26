import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { batchStaticGroup } from './staticBatcher.js';

/**
 * HORIZON ZERO DAWN × STEEL BALL RUN ENVIRONMENTAL CRAFT LAYER
 *  - Endless Outer Desert Planet Dune Skirt (238m..1180m) + Textured Distant Rim Buttes
 *  - Monumental Shattered Precursor Orbital Mega-Arch & Crooked Precursor Skyscraper Spire
 *  - 2 Articulated Patrolling Horizon *Tallneck* Colossi on the surrounding desert flats
 *  - 3 Articulated Soaring Mechanical Sky-Raptors (Glinthawk/Stormbird silhouettes)
 *  - Drifting Bioluminescent Spores & Sunlit Golden Pollen Motes (THREE.Points — GTAOPass safe!)
 */
export function buildHorizonWorld(scene, mats) {
  const root = new THREE.Group();
  const staticHorizon = new THREE.Group();
  root.add(staticHorizon);

  const conduitUniforms = {
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uGlow: { value: new THREE.Color(0x28e6ff) },
  };

  // === 1. MONUMENTAL SHATTERED PRECURSOR ORBITAL MEGA-ARCH ===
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
  const rockMesaMat = mats.weatheredRock || mats.desertStone || concreteMat;
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e3d8,
    metalness: 0.22,
    roughness: 0.45,
  });
  const tallneckGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38eeff,
    emissive: 0x1fd8ff,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.1,
  });
  const tallneckBrassMat = mats.oxidisedBrass || new THREE.MeshStandardMaterial({
    color: 0xc29348,
    metalness: 0.85,
    roughness: 0.34,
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
  staticHorizon.add(megaArc);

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
  staticHorizon.add(eastStump);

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
    staticHorizon.add(rib);
  }

  // Crooked Shattered Precursor Skyscraper Spire on the NW Ridge (HZD Ancient City Ruin!)
  const spireGroup = new THREE.Group();
  spireGroup.position.set(-148, -4, -188);
  spireGroup.rotation.set(0.08, 0.35, -0.14);
  for (let tier = 0; tier < 5; tier++) {
    const w = 13 - tier * 1.4;
    const h = 14 - tier * 0.8;
    const colFrame = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.72), concreteMat);
    colFrame.position.set(tier * 0.4, tier * 11.5 + 8, 0);
    spireGroup.add(colFrame);
    for (const sx of [-1, 1]) {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(1.2, h + 3.2, 1.2), archSteelMat);
      girder.position.set(sx * (w * 0.52) + tier * 0.4, tier * 11.5 + 9, w * 0.34);
      spireGroup.add(girder);
    }
  }
  staticHorizon.add(spireGroup);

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

  // === 2. TEXTURED MULTI-LAYERED MESA SPIRES, PLANETARY RIM BUTTES & ENDLESS DESERT DUNES ===
  const mesaSpecs = [
    // Mid-distance dramatic textured sandstone spires
    [-125, -135, 22, 46], [-68, -148, 28, 34], [18, -155, 24, 38],
    [82, -142, 32, 52],   [138, -118, 26, 42], [-142, -55, 24, 32], [146, -42, 22, 36],
    // Far-horizon towering Citadel/Butte silhouettes (360..640m planet horizon!)
    [-225, -240, 54, 96], [-115, -295, 62, 82], [68, -315, 68, 108],
    [228, -245, 58, 86],  [-295, -125, 54, 76], [305, -108, 56, 82],
    [-245, 195, 52, 68],  [265, 210, 56, 74],   [0, 320, 74, 84],
    [-390, -430, 92, 138], [260, -490, 98, 145], [460, -60, 88, 112], [-470, 95, 86, 108],
  ];
  for (let mi = 0; mi < mesaSpecs.length; mi++) {
    const [mx, mz, mr, mh] = mesaSpecs[mi];
    const mGeo = new THREE.CylinderGeometry(mr * 0.34, mr, mh, 14, 7);
    const mp = mGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const vx = mp.getX(i), vy = mp.getY(i), vz = mp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const strata = 1.0 + Math.sin(vy * 0.28) * 0.16 + Math.cos(ang * 5.0 + mx) * 0.20;
      mp.setXYZ(i, vx * strata, vy, vz * strata);
    }
    mGeo.computeVertexNormals();
    const mesa = new THREE.Mesh(mGeo, mi % 2 === 0 ? rockMesaMat : concreteMat);
    mesa.position.set(mx, mh * 0.42 - 8, mz);
    mesa.castShadow = false;
    mesa.receiveShadow = mi < 7;
    staticHorizon.add(mesa);
  }

  // Endless Outer Desert Planet Dune Skirt (R = 236m .. 1180m beyond playable 520m terrain)
  function getOuterDuneY(x, z) {
    const r = Math.hypot(x, z);
    const fade = THREE.MathUtils.clamp((r - 236) / 140, 0, 1);
    const baseTerrain = getTerrainHeight(
      THREE.MathUtils.clamp(x, -252, 252),
      THREE.MathUtils.clamp(z, -252, 252)
    );
    const wave = (Math.sin(x * 0.017 + z * 0.011) * 14.0
      + Math.cos(z * 0.023 - x * 0.009) * 10.5
      + Math.sin((x + z) * 0.042) * 3.8) * fade;
    return baseTerrain + wave - fade * 2.5;
  }

  const skirtGeo = new THREE.RingGeometry(236, 1180, 96, 20);
  skirtGeo.rotateX(-Math.PI * 0.5);
  const sPosArr = skirtGeo.attributes.position;
  const sColors = new Float32Array(sPosArr.count * 3);
  const innerSand = new THREE.Color(0xc48b5c);
  const midSand = new THREE.Color(0xb8764c);
  const horizonDune = new THREE.Color(0x9a6456);
  const _c = new THREE.Color();
  for (let i = 0; i < sPosArr.count; i++) {
    const vx = sPosArr.getX(i);
    const vz = sPosArr.getZ(i);
    const vy = getOuterDuneY(vx, vz);
    sPosArr.setY(i, vy);
    const r = Math.hypot(vx, vz);
    const t = THREE.MathUtils.clamp((r - 236) / 940, 0, 1);
    _c.copy(innerSand).lerp(midSand, Math.min(1, t * 1.6)).lerp(horizonDune, Math.max(0, (t - 0.35) / 0.65));
    sColors[i * 3] = _c.r;
    sColors[i * 3 + 1] = _c.g;
    sColors[i * 3 + 2] = _c.b;
  }
  skirtGeo.setAttribute('color', new THREE.BufferAttribute(sColors, 3));
  skirtGeo.computeVertexNormals();
  const skirtMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.03,
  });
  const duneSkirt = new THREE.Mesh(skirtGeo, skirtMat);
  duneSkirt.castShadow = false;
  duneSkirt.receiveShadow = false;
  staticHorizon.add(duneSkirt);

  // Batch all static mega-arch geometry, spires, textured mesas, and desert skirt into ~4 draw calls!
  batchStaticGroup(staticHorizon);

  // === 3. PATROLLING HORIZON ZERO DAWN TALLNECK COLOSSI (Sculpted Non-Box Biomechanical Striders!) ===
  function makeTaperedStrut(topR, midR, botR, len, segs = 10) {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(topR, -len * 0.12),
      new THREE.Vector2(midR, -len * 0.52),
      new THREE.Vector2(botR, -len * 0.90),
      new THREE.Vector2(0.001, -len),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    g.computeVertexNormals();
    return g;
  }

  const tallnecks = [];
  function createTallneck(loopPts, speed, startT) {
    const grp = new THREE.Group();

    // Sculpted Ceramic & Titanium Pelvis Core (Lathe hull + curved armored carapace — zero BoxGeometry!)
    const hullPts = [
      new THREE.Vector2(0.001, -3.2),
      new THREE.Vector2(1.45, -2.2),
      new THREE.Vector2(1.75, 0.2),
      new THREE.Vector2(1.95, 2.1),
      new THREE.Vector2(1.35, 3.1),
      new THREE.Vector2(0.001, 3.5),
    ];
    const hullGeo = new THREE.LatheGeometry(hullPts, 12);
    hullGeo.rotateX(Math.PI * 0.5);
    hullGeo.scale(0.88, 1.05, 1.0);
    const pelvis = new THREE.Mesh(hullGeo, archSteelMat);
    pelvis.position.set(0, 11.4, 0);
    grp.add(pelvis);

    const carapace = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      ceramicWhiteMat
    );
    carapace.scale.set(0.82, 0.65, 1.68);
    carapace.position.set(0, 12.1, 0.15);
    grp.add(carapace);

    // Swept Rear Stabilizer Tail Blades (matching white-mold Field Tallneck reference!)
    for (const [sy, sz, rot] of [[13.2, -3.5, -0.55], [11.8, -3.9, -0.22], [10.6, -3.6, 0.25]]) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.8, 4), ceramicWhiteMat);
      blade.scale.set(0.28, 1.0, 1.2);
      blade.position.set(0, sy, sz);
      blade.rotation.x = rot - Math.PI * 0.5;
      grp.add(blade);
    }

    for (const s of [-1, 1]) {
      const hipDrum = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.26, 8, 16), tallneckBrassMat);
      hipDrum.rotation.y = Math.PI * 0.5;
      hipDrum.position.set(s * 1.85, 11.2, -2.1);
      grp.add(hipDrum);
      const shDrum = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.28, 8, 16), tallneckBrassMat);
      shDrum.rotation.y = Math.PI * 0.5;
      shDrum.position.set(s * 1.85, 11.5, 2.1);
      grp.add(shDrum);
    }

    // Sweeping Curved Neck Spine Truss + Contoured Ceramic Ribs
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 12.4, 2.1);
    grp.add(neckPivot);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 3.8, 0.5),
      new THREE.Vector3(0, 7.8, 1.6),
      new THREE.Vector3(0, 11.4, 2.3),
    ]);
    const neckTube = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.72, 8, false), archSteelMat);
    neckPivot.add(neckTube);

    const neckCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.4, 0.85),
      new THREE.Vector3(0, 4.2, 1.45),
      new THREE.Vector3(0, 8.2, 2.35),
      new THREE.Vector3(0, 10.9, 2.65),
    ]);
    neckPivot.add(new THREE.Mesh(new THREE.TubeGeometry(neckCableCurve, 12, 0.24, 6, false), tallneckBrassMat));

    for (let k = 0; k < 6; k++) {
      const f = (k + 0.5) / 6;
      const pt = neckCurve.getPointAt(f);
      const rib = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), ceramicWhiteMat);
      rib.scale.set(0.92, 0.62, 1.35);
      rib.position.copy(pt);
      rib.rotation.x = 0.24;
      neckPivot.add(rib);
    }
    const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 7.2, 5), ceramicWhiteMat);
    dorsalFin.scale.set(0.32, 1.0, 1.4);
    dorsalFin.position.set(0, 6.4, -0.35);
    dorsalFin.rotation.x = 0.24;
    neckPivot.add(dorsalFin);

    // Monumental Cantilevered Tallneck Saucer Radar Head (~13.5m wide!)
    const headDiscPivot = new THREE.Group();
    headDiscPivot.position.set(0, 11.4, 2.3);
    neckPivot.add(headDiscPivot);
    const discHull = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 4.6, 1.15, 22), ceramicWhiteMat);
    discHull.scale.set(0.84, 1.0, 1.24);
    discHull.position.set(0, 0, 1.2);
    headDiscPivot.add(discHull);
    const discCap = new THREE.Mesh(
      new THREE.SphereGeometry(6.6, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.22),
      ceramicWhiteMat
    );
    discCap.scale.set(0.84, 0.35, 1.24);
    discCap.position.set(0, -0.2, 1.2);
    headDiscPivot.add(discCap);
    const discUnder = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 2.2, 0.85, 16), tallneckBrassMat);
    discUnder.scale.set(0.84, 1.0, 1.24);
    discUnder.position.set(0, -0.75, 1.2);
    headDiscPivot.add(discUnder);
    const discGlow = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.22, 6, 30), tallneckGlowMat);
    discGlow.rotation.x = Math.PI * 0.5;
    discGlow.scale.set(0.84, 1.24, 1.0);
    discGlow.position.set(0, 0.12, 1.2);
    headDiscPivot.add(discGlow);
    for (const s of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 4.4, 6), archSteelMat);
      ant.position.set(s * 3.1, 2.0, -3.2);
      ant.rotation.x = -0.35;
      headDiscPivot.add(ant);
    }

    // 4 Articulated Tapered Quadruped Biomechanical Stilt Legs
    const legs = [];
    const thighGeo = makeTaperedStrut(0.82, 0.62, 0.44, 5.8, 10);
    const shinGeo = makeTaperedStrut(0.46, 0.36, 0.28, 6.2, 8);
    const legCfg = [
      { x: -1.95, z: 2.1, phase: 0 },
      { x:  1.95, z: 2.1, phase: Math.PI },
      { x: -1.95, z: -2.2, phase: Math.PI },
      { x:  1.95, z: -2.2, phase: 0 },
    ];
    for (const lc of legCfg) {
      const hip = new THREE.Group();
      hip.position.set(lc.x, 11.2, lc.z);
      const upper = new THREE.Mesh(thighGeo, ceramicWhiteMat);
      upper.rotation.x = 0.14;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(0, -5.4, -0.55);
      knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), tallneckBrassMat));
      const lower = new THREE.Mesh(shinGeo, archSteelMat);
      lower.rotation.x = -0.10;
      knee.add(lower);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 0.72, 10), tallneckBrassMat);
      foot.position.set(0, -5.8, 0.35);
      knee.add(foot);
      hip.add(knee);
      grp.add(hip);
      legs.push({ hip, knee, phase: lc.phase });
    }

    grp.scale.setScalar(1.48); // Monumental ~34m Horizon Zero Dawn Colossus scale
    const path = new THREE.CatmullRomCurve3(loopPts, true);
    root.add(grp);
    return { grp, neckPivot, headDiscPivot, legs, path, speed, t: startT, tmpPos: new THREE.Vector3(), tmpLook: new THREE.Vector3() };
  }

  tallnecks.push(
    createTallneck([
      new THREE.Vector3(-82, 0, -148),
      new THREE.Vector3(-44, 0, -162),
      new THREE.Vector3(-56, 0, -128),
      new THREE.Vector3(-94, 0, -134),
    ], 0.009, 0.08),
    createTallneck([
      new THREE.Vector3(162, 0, -28),
      new THREE.Vector3(178, 0, -72),
      new THREE.Vector3(148, 0, -92),
      new THREE.Vector3(142, 0, -44),
    ], 0.008, 0.12)
  );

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
    resolveCollision(pos, actorRadius = 1.0) {
      if (!pos) return;
      const minD = 7.2 + actorRadius;
      for (const tn of tallnecks) {
        const dx = pos.x - tn.grp.position.x;
        const dz = pos.z - tn.grp.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-5) {
          const d = Math.sqrt(dSq);
          pos.x = tn.grp.position.x + (dx / d) * minD;
          pos.z = tn.grp.position.z + (dz / d) * minD;
        }
      }
    },
    syncMood(mood) {
      if (!mood) return;
      conduitUniforms.uGlow.value.set(mood.accentHex || '#28e6ff');
      tallneckGlowMat.color.set(mood.secondaryHex || '#38eeff');
      tallneckGlowMat.emissive.set(mood.secondaryHex || '#1fd8ff');
      sporeMat.color.set(mood.accentHex || '#d9ff7a');
    },
    update(dt, elapsed, beatPulse = 0) {
      conduitUniforms.uTime.value = elapsed;
      conduitUniforms.uBeat.value = beatPulse;

      for (const sh of shards) {
        sh.mesh.position.y = sh.baseY + Math.sin(elapsed * sh.speed + sh.phase) * 1.45;
        sh.mesh.rotation.y += dt * 0.14;
      }

      // Monumental slow stride of patrolling Horizon Tallneck Colossi!
      for (const tn of tallnecks) {
        tn.t = (tn.t + dt * tn.speed) % 1.0;
        tn.path.getPointAt(tn.t, tn.tmpPos);
        tn.path.getPointAt((tn.t + 0.008) % 1.0, tn.tmpLook);
        tn.tmpPos.y = getTerrainHeight(tn.tmpPos.x, tn.tmpPos.z);
        tn.tmpLook.y = tn.tmpPos.y;
        tn.grp.position.copy(tn.tmpPos);
        tn.grp.lookAt(tn.tmpLook);
        const stride = elapsed * 1.35;
        tn.neckPivot.rotation.x = Math.sin(stride * 2.0) * 0.035;
        tn.headDiscPivot.rotation.y = Math.sin(elapsed * 0.42) * 0.22;
        for (const l of tn.legs) {
          const swing = Math.sin(stride + l.phase);
          l.hip.rotation.x = swing * 0.26;
          l.knee.rotation.x = Math.max(0, -swing) * 0.34;
        }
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

import * as THREE from 'three';

/**
 * Hand-painted procedural Canvas texture for the Unique Robot Gunslinger's
 * engraved labyrinthine terracotta-orange & dark-bronze couture coat (Image 1 & 2!).
 */
function createLabyrinthCoutureTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Deep burnt terracotta-orange base
  ctx.fillStyle = '#b84a1b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven silk sheen bands
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,190,120,0.06)' : 'rgba(20,8,4,0.10)';
    ctx.fillRect(0, y, 512, 2);
  }

  // Intricate dark-bronze geometric labyrinthine circuit embroidery!
  ctx.strokeStyle = '#24140d';
  ctx.lineWidth = 5;
  for (let y = 16; y < 512; y += 48) {
    for (let x = 16; x < 512; x += 48) {
      ctx.strokeRect(x, y, 36, 36);
      ctx.strokeRect(x + 9, y + 9, 18, 18);
      if ((x + y) % 96 === 0) {
        ctx.beginPath();
        ctx.moveTo(x + 18, y); ctx.lineTo(x + 18, y + 9);
        ctx.moveTo(x + 18, y + 27); ctx.lineTo(x + 18, y + 36);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x, y + 18); ctx.lineTo(x + 9, y + 18);
        ctx.moveTo(x + 27, y + 18); ctx.lineTo(x + 36, y + 18);
        ctx.stroke();
      }
    }
  }

  // Fine gold filigree highlights
  ctx.strokeStyle = 'rgba(255, 200, 110, 0.35)';
  ctx.lineWidth = 1.5;
  for (let y = 14; y < 512; y += 48) {
    for (let x = 14; x < 512; x += 48) {
      ctx.strokeRect(x, y, 40, 40);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Hand-painted perforated gold/brass samurai-western pauldron pattern (Image 3!)
 */
function createPerforatedGoldTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1d140c';
  for (let y = 12; y < 256; y += 24) {
    for (let x = 12; x < 256; x += 24) {
      ctx.fillRect(x, y, 10, 10);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * UNIQUELY DESIGNED HIGH-FASHION ROBOT GUNSLINGER ("MERIDIAN NOMAD")
 * Directly synthesized from the user's 5 robot cowboy couture references:
 *  - Obsidian-chrome faceted faceplate with glowing razor horizontal visor slit & brass audio ear-discs
 *  - High architectural popped geometric collar & shoulder-wing mantle (labyrinthine terracotta-orange couture!)
 *  - Crisp glowing white-cyan optical fiber edge piping tracing the collar wings & upturned Stetson brim
 *  - Perforated woven gold/brass armored shoulder pauldrons
 *  - Tailored split-coat coattails swaying cleanly with velocity & wind
 */
export function applyUniqueGunslingerDesign(playerMesh, mats) {
  const coutureTex = createLabyrinthCoutureTexture();
  const perfGoldTex = createPerforatedGoldTexture();

  const coutureMat = new THREE.MeshStandardMaterial({
    map: coutureTex,
    roughness: 0.52,
    metalness: 0.24,
    side: THREE.DoubleSide,
  });
  const orangeStetsonMat = new THREE.MeshStandardMaterial({
    color: 0xd9581e,
    roughness: 0.62,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const obsidianChromeMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    metalness: 0.96,
    roughness: 0.10,
  });
  const goldPerfMat = new THREE.MeshStandardMaterial({
    map: perfGoldTex,
    metalness: 0.88,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });
  const pipingGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
  });
  const visorSlitMat = new THREE.MeshBasicMaterial({
    color: 0x9ef8ff,
  });

  // 1. Sleek Unique Android Visor Head + Ear Discs + Upturned Terracotta Stetson (mounted cleanly in player-local meters!)
  const headAnchor = new THREE.Group();
  headAnchor.position.set(0, 1.62, 0.02);

  // Smooth obsidian-chrome faceted android helmet replacing generic soldier face
  const helmetGeo = new THREE.SphereGeometry(0.145, 18, 14);
  helmetGeo.scale(0.86, 1.06, 1.04);
  const helmet = new THREE.Mesh(helmetGeo, obsidianChromeMat);
  helmet.castShadow = true;
  headAnchor.add(helmet);

  // Razor glowing cyan-white horizontal eye-slit visor!
  const slitGeo = new THREE.TorusGeometry(0.122, 0.011, 6, 18, Math.PI * 0.72);
  slitGeo.rotateX(Math.PI * 0.5);
  slitGeo.rotateZ(-Math.PI * 0.36);
  const slit = new THREE.Mesh(slitGeo, visorSlitMat);
  slit.position.set(0, 0.02, 0.032);
  headAnchor.add(slit);

  // Dual brass-titanium circular audio sensor ear discs (Image 1 & 5!)
  for (const s of [-1, 1]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14), goldPerfMat);
    disc.rotation.z = Math.PI * 0.5;
    disc.position.set(s * 0.132, 0.01, -0.01);
    headAnchor.add(disc);
  }

  // Signature Wide Upturned Terracotta-Orange Stetson with Optical Glowing Rim Piping!
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.11, 0);
  hatGroup.rotation.x = -0.06;

  // Sculpted pinched Stetson crown
  const crownGeo = new THREE.CylinderGeometry(0.105, 0.132, 0.16, 16);
  crownGeo.scale(0.92, 1.0, 1.15);
  const crown = new THREE.Mesh(crownGeo, orangeStetsonMat);
  crown.position.y = 0.075;
  crown.castShadow = true;
  hatGroup.add(crown);

  // Upturned swooping western brim (custom curved annular BufferGeometry!)
  const brimGeo = new THREE.RingGeometry(0.125, 0.39, 32, 3);
  brimGeo.rotateX(-Math.PI * 0.5);
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), z = bp.getZ(i);
    const r = Math.hypot(x, z);
    const t = Math.max(0, (r - 0.125) / 0.265);
    // Dramatic upturned western side-curl + slight front dip!
    const sideCurl = Math.pow(Math.abs(x) / 0.39, 2.0) * 0.125;
    const frontDip = -Math.max(0, z / 0.39) * 0.045;
    bp.setY(i, (sideCurl + frontDip) * t);
  }
  brimGeo.computeVertexNormals();
  const brim = new THREE.Mesh(brimGeo, orangeStetsonMat);
  brim.castShadow = true;
  hatGroup.add(brim);

  // Razor glowing white-cyan optical fiber piping tracing the brim rim!
  const rimPts = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rx = Math.cos(a) * 0.388;
    const rz = Math.sin(a) * 0.388;
    const ry = Math.pow(Math.abs(rx) / 0.39, 2.0) * 0.125 - Math.max(0, rz / 0.39) * 0.045;
    rimPts.push(new THREE.Vector3(rx, ry, rz));
  }
  const rimPipe = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 40, 0.008, 6, true),
    pipingGlowMat
  );
  hatGroup.add(rimPipe);

  headAnchor.add(hatGroup);
  playerMesh.add(headAnchor);

  // 2. HIGH ARCHITECTURAL POPPED COLLAR & SHOULDER-WING MANTLE (Hero Image 1 Silhouette!)
  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 1.38, -0.02);

  // Sweeping high-popped wing collar wrapping around back of neck
  const wingGeo = new THREE.CylinderGeometry(0.32, 0.18, 0.34, 20, 1, true, Math.PI * 0.62, Math.PI * 0.76);
  const wp = wingGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i), y = wp.getY(i), z = wp.getZ(i);
    // Flare wide shoulders outward dramatically!
    wp.setXYZ(i, x * (1.2 + (y + 0.17) * 1.1), y, z * 0.92);
  }
  wingGeo.computeVertexNormals();
  const wingCollar = new THREE.Mesh(wingGeo, coutureMat);
  wingCollar.position.set(0, 0.12, -0.02);
  wingCollar.castShadow = true;
  collarGroup.add(wingCollar);

  // Glowing white-cyan optical fiber edge piping along the top ridge of the collar wings!
  const edgePts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const a = Math.PI * 0.62 + t * Math.PI * 0.76;
    const ex = Math.sin(a) * 0.32 * 1.56;
    const ez = Math.cos(a) * 0.32 * 0.92 - 0.02;
    edgePts.push(new THREE.Vector3(ex, 0.29, ez));
  }
  const collarPipe = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 24, 0.0085, 6, false),
    pipingGlowMat
  );
  collarGroup.add(collarPipe);

  // Perforated Gold/Brass Armored Samurai-Western Pauldrons (Image 3!)
  for (const s of [-1, 1]) {
    const pGeo = new THREE.CylinderGeometry(0.11, 0.18, 0.26, 12, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
    const pauldron = new THREE.Mesh(pGeo, goldPerfMat);
    pauldron.position.set(s * 0.26, -0.02, 0);
    pauldron.rotation.order = 'YXZ';
    pauldron.rotation.y = s * Math.PI * 0.5;
    pauldron.rotation.z = s * -0.45;
    pauldron.castShadow = true;
    collarGroup.add(pauldron);
  }

  playerMesh.add(collarGroup);

  // 3. Tailored Labyrinthine Split-Coat Coattails flowing behind hips!
  const coatGeo = new THREE.PlaneGeometry(0.56, 0.86, 6, 10);
  coatGeo.translate(0, -0.43, 0);
  const coatMesh = new THREE.Mesh(coatGeo, coutureMat);
  coatMesh.position.set(0, 1.04, -0.19);
  coatMesh.castShadow = true;
  playerMesh.add(coatMesh);
  const coatBase = coatGeo.attributes.position.array.slice();

  // Hide old generic cowboy hat meshes inside Soldier.glb so our bespoke Stetson reigns cleanly!
  playerMesh.traverse((c) => {
    if (c.isMesh && c !== brim && c !== crown && /hat|stetson|visor_old|helm/i.test(c.name)) {
      c.visible = false;
    }
  });

  return {
    update(elapsed, speed = 0) {
      const cp = coatMesh.geometry.attributes.position;
      const amp = 0.08 + Math.min(0.28, speed * 0.025);
      for (let i = 0; i < cp.count; i++) {
        const y = coatBase[i * 3 + 1];
        const t = Math.abs(y) / 0.86;
        cp.setZ(i, coatBase[i * 3 + 2] - t * (0.14 + speed * 0.02) + Math.sin(elapsed * 4.2 + t * 5.0) * amp * t);
      }
      cp.needsUpdate = true;
    },
  };
}

import * as THREE from 'three';

/**
 * Hand-painted Steel Ball Run #636 Racing Saddle Blanket texture
 * (Directly inspired by Gyro Zeppeli / Valkyrie figure sculpt mold!)
 */
function createRacingPadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Rich teal-turquoise quilted racing cloth base
  ctx.fillStyle = '#2fa89c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stitched quilting diamonds
  ctx.strokeStyle = 'rgba(20, 48, 46, 0.28)';
  ctx.lineWidth = 3;
  for (let i = -512; i < 1024; i += 44) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 512, 0); ctx.lineTo(i, 512); ctx.stroke();
  }

  // Deep royal-purple embroidered border
  ctx.strokeStyle = '#5c2d8a';
  ctx.lineWidth = 24;
  ctx.strokeRect(20, 20, 472, 472);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, 440, 440);

  // Iconic bold "636" racing numeral
  ctx.fillStyle = '#183d38';
  ctx.font = 'bold 170px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('636', 256, 265);
  ctx.strokeStyle = '#e8fff7';
  ctx.lineWidth = 4;
  ctx.strokeText('636', 256, 265);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted Purple/Lavender Checkerboard Steel Ball Run Finish Ribbon texture
 */
function createCheckerRibbonTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#7b43b8' : '#e0b8ff';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  return tex;
}

/**
 * Apply sculpted Steel Ball Run Couture Mold upgrades to Silas (Player):
 *  - Twin brass/steel aviator goggles strapped on hat crown
 *  - Double flowing S-curve wind scarves (emerald-lime / violet-gold!)
 *  - Asymmetric twin leather belt holsters with rotating glowing Steel Balls!
 *  - Sculpted metallic boot rowel spurs
 */
export function applySBRPlayerMold(playerMesh, mats) {
  const head = playerMesh.getObjectByName('mixamorigHead');
  const spine = playerMesh.getObjectByName('mixamorigSpine2');
  const hips = playerMesh.getObjectByName('mixamorigHips');
  const footL = playerMesh.getObjectByName('mixamorigLeftFoot');
  const footR = playerMesh.getObjectByName('mixamorigRightFoot');

  const isCm = hips && hips.position.y > 10;
  const s = isCm ? 95 : 1.0;

  const brassMat = mats.oxidisedBrass || new THREE.MeshStandardMaterial({ color: 0xd4a448, metalness: 0.88, roughness: 0.28 });
  const leatherMat = mats.saddleLeatherPBR || new THREE.MeshStandardMaterial({ color: 0x4c2d1b, roughness: 0.72, metalness: 0.08 });
  const steelBallMat = new THREE.MeshStandardMaterial({
    color: 0x44f288,
    emissive: 0x16a84c,
    emissiveIntensity: 0.9,
    metalness: 0.92,
    roughness: 0.14,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x28d6e8,
    emissive: 0x0e6e80,
    emissiveIntensity: 0.65,
    metalness: 0.95,
    roughness: 0.12,
  });

  // 1. Twin Aviator Goggles strapped across the crown of Silas's hat!
  if (head) {
    const gog = new THREE.Group();
    gog.position.set(0, 0.21 * s, 0.125 * s);
    for (const gx of [-0.048 * s, 0.048 * s]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036 * s, 0.008 * s, 8, 16), brassMat);
      rim.position.x = gx;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032 * s, 14), lensMat);
      lens.position.set(gx, 0, 0.004 * s);
      gog.add(rim, lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032 * s, 0.012 * s, 0.012 * s), leatherMat);
    gog.add(bridge);
    head.add(gog);
  }

  // 2. Sculpted Twin Leather Belt Holsters + Rotating Emerald-Gold Steel Balls (mounted cleanly in player-local meters!)
  const steelBalls = [];
  for (const side of [-1, 1]) {
    const holster = new THREE.Group();
    holster.position.set(side * 0.28, 0.96, 0.04);
    holster.rotation.z = side * 0.22;

    const cup = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65),
      leatherMat
    );
    holster.add(cup);

    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), steelBallMat);
    ball.position.y = 0.02;
    const spinBand = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 6, 18), brassMat);
    ball.add(spinBand);
    holster.add(ball);
    steelBalls.push(ball);

    playerMesh.add(holster);
  }

  // 3. Double Flowing Sweeping SBR Scarf Ribbons (emerald-lime & royal purple — clean world-meter drape behind shoulders!)
  const scarves = [];
  const scarfConfigs = [
    { col: 0x35d674, offX: -0.22, offZ: -0.24, len: 1.55, phase: 0.0 },
    { col: 0x7b43b8, offX:  0.22, offZ: -0.26, len: 1.80, phase: 1.4 },
  ];
  for (const sc of scarfConfigs) {
    const mat = new THREE.MeshStandardMaterial({
      color: sc.col,
      emissive: sc.col,
      emissiveIntensity: 0.14,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.08,
    });
    const geo = new THREE.PlaneGeometry(0.28, sc.len, 4, 18);
    geo.translate(0, -sc.len * 0.5, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(sc.offX, 1.58, sc.offZ);
    mesh.castShadow = true;
    playerMesh.add(mesh);
    scarves.push({ mesh, base: geo.attributes.position.array.slice(), phase: sc.phase, s: 1.0 });
  }

  // 4. Sculpted Metallic Boot Rowel Spurs
  for (const foot of [footL, footR]) {
    if (!foot) continue;
    const spur = new THREE.Mesh(new THREE.TorusGeometry(0.032 * s, 0.006 * s, 6, 8), brassMat);
    spur.position.set(0, -0.02 * s, -0.09 * s);
    spur.rotation.y = Math.PI * 0.5;
    foot.add(spur);
  }

  return {
    update(elapsed, speed = 0) {
      for (const b of steelBalls) {
        b.rotation.x += 0.08 + speed * 0.015;
        b.rotation.y += 0.11 + speed * 0.02;
      }
      for (const sc of scarves) {
        const pos = sc.mesh.geometry.attributes.position;
        const bp = sc.base;
        const amp = (0.14 + Math.min(0.45, speed * 0.04)) * sc.s;
        for (let i = 0; i < pos.count; i++) {
          const y = bp[i * 3 + 1];
          const t = Math.abs(y) / (1.85 * sc.s);
          const waveZ = -t * (0.45 + Math.min(0.85, speed * 0.08)) * sc.s + Math.sin(elapsed * 4.8 + t * 6.5 + sc.phase) * amp * t;
          const waveX = Math.cos(elapsed * 3.4 + t * 5.0 + sc.phase) * amp * 0.55 * t;
          pos.setXYZ(i, bp[i * 3] + waveX, y, bp[i * 3 + 2] + waveZ);
        }
        pos.needsUpdate = true;
      }
    },
  };
}

/**
 * Apply sculpted Steel Ball Run / Valkyrie Racing Mold upgrades to Argentum (Horse):
 *  - #636 quilted teal-and-purple racing saddle blanket
 *  - Spiral-ended rolled canvas bedroll behind the cantle
 *  - Floating checkerboard SBR finish-flag ribbon trailing behind
 */
export function applySBRHorseMold(horseMesh, mats) {
  const padTex = createRacingPadTexture();
  const checkTex = createCheckerRibbonTexture();
  const brassMat = mats.oxidisedBrass || new THREE.MeshStandardMaterial({ color: 0xd4a448, metalness: 0.88, roughness: 0.28 });

  const padGroup = new THREE.Group();
  padGroup.position.set(0, 1.50, -0.02);

  // Draped #636 Racing Saddle Blanket
  const padMat = new THREE.MeshStandardMaterial({
    map: padTex,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.06,
  });
  const padGeo = new THREE.CylinderGeometry(0.40, 0.42, 0.82, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.90);
  padGeo.rotateX(Math.PI / 2);
  padGeo.rotateZ(Math.PI);
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(0, -0.34, 0.02);
  padGroup.add(padMesh);

  // Rolled Canvas Bedroll behind the cantle (exact Image 2 sculpt mold detail!)
  const rollGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.62, 14);
  rollGeo.rotateZ(Math.PI / 2);
  const rollMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5e, roughness: 0.92, metalness: 0.04 });
  const roll = new THREE.Mesh(rollGeo, rollMat);
  roll.position.set(0, 0.08, -0.46);
  roll.castShadow = true;
  padGroup.add(roll);
  // Leather cinch straps holding the bedroll
  for (const sx of [-0.19, 0.19]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 14), brassMat);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(sx, 0.08, -0.46);
    padGroup.add(strap);
  }

  // Sleek Tapered Checkerboard Steel Ball Run Pennant fluttering beside the right saddlebag (keeps hindquarters & legs unobstructed!)
  const ribGeo = new THREE.PlaneGeometry(0.14, 1.18, 2, 16);
  ribGeo.translate(0, -0.59, 0);
  const rp = ribGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const t = Math.abs(rp.getY(i)) / 1.18;
    rp.setX(i, rp.getX(i) * (1.0 - t * 0.55));
  }
  ribGeo.computeVertexNormals();
  const ribMat = new THREE.MeshStandardMaterial({ map: checkTex, side: THREE.DoubleSide, roughness: 0.65 });
  const ribMesh = new THREE.Mesh(ribGeo, ribMat);
  ribMesh.position.set(0.30, 0.05, -0.46);
  ribMesh.rotation.x = 1.25;
  ribMesh.rotation.z = -0.22;
  padGroup.add(ribMesh);

  horseMesh.add(padGroup);
  const baseArr = ribGeo.attributes.position.array.slice();

  return {
    update(elapsed, speed = 0) {
      const p = ribMesh.geometry.attributes.position;
      const amp = 0.09 + Math.min(0.28, speed * 0.016);
      for (let i = 0; i < p.count; i++) {
        const y = baseArr[i * 3 + 1];
        const t = Math.abs(y) / 1.18;
        p.setX(i, baseArr[i * 3] + Math.sin(elapsed * 5.6 + t * 6.5) * amp * t);
        p.setZ(i, baseArr[i * 3 + 2] + Math.cos(elapsed * 4.8 + t * 5.5) * amp * 0.8 * t);
      }
      p.needsUpdate = true;
    },
  };
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { CharacterActionController } from '../systems/actionEngine.js';
import { NPCBrain } from '../systems/npcBrain.js';
import { HorseBrain } from '../systems/horseBrain.js';
import { createJoJoGlyphTexture } from '../systems/proceduralTextures.js';

/**
 * Creates a real-time GPU Vertex-Shader Fluid Cloth material (NaN-safe, DoubleSide)
 * with traveling multi-frequency wind waves, sprint streaming drag, turn centrifugal whip,
 * and JoJo-inspired gilded hem + editorial sunlit Fresnel rim lighting!
 */
function createFluidClothMaterial(colorHex, hemHex, clothUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.68,
    metalness: 0.10,
    side: THREE.DoubleSide,
    envMapIntensity: 0.95,
  });
  const hemCol = new THREE.Color(hemHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClothTime = clothUniforms.uClothTime;
    shader.uniforms.uClothWind = clothUniforms.uClothWind;
    shader.uniforms.uClothSpeed = clothUniforms.uClothSpeed;
    shader.uniforms.uClothTurn = clothUniforms.uClothTurn;
    shader.uniforms.uHemColor = { value: hemCol };

    shader.vertexShader = `
      uniform float uClothTime;
      uniform float uClothWind;
      uniform float uClothSpeed;
      uniform float uClothTurn;
      varying vec2 vClothUv;
    ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vClothUv = uv;
      // Top edge (uv.y = 1.0) pinned firmly to shoulders; bottom hem flows with slow, silky, graceful wind swells (ZERO shaking!)
      float freeW = pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.45);
      float freq = 1.55 + min(1.8, uClothSpeed * 0.14) + uClothWind * 0.45;
      float phase = uv.y * 4.2 + uClothTime * freq;
      float waveZ = sin(phase + uv.x * 1.8) * (3.8 + uClothWind * 4.2 + min(5.0, uClothSpeed * 0.35));
      float waveX = cos(phase * 0.65 + uv.x * 1.4) * (2.2 + uClothWind * 2.5) - uClothTurn * 10.0;
      float dragBack = -(3.2 + min(26.0, uClothSpeed * 2.1) + uClothWind * 4.2);
      transformed.z += (dragBack + waveZ) * freeW;
      transformed.x += waveX * freeW;
      transformed.y += min(11.0, uClothSpeed * 0.6) * freeW * freeW;
      `
    );

    shader.fragmentShader = `
      uniform vec3 uHemColor;
      varying vec2 vClothUv;
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      // JoJo haute-couture gilded gold border stripe along the hem and side edges!
      float hemBand = smoothstep(0.09, 0.055, vClothUv.y);
      float sideTrim = smoothstep(0.06, 0.025, min(vClothUv.x, 1.0 - vClothUv.x));
      float goldMask = clamp(hemBand + sideTrim * 0.75, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, uHemColor, goldMask);
      // Subtle silk fold shading depth near shoulders
      diffuseColor.rgb *= mix(0.76, 1.08, vClothUv.y);
      `
    );
  };
  return mat;
}

/**
 * Builds a tailored tapered draped mantle geometry (pinned at y = 0, hanging down to -height in cm).
 */
function buildDrapedMantleGeo(topW, botW, height, segX = 16, segY = 20) {
  const geo = new THREE.PlaneGeometry(1, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i); // -0.5 .. 0.5
    const yNorm = (pos.getY(i) / height) + 0.5; // 0 (bottom) .. 1 (top)
    const w = THREE.MathUtils.lerp(botW, topW, yNorm);
    const x = ux * w;
    // Slight curved wrap around shoulders at top, graceful natural drape downward
    const curveZ = -Math.pow(Math.abs(ux) * 2.0, 2.0) * (5.5 * yNorm + 1.5);
    pos.setXYZ(i, x, (yNorm - 1.0) * height, curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

const gltfLoader = new GLTFLoader();
let cachedXbot = null;
let cachedSoldier = null;
let cachedCoutureHat = null;
let cachedCoutureCoat = null;

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function makeMat(colorHex, metalness = 0.05, roughness = 0.82, envMapIntensity = 1.0) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness,
    roughness: Math.max(0.05, roughness),
    envMapIntensity,
  });
}

// Avant-Garde Haute-Couture Frontier Material Palette (Editorial Fashion Contrast!)
function createCouturePalette() {
  return {
    ivorySilk:      makeMat(0xebe3d4, 0.04, 0.78, 0.80),
    obsidianVelvet: makeMat(0x181b21, 0.04, 0.88, 0.60),
    imperialCrimson:makeMat(0x8c121c, 0.06, 0.74, 0.80),
    marshalCobalt:  makeMat(0x1c3664, 0.06, 0.80, 0.75),
    ochreWool:      makeMat(0xb2874f, 0.03, 0.86, 0.65),
    saddleLeather:  makeMat(0x4f2e1a, 0.09, 0.54, 0.90),
    darkLeather:    makeMat(0x231711, 0.10, 0.50, 0.90),
    satinTitanium:  makeMat(0x8e98a6, 0.80, 0.34, 0.95),
    darkGunmetal:   makeMat(0x282d35, 0.82, 0.38, 0.90),
    oxidisedBrass:  makeMat(0xc89642, 0.88, 0.28, 1.05),
    mirrorChrome:   makeMat(0xcfd6de, 0.90, 0.18, 1.00),
    polishedSilver: makeMat(0xc0c8d2, 0.86, 0.24, 0.95),
    goldCouture:    makeMat(0xdcb24c, 0.90, 0.22, 1.05),
  };
}

/**
 * Builds distinct avant-garde frontier headgear silhouettes per archetype:
 *  - 'couture_hero': Asymmetric tilted wide-brim velvet hat with golden-chrome crescent crest!
 *  - 'marshal': Tall flat-crowned lawman hat with vertical sunburst gold emblem!
 *  - 'wide' / 'flat' / 'cowboy': Tailored Western silhouettes.
 */
function buildCoutureHat(crownMat, bandMat, trimMat, style = 'cowboy') {
  const hat = new THREE.Group();
  const brimR = style === 'wide' ? 0.36 : style === 'couture_hero' ? 0.34 : 0.30;
  const brimGeo = new THREE.CylinderGeometry(brimR, brimR * 1.04, 0.018, 28, 1);
  const bp = brimGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), z = bp.getZ(i);
    const r = Math.hypot(x, z);
    // Asymmetric dramatic sweep for protagonist!
    const asym = style === 'couture_hero' ? (x > 0 ? 0.095 : 0.025) : 0.055;
    const curl = Math.pow(Math.abs(x) / brimR, 1.7) * asym - Math.pow(Math.abs(z) / brimR, 2.0) * 0.032;
    bp.setY(i, bp.getY(i) + curl * (r / brimR));
  }
  brimGeo.computeVertexNormals();
  const brim = new THREE.Mesh(brimGeo, crownMat);
  brim.castShadow = true;
  hat.add(brim);

  // Crown silhouette varies by archetype
  const crownH = style === 'marshal' ? 0.21 : 0.16;
  const crownGeo = new THREE.CylinderGeometry(
    style === 'marshal' ? 0.135 : 0.115,
    0.145,
    crownH,
    20
  );
  const cp = crownGeo.attributes.position;
  if (style !== 'marshal' && style !== 'flat') {
    for (let i = 0; i < cp.count; i++) {
      if (cp.getY(i) > 0.03) {
        cp.setX(i, cp.getX(i) * 0.86);
        if (Math.abs(cp.getX(i)) < 0.035) cp.setY(i, cp.getY(i) - 0.028);
      }
    }
    crownGeo.computeVertexNormals();
  }
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.y = crownH * 0.5;
  crown.castShadow = true;
  hat.add(crown);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.144, 0.150, 0.036, 20), bandMat);
  band.position.y = 0.024;
  hat.add(band);

  // Signature avant-garde crest ornaments!
  if (style === 'couture_hero') {
    // Sculpted gold-and-chrome horseshoe/crescent crest pinned asymmetrically on front-right!
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 10, 20, Math.PI * 1.35), trimMat);
    crescent.position.set(0.05, 0.11, 0.145);
    crescent.rotation.z = -0.55;
    hat.add(crescent);
  } else if (style === 'marshal') {
    // Tall sunburst lawman star crest
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), trimMat);
    star.scale.set(1, 1.4, 0.3);
    star.position.set(0, 0.11, 0.155);
    hat.add(star);
  } else {
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), trimMat);
    pin.position.set(0, 0.04, 0.15);
    hat.add(pin);
  }

  return hat;
}

/**
 * HERO PROTAGONIST — SILAS (Haute-Couture / Steel Ball Run-Spirit Frontier Icon!)
 *  - Ivory-Silk Tailored Chassis + Obsidian-Velvet Joints
 *  - High-Standing Architectural Imperial-Crimson Collar + Gold-Hemmed Asymmetric Twin Coattails
 *  - Sculptural Asymmetric Mirror-Chrome Left Wing-Pauldron with 3 Gold Starburst Studs
 *  - Asymmetric Velvet Wide-Brim Hat with Gold-Chrome Crescent Crest & Cyan Visor Mask
 *  - Saddle-Leather Gunbelt + Diagonal Meridian Horseshoe Medallion
 */
export async function createPlayerCharacter(mats) {
  const container = new THREE.Group();
  const pal = createCouturePalette();
  if (mats && mats.saddleLeatherPBR) pal.saddleLeather = mats.saddleLeatherPBR;
  let controller = null;
  let tailL = null;
  let poseAuraGrp = null;
  let poseAuraTimer = 0;
  const poseGlyphs = [];
  const clothUniforms = {
    uClothTime: { value: 0 },
    uClothWind: { value: 0.65 },
    uClothSpeed: { value: 0 },
    uClothTurn: { value: 0 },
  };
  let upLegL = null, upLegR = null, lowLegL = null, lowLegR = null;
  const hipSteelBalls = [];
  let steelBallMat = null;

  try {
    const [gltf, soldierGltf, hatGltf, coatGltf] = await Promise.all([
      gltfLoader.loadAsync('./assets/models/sourced/Xbot.glb'),
      gltfLoader.loadAsync('./assets/models/sourced/Soldier.glb'),
      gltfLoader.loadAsync('./assets/models/silas_couture_hat.glb').catch(() => null),
      gltfLoader.loadAsync('./assets/models/silas_couture_coat.glb').catch(() => null),
    ]);
    cachedXbot = gltf;
    cachedSoldier = soldierGltf;
    cachedCoutureHat = hatGltf ? hatGltf.scene : null;
    cachedCoutureCoat = coatGltf ? coatGltf.scene : null;

    // PROTAGONIST RECONSTRUCTION: Use real authored, fully clothed Soldier.glb skeletal humanoid
    // (tailored jacket, trousers, utility belt, laced boots — ZERO sphere-and-cylinder mannequin joints!)
    const model = SkeletonUtils.clone(soldierGltf.scene);
    model.rotation.y = Math.PI; // Soldier faces -Z natively -> align to +Z forward!
    model.scale.set(0.92, 1.12, 0.92); // Lanky, elongated Steel-Ball-Run mechanical gunslinger silhouette!

    model.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = true;
      ch.receiveShadow = true;
      if (ch.material) {
        ch.material = ch.material.clone();
        // Tailored high-contrast frontier charcoal-navy & warm leather tone (not washed-out camo)
        ch.material.color.setHex(0xb8c2d0);
        ch.material.roughness = Math.max(0.45, ch.material.roughness ?? 0.72);
        ch.material.metalness = 0.14;
      }
    });

    const headBone = model.getObjectByName('mixamorigHead');
    const spineBone = model.getObjectByName('mixamorigSpine2');
    const hipsBone = model.getObjectByName('mixamorigHips');
    const leftArmBone = model.getObjectByName('mixamorigLeftArm');
    upLegL = model.getObjectByName('mixamorigLeftUpLeg');
    upLegR = model.getObjectByName('mixamorigRightUpLeg');
    lowLegL = model.getObjectByName('mixamorigLeftLeg');
    lowLegR = model.getObjectByName('mixamorigRightLeg');

    if (headBone) {
      if (cachedCoutureHat) {
        const hat = cachedCoutureHat.clone(true);
        hat.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        hat.position.set(0, 21.5, 1.0);
        hat.rotation.z = -0.06;
        hat.scale.setScalar(118);
        headBone.add(hat);
      }

      // HAUTE-COUTURE MASQUERADE VISOR: Obsidian-chrome domino visor + razor cyan eye slit + brass ear-pins!
      const visorBand = new THREE.Mesh(
        new THREE.CylinderGeometry(12.2, 11.4, 6.2, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
        pal.darkGunmetal
      );
      visorBand.position.set(0, 10.6, 1.2);
      headBone.add(visorBand);

      const slitMat = new THREE.MeshStandardMaterial({
        color: 0x9ef8ff,
        emissive: 0x28e6ff,
        emissiveIntensity: 2.2,
        metalness: 0.4,
        roughness: 0.15,
      });
      const eyeSlit = new THREE.Mesh(
        new THREE.TorusGeometry(11.8, 0.85, 6, 18, Math.PI * 0.62),
        slitMat
      );
      eyeSlit.rotation.x = Math.PI * 0.5;
      eyeSlit.rotation.z = -Math.PI * 0.31;
      eyeSlit.position.set(0, 11.0, 1.6);
      headBone.add(eyeSlit);

      for (const s of [-1, 1]) {
        const earPin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.2, 12), pal.goldCouture);
        earPin.rotation.z = Math.PI * 0.5;
        earPin.position.set(s * 12.2, 10.2, 0.5);
        headBone.add(earPin);
      }
    }

    if (spineBone) {
      // AUTHENTIC LAYERED WILD WEST × STEEL BALL RUN TAILORING (Not just a cape & hat!)
      // 1. Tailored Saddle-Leather & Charcoal Frontier Waistcoat Vest with Double Brass Button Rows
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 15.2, 34, 14), pal.saddleLeather);
      vest.position.set(0, 2, 1.2);
      vest.scale.set(1.02, 1.0, 0.78);
      spineBone.add(vest);
      for (const s of [-1, 1]) {
        // Tailored crimson silk lapels
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 22, 1.8), pal.imperialCrimson);
        lapel.position.set(s * 6.5, 6, 13.0);
        lapel.rotation.z = s * 0.18;
        spineBone.add(lapel);
        for (let b = 0; b < 4; b++) {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), pal.goldCouture);
          btn.position.set(s * 3.8, 10 - b * 5.8, 14.0);
          spineBone.add(btn);
        }
      }

      // 2. GOTHIC FRONTIER COUTURE: Bloodborne Upturned Weathered Wool Hunter Collar + Silver Brooch + Crimson Cravat!
      const woolMat = (mats && mats.gothicWool) ? mats.gothicWool : pal.obsidianVelvet;
      const gothicCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(16.2, 13.8, 12.5, 16, 1, true, Math.PI * 0.25, Math.PI * 1.50),
        woolMat
      );
      gothicCollar.position.set(0, 17.5, -1.0);
      gothicCollar.rotation.y = Math.PI;
      spineBone.add(gothicCollar);
      const capelet = new THREE.Mesh(
        new THREE.CylinderGeometry(16.0, 24.5, 14.0, 16, 1, true, -Math.PI * 0.55, Math.PI * 1.10),
        woolMat
      );
      capelet.position.set(0, 11.5, -2.0);
      capelet.rotation.y = Math.PI;
      spineBone.add(capelet);
      const bandana = new THREE.Mesh(new THREE.ConeGeometry(13.5, 14, 12), pal.imperialCrimson);
      bandana.position.set(0, 15, 7.5);
      bandana.rotation.x = Math.PI + 0.38;
      spineBone.add(bandana);
      const boloClasp = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), pal.polishedSilver);
      boloClasp.scale.set(1.0, 1.3, 0.4);
      boloClasp.position.set(0, 14, 14.8);
      spineBone.add(boloClasp);

      // 3. Sleek Asymmetric Left-Shoulder Tailored Duster Scarf (slow, silky-flowy GPU cloth!)
      const sashMat = createFluidClothMaterial(0x8e1624, 0xdcb24c, clothUniforms);
      const sashGeo = buildDrapedMantleGeo(18, 28, 76, 12, 16);
      const sashMesh = new THREE.Mesh(sashGeo, sashMat);
      sashMesh.position.set(-10, 15, -13.5);
      sashMesh.rotation.y = 0.24;
      sashMesh.castShadow = true;
      tailL = sashMesh;
      spineBone.add(sashMesh);

      // 4. Diagonal Leather Bandolier with Brass Cartridges + Twin Crossed Frontier Rifles
      const bandolier = new THREE.Mesh(new THREE.BoxGeometry(5.5, 42, 2.2), pal.darkLeather);
      bandolier.position.set(0, 3, 13.8);
      bandolier.rotation.z = 0.62;
      spineBone.add(bandolier);
      for (const s of [-1, 1]) {
        const rifle = new THREE.Group();
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 82, 8), pal.satinTitanium);
        const stock = new THREE.Mesh(new THREE.BoxGeometry(3.0, 22, 5.2), pal.saddleLeather);
        stock.position.y = -34;
        rifle.add(barrel, stock);
        rifle.position.set(s * 6, 8, -16.5);
        rifle.rotation.z = s * 0.42;
        spineBone.add(rifle);
      }
    }

    // JOJO GOLDEN-SPIN POSE AURA & FLOATING EDITORIAL GLYPHS (ゴ / ✦ / ★)
    poseAuraGrp = new THREE.Group();
    poseAuraGrp.visible = false;
    const spinRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.032, 8, 36), pal.goldCouture);
    spinRing1.position.y = 1.15;
    const spinRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.024, 8, 32), pal.mirrorChrome);
    spinRing2.position.y = 1.15;
    poseAuraGrp.add(spinRing1, spinRing2);
    poseAuraGrp.userData = { spinRing1, spinRing2 };

    const glyphChars = ['ゴ', 'ゴ', '✦', '★', 'ゴ', '✦'];
    for (let gi = 0; gi < glyphChars.length; gi++) {
      const tex = createJoJoGlyphTexture(glyphChars[gi], gi % 2 === 0 ? '#ffd66b' : '#ff6b8b', '#9b1322');
      const spMat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.28, // Cuts out transparent quad background in GTAOPass -> ZERO dark boxes!
        opacity: 0.96,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(spMat);
      sp.scale.set(0.42, 0.42, 1);
      poseAuraGrp.add(sp);
      poseGlyphs.push({ sprite: sp, angle: (gi / glyphChars.length) * Math.PI * 2, baseY: 0.7 + (gi % 3) * 0.55, phase: gi * 1.1 });
    }
    container.add(poseAuraGrp);

    // Tailored Wild West Fringed Riding Chaps on thighs + Gold Starburst Kneepads + Boot Spurs!
    for (const [idx, ub] of [[0, upLegL], [1, upLegR]]) {
      if (!ub) continue;
      const chap = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 8.8, 34, 10, 1, true, -0.8, 2.2), pal.saddleLeather);
      chap.position.set(idx === 0 ? 2 : -2, -16, 1);
      chap.rotation.y = idx === 0 ? 0.5 : -2.1;
      ub.add(chap);
    }
    for (const lb of [lowLegL, lowLegR]) {
      if (!lb) continue;
      const kStar = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), pal.goldCouture);
      kStar.scale.set(1, 1, 0.35);
      kStar.position.set(0, 4, 9.0);
      lb.add(kStar);
      // Gilded Western Boot Spur mounted snugly onto the heel counter
      const spur = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.55, 6, 12), pal.goldCouture);
      spur.position.set(0, -34, -5.2);
      spur.rotation.y = Math.PI / 2;
      lb.add(spur);
    }

    if (hipsBone) {
      // Authentic Double-Buckled Wild West Gunbelt + Twin Holsters + Spinning Emerald-Gold Steel Balls!
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 18.2, 6.2, 16), pal.darkLeather);
      belt.position.set(0, 2, 0);
      belt.scale.set(1.05, 1.0, 0.82);
      hipsBone.add(belt);
      const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(4.8, 0), pal.goldCouture);
      buckle.scale.set(1.3, 0.95, 0.45);
      buckle.position.set(0, 2, 16.5);
      hipsBone.add(buckle);

      steelBallMat = new THREE.MeshStandardMaterial({
        color: 0x44f288,
        emissive: 0x18a64e,
        emissiveIntensity: 0.75,
        metalness: 0.92,
        roughness: 0.14,
      });

      for (const s of [-1, 1]) {
        const holster = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.1, 18, 8), pal.saddleLeather);
        holster.position.set(s * 18.5, -6, 3.5);
        holster.rotation.z = s * 0.16;
        hipsBone.add(holster);
        // Signature Steel-Ball-Run circular brushed-brass Meridian cradle + spinning Steel Ball!
        const disc = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.85, 8, 18), pal.goldCouture);
        disc.position.set(s * 21.0, 0.5, 4.2);
        disc.rotation.y = Math.PI / 2;
        hipsBone.add(disc);

        const sBall = new THREE.Mesh(new THREE.SphereGeometry(5.0, 14, 10), steelBallMat);
        sBall.position.set(s * 21.0, 0.5, 4.2);
        const sBand = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.55, 6, 16), pal.goldCouture);
        sBall.add(sBand);
        hipsBone.add(sBall);
        hipSteelBalls.push(sBall);
      }
    }

    container.add(model);
    controller = new CharacterActionController(model, soldierGltf.animations, { isPlayer: true, pal });
  } catch (err) {
    console.warn('Failed to load Xbot.glb:', err);
  }

  let spinRatioNow = 0.45;

  return {
    mesh: container,
    get controller() { return controller; },
    setSpinCharge(ratio) {
      spinRatioNow = Math.max(0, Math.min(1, ratio));
      if (steelBallMat) {
        const overReady = spinRatioNow >= 0.65;
        steelBallMat.emissive.setHex(overReady ? 0xd9ff4d : 0x18a64e);
        steelBallMat.emissiveIntensity = overReady ? 1.85 : 0.45 + spinRatioNow * 0.9;
      }
    },
    triggerAction(name, dur = 1.35) { if (controller) controller.triggerUpperAction(name, dur); },
    triggerJoJoPose(dur = 2.4) {
      if (controller) controller.triggerUpperAction('EMOTE_POSE', dur);
      poseAuraTimer = dur;
    },
    triggerStumble(dur = 0.65) { if (controller) controller.triggerStumble(dur); },
    updateAnimation(dt, speed, isGrounded, isRiding, turnRate = 0, isDodging = false, windStrength = 0.55, isCrouching = false, isAiming = false, beatPulse = 0) {
      if (!controller) return;
      const t = performance.now() * 0.001;
      // Drive real GPU Vertex-Shader Fluid Cloth Mantle & Shoulder Sash!
      clothUniforms.uClothTime.value = t;
      clothUniforms.uClothWind.value = damp(clothUniforms.uClothWind.value, windStrength + (isDodging ? 1.4 : 0), 6, dt);
      clothUniforms.uClothSpeed.value = damp(clothUniforms.uClothSpeed.value, speed + (isDodging ? 8.0 : 0), 8, dt);
      clothUniforms.uClothTurn.value = damp(clothUniforms.uClothTurn.value, THREE.MathUtils.clamp(turnRate, -3.0, 3.0), 8, dt);

      // Spin Silas's hip Steel Balls proportional to Golden Spin meter + gallop speed!
      const ballSpinRate = (1.8 + spinRatioNow * 7.5 + speed * 0.45) * dt;
      for (let i = 0; i < hipSteelBalls.length; i++) {
        hipSteelBalls[i].rotation.x += ballSpinRate * (i === 0 ? 1 : -1);
        hipSteelBalls[i].rotation.y += ballSpinRate * 0.7;
      }

      // Update JoJo Golden-Spin Pose Aura & Floating Editorial Glyphs
      if (poseAuraGrp) {
        if (poseAuraTimer > 0) {
          poseAuraTimer = Math.max(0, poseAuraTimer - dt);
          poseAuraGrp.visible = true;
          const fade = Math.min(1, poseAuraTimer * 1.8);
          const { spinRing1, spinRing2 } = poseAuraGrp.userData;
          const ringScale = 1.0 + beatPulse * 0.08;
          spinRing1.scale.setScalar(ringScale);
          spinRing1.rotation.x = t * 2.6;
          spinRing1.rotation.y = t * 1.8;
          spinRing2.rotation.y = -t * 3.1;
          spinRing2.rotation.z = t * 1.4;
          for (const g of poseGlyphs) {
            const a = g.angle + t * 0.75;
            const r = 0.95 + Math.sin(t * 2.2 + g.phase) * 0.14;
            g.sprite.position.set(Math.cos(a) * r, g.baseY + ((t * 0.65 + g.phase) % 1.2), Math.sin(a) * r);
            g.sprite.material.opacity = fade * (0.75 + Math.sin(t * 6.0 + g.phase) * 0.25);
          }
        } else {
          poseAuraGrp.visible = false;
        }
      }
      controller.update(dt, { speed, isGrounded, isCrouching, isRiding, isDodging, isAiming, turnRate });
    },
  };
}

/**
 * HERO HORSE — ARGENTUM (Sculptural Equine Couture!)
 *  - Real sculpted Horse.glb morph-target gallop animation
 *  - Mirror-Chrome musculature + Draped Imperial-Crimson & Gold Caparison Saddle-Cloth
 *  - Sculpted Saddle-Leather & Gold Western Saddle + Chest Meridian Medallion Crest
 */
export async function createChromeHorse(mats) {
  const container = new THREE.Group();
  const bodyPivot = new THREE.Group();
  container.add(bodyPivot);
  const pal = createCouturePalette();
  if (mats && mats.saddleLeatherPBR) pal.saddleLeather = mats.saddleLeatherPBR;

  let mixer = null;

  try {
    const gltf = await gltfLoader.loadAsync('./assets/models/sourced/Horse.glb');
    const model = gltf.scene;
    model.scale.setScalar(0.0115);

    model.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = true;
      ch.receiveShadow = true;
      if (ch.geometry && !ch.geometry.attributes.normal) ch.geometry.computeVertexNormals();
      // Biomechanical Dark Weathered Titanium-Steel Equine Musculature (NOT smooth liquid chrome!)
      ch.material = (mats && mats.oxidisedSteel) ? mats.oxidisedSteel : pal.satinTitanium;
    });
    bodyPivot.add(model);

    // AUTHENTIC WESTERN SADDLE, BLANKET, STIRRUPS, SADDLEBAGS, CINCH & BRIDLE/REINS!
    // Positioned flush ON TOP of Horse.glb's back (y = 1.54m at scale 0.0115)
    const tack = new THREE.Group();
    tack.position.set(0, 1.54, 0.02);

    // Embroidered Imperial-Crimson Under-Blanket tucked cleanly beneath #636 SBR Racing Saddle Pad
    const blanketGeo = new THREE.CylinderGeometry(0.35, 0.37, 0.74, 16, 1, true, -Math.PI * 0.40, Math.PI * 0.80);
    blanketGeo.rotateX(Math.PI / 2);
    blanketGeo.rotateZ(Math.PI);
    const blanket = new THREE.Mesh(blanketGeo, pal.imperialCrimson);
    blanket.position.set(0, -0.32, -0.02);
    tack.add(blanket);

    // Contoured Leather Saddle Tree, Skirt, High Cantle & Sculpted Western Horn/Pommel
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.62), pal.saddleLeather);
    seat.position.set(0, 0.06, -0.02);
    seat.castShadow = true; tack.add(seat);
    const pommelBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, 0.14, 12), pal.saddleLeather);
    pommelBase.position.set(0, 0.13, 0.25); tack.add(pommelBase);
    const hornStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.050, 0.13, 10), pal.saddleLeather);
    hornStem.position.set(0, 0.22, 0.26); hornStem.rotation.x = 0.22; tack.add(hornStem);
    const hornCap = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.046, 0.034, 12), pal.oxidisedBrass);
    hornCap.position.set(0, 0.28, 0.28); tack.add(hornCap);
    const cantle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.15, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8), pal.saddleLeather);
    cantle.position.set(0, 0.14, -0.25); cantle.rotation.x = -0.32; tack.add(cantle);

    // Flush-Fitted Belly Cinch Girth Strap + Hanging Leather Stirrup Fenders, Iron Stirrups & Twin Saddlebags!
    const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 8, 22), pal.darkLeather);
    cinch.position.set(0, -0.30, 0.06);
    cinch.scale.set(0.96, 1.0, 0.88);
    tack.add(cinch);
    for (const s of [-1, 1]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.48, 0.16), pal.saddleLeather);
      fender.position.set(s * 0.35, -0.26, 0.03); fender.rotation.z = s * 0.08; tack.add(fender);
      const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.015, 6, 14), pal.oxidisedBrass);
      stirrup.position.set(s * 0.37, -0.54, 0.01); stirrup.rotation.y = Math.PI / 2; tack.add(stirrup);
      // Twin Leather Saddlebags resting cleanly on upper rear flanks
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.26), pal.darkLeather);
      bag.position.set(s * 0.32, -0.10, -0.34); bag.rotation.z = s * 0.12; tack.add(bag);
      const bagBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.055), pal.goldCouture);
      bagBuckle.position.set(s * 0.32, -0.07, -0.34); tack.add(bagBuckle);
    }

    // Breastcollar Strap + Curved Draped Leather Reins (hugging the neck cleanly!)
    const breastStrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 8, 18, Math.PI), pal.darkLeather);
    breastStrap.position.set(0, -0.28, 0.50); breastStrap.rotation.x = Math.PI / 2; tack.add(breastStrap);
    const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 18), pal.goldCouture);
    chestRing.position.set(0, -0.28, 0.72); tack.add(chestRing);
    for (const s of [-1, 1]) {
      const reinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.09, 0.24, 0.28),
        new THREE.Vector3(s * 0.14, 0.16, 0.52),
        new THREE.Vector3(s * 0.12, 0.28, 0.76),
      ]);
      const rein = new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 12, 0.011, 6, false), pal.darkLeather);
      tack.add(rein);
      // Legendary Mechanical Cavalry Horse: Articulated Brass Shoulder Joint Ring + Subtle Meridian Flank Conduit!
      const shRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 16), pal.oxidisedBrass);
      shRing.rotation.y = Math.PI / 2;
      shRing.position.set(s * 0.25, -0.34, 0.44);
      tack.add(shRing);
    }
    // Armored Brushed-Steel Chamfron Crest on Argentum's Forehead (Saber Rider × Horizon!)
    const chamfron = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.08), pal.oxidisedBrass);
    chamfron.position.set(0, 0.34, 0.96);
    chamfron.rotation.x = 0.38;
    tack.add(chamfron);
    bodyPivot.add(tack);

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      mixer.clipAction(gltf.animations[0]).play();
    }
  } catch (err) {
    console.warn('Failed to load Horse.glb:', err);
  }

  let idleTime = 0;
  let terrainPitch = 0;
  let terrainRoll = 0;
  let riderBob = 0;
  let riderPitch = 0;
  let animTime = 0.40; // Grounded compact 4-hoof stance frame of Horse.glb (minY = 0.000!)
  const horseBrain = new HorseBrain();
  const CLIP_DUR = 1.5;

  // Measured Horse.glb morph-target aerial suspension curve (peaks +0.435m at t=0.80s)
  function getMorphAerialLift(tSec) {
    const p = ((tSec % CLIP_DUR) + CLIP_DUR) % CLIP_DUR;
    return 0.43 * Math.exp(-Math.pow((p - 0.78) / 0.19, 2.0));
  }

  return {
    mesh: container,
    get currentState() { return horseBrain.state; },
    seatOffset: new THREE.Vector3(0, 0.72, -0.02), // Pelvis flush on Western saddle, bent boots inside stirrups
    getRiderMotion() {
      return { yOff: riderBob, pitch: riderPitch, roll: terrainRoll };
    },
    adaptToTerrain(terrainHeightFn, yaw, turnRate, dt) {
      const x = container.position.x, z = container.position.z;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);

      const hFront = terrainHeightFn(x + fx * 1.0, z + fz * 1.0);
      const hBack  = terrainHeightFn(x - fx * 1.0, z - fz * 1.0);
      const hRight = terrainHeightFn(x + rx * 0.45, z + rz * 0.45);
      const hLeft  = terrainHeightFn(x - rx * 0.45, z - rz * 0.45);

      const targetPitch = THREE.MathUtils.clamp(-Math.atan2(hFront - hBack, 2.0), -0.35, 0.35);
      const slopeRoll = THREE.MathUtils.clamp(Math.atan2(hRight - hLeft, 0.9) * 0.5, -0.20, 0.20);
      const turnBank = THREE.MathUtils.clamp(-turnRate * 0.14, -0.24, 0.24);

      terrainPitch = damp(terrainPitch, targetPitch, 8, dt);
      terrainRoll  = damp(terrainRoll, slopeRoll + turnBank, 8, dt);
    },
    updateAnimation(dt, speed, isRiding = false, playerDist = 99) {
      idleTime += dt;
      if (!mixer) return;
      const hb = horseBrain.update(dt, idleTime, speed, isRiding, playerDist);
      if (speed < 0.45) {
        // Smoothly settle back to the grounded compact stance (t=0.40s, minY=0.000) — NEVER freeze in mid-air leap!
        let diff = 0.40 - (animTime % CLIP_DUR);
        if (diff > CLIP_DUR * 0.5) diff -= CLIP_DUR;
        if (diff < -CLIP_DUR * 0.5) diff += CLIP_DUR;
        animTime = ((animTime + diff * Math.min(1, dt * 7.5)) % CLIP_DUR + CLIP_DUR) % CLIP_DUR;
        mixer.setTime(animTime);
        const liftComp = getMorphAerialLift(animTime);
        bodyPivot.position.y = -liftComp + hb.breathe * 0.010;
        bodyPivot.scale.set(1.0 + hb.breathe * 0.012, 1.0 + hb.breathe * 0.010, 1.0);
        bodyPivot.rotation.x = damp(bodyPivot.rotation.x, terrainPitch + hb.pitchBias * 0.6, 5, dt);
        bodyPivot.rotation.y = damp(bodyPivot.rotation.y, hb.yawBias * 0.6, 4, dt);
        bodyPivot.rotation.z = damp(bodyPivot.rotation.z, terrainRoll + hb.rollBias, 5, dt);
        riderBob = bodyPivot.position.y + 0.02;
        riderPitch = terrainPitch + hb.pitchBias * 0.25;
      } else {
        animTime = (animTime + dt * hb.timeScale) % CLIP_DUR;
        mixer.setTime(animTime);
        const phase = (animTime / CLIP_DUR) * Math.PI * 2.0;
        const speedNorm = Math.min(1, speed / 22.0);
        // Cancel excessive aerial suspension so hooves always stay grounded during walk/trot & realistic at gallop!
        const aerialLift = getMorphAerialLift(animTime);
        const groundClamp = THREE.MathUtils.lerp(0.92, 0.58, speedNorm);
        const pivotY = -aerialLift * groundClamp;
        const gallopPitch = Math.cos(phase) * (0.010 + speedNorm * 0.036);
        bodyPivot.position.y = pivotY;
        bodyPivot.scale.set(1, 1, 1);
        bodyPivot.rotation.x = damp(bodyPivot.rotation.x, terrainPitch + gallopPitch, 10, dt);
        bodyPivot.rotation.y = damp(bodyPivot.rotation.y, 0, 8, dt);
        bodyPivot.rotation.z = damp(bodyPivot.rotation.z, terrainRoll, 8, dt);
        riderBob = pivotY + Math.sin(phase - 0.35) * (0.015 + speedNorm * 0.035);
        riderPitch = terrainPitch + gallopPitch * 0.50;
      }
    },
  };
}

const NPC_PATROLS = {
  sheriff:       [{ x: 11.8, z: -14.8 }, { x: 8.5, z: -8.5 }, { x: 4.5, z: -14.2 }],
  drifter:       [{ x: 5.8, z: -1.8 }, { x: 6.2, z: 4.5 }, { x: -4.8, z: 4.8 }, { x: -5.5, z: -2.2 }],
  bounty_hunter: [{ x: -7.5, z: -24.0 }, { x: -1.5, z: -31.5 }, { x: -9.5, z: -30.0 }],
  stable_keeper: [{ x: 28.2, z: -11.5 }, { x: 25.5, z: -17.0 }, { x: 30.5, z: -16.5 }],
};

/**
 * Builds 8 distinct Haute-Couture Frontier NPCs (starting with redesigned Hero NPC Sheriff Vance Alloy!)
 * with collision-safe autonomous patrol routines.
 */
export function createChromeNPC(spec, mats) {
  const pal = createCouturePalette();

  const roleLook = {
    sheriff:       { body: pal.marshalCobalt,   joint: pal.ivorySilk,      hat: pal.obsidianVelvet, scarf: pal.goldCouture },
    saloon_keeper: { body: pal.imperialCrimson, joint: pal.goldCouture,    hat: pal.ivorySilk,      scarf: pal.goldCouture },
    merchant:      { body: pal.ochreWool,       joint: pal.darkLeather,    hat: pal.saddleLeather,  scarf: pal.oxidisedBrass },
    blacksmith:    { body: pal.darkGunmetal,    joint: pal.saddleLeather,  hat: pal.darkGunmetal,   scarf: pal.oxidisedBrass },
    bounty_hunter: { body: pal.obsidianVelvet,  joint: pal.marshalCobalt,  hat: pal.obsidianVelvet, scarf: pal.imperialCrimson },
    drifter:       { body: pal.ochreWool,       joint: pal.ivorySilk,      hat: pal.saddleLeather,  scarf: pal.imperialCrimson },
    stable_keeper: { body: pal.saddleLeather,   joint: pal.ochreWool,      hat: pal.darkLeather,    scarf: pal.oxidisedBrass },
    stranger:      { body: pal.mirrorChrome,    joint: pal.obsidianVelvet, hat: pal.mirrorChrome,   scarf: pal.goldCouture },
  }[spec.id] || { body: pal.satinTitanium, joint: pal.obsidianVelvet, hat: pal.darkLeather, scarf: pal.oxidisedBrass };

  const root = new THREE.Group();
  const baseScale = spec.scale || 1.0;
  const sx = spec.id === 'blacksmith' ? 1.22 : spec.id === 'drifter' ? 0.88 : spec.id === 'bounty_hunter' ? 0.90 : spec.id === 'sheriff' ? 1.02 : 0.96;
  const sy = spec.id === 'drifter' ? 1.15 : spec.id === 'bounty_hunter' ? 1.14 : spec.id === 'sheriff' ? 1.12 : spec.id === 'stranger' ? 1.16 : spec.id === 'blacksmith' ? 1.04 : 1.02;
  root.scale.set(sx * baseScale, sy * baseScale, sx * baseScale);

  let npcCtrl = null;

  // Use real clothed skeletal Soldier.glb rig for ALL 7 Frontier Town inhabitants
  // (eliminates sphere-and-cylinder Xbot mannequins in town! Only Aurelius in Redchrome Canyon stays chrome apparition.)
  const useSoldierRig = spec.id !== 'stranger' && cachedSoldier;

  if (useSoldierRig) {
    const model = SkeletonUtils.clone(cachedSoldier.scene);
    model.rotation.y = Math.PI;
    const tintMap = {
      sheriff:       0x6d8ec4, // Marshal cobalt
      saloon_keeper: 0xb85c66, // Imperial rose-crimson
      merchant:      0xc4a472, // Warm ochre linen
      blacksmith:    0x5a524c, // Soot-darkened iron & leather
      bounty_hunter: 0x454e5e, // Slate charcoal
      drifter:       0xb59160, // Dusty desert tan
      stable_keeper: 0x8f6b4a, // Saddle brown
    };
    const tint = tintMap[spec.id] || 0x9aa4b0;
    model.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = true;
      ch.receiveShadow = true;
      if (ch.material) {
        ch.material = ch.material.clone();
        ch.material.color.setHex(tint);
        ch.material.roughness = Math.max(0.35, ch.material.roughness ?? 0.72);
        ch.material.metalness = spec.id === 'blacksmith' ? 0.35 : 0.12;
      }
    });
    const hb = model.getObjectByName('mixamorigHead');
    const sb = model.getObjectByName('mixamorigSpine2');
    const armLNpc = model.getObjectByName('mixamorigLeftArm');
    const armRNpc = model.getObjectByName('mixamorigRightArm');
    if (hb) {
      if (spec.hatStyle !== 'visor') {
        const hat = cachedCoutureHat ? cachedCoutureHat.clone(true) : buildCoutureHat(roleLook.hat, pal.goldCouture, pal.mirrorChrome, spec.hatStyle);
        hat.position.set(0, 21.5, 1.0);
        hat.scale.setScalar(spec.hatStyle === 'wide' ? 128 : 116);
        hb.add(hat);
      }
      if (spec.hasGlowEyes) {
        const visor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.5, 4.5), mats.glowCyan);
        visor.position.set(0, 10, 10);
        hb.add(visor);
      }
      if (spec.id === 'bounty_hunter') {
        const monocle = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.7, 6, 14), mats.glowAmber || pal.goldCouture);
        monocle.position.set(-4.2, 10.5, 11.2);
        hb.add(monocle);
      } else if (spec.id === 'merchant') {
        const loupe = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 2.4, 12), pal.goldCouture);
        loupe.rotation.x = Math.PI / 2;
        loupe.position.set(4.2, 10.4, 11.2);
        hb.add(loupe);
      }
    }
    if (sb) {
      const woolMat = (mats && mats.gothicWool) ? mats.gothicWool : pal.obsidianVelvet;
      const canvasMat = (mats && mats.agedCanvas) ? mats.agedCanvas : pal.ochreWool;
      if (spec.id === 'sheriff') {
        // Gothic Frontier Marshal: high wool collar, sweeping cobalt capelet, gold epaulettes & lawman star
        const mCollar = new THREE.Mesh(new THREE.CylinderGeometry(16, 14, 11, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5), woolMat);
        mCollar.position.set(0, 17, -1); mCollar.rotation.y = Math.PI; sb.add(mCollar);
        const mCape = new THREE.Mesh(new THREE.CylinderGeometry(16, 28, 42, 14, 1, true, -Math.PI * 0.45, Math.PI * 0.90), pal.marshalCobalt);
        mCape.position.set(0, -10, -7); mCape.rotation.y = Math.PI; mCape.rotation.x = 0.12; sb.add(mCape);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(6.2, 0), pal.goldCouture);
        star.scale.set(1, 1, 0.3); star.position.set(-8, 9, 14.5); sb.add(star);
        for (const ab of [armLNpc, armRNpc]) {
          if (!ab) continue;
          const ep = new THREE.Mesh(new THREE.BoxGeometry(14, 3.8, 10), pal.goldCouture);
          ep.position.set(0, 7.5, 0);
          ab.add(ep);
        }
      } else if (spec.id === 'blacksmith') {
        // Heavy saddle-leather blacksmith apron + brass forge pack
        const apron = new THREE.Mesh(new THREE.BoxGeometry(24, 38, 3), (mats && mats.saddleLeatherPBR) || pal.saddleLeather);
        apron.position.set(0, -4, 14); sb.add(apron);
        const pack = new THREE.Mesh(new THREE.BoxGeometry(26, 32, 14), pal.oxidisedBrass);
        pack.position.set(0, 5, -16); pack.castShadow = true; sb.add(pack);
      } else if (spec.id === 'drifter') {
        // Weathered canvas frontier poncho-capelet
        const poncho = new THREE.Mesh(new THREE.CylinderGeometry(15, 26, 18, 14, 1, true), canvasMat);
        poncho.position.set(0, 9, 0); sb.add(poncho);
      } else if (spec.id === 'bounty_hunter') {
        // Crimson hunter scarf + asymmetric shoulder drape
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(15.2, 3.8, 8, 18), pal.imperialCrimson);
        scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 14.8, 0.5); sb.add(scarf);
      } else if (spec.id === 'saloon_keeper' && cachedCoutureCoat) {
        const stole = cachedCoutureCoat.clone(true);
        stole.position.set(0, 5, -2); stole.scale.setScalar(94); sb.add(stole);
      }
    }
    root.add(model);
    npcCtrl = new CharacterActionController(model, cachedSoldier.animations, { isPlayer: false, pal });
  } else if (cachedXbot) {
    const model = SkeletonUtils.clone(cachedXbot.scene);
    model.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = true;
      ch.receiveShadow = true;
      const mn = (ch.material?.name || '').toLowerCase();
      ch.material = mn.includes('joint') ? roleLook.joint : roleLook.body;
    });

    const headBone = model.getObjectByName('mixamorigHead');
    const spineBone = model.getObjectByName('mixamorigSpine2');
    const armL = model.getObjectByName('mixamorigLeftArm');
    const armR = model.getObjectByName('mixamorigRightArm');

    if (headBone) {
      if (spec.hatStyle !== 'visor') {
        const hat = cachedCoutureHat ? cachedCoutureHat.clone(true) : buildCoutureHat(roleLook.hat, pal.goldCouture, pal.mirrorChrome, spec.hatStyle);
        hat.position.set(0, 17.5, 1.5);
        hat.scale.setScalar(116);
        headBone.add(hat);
      }
      if (spec.hasGlowEyes) {
        const visor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.5, 4.5), mats.glowCyan);
        visor.position.set(0, 9.5, 9.8);
        headBone.add(visor);
      }
      if (spec.hatStyle === 'halo') {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(42, 2.6, 12, 32), pal.goldCouture);
        halo.position.set(0, 26, -4);
        halo.rotation.x = Math.PI * 0.42;
        headBone.add(halo);
      }
    }

    if (spineBone) {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(15.5, 4.4, 8, 18), roleLook.scarf);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 14.5, 1);
      spineBone.add(scarf);

      // HERO NPC — SHERIFF VANCE ALLOY: Theatrical Broad-Shouldered Marshal Mantle & Gold Epaulettes!
      if (spec.id === 'sheriff') {
        const mantle = new THREE.Mesh(
          new THREE.CylinderGeometry(18, 34, 58, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.90),
          pal.marshalCobalt
        );
        mantle.position.set(0, -14, -7);
        mantle.rotation.y = Math.PI;
        mantle.rotation.x = 0.14;
        mantle.castShadow = true;
        spineBone.add(mantle);

        const star = new THREE.Mesh(new THREE.OctahedronGeometry(6.8, 0), pal.goldCouture);
        star.scale.set(1, 1, 0.3);
        star.position.set(-9, 8, 13.5);
        spineBone.add(star);

        for (const ab of [armL, armR]) {
          if (!ab) continue;
          const ep = new THREE.Mesh(new THREE.BoxGeometry(16, 4.5, 12), pal.goldCouture);
          ep.position.set(0, 8, 0);
          ab.add(ep);
        }
      }

      if (spec.id === 'blacksmith') {
        const pack = new THREE.Mesh(new THREE.BoxGeometry(28, 34, 16), pal.oxidisedBrass);
        pack.position.set(0, 5, -15);
        pack.castShadow = true;
        spineBone.add(pack);
      }
    }

    root.add(model);
    npcCtrl = new CharacterActionController(model, cachedXbot.animations, { isPlayer: false, pal });
  }

  const brain = new NPCBrain(spec.id, new THREE.Vector3(spec.x || 0, 0, spec.z || 0));
  let lastT = 0;
  let actionCooldown = 0;

  return {
    mesh: root,
    get currentState() { return brain.currentState; },
    reactToPlayerWave() {
      if (npcCtrl) npcCtrl.triggerUpperAction('WAVE', 1.6);
    },
    updateIdle(t, idx, playerPos = null, physics = null, isTalking = false) {
      const dt = Math.min(0.05, Math.max(0, t - lastT));
      lastT = t;
      if (actionCooldown > 0) actionCooldown -= dt;

      const dir = brain.update(dt, t, root.position, playerPos, isTalking);
      let moveSpd = 0;

      if (dir.moveTarget && dir.speed > 0) {
        const dx = dir.moveTarget.x - root.position.x;
        const dz = dir.moveTarget.z - root.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3) {
          moveSpd = dir.speed;
          root.position.x += (dx / d) * moveSpd * dt;
          root.position.z += (dz / d) * moveSpd * dt;
          if (physics) {
            physics.resolveHorizontal(root.position, 0.55, root.position.y, 0.75);
            root.position.y = physics.getSupportHeight(root.position.x, root.position.z, root.position.y, 0.75);
          }
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          root.rotation.y += diff * Math.min(1, dt * 5.5);
        }
      } else if (dir.lookPos) {
        const targetYaw = Math.atan2(dir.lookPos.x - root.position.x, dir.lookPos.z - root.position.z);
        let diff = targetYaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 4.5);
      }

      // Contextual NPC Acting Gestures driven by NPCBrain FSM!
      if (dir.armAction && actionCooldown <= 0 && npcCtrl) {
        if (dir.armAction === 'WORK') {
          npcCtrl.triggerUpperAction('INTERACT', 1.6);
          actionCooldown = 2.4;
        } else if (dir.armAction === 'WAVE' || dir.armAction === 'SALUTE') {
          npcCtrl.triggerUpperAction('WAVE', 1.4);
          actionCooldown = 4.5;
          brain.greetCooldown = 8.0;
        } else if (dir.armAction === 'GESTURE') {
          npcCtrl.triggerUpperAction('EMOTE_POSE', 1.5);
          actionCooldown = 4.2;
        }
      }

      let lookYaw = dir.headYawBias || 0;
      const distToPlayer = playerPos ? Math.hypot(playerPos.x - root.position.x, playerPos.z - root.position.z) : 999;
      if (playerPos && distToPlayer < 9.5) {
        let rel = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z) - root.rotation.y;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        lookYaw = rel;
      }

      if (npcCtrl) {
        npcCtrl.update(dt, {
          speed: moveSpd,
          isGrounded: true,
          isCrouching: (spec.id === 'bounty_hunter' && moveSpd < 0.1 && !isTalking),
          lookYaw,
        });
      }
    },
  };
}

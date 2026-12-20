import * as THREE from 'three';

/**
 * CHROME FRONTIER — Modular Frontier Architecture Kit (Section 4)
 * Reusable, structurally convincing Wild West × Metallic Civilisation building components:
 *  - Timber frames, beams, posts & iron base shoes
 *  - Recessed 6-pane mullioned windows with sills & shutters
 *  - Porch / veranda bays with diagonal knee-braces & corrugated overhangs
 *  - Stepped Western false-front parapets with beveled brushed-steel cornices
 *  - Pitched corrugated-iron gable roofs with timber rafters
 */

export function createTimberPost(mats, height = 3.8, width = 0.24, withIronShoe = true) {
  const grp = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), mats.darkTimber);
  post.position.y = height * 0.5;
  post.castShadow = true;
  post.receiveShadow = true;
  grp.add(post);

  if (withIronShoe) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.28, width + 0.08), mats.rustedIron);
    shoe.position.y = 0.14;
    grp.add(shoe);
    const capBracket = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.14, width + 0.06), mats.oxidisedSteel || mats.darkGunmetal);
    capBracket.position.y = height - 0.07;
    grp.add(capBracket);
  }
  return grp;
}

export function createKneeBrace(mats, length = 0.92, thickness = 0.13) {
  const brace = new THREE.Mesh(new THREE.BoxGeometry(thickness, length, thickness), mats.agedTimber);
  brace.rotation.x = 0.72;
  brace.castShadow = true;
  return brace;
}

export function createMullionedWindow(mats, { width = 1.4, height = 1.85, shutters = true } = {}) {
  const grp = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, height + 0.28, 0.22), mats.darkTimber);
  grp.add(frame);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.16), mats.glowAmber);
  glass.position.z = -0.01;
  grp.add(glass);

  // 6-pane wooden mullions
  const mV = new THREE.Mesh(new THREE.BoxGeometry(0.07, height + 0.04, 0.25), mats.darkTimber);
  mV.position.z = 0.03;
  grp.add(mV);
  for (const frac of [-0.18, 0.18]) {
    const mH = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.065, 0.25), mats.darkTimber);
    mH.position.set(0, height * frac, 0.03);
    grp.add(mH);
  }

  // Deep timber sill + header lintel
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.52, 0.13, 0.34), mats.agedTimber);
  sill.position.set(0, -height * 0.5 - 0.14, 0.08);
  grp.add(sill);
  const header = new THREE.Mesh(new THREE.BoxGeometry(width + 0.44, 0.14, 0.28), mats.darkTimber);
  header.position.set(0, height * 0.5 + 0.16, 0.04);
  grp.add(header);

  if (shutters) {
    const shW = width * 0.32;
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(shW, height + 0.12, 0.09), mats.peelingPaintTimber || mats.darkTimber);
      sh.position.set(s * (width * 0.5 + 0.16 + shW * 0.5), 0, 0.04);
      grp.add(sh);
    }
  }
  return grp;
}

export function createPorchBay(mats, { width = 9.0, depth = 3.0, height = 3.7, postCount = 4, addLight = false } = {}) {
  const grp = new THREE.Group();
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, depth + 0.3), mats.rustedIron);
  roof.position.set(0, height, depth * 0.5);
  roof.rotation.x = 0.14;
  roof.castShadow = true;
  roof.receiveShadow = true;
  grp.add(roof);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.22, 0.24), mats.satinSteel);
  fascia.position.set(0, height - 0.15, depth + 0.12);
  grp.add(fascia);

  for (let i = 0; i < postCount; i++) {
    const px = -width * 0.45 + (i / Math.max(1, postCount - 1)) * (width * 0.90);
    const post = createTimberPost(mats, height - 0.15, 0.24, true);
    post.position.set(px, 0, depth);
    grp.add(post);

    const brace = createKneeBrace(mats, 0.92);
    brace.position.set(px, height - 0.62, depth - 0.35);
    grp.add(brace);
  }

  if (addLight) {
    const pt = new THREE.PointLight(0xffb662, 2.8, 12, 1.7);
    pt.position.set(0, height - 0.6, depth * 0.55);
    grp.add(pt);
  }
  return grp;
}

export function createWesternParapet(mats, { width = 8.4, height = 2.1, depth = 0.42 } = {}) {
  const grp = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mats.darkTimber);
  wall.castShadow = true;
  wall.receiveShadow = true;
  grp.add(wall);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.32, 0.28, depth + 0.16), mats.satinChrome);
  cornice.position.y = height * 0.5 + 0.12;
  grp.add(cornice);

  for (const s of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.88, depth + 0.12), mats.agedTimber);
    finial.position.set(s * (width * 0.5 - 0.1), height * 0.5 + 0.36, 0);
    grp.add(finial);
  }
  return grp;
}

export function createGabledCorrugatedRoof(mats, { width = 8.4, depth = 7.4, rise = 2.0 } = {}) {
  const grp = new THREE.Group();
  const slopeLen = Math.hypot(width * 0.5 + 0.4, rise);
  const angle = Math.atan2(rise, width * 0.5);
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.18, depth + 0.6), mats.rustedIron);
    panel.position.set(s * width * 0.25, rise * 0.5, 0);
    panel.rotation.z = -s * angle;
    panel.castShadow = true;
    panel.receiveShadow = true;
    grp.add(panel);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, depth + 0.7), mats.oxidisedSteel || mats.darkGunmetal);
  ridge.position.y = rise + 0.08;
  grp.add(ridge);
  return grp;
}

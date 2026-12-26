import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { batchStaticGroup } from './staticBatcher.js';
import { createFrontierSignTexture } from '../systems/proceduralTextures.js';

function placeProp(parent, geology, key, x, y, z, rotY = 0, scale = 1.0) {
  const src = geology && geology[key];
  if (!src) return null;
  const inst = src.clone(true);
  inst.position.set(x, y, z);
  inst.rotation.y = rotY;
  inst.scale.setScalar(scale);
  inst.traverse((c) => { if (c.isMesh) c.userData.noBatch = true; });
  parent.add(inst);
  return inst;
}

function localToWorld(cx, cz, rotY, lx, lz) {
  const cos = Math.cos(rotY), sin = Math.sin(rotY);
  return { x: cx + lx * cos + lz * sin, z: cz - lx * sin + lz * cos };
}

/**
 * Builds a hollow, seamlessly enterable 4-wall room with a real walkable doorway on +Z,
 * registering exact wall colliders around the doorway (never blocking the entrance!)
 * and returning an animated hinged door + interactive prop list.
 */
function buildHollowRoom(parentGrp, physics, mats, {
  parentX, parentZ, parentRotY, baseY, floorY,
  centerZ, width, depth, height, doorWidth = 2.6,
  wallMat, trimMat, isDoubleDoor = false, doorsOut, animatables
}) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const wallT = 0.34;
  const sideW = (width - doorWidth) * 0.5;

  const addWall = (lx, lz, w, d, h, yOff = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(lx, floorY + yOff + h * 0.5, lz);
    m.castShadow = true; m.receiveShadow = true;
    parentGrp.add(m);
    if (yOff < 1.5) {
      const wp = localToWorld(parentX, parentZ, parentRotY, lx, lz);
      physics.addSolidBox({ cx: wp.x, cz: wp.z, halfW: w * 0.5 + 0.08, halfD: d * 0.5 + 0.08, rotY: parentRotY, minY: baseY, maxY: baseY + floorY + h });
    }
  };

  // Back wall (-Z), Left wall (-X), Right wall (+X)
  addWall(0, centerZ - hd, width, wallT, height);
  addWall(-hw, centerZ, wallT, depth, height);
  addWall( hw, centerZ, wallT, depth, height);
  // Front wall (+Z) split left & right around open doorway + header lintel above door!
  addWall(-hw + sideW * 0.5, centerZ + hd, sideW, wallT, height);
  addWall( hw - sideW * 0.5, centerZ + hd, sideW, wallT, height);
  addWall(0, centerZ + hd, doorWidth + 0.4, wallT, height - 2.9, 2.9);

  // Interior hardwood floor, dark timber baseboards, exposed ceiling rafters & ceiling slab
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.12, depth - 0.1), mats.agedTimber);
  floor.position.set(0, floorY + 0.04, centerZ); floor.receiveShadow = true; parentGrp.add(floor);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.24, depth + 0.4), trimMat);
  roof.position.set(0, floorY + height + 0.1, centerZ); roof.castShadow = true; parentGrp.add(roof);
  // Exposed timber ceiling rafters (authentic Wild West interior architecture!)
  for (let r = -1; r <= 1; r++) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(width - 0.4, 0.22, 0.24), mats.darkTimber);
    rafter.position.set(0, floorY + height - 0.12, centerZ + r * (depth * 0.30));
    parentGrp.add(rafter);
  }
  // Framed interior doorway casing
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.95, 0.42), mats.darkTimber);
    jamb.position.set(s * (doorWidth * 0.5 + 0.06), floorY + 1.48, centerZ + hd);
    parentGrp.add(jamb);
  }

  // Warm interior point light casting cozy amber bounce across timber walls & props
  const lamp = new THREE.PointLight(0xffb45c, 4.4, 16, 1.6);
  lamp.position.set(0, floorY + height - 1.15, centerZ);
  parentGrp.add(lamp);

  // Working Hinged / Swinging Door(s) — returned in excludePivots so static batcher keeps them animated!
  const doorPivots = [];
  const doorWorld = localToWorld(parentX, parentZ, parentRotY, 0, centerZ + hd);
  if (isDoubleDoor) {
    const pivots = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group();
      piv.position.set(s * (doorWidth * 0.5 - 0.05), floorY + 0.35, centerZ + hd);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.46, 1.85, 0.10), mats.darkTimber);
      leaf.position.set(-s * (doorWidth * 0.23), 0.95, 0);
      leaf.castShadow = true;
      piv.add(leaf);
      parentGrp.add(piv);
      pivots.push({ piv, side: s });
      doorPivots.push(piv);
    }
    const doorObj = { x: doorWorld.x, z: doorWorld.z, isOpen: false, angle: 0 };
    doorsOut.push(doorObj);
    animatables.push((dt) => {
      const target = doorObj.isOpen ? 1.35 : 0;
      doorObj.angle = THREE.MathUtils.lerp(doorObj.angle, target, Math.min(1, dt * 7));
      for (const p of pivots) p.piv.rotation.y = -p.side * doorObj.angle;
    });
  } else {
    const piv = new THREE.Group();
    piv.position.set(-doorWidth * 0.5 + 0.06, floorY, centerZ + hd);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.12, 2.75, 0.12), mats.darkTimber);
    leaf.position.set(doorWidth * 0.5 - 0.06, 1.38, 0);
    leaf.castShadow = true;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mats.goldChrome);
    knob.position.set(doorWidth - 0.32, 1.25, 0.12);
    piv.add(leaf, knob);
    parentGrp.add(piv);
    doorPivots.push(piv);
    const doorObj = { x: doorWorld.x, z: doorWorld.z, isOpen: false, angle: 0 };
    doorsOut.push(doorObj);
    animatables.push((dt) => {
      const target = doorObj.isOpen ? -1.45 : 0;
      doorObj.angle = THREE.MathUtils.lerp(doorObj.angle, target, Math.min(1, dt * 7));
      piv.rotation.y = doorObj.angle;
    });
  }
  return doorPivots;
}

/**
 * Builds the 4 seamlessly enterable interior spaces (Saloon, General Store, Sheriff Office, Foundry Workshop)
 * AND 4 distinct Frontier Outbuildings (Equipment Shed, Assay Storage, Workshop Annex, Stagecoach Transport Depot).
 */
export function buildInteriorsAndOutbuildings(scene, physics, mats, geology, animatables) {
  const doors = [];
  const interactiveProps = [];

  const registerProp = (id, label, toastMsg, wx, wz, soundFreq = 587, extra = {}) => {
    interactiveProps.push({ id, label, toastMsg, x: wx, z: wz, soundFreq, ...extra });
  };

  // =========================================================================
  // 1. THE MERCURY GRAND SALOON — ENTERABLE INTERIOR (-24, 6, rotY = PI*0.44)
  // =========================================================================
  {
    const sx = -24, sz = 6, sRot = Math.PI * 0.44;
    const sy = getTerrainHeight(sx, sz);
    const deckH = 0.95;
    const grp = new THREE.Group();
    grp.position.set(sx, sy, sz);
    grp.rotation.y = sRot;

    const doorPivots = buildHollowRoom(grp, physics, mats, {
      parentX: sx, parentZ: sz, parentRotY: sRot, baseY: sy, floorY: deckH,
      centerZ: -1.6, width: 11.8, depth: 7.8, height: 4.8, doorWidth: 2.8,
      wallMat: mats.agedTimber, trimMat: mats.rustedIron, isDoubleDoor: true,
      doorsOut: doors, animatables,
    });

    // Hanging Authored Blender Wagon-Wheel Brass Chandelier!
    placeProp(grp, geology, 'hero_chandelier', 0, deckH + 3.45, -1.5, 0, 1.0);

    // Mahogany & Brass Bar Counter + Real Curated CC0 Barstools, Poker Tables, Lanterns & Barrels!
    const bar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.15, 0.95), mats.darkTimber);
    bar.position.set(0, deckH + 0.58, -3.6); bar.castShadow = true; grp.add(bar);
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.08, 1.1), mats.oxidisedBrass);
    barTop.position.set(0, deckH + 1.18, -3.6); grp.add(barTop);
    for (let i = -1.5; i <= 1.5; i += 1.0) {
      placeProp(grp, geology, 'prop_stool_03', i * 1.6, deckH + 0.08, -2.55, Math.PI, 0.92);
    }
    placeProp(grp, geology, 'prop_barrel', 4.3, deckH + 0.08, -4.4, 0.4, 0.95);
    placeProp(grp, geology, 'prop_lantern_01', 1.8, deckH + 1.22, -3.6, 0.2, 0.95);

    // 2 Curated CC0 Wooden Frontier Poker Tables + Lanterns
    for (const tx of [-3.4, 3.4]) {
      placeProp(grp, geology, 'prop_table_02', tx, deckH + 0.08, -0.4, tx * 0.4, 1.05);
      placeProp(grp, geology, 'prop_lantern_01', tx, deckH + 0.92, -0.4, 0, 0.85);
    }
    // Crimson woven saloon runner rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 5.2), mats.crimsonChrome);
    rug.position.set(0, deckH + 0.10, -0.6); grp.add(rug);

    // Interactive Chrome Player-Piano (west wall)
    const piano = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.45, 2.2), mats.darkTimber);
    piano.position.set(-4.9, deckH + 0.72, -1.8); grp.add(piano);
    const keys = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 1.9), mats.polishedSilver);
    keys.position.set(-4.35, deckH + 0.88, -1.8); grp.add(keys);
    const pw = localToWorld(sx, sz, sRot, -4.4, -1.8);
    registerProp('saloon_piano', 'Play Chrome Player-Piano', 'SALOON PLAYER-PIANO · FRONTIER RIFF', pw.x, pw.z, 659, { isPiano: true });

    batchStaticGroup(grp, new Set(doorPivots));
    scene.add(grp);
  }

  // =========================================================================
  // 2. THE SILVER EXCHANGE — ENTERABLE GENERAL STORE (-19, -20, rotY = PI*0.22)
  // =========================================================================
  {
    const gx = -19, gz = -20, gRot = Math.PI * 0.22;
    const gy = getTerrainHeight(gx, gz);
    const dockH = 0.85;
    const grp = new THREE.Group();
    grp.position.set(gx, gy, gz);
    grp.rotation.y = gRot;

    const doorPivots = buildHollowRoom(grp, physics, mats, {
      parentX: gx, parentZ: gz, parentRotY: gRot, baseY: gy, floorY: dockH,
      centerZ: -0.8, width: 11.4, depth: 7.2, height: 4.8, doorWidth: 2.5,
      wallMat: mats.agedTimber, trimMat: mats.rustedIron, isDoubleDoor: false,
      doorsOut: doors, animatables,
    });
    placeProp(grp, geology, 'hero_chandelier', 0, dockH + 3.45, -0.8, 0.3, 0.92);

    // Assaying Counter + Leather Counter Mat + Brass Balance Scale + Curated CC0 Lantern, Crates & Barrels!
    const counter = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.05, 0.9), mats.darkTimber);
    counter.position.set(0, dockH + 0.52, -2.5); grp.add(counter);
    const cMat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.03, 0.65), mats.saddleLeatherPBR || mats.agedTimber);
    cMat.position.set(0, dockH + 1.06, -2.5); grp.add(cMat);
    const scaleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.55, 10), mats.goldChrome);
    scaleBase.position.set(0.8, dockH + 1.32, -2.5); grp.add(scaleBase);
    const scaleArm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.05), mats.satinChrome);
    scaleArm.position.set(0.8, dockH + 1.56, -2.5); grp.add(scaleArm);
    placeProp(grp, geology, 'prop_lantern_01', -1.8, dockH + 1.06, -2.5, 0.4, 0.95);
    placeProp(grp, geology, 'prop_crate', -3.6, dockH + 0.08, -2.8, 0.2, 0.85);
    placeProp(grp, geology, 'prop_barrel', 3.7, dockH + 0.08, -2.7, 0.9, 0.88);
    for (const sx of [-4.8, 4.8]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.8, 4.4), mats.darkTimber);
      shelf.position.set(sx, dockH + 1.4, -0.8); grp.add(shelf);
    }
    const sw = localToWorld(gx, gz, gRot, 0.8, -2.2);
    registerProp('store_scale', 'Inspect Silver Assay Scale', 'ASSAY SCALE · MERIDIAN ORE READS WEIGHTLESS', sw.x, sw.z, 740);

    batchStaticGroup(grp, new Set(doorPivots));
    scene.add(grp);
  }

  // =========================================================================
  // 3. SHERIFF'S OFFICE — ENTERABLE INTERIOR (16, -22, rotY = -0.45)
  // =========================================================================
  {
    const bx = 16, bz = -22, bRot = -0.45;
    const by = getTerrainHeight(bx, bz);
    const baseH = 0.75;
    const grp = new THREE.Group();
    grp.position.set(bx, by, bz);
    grp.rotation.y = bRot;

    const doorPivots = buildHollowRoom(grp, physics, mats, {
      parentX: bx, parentZ: bz, parentRotY: bRot, baseY: by, floorY: baseH,
      centerZ: 0.0, width: 7.4, depth: 7.0, height: 4.4, doorWidth: 2.3,
      wallMat: mats.rustedIron, trimMat: mats.darkGunmetal, isDoubleDoor: false,
      doorsOut: doors, animatables,
    });
    placeProp(grp, geology, 'hero_chandelier', 0, baseH + 3.05, 0, 0.5, 0.78);

    // Sculpted Blender Sheriff's Desk (drawers, brass pulls, ledger, inkwell) + Curated CC0 Lantern & Stool!
    placeProp(grp, geology, 'hero_desk', -1.4, baseH + 0.08, -1.6, 0, 1.0);
    placeProp(grp, geology, 'prop_lantern_01', -0.65, baseH + 0.94, -1.55, 0.3, 0.85);
    placeProp(grp, geology, 'prop_stool_03', -1.45, baseH + 0.08, -2.55, 0.2, 0.92);

    // Jail Cell Bars + Horizontal Iron Crossbars + Brass Lock Plate (East rear corner)
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 8), mats.darkGunmetal);
      bar.position.set(1.0 + i * 0.42, baseH + 1.8, -0.4); grp.add(bar);
    }
    for (const cy of [1.1, 2.5]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.09, 0.12), mats.darkGunmetal);
      cross.position.set(2.05, baseH + cy, -0.4); grp.add(cross);
    }
    const cot = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.9), mats.agedTimber);
    cot.position.set(2.2, baseH + 0.22, -2.4); grp.add(cot);

    const wantedTex = createFrontierSignTexture('WANTED', 'THE CLOCKWORK OUTLAW · $5,000', {
      bg: '#3a2a1a', border: '#c49852', fg: '#f7ebd2', accent: '#d9534f',
    });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.05, 0.12),
      new THREE.MeshStandardMaterial({ map: wantedTex, roughness: 0.85, metalness: 0.05 })
    );
    board.position.set(-1.4, baseH + 2.1, -3.25); grp.add(board);
    const bw = localToWorld(bx, bz, bRot, -1.4, -2.2);
    registerProp('sheriff_bounty', 'Inspect Bounty Board', 'WANTED · THE CLOCKWORK OUTLAW — REDCHROME CANYON', bw.x, bw.z, 523);

    batchStaticGroup(grp, new Set(doorPivots));
    scene.add(grp);
  }

  // =========================================================================
  // 4. GIDEON'S FOUNDRY WORKSHOP — INTERACTIVE BENCH & GEAR PRESS (24, 15)
  // =========================================================================
  {
    const fx = 24, fz = 15, fRot = -0.35;
    const fy = getTerrainHeight(fx, fz);
    const terraceH = 1.25;
    const grp = new THREE.Group();
    grp.position.set(fx, fy, fz);
    grp.rotation.y = fRot;

    // Open-Bay Timber & Rusted-Iron Workshop Bay on the west half of Foundry Terrace
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.24, 6.2), mats.rustedIron);
    roof.position.set(-5.2, terraceH + 3.8, -3.5); roof.rotation.x = 0.10; roof.castShadow = true; grp.add(roof);
    for (const [px, pz] of [[-8.8, -6.2], [-1.6, -6.2], [-8.8, -0.8], [-1.6, -0.8]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), mats.darkTimber);
      p.position.set(px, terraceH + 1.9, pz); p.castShadow = true; grp.add(p);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.95, 1.1), mats.darkTimber);
    bench.position.set(-5.4, terraceH + 0.48, -5.4); grp.add(bench);
    placeProp(grp, geology, 'prop_tool_chest', -4.2, terraceH + 0.96, -5.4, 0.2, 0.88);
    placeProp(grp, geology, 'prop_stool_03', -5.4, terraceH + 0.02, -4.2, Math.PI, 0.9);
    const press = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.8, 12), mats.oxidisedBrass);
    press.position.set(-7.6, terraceH + 0.9, -4.8); grp.add(press);
    const prW = localToWorld(fx, fz, fRot, -6.8, -4.8);
    registerProp('foundry_press', 'Operate Meridian Gear Press', 'GEAR PRESS · HARMONIC CALIBRATION NOMINAL', prW.x, prW.z, 440);

    batchStaticGroup(grp);
    scene.add(grp);
  }

  // =========================================================================
  // 5. FOUR RECONSTRUCTED FRONTIER OUTBUILDINGS (5 Total w/ Hangar Stables!)
  // =========================================================================

  // A. Frontier Equipment Shed (28, -2) — Slanted lean-to rusted-iron roof + tools
  {
    const ex = 27.5, ez = -3.5, ey = getTerrainHeight(ex, ez);
    const shed = new THREE.Group(); shed.position.set(ex, ey, ez); shed.rotation.y = -0.5;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 4.2), mats.rustedIron);
    roof.position.set(0, 3.1, 0); roof.rotation.x = 0.18; roof.castShadow = true; shed.add(roof);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.2, 0.22), mats.agedTimber);
    back.position.set(0, 1.6, -1.9); back.castShadow = true; shed.add(back);
    for (const sx of [-2.5, 2.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), mats.darkTimber);
      post.position.set(sx, 1.4, 1.8); shed.add(post);
    }
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 8, 18), mats.mirrorChrome);
    wheel.position.set(-1.4, 0.78, -1.4); shed.add(wheel);
    scene.add(shed);
    physics.addSolidBox({ cx: ex, cz: ez, halfW: 2.8, halfD: 2.0, rotY: -0.5, minY: ey, maxY: ey + 3.5 });
  }

  // B. Assay Storage Building (-29, -11) — Timber & corrugated-iron freight warehouse
  {
    const sx = -29, sz = -10, sy = getTerrainHeight(sx, sz);
    const store = new THREE.Group(); store.position.set(sx, sy, sz); store.rotation.y = 0.35;
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 5.4), mats.agedTimber);
    body.position.y = 2.1; body.castShadow = true; body.receiveShadow = true; store.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.0, 4), mats.rustedIron);
    roof.rotation.y = Math.PI / 4; roof.position.y = 5.2; roof.castShadow = true; store.add(roof);
    const barnDoor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.2), mats.darkTimber);
    barnDoor.position.set(0, 1.6, 2.72); store.add(barnDoor);
    scene.add(store);
    physics.addSolidBox({ cx: sx, cz: sz, halfW: 3.7, halfD: 2.8, rotY: 0.35, minY: sy, maxY: sy + 6 });
  }

  // C. Foundry Workshop Annex (35, 21) — Riveted gunmetal boiler & steam pipes
  {
    const ax = 35, az = 21, ay = getTerrainHeight(ax, az);
    const annex = new THREE.Group(); annex.position.set(ax, ay, az); annex.rotation.y = -0.35;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 5.6, 16), mats.darkGunmetal);
    boiler.rotation.z = Math.PI / 2; boiler.position.y = 2.1; boiler.castShadow = true; annex.add(boiler);
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16), mats.glowAmber);
    gauge.rotation.x = Math.PI / 2; gauge.position.set(0, 2.3, 1.82); annex.add(gauge);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 6.2, 10), mats.oxidisedBrass);
    pipe.position.set(1.8, 4.5, 0); annex.add(pipe);
    scene.add(annex);
    physics.addSolidBox({ cx: ax, cz: az, halfW: 3.0, halfD: 2.0, rotY: -0.35, minY: ay, maxY: ay + 6 });
  }

  // D. Stagecoach Transport Depot (-12, 23) — Cantilevered canopy + Chrome-Wheeled Frontier Wagon!
  {
    const dx = -12.5, dz = 22.5, dy = getTerrainHeight(dx, dz);
    const depot = new THREE.Group(); depot.position.set(dx, dy, dz); depot.rotation.y = 0.2;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.24, 4.6), mats.mirrorChrome);
    canopy.position.set(0, 3.9, 0); canopy.castShadow = true; depot.add(canopy);
    for (const px of [-3.4, 3.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 3.9, 10), mats.darkGunmetal);
      col.position.set(px, 1.95, -1.8); col.castShadow = true; depot.add(col);
    }
    // Parked Chrome-Wheeled Frontier Wagon
    const wagonBed = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 1.8), mats.darkTimber);
    wagonBed.position.set(0, 1.15, 0); wagonBed.castShadow = true; depot.add(wagonBed);
    for (const wx of [-1.2, 1.2]) {
      for (const wz of [-1.0, 1.0]) {
        const wh = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 16), mats.mirrorChrome);
        wh.position.set(wx, 0.58, wz); depot.add(wh);
      }
    }
    scene.add(depot);
    physics.addSolidBox({ cx: dx, cz: dz, halfW: 2.1, halfD: 1.3, rotY: 0.2, minY: dy, maxY: dy + 2.2 });
    registerProp('transport_depot', 'Check Stagecoach Timetable', 'NEXT MERIDIAN EXPRESS · DELAYED BY MAGNETIC STORM', dx + 3.2, dz + 1.5, 587);
  }

  return { doors, interactiveProps };
}

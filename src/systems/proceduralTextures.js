import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Synthesizes gritty, sun-bleached peeling slate-teal painted frontier timber planks
 * (albedo + bump + roughness) so wooden facades show real board seams, nail heads,
 * chipped paint revealing raw weathered oak underneath, and desert grime streaks.
 */
export function createPeelingPaintPlanksTextures(seed = 1042) {
  const rng = mulberry32(seed);
  const size = 512;
  const colC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const ctx = colC.getContext('2d');
  const btx = bumpC.getContext('2d');
  const rtx = roughC.getContext('2d');

  // Base raw sun-bleached oak wood under-layer
  ctx.fillStyle = '#9a744e';
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#707070';
  btx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#dcdcdc';
  rtx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const plankH = size / plankCount;

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    // Slight per-board paint fade variation (weathered frontier slate-teal)
    const hueShift = Math.floor((rng() - 0.5) * 18);
    const r = Math.max(95, Math.min(155, 118 + hueShift));
    const g = Math.max(135, Math.min(185, 162 + hueShift));
    const b = Math.max(142, Math.min(192, 170 + hueShift));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y0 + 2, size, plankH - 3);

    // Paint layer slightly proud of raw wood on bump map, smoother on roughness
    btx.fillStyle = '#a8a8a8';
    btx.fillRect(0, y0 + 2, size, plankH - 3);
    rtx.fillStyle = '#b4b4b4';
    rtx.fillRect(0, y0 + 2, size, plankH - 3);

    // Subtle horizontal wood grain fibers pressing through paint
    for (let gLine = 0; gLine < 26; gLine++) {
      const gy = y0 + 4 + rng() * (plankH - 8);
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(42,30,20,0.14)' : 'rgba(220,235,235,0.10)';
      ctx.lineWidth = 1 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.33, gy + (rng() - 0.5) * 4, size * 0.66, gy + (rng() - 0.5) * 4, size, gy);
      ctx.stroke();

      btx.strokeStyle = 'rgba(255,255,255,0.14)';
      btx.lineWidth = 1;
      btx.beginPath();
      btx.moveTo(0, gy);
      btx.lineTo(size, gy);
      btx.stroke();
    }

    // Chipped / peeling paint patches revealing warm raw timber & rough grain
    const chipCount = 5 + Math.floor(rng() * 7);
    for (let c = 0; c < chipCount; c++) {
      const cx = rng() * size;
      const cy = y0 + 5 + rng() * (plankH - 12);
      const cw = 14 + rng() * 58;
      const ch = 6 + rng() * 18;
      ctx.fillStyle = rng() > 0.35 ? '#8f6944' : '#6f4e32';
      ctx.fillRect(cx, cy, cw, ch);
      // Bright curled paint edge highlight
      ctx.strokeStyle = 'rgba(215, 232, 232, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, cy, cw, ch);

      btx.fillStyle = '#525252';
      btx.fillRect(cx, cy, cw, ch);
      rtx.fillStyle = '#efefef';
      rtx.fillRect(cx, cy, cw, ch);
    }

    // Vertical board butt-joint + rusted iron nail heads
    const jointX = Math.floor((0.18 + rng() * 0.68) * size);
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(jointX, y0, 3, plankH);
    btx.fillStyle = '#181818';
    btx.fillRect(jointX, y0, 3, plankH);

    for (const nx of [jointX - 10, jointX + 12]) {
      for (const ny of [y0 + 14, y0 + plankH - 14]) {
        ctx.fillStyle = '#3b2416';
        ctx.beginPath(); ctx.arc(nx, ny, 2.4, 0, Math.PI * 2); ctx.fill();
        // Rust streak below nail
        ctx.fillStyle = 'rgba(130, 62, 26, 0.35)';
        ctx.fillRect(nx - 1.2, ny + 2, 2.4, 9 + rng() * 8);
      }
    }

    // Deep dark recessed horizontal plank seam
    ctx.fillStyle = '#251a12';
    ctx.fillRect(0, y0, size, 3);
    btx.fillStyle = '#141414';
    btx.fillRect(0, y0, size, 3);
    rtx.fillStyle = '#ffffff';
    rtx.fillRect(0, y0, size, 3);
  }

  // Subtle vertical rain/dust weathering streaks across entire facade
  for (let s = 0; s < 36; s++) {
    const sx = rng() * size;
    const sw = 4 + rng() * 14;
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(40, 32, 24, 0.16)');
    grad.addColorStop(0.5, 'rgba(186, 146, 94, 0.08)');
    grad.addColorStop(1, 'rgba(196, 152, 92, 0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, 0, sw, size);
  }

  const wrap = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: wrap(colC, true),
    bumpMap: wrap(bumpC, false),
    roughnessMap: wrap(roughC, false),
  };
}

/**
 * Gritty riveted brushed-steel & dust-grouted frontier plaza plate texture
 * so Sun-Dial Plaza reads as constructed industrial frontier plates, not smooth plastic.
 */
export function createPlazaPlateTextures(seed = 2077) {
  const rng = mulberry32(seed);
  const size = 512;
  const colC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const ctx = colC.getContext('2d');
  const btx = bumpC.getContext('2d');
  const rtx = roughC.getContext('2d');

  ctx.fillStyle = '#adb4bc';
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#909090';
  btx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#787878';
  rtx.fillRect(0, 0, size, size);

  const grid = 4;
  const cell = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const x0 = gx * cell, y0 = gy * cell;
      const v = 156 + Math.floor((rng() - 0.5) * 28);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
      ctx.fillRect(x0 + 3, y0 + 3, cell - 6, cell - 6);

      // Fine brushed directional scuffs
      for (let k = 0; k < 28; k++) {
        ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(40,45,52,0.14)';
        ctx.lineWidth = 1;
        const sx = x0 + 6 + rng() * (cell - 12);
        const sy = y0 + 6 + rng() * (cell - 12);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rng() - 0.5) * 34, sy + (rng() - 0.5) * 10);
        ctx.stroke();
      }

      // Corner rivets
      for (const rx of [x0 + 10, x0 + cell - 10]) {
        for (const ry of [y0 + 10, y0 + cell - 10]) {
          ctx.fillStyle = '#5c646d';
          ctx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); ctx.fill();
          btx.fillStyle = '#e8e8e8';
          btx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); btx.fill();
        }
      }

      // Sand-filled plate seam grooves
      ctx.strokeStyle = '#9c7d52';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 1, y0 + 1, cell - 2, cell - 2);
      btx.strokeStyle = '#202020';
      btx.lineWidth = 4;
      btx.strokeRect(x0 + 1, y0 + 1, cell - 2, cell - 2);
      rtx.strokeStyle = '#f2f2f2';
      rtx.lineWidth = 5;
      rtx.strokeRect(x0 + 1, y0 + 1, cell - 2, cell - 2);
    }
  }

  // Wind-drifted ochre sand patches across the metal plates
  for (let d = 0; d < 42; d++) {
    const dx = rng() * size, dy = rng() * size, dr = 14 + rng() * 44;
    const grad = ctx.createRadialGradient(dx, dy, 2, dx, dy, dr);
    grad.addColorStop(0, 'rgba(196, 152, 96, 0.34)');
    grad.addColorStop(1, 'rgba(196, 152, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(dx, dy, dr, 0, Math.PI * 2); ctx.fill();

    const rGrad = rtx.createRadialGradient(dx, dy, 2, dx, dy, dr);
    rGrad.addColorStop(0, 'rgba(245, 245, 245, 0.75)');
    rGrad.addColorStop(1, 'rgba(245, 245, 245, 0.0)');
    rtx.fillStyle = rGrad;
    rtx.beginPath(); rtx.arc(dx, dy, dr, 0, Math.PI * 2); rtx.fill();
  }

  const wrap = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: wrap(colC, true),
    bumpMap: wrap(bumpC, false),
    roughnessMap: wrap(roughC, false),
  };
}

/**
 * Hand-painted weathered Wild West architectural signboard texture!
 */
export function createFrontierSignTexture(title, subtitle = '', {
  bg = '#2d1e15',
  border = '#c7974a',
  fg = '#f0dec0',
  accent = '#d89b42',
} = {}) {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  const rng = mulberry32(title.length * 911 + 37);

  // Dark weathered plank background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(0, i * 40, 512, 2);
  }
  // Subtle wood grain
  for (let i = 0; i < 38; i++) {
    ctx.strokeStyle = 'rgba(255,220,175,0.06)';
    ctx.lineWidth = 1.5;
    const y = rng() * 160;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }

  // Double Western ornamental frame + corner rivets
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 128);
  for (const [rx, ry] of [[24, 24], [488, 24], [24, 136], [488, 136]]) {
    ctx.fillStyle = border;
    ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill();
  }

  // Main Western slab-serif lettering
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.font = 'bold 46px Georgia, "Times New Roman", serif';
  ctx.fillText(title, 259, subtitle ? 67 : 83);
  ctx.fillStyle = fg;
  ctx.fillText(title, 256, subtitle ? 64 : 80);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(subtitle, 256, 114);
  }

  // Gritty dust/paint-chip wear over typography
  for (let s = 0; s < 55; s++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(45,30,21,0.35)' : 'rgba(198,158,104,0.16)';
    ctx.fillRect(rng() * 512, rng() * 160, 4 + rng() * 18, 2 + rng() * 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Soft radial wispy dust-cloud sprite texture for footstep puffs, hoof trails & sandflows.
 */
export function createSoftDustTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const rng = mulberry32(8881);
  ctx.clearRect(0, 0, 128, 128);

  for (let i = 0; i < 6; i++) {
    const ox = 64 + (rng() - 0.5) * 26;
    const oy = 64 + (rng() - 0.5) * 26;
    const r = 28 + rng() * 28;
    const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, r);
    grad.addColorStop(0, 'rgba(232, 198, 148, 0.42)');
    grad.addColorStop(0.55, 'rgba(214, 174, 118, 0.18)');
    grad.addColorStop(1, 'rgba(196, 152, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stylized JoJo / Steel Ball Run-inspired floating manga/editorial pose glyph texture!
 */
export function createJoJoGlyphTexture(glyph = 'ゴ', fillHex = '#ffd66b', glowHex = '#d92648') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Hiragino Kaku Gothic ProN", "Arial Black", sans-serif';

  // Bold editorial shadow + crimson outer glow + thick black ink outline + gold fill
  ctx.save();
  ctx.translate(64, 68);
  ctx.rotate(-0.14);
  ctx.shadowColor = glowHex;
  ctx.shadowBlur = 16;
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#120810';
  ctx.strokeText(glyph, 0, 0);
  ctx.fillStyle = fillHex;
  ctx.fillText(glyph, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 19th-Century Library-of-Congress-inspired weathered woodblock Western broadsides & industrial placards.
 * Authentic sun-faded newsprint stock, slab-serif hierarchy, ornamental rules, and rust tack stains.
 */
export function createWesternBroadsideTexture(variant = 0) {
  const c = makeCanvas(256, 360);
  const ctx = c.getContext('2d');
  const rng = mulberry32(4109 + variant * 131);

  const specs = [
    {
      banner: 'WANTED',
      sub: 'DEAD OR DISMANTLED',
      title: 'IRON SPUR',
      detail: '$2,500 SILVER BOUNTY',
      foot: 'MARSHAL VANCE · QUICKSILVER GULCH',
      accent: '#7a1c18',
    },
    {
      banner: 'MERIDIAN RAIL',
      sub: 'LINE 04 SUSPENDED',
      title: 'VIADUCT COLLAPSE',
      detail: 'ALL CARRIAGES HALTED',
      foot: 'BY ORDER OF SILVER EXCHANGE',
      accent: '#1e2c3a',
    },
    {
      banner: 'CAUTION',
      sub: 'HIGH PRESSURE BOILER',
      title: '400 PSI STEAM',
      detail: 'VENT VALVES AT NOON',
      foot: "GIDEON'S BLAST FOUNDRY · SEC. 2",
      accent: '#6b3a12',
    },
    {
      banner: 'ASSAY NOTICE',
      sub: 'REWARD FOR MERCURY SHARDS',
      title: 'BRING RELICS',
      detail: 'TOP WEIGHT PAID IN COIN',
      foot: 'SILVER EXCHANGE · NORTH PLAZA',
      accent: '#28362a',
    },
  ];
  const s = specs[variant % specs.length];

  // Aged sun-yellowed cotton rag broadside paper
  ctx.fillStyle = '#d7c39c';
  ctx.fillRect(0, 0, 256, 360);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(92,66,38,0.09)' : 'rgba(248,236,208,0.12)';
    ctx.fillRect(rng() * 256, rng() * 360, 4 + rng() * 24, 3 + rng() * 14);
  }
  // Coffee/water edge foxing
  const edgeGrad = ctx.createRadialGradient(128, 180, 60, 128, 180, 210);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(72,46,22,0.42)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 256, 360);

  // Heavy double woodblock border
  ctx.strokeStyle = '#241810';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 340);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 220, 324);

  // Header band
  ctx.fillStyle = s.accent;
  ctx.fillRect(22, 24, 212, 54);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ebdcb8';
  ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
  ctx.fillText(s.banner, 128, 52);

  // Sub-header & ornamental divider
  ctx.fillStyle = '#241810';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(s.sub, 128, 98);
  ctx.fillRect(34, 114, 188, 3);

  // Central woodcut emblem / silhouette box
  ctx.strokeStyle = '#2c1e14';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 128, 172, 92);
  ctx.fillStyle = 'rgba(36, 24, 16, 0.14)';
  ctx.fillRect(42, 128, 172, 92);
  // Stylized geometric frontier star/gear emblem
  ctx.save();
  ctx.translate(128, 174);
  ctx.strokeStyle = s.accent;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
    ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.restore();

  // Headline & detail
  ctx.fillStyle = '#1b120c';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(s.title, 128, 250);
  ctx.fillStyle = s.accent;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(s.detail, 128, 282);

  ctx.fillStyle = '#241810';
  ctx.fillRect(34, 302, 188, 2);
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(s.foot, 128, 322);

  // Corner rust tack marks
  for (const [tx, ty] of [[20, 20], [236, 20], [20, 340], [236, 340]]) {
    ctx.fillStyle = '#4e2712';
    ctx.beginPath(); ctx.arc(tx, ty, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

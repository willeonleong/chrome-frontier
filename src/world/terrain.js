/**
 * Deterministic multi-district heightmap & branching trail network for Chrome Frontier (520m x 520m).
 * - Quicksilver Gulch (Radial Multi-District Hub around 0,0, radius ~52m)
 * - Sulphur Dunes (East & South rolling dunes + locomotive wreckage)
 * - Redchrome Canyon (North-West elevated sandstone ridges, watch-bridge & overlook)
 * - Mirage Relay Outpost (North-East meridian crater plateau)
 */

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

/**
 * Returns 0..1 indicating how strongly (x, z) lies on a packed dusty trail or town plaza.
 * Used for vertex-color blending on the desert terrain.
 */
export function getTrailFactor(x, z) {
  // Central Sun-Dial Plaza & district ring
  const plazaDist = Math.hypot(x, z);
  let f = 1 - smoothstep(14, 24, plazaDist);

  // Branching frontier trails radiating organically from the hub
  const segments = [
    // South arrival road
    [0, 14, 2, 48],
    [2, 48, -6, 92],
    // West Saloon Crescent loop
    [-8, 6, -22, 6],
    [-22, 6, -18, -20],
    [-18, -20, 0, -18],
    // East Foundry & Stables connector
    [10, 8, 26, 14],
    [26, 14, 72, 35],
    [10, -10, 26, -16],
    [26, -16, 68, -58],
    [68, -58, 115, -105],
    // North Canyon Gate highway -> Redchrome Canyon
    [0, -14, 0, -48],
    [0, -48, -44, -74],
    [-44, -74, -95, -95],
  ];

  for (let i = 0; i < segments.length; i++) {
    const [ax, az, bx, bz] = segments[i];
    const d = distToSegment(x, z, ax, az, bx, bz);
    const segF = 1 - smoothstep(3.2, 7.2, d);
    if (segF > f) f = segF;
  }
  return f;
}

export function getTerrainHeight(x, z) {
  // Broad flat-ish basin for the irregular multi-district Quicksilver Gulch hub
  const townDist = Math.hypot(x, z);
  const townFlat = smoothstep(46, 74, townDist);

  // Distance from Mirage Relay Outpost (+115, -105)
  const outpostDist = Math.hypot(x - 115, z + 105);
  const outpostFlat = smoothstep(24, 44, outpostDist);

  // Distance from Canyon Overlook (-95, -95)
  const canyonDist = Math.hypot(x + 95, z + 95);

  // Wind-sculpted desert dunes (asymmetric crests)
  const dune1 = Math.sin(x * 0.024 + z * 0.015) * 2.6;
  const dune2 = Math.cos(x * 0.014 - z * 0.030) * 2.0;
  const dune3 = Math.sin(x * 0.058 + z * 0.048) * 0.55;
  const ridgeSharp = Math.abs(Math.sin(x * 0.019 - z * 0.022)) * 1.1;
  let h = (dune1 + dune2 + dune3 + ridgeSharp - 0.55) * townFlat * outpostFlat;

  // Canyon Overlook elevated plateau (gradual ramp up to ~6.5m)
  const canyonRise = (1 - smoothstep(18, 62, canyonDist)) * 6.5;
  h += canyonRise;

  // Outpost raised meridian plateau
  const outpostPlateau = (1 - smoothstep(24, 48, outpostDist)) * 2.2;
  h += outpostPlateau;

  // Outer world desert rim mountains (visual horizon framing)
  const edgeDist = Math.hypot(x, z);
  if (edgeDist > 185) {
    const edgeT = smoothstep(185, 255, edgeDist);
    h += edgeT * (20 + 9 * Math.sin(Math.atan2(z, x) * 9));
  }

  return h;
}

export function getRegionName(x, z) {
  const townD = Math.hypot(x, z);
  if (townD < 15) return 'SUN-DIAL PLAZA';
  if (townD < 52) {
    if (x < -8 && z > -28) return 'SALOON CRESCENT';
    if (x > 10 && z > -2) return 'FOUNDRY TERRACE';
    if (x > 8 && z <= -2) return 'BASTION & STABLES RIDGE';
    return 'QUICKSILVER GULCH';
  }
  if (Math.hypot(x - 115, z + 105) < 42) return 'MIRAGE RELAY OUTPOST';
  if (Math.hypot(x + 95, z + 95) < 62) return 'REDCHROME CANYON';
  return 'SULPHUR DUNES';
}

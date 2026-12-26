import * as THREE from 'three';

/**
 * Authored 7-Condition Time-of-Day & Weather Lighting Director for CHROME FRONTIER.
 * Ends permanent high-noon lighting with 7 cohesive Gothic Industrial Western conditions:
 *  0. GOLDEN HOUR     (Default: low 18° warm key, long dramatic shadows, cool sky fill)
 *  1. DUSTY AFTERNOON (36° warm desert sun, dusty ochre horizon haze)
 *  2. HARSH NOON      (64° overhead sun, crisp short shadows, bright Goegap HDRI)
 *  3. COPPER SUNSET   (9° blazing copper-red horizon, violet zenith, warm practical lamps)
 *  4. STORM FRONT     (Heavy ochre-slate overcast, surging wind, dense dust fog)
 *  5. BLUE HOUR       (Post-sunset twilight cobalt/indigo sky, glowing amber town lamps!)
 *  6. MOONLIT NIGHT   (Silver-blue moonlight, stars & Meridian arc, high-contrast warm lamps!)
 */

export const ATMOSPHERE_MOODS = [
  {
    id: 'sbr',
    name: 'STEEL BALL RUN',
    isAraki: true,
    accentHex: '#d9ff4d',
    secondaryHex: '#ff3b8d',
    // Araki / Steel Ball Run signature electric violet × magenta-coral × molten gold palette!
    zenith:  new THREE.Color(0x1b0b40),
    midSky:  new THREE.Color(0xb0286e),
    horizon: new THREE.Color(0xffb52e),
    sunCol:  new THREE.Color(0xffe066),
    sunElev: 16,
    sunAzim: 118,
    sunInt:  4.9,
    hemiSky: new THREE.Color(0x28d6e8),
    hemiGnd: new THREE.Color(0x3a1438),
    hemiInt: 0.72,
    fogCol:  new THREE.Color(0x8a3a6a),
    fogDen:  0.0030,
    exposure: 0.98,
    envInt:  0.88,
    windMul: 1.35,
    practicalMul: 1.95,
    meridianGlow: 0.85,
    arakiRibbon: 1.0,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'morioh',
    name: 'MORIOH // 1999',
    isAraki: true,
    accentHex: '#e6ff3f',
    secondaryHex: '#ff66a8',
    // Iconic DIU trippy acid-lemon sky × electric lavender × sakura rose shadows
    zenith:  new THREE.Color(0x6e42d6),
    midSky:  new THREE.Color(0x9ee645),
    horizon: new THREE.Color(0xff7cb8),
    sunCol:  new THREE.Color(0xfff58a),
    sunElev: 26,
    sunAzim: 132,
    sunInt:  4.4,
    hemiSky: new THREE.Color(0xc8a8ff),
    hemiGnd: new THREE.Color(0x3a2054),
    hemiInt: 0.76,
    fogCol:  new THREE.Color(0x9b72b5),
    fogDen:  0.0028,
    exposure: 0.95,
    envInt:  0.86,
    windMul: 1.15,
    practicalMul: 1.65,
    meridianGlow: 0.55,
    arakiRibbon: 0.85,
    useHdriBg: false,
    useOvercastIbl: false,
  },
  {
    id: 'scary',
    name: 'SCARY MONSTERS',
    isAraki: true,
    accentHex: '#9dff2e',
    secondaryHex: '#ff4226',
    // Toxic emerald-teal × acid chartreuse × crimson-ochre high-contrast dino western
    zenith:  new THREE.Color(0x042b29),
    midSky:  new THREE.Color(0x2d9c6b),
    horizon: new THREE.Color(0xeb4c2a),
    sunCol:  new THREE.Color(0xc8ff4d),
    sunElev: 19,
    sunAzim: 108,
    sunInt:  4.8,
    hemiSky: new THREE.Color(0x4dffb8),
    hemiGnd: new THREE.Color(0x3d1414),
    hemiInt: 0.68,
    fogCol:  new THREE.Color(0x2e6058),
    fogDen:  0.0036,
    exposure: 0.96,
    envInt:  0.82,
    windMul: 1.55,
    practicalMul: 2.05,
    meridianGlow: 0.75,
    arakiRibbon: 0.95,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'd4c',
    name: 'DIRTY DEEDS // D4C',
    isAraki: true,
    accentHex: '#ff4fa3',
    secondaryHex: '#33e6ff',
    // Royal ultramarine × electric cyan × bubblegum magenta dimensional rift
    zenith:  new THREE.Color(0x090f45),
    midSky:  new THREE.Color(0x1680d9),
    horizon: new THREE.Color(0xff4da6),
    sunCol:  new THREE.Color(0x88f7ff),
    sunElev: 22,
    sunAzim: 92,
    sunInt:  4.7,
    hemiSky: new THREE.Color(0xff66cc),
    hemiGnd: new THREE.Color(0x161240),
    hemiInt: 0.74,
    fogCol:  new THREE.Color(0x333b7a),
    fogDen:  0.0032,
    exposure: 0.98,
    envInt:  0.90,
    windMul: 1.45,
    practicalMul: 2.25,
    meridianGlow: 1.15,
    arakiRibbon: 1.1,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'golden',
    name: 'DARK INDUSTRIAL',
    accentHex: '#d9ff4d',
    secondaryHex: '#f2b866',
    // Oppressive Gothic Industrial Western: polluted ochre-slate haze, deep shadows, harsh slanting sun & warm glowing lamps!
    zenith:  new THREE.Color(0x1b2636),
    midSky:  new THREE.Color(0x5a6068),
    horizon: new THREE.Color(0xc79968),
    sunCol:  new THREE.Color(0xffcfa0),
    sunElev: 20,
    sunAzim: 116,
    sunInt:  4.5,
    hemiSky: new THREE.Color(0x5d7894),
    hemiGnd: new THREE.Color(0x4a3828),
    hemiInt: 0.48,
    fogCol:  new THREE.Color(0x8c7762),
    fogDen:  0.0038,
    exposure: 0.90,
    envInt:  0.72,
    windMul: 1.15,
    practicalMul: 1.75,
    meridianGlow: 0.28,
    arakiRibbon: 0.0,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'afternoon',
    name: 'DUSTY AFTERNOON',
    accentHex: '#ffd26b',
    secondaryHex: '#9bc4e8',
    zenith:  new THREE.Color(0x3a6490),
    midSky:  new THREE.Color(0x93abbc),
    horizon: new THREE.Color(0xe6d2b0),
    sunCol:  new THREE.Color(0xfff1d6),
    sunElev: 36,
    sunAzim: 128,
    sunInt:  3.9,
    hemiSky: new THREE.Color(0x9bc4e8),
    hemiGnd: new THREE.Color(0x9c7d5e),
    hemiInt: 0.78,
    fogCol:  new THREE.Color(0xd6c4a8),
    fogDen:  0.0028,
    exposure: 0.92,
    envInt:  0.90,
    windMul: 1.05,
    practicalMul: 0.75,
    meridianGlow: 0.0,
    arakiRibbon: 0.0,
    useHdriBg: false,
  },
  {
    id: 'noon',
    name: 'HARSH NOON',
    accentHex: '#d9ff4d',
    secondaryHex: '#78a9d6',
    zenith:  new THREE.Color(0x285ea0),
    midSky:  new THREE.Color(0x78a9d6),
    horizon: new THREE.Color(0xead6b4),
    sunCol:  new THREE.Color(0xfff8e6),
    sunElev: 64,
    sunAzim: 135,
    sunInt:  3.6,
    hemiSky: new THREE.Color(0xa6d2f8),
    hemiGnd: new THREE.Color(0xb88b56),
    hemiInt: 0.80,
    fogCol:  new THREE.Color(0xdcc296),
    fogDen:  0.0022,
    exposure: 0.90,
    envInt:  1.0,
    windMul: 0.95,
    practicalMul: 0.45,
    meridianGlow: 0.0,
    arakiRibbon: 0.0,
    useHdriBg: true,
  },
  {
    id: 'sunset',
    name: 'COPPER SUNSET',
    accentHex: '#ff964d',
    secondaryHex: '#7c5084',
    zenith:  new THREE.Color(0x22183d),
    midSky:  new THREE.Color(0x943934),
    horizon: new THREE.Color(0xf27e3d),
    sunCol:  new THREE.Color(0xff8c42),
    sunElev: 9,
    sunAzim: 108,
    sunInt:  4.8,
    hemiSky: new THREE.Color(0x7c5084),
    hemiGnd: new THREE.Color(0x5c2c18),
    hemiInt: 0.56,
    fogCol:  new THREE.Color(0xc4603e),
    fogDen:  0.0040,
    exposure: 0.98,
    envInt:  0.78,
    windMul: 0.95,
    practicalMul: 1.65,
    meridianGlow: 0.20,
    arakiRibbon: 0.15,
    useHdriBg: false,
  },
  {
    id: 'storm',
    name: 'STORM FRONT',
    accentHex: '#d2ae82',
    secondaryHex: '#706256',
    zenith:  new THREE.Color(0x242326),
    midSky:  new THREE.Color(0x5e4c3a),
    horizon: new THREE.Color(0x9c764e),
    sunCol:  new THREE.Color(0xd2ae82),
    sunElev: 40,
    sunAzim: 145,
    sunInt:  2.0,
    hemiSky: new THREE.Color(0x706256),
    hemiGnd: new THREE.Color(0x4e3824),
    hemiInt: 0.82,
    fogCol:  new THREE.Color(0x96724c),
    fogDen:  0.0086,
    exposure: 0.88,
    envInt:  0.58,
    windMul: 1.85,
    practicalMul: 1.55,
    meridianGlow: 0.0,
    arakiRibbon: 0.0,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'bluehour',
    name: 'BLUE HOUR',
    accentHex: '#88b4e6',
    secondaryHex: '#ffba66',
    zenith:  new THREE.Color(0x0d1b36),
    midSky:  new THREE.Color(0x243e63),
    horizon: new THREE.Color(0x5c5c78),
    sunCol:  new THREE.Color(0x88b4e6),
    sunElev: 6,
    sunAzim: 102,
    sunInt:  1.4,
    hemiSky: new THREE.Color(0x4b74a8),
    hemiGnd: new THREE.Color(0x2a2422),
    hemiInt: 0.68,
    fogCol:  new THREE.Color(0x2c3c56),
    fogDen:  0.0046,
    exposure: 1.06,
    envInt:  0.52,
    windMul: 0.85,
    practicalMul: 2.35,
    meridianGlow: 0.45,
    arakiRibbon: 0.1,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'night',
    name: 'MOONLIT NIGHT',
    accentHex: '#9fd6ff',
    secondaryHex: '#d9ff4d',
    zenith:  new THREE.Color(0x050914),
    midSky:  new THREE.Color(0x0d1c34),
    horizon: new THREE.Color(0x1b3752),
    sunCol:  new THREE.Color(0x9fd6ff),
    sunElev: 32,
    sunAzim: 54,
    sunInt:  2.2,
    hemiSky: new THREE.Color(0x3a6490),
    hemiGnd: new THREE.Color(0x161a24),
    hemiInt: 0.54,
    fogCol:  new THREE.Color(0x122236),
    fogDen:  0.0044,
    exposure: 1.08,
    envInt:  0.46,
    windMul: 0.78,
    practicalMul: 2.85,
    meridianGlow: 1.0,
    arakiRibbon: 0.25,
    useHdriBg: false,
    useOvercastIbl: true,
  },
];

export class AtmosphereSystem {
  constructor(scene, renderer, sunLight, hemiLight, sunPosVec) {
    this.scene = scene;
    this.renderer = renderer;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.sunPosVec = sunPosVec;
    this.hdriTex = null;
    this.overcastHdriTex = null;
    this.currentIndex = 0;

    // Procedural Atmospheric Sky Dome (GLSL gradient + hazy Mie sun disc + Silver Meridian & Araki Golden-Ratio ribbons)
    this.uniforms = {
      uZenith:       { value: ATMOSPHERE_MOODS[0].zenith.clone() },
      uMidSky:       { value: ATMOSPHERE_MOODS[0].midSky.clone() },
      uHorizon:      { value: ATMOSPHERE_MOODS[0].horizon.clone() },
      uSunCol:       { value: ATMOSPHERE_MOODS[0].sunCol.clone() },
      uSunDir:       { value: new THREE.Vector3(0.5, 0.5, -0.5) },
      uMeridianGlow: { value: 0.0 },
      uArakiRibbon:  { value: 0.0 },
      uTime:         { value: 0.0 },
    };

    const skyGeo = new THREE.SphereGeometry(1350, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.uniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMidSky;
        uniform vec3 uHorizon;
        uniform vec3 uSunCol;
        uniform vec3 uSunDir;
        uniform float uMeridianGlow;
        uniform float uArakiRibbon;
        uniform float uTime;
        varying vec3 vWorldDir;

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);

          // Rich 3-stop atmospheric sky gradient
          vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
          sky = mix(sky, uZenith, smoothstep(0.22, 0.85, h));

          // Dune-style hazy Mie sun halo + blazing core disc
          float sunDot = max(0.0, dot(d, normalize(uSunDir)));
          float halo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 80.0) * 0.65;
          float disc = smoothstep(0.9965, 0.9992, sunDot) * 1.4;
          sky += uSunCol * (halo + disc);

          // Araki / Steel Ball Run swirling manga speedlines & Golden-Ratio celestial arcs!
          if (uArakiRibbon > 0.01) {
            float ang = atan(d.z, d.x);
            float swirl = sin(ang * 7.0 + d.y * 14.0 - uTime * 0.42) * 0.5 + 0.5;
            float ribbon = smoothstep(0.76, 0.98, swirl) * smoothstep(0.02, 0.26, h) * smoothstep(0.92, 0.30, h);
            vec3 arakiCol = mix(uHorizon, uSunCol, 0.55) * 0.58;
            sky += arakiCol * ribbon * uArakiRibbon * 0.55;

            // Stylized radial comic speed-ray corona around the sun
            float rayAng = atan(d.y - uSunDir.y, dot(d, normalize(vec3(-uSunDir.z, 0.0, uSunDir.x))));
            float rays = pow(abs(sin(rayAng * 12.0 + uTime * 0.15)), 18.0);
            sky += uSunCol * rays * pow(sunDot, 4.0) * 0.45 * uArakiRibbon;
          }

          // Surreal Silver Meridian luminous sky-ribbon & stars
          if (uMeridianGlow > 0.01) {
            float arcBand = exp(-pow((d.x * 0.65 + d.z * 0.76) * 6.5 + sin(d.y * 5.0 + uTime * 0.35) * 0.35, 2.0));
            vec3 merCol = mix(vec3(0.32, 0.88, 1.0), uSunCol, uArakiRibbon * 0.4) * arcBand * smoothstep(0.04, 0.35, h) * 0.85;
            float st = fract(sin(dot(floor(d * 260.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float star = step(0.9965, st) * smoothstep(0.18, 0.55, h) * 0.85;
            sky += (merCol + vec3(star)) * uMeridianGlow;
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -20; // Always render behind celestial bodies (Dalí Moon) & world!
    this.scene.add(this.skyDome);
  }

  setHDRI(tex, overcastTex = null) {
    this.hdriTex = tex;
    if (overcastTex) this.overcastHdriTex = overcastTex;
    this.applyMood(this.currentIndex);
  }

  applyMood(indexOrId) {
    const aliasMap = { amber: 'golden', meridian: 'd4c' };
    const resolved = typeof indexOrId === 'string' ? (aliasMap[indexOrId.toLowerCase()] || indexOrId) : indexOrId;
    let idx = typeof resolved === 'number'
      ? ((resolved % ATMOSPHERE_MOODS.length) + ATMOSPHERE_MOODS.length) % ATMOSPHERE_MOODS.length
      : ATMOSPHERE_MOODS.findIndex((m) => m.id === resolved);
    if (idx < 0) idx = 0;
    this.currentIndex = idx;
    const m = ATMOSPHERE_MOODS[idx];

    // Compute directional sun vector
    const phi = THREE.MathUtils.degToRad(90 - m.sunElev);
    const theta = THREE.MathUtils.degToRad(m.sunAzim);
    this.sunPosVec.setFromSphericalCoords(1, phi, theta);

    // Update sky dome uniforms
    this.uniforms.uZenith.value.copy(m.zenith);
    this.uniforms.uMidSky.value.copy(m.midSky);
    this.uniforms.uHorizon.value.copy(m.horizon);
    this.uniforms.uSunCol.value.copy(m.sunCol);
    this.uniforms.uSunDir.value.copy(this.sunPosVec);
    this.uniforms.uMeridianGlow.value = m.meridianGlow;
    this.uniforms.uArakiRibbon.value = m.arakiRibbon ?? 0.0;

    // Show procedural atmospheric sky dome for authored cinematic moods, or Goegap HDRI for High Noon
    this.skyDome.visible = !m.useHdriBg;
    if (m.useHdriBg && this.hdriTex) {
      this.scene.background = this.hdriTex;
      this.scene.backgroundBlurriness = 0.015;
    } else {
      this.scene.background = m.horizon;
    }

    // Dual-HDRI physical IBL: brooding arid desert overcast (rogland_overcast) for Dark Industrial / Storm / Night,
    // unclipped midday desert sun (goegap) for Noon / Dusty Afternoon / Copper Sunset!
    const activeIbl = (m.useOvercastIbl && this.overcastHdriTex) ? this.overcastHdriTex : this.hdriTex;
    if (activeIbl) {
      this.scene.environment = activeIbl;
      this.scene.environmentIntensity = m.envInt;
    }

    // Lighting, fog & tone mapping
    this.sunLight.color.copy(m.sunCol);
    this.sunLight.intensity = m.sunInt;
    this.hemiLight.color.copy(m.hemiSky);
    this.hemiLight.groundColor.copy(m.hemiGnd);
    this.hemiLight.intensity = m.hemiInt;
    this.scene.fog.color.copy(m.fogCol);
    this.scene.fog.density = m.fogDen;
    this.renderer.toneMappingExposure = m.exposure;

    // Scale all practical town lamps & porch/interior lights automatically for dusk/night vs harsh noon!
    const pMul = m.practicalMul ?? 1.0;
    this.scene.traverse((obj) => {
      if (obj.isPointLight) {
        if (obj.userData.baseIntensity === undefined) obj.userData.baseIntensity = obj.intensity;
        obj.intensity = obj.userData.baseIntensity * pMul;
      }
    });

    return m;
  }

  cycleMood() {
    return this.applyMood(this.currentIndex + 1);
  }

  /** Cycles exclusively through the trippy Araki / JJBA Color-Shift palettes! */
  cycleArakiMood() {
    const arakiIndices = ATMOSPHERE_MOODS
      .map((m, i) => (m.isAraki ? i : -1))
      .filter((i) => i >= 0);
    const curPos = arakiIndices.indexOf(this.currentIndex);
    const nextIdx = arakiIndices[(curPos + 1) % arakiIndices.length];
    return this.applyMood(nextIdx);
  }

  update(elapsed, focusPos) {
    this.uniforms.uTime.value = elapsed;
    if (focusPos) {
      this.skyDome.position.set(focusPos.x, 0, focusPos.z);
    }
  }

  getCurrentMood() {
    return ATMOSPHERE_MOODS[this.currentIndex];
  }
}

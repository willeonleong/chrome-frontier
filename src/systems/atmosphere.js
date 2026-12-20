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
    id: 'golden',
    name: 'DARK INDUSTRIAL',
    // Oppressive Gothic Industrial Western default: polluted ochre-slate haze, deep shadows, harsh slanting sun & warm glowing lamps!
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
    meridianGlow: 0.0,
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'afternoon',
    name: 'DUSTY AFTERNOON',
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
    useHdriBg: false,
  },
  {
    id: 'noon',
    name: 'HARSH NOON',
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
    useHdriBg: true,
  },
  {
    id: 'sunset',
    name: 'COPPER SUNSET',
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
    useHdriBg: false,
  },
  {
    id: 'storm',
    name: 'STORM FRONT',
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
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'bluehour',
    name: 'BLUE HOUR',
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
    useHdriBg: false,
    useOvercastIbl: true,
  },
  {
    id: 'night',
    name: 'MOONLIT NIGHT',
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

    // Procedural Atmospheric Sky Dome (GLSL gradient + hazy Mie sun disc + Silver Meridian sky arc)
    this.uniforms = {
      uZenith:       { value: ATMOSPHERE_MOODS[0].zenith.clone() },
      uMidSky:       { value: ATMOSPHERE_MOODS[0].midSky.clone() },
      uHorizon:      { value: ATMOSPHERE_MOODS[0].horizon.clone() },
      uSunCol:       { value: ATMOSPHERE_MOODS[0].sunCol.clone() },
      uSunDir:       { value: new THREE.Vector3(0.5, 0.5, -0.5) },
      uMeridianGlow: { value: 0.0 },
      uTime:         { value: 0.0 },
    };

    const skyGeo = new THREE.SphereGeometry(480, 32, 20);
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

          // Surreal Silver Meridian luminous sky-ribbon & stars during Meridian Eclipse!
          if (uMeridianGlow > 0.01) {
            float arcBand = exp(-pow((d.x * 0.65 + d.z * 0.76) * 6.5 + sin(d.y * 5.0 + uTime * 0.35) * 0.35, 2.0));
            vec3 merCol = vec3(0.32, 0.88, 1.0) * arcBand * smoothstep(0.04, 0.35, h) * 0.85;
            // Subtle high-altitude stars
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
    this.scene.add(this.skyDome);
  }

  setHDRI(tex, overcastTex = null) {
    this.hdriTex = tex;
    if (overcastTex) this.overcastHdriTex = overcastTex;
    this.applyMood(this.currentIndex);
  }

  applyMood(indexOrId) {
    let idx = typeof indexOrId === 'number'
      ? ((indexOrId % ATMOSPHERE_MOODS.length) + ATMOSPHERE_MOODS.length) % ATMOSPHERE_MOODS.length
      : ATMOSPHERE_MOODS.findIndex((m) => m.id === indexOrId);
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

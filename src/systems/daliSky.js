import * as THREE from 'three';

/**
 * THE COLOSSAL INTERSTELLAR DALÍ MOON
 * A monumental surrealist celestial painting suspended above the desert frontier:
 *  - Huge cratered ivory-gold moon with swirling cosmic marbling & eclipse rim
 *  - Tilted Interstellar / Gargantua accretion ring with relativistic Doppler color bands
 *  - Melting Salvador Dalí liquid-gold drip tendrils stretching toward the canyon horizon
 *  - Dynamic harmony with all Araki / Steel Ball Run color-shift palettes
 */
export function createDaliInterstellarMoon(scene) {
  const root = new THREE.Group();
  root.renderOrder = -10;

  // Position beyond the outer 900m desert horizon while keeping identical colossal angular sky scale!
  const anchorOffset = new THREE.Vector3(-170, 158, -860);
  root.position.copy(anchorOffset);
  root.scale.setScalar(3.6);

  const uniforms = {
    uTime:     { value: 0 },
    uPrimary:  { value: new THREE.Color(0xffd46b) },
    uAccent:   { value: new THREE.Color(0xff3b8d) },
    uCool:     { value: new THREE.Color(0x28d6e8) },
    uZenith:   { value: new THREE.Color(0x1b0b40) },
  };

  // === 1. COLOSSAL CRATERED & SWIRLING MARBLED MOON SPHERE ===
  const moonGeo = new THREE.SphereGeometry(48, 64, 48);
  const moonMat = new THREE.ShaderMaterial({
    uniforms,
    fog: false,
    depthWrite: true,
    transparent: false,
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPos;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uAccent;
      uniform vec3 uCool;
      uniform vec3 uZenith;
      varying vec3 vNormalW;
      varying vec3 vPos;
      varying vec3 vViewDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0.0,0.0,0.0)), hash(i + vec3(1.0,0.0,0.0)), f.x),
              mix(hash(i + vec3(0.0,1.0,0.0)), hash(i + vec3(1.0,1.0,0.0)), f.x), f.y),
          mix(mix(hash(i + vec3(0.0,0.0,1.0)), hash(i + vec3(1.0,0.0,1.0)), f.x),
              mix(hash(i + vec3(0.0,1.0,1.0)), hash(i + vec3(1.0,1.0,1.0)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec3(1.7, 9.2, 4.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 n = normalize(vNormalW);
        vec3 p = normalize(vPos) * 2.8;

        // Oil-painting Dalí swirl marbling + lunar maria craters
        float warp = fbm(p + vec3(0.0, uTime * 0.012, 0.0));
        float craters = fbm(p * 2.1 + warp * 1.45);
        float fineDust = fbm(p * 5.2 - warp * 0.8);

        // Surrealist gold-leaf veins melting across tarnished alabaster ivory
        float vein = smoothstep(0.46, 0.54, sin((p.y * 2.8 + warp * 5.2) + sin(p.x * 2.1) * 1.2) * 0.5 + 0.5);

        vec3 baseIvory = mix(vec3(0.98, 0.92, 0.78), uZenith * 1.35, smoothstep(0.28, 0.76, craters));
        baseIvory = mix(baseIvory, uCool * 0.95, smoothstep(0.62, 0.88, fineDust) * 0.35);

        // Dramatic crescent solar key light across the giant moon face
        vec3 lightDir = normalize(vec3(0.55, 0.38, 0.74));
        float ndl = max(0.0, dot(n, lightDir));
        float crescent = smoothstep(-0.12, 0.68, ndl);

        // Relativistic Fresnel rim glow (Interstellar corona!)
        float fresnel = pow(1.0 - max(0.0, dot(n, normalize(vViewDir))), 2.5);

        vec3 col = mix(uZenith * 0.28, baseIvory, crescent * 0.92 + 0.08);
        col = mix(col, uPrimary * 1.35, vein * (0.48 + crescent * 0.45));
        col += mix(uAccent, uPrimary, 0.55) * fresnel * 1.55;
        col += uCool * pow(fresnel, 3.2) * 0.65;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.frustumCulled = false;
  moonMesh.renderOrder = -8; // In front of skyDome (-20), behind town/buildings (0) so silhouettes pop!
  root.add(moonMesh);

  // === 2. INTERSTELLAR / GARGANTUA ACCRETION RINGS (Custom Polar fBM Shader Disc) ===
  const ringGeo = new THREE.CircleGeometry(105, 64);
  const ringMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uAccent;
      uniform vec3 uCool;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        float a = atan(c.y, c.x);

        // Outer & inner Gargantua accretion bounds
        float mask = smoothstep(0.42, 0.50, r) * smoothstep(0.99, 0.64, r);
        if (mask < 0.004) discard;

        // Swirling relativistic Keplerian lanes
        float swirl1 = sin(r * 46.0 - a * 3.0 + uTime * 0.25) * 0.5 + 0.5;
        float swirl2 = sin(r * 92.0 + a * 5.0 - uTime * 0.38) * 0.5 + 0.5;
        float dust = mix(swirl1, swirl2, 0.45);
        float doppler = smoothstep(-1.0, 1.0, c.x);

        vec3 col = mix(uCool, uPrimary * 1.4, doppler);
        col = mix(col, uAccent * 1.25, smoothstep(0.58, 0.88, dust) * 0.65);

        float alpha = mask * (0.28 + dust * 0.52);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI * 0.39;
  ringMesh.rotation.y = 0.28;
  ringMesh.renderOrder = -6;
  root.add(ringMesh);

  // === 3. DALÍ GRAVITATIONAL LENSING UPPER ARC (Interstellar Warp Halo) ===
  const haloGeo = new THREE.CircleGeometry(78, 48);
  const haloMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uAccent;
      uniform vec3 uCool;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        float corona = exp(-pow((r - 0.62) * 5.8, 2.0));
        float rays = pow(abs(sin(atan(c.y, c.x) * 9.0 + uTime * 0.08)), 6.0);
        float edgeFade = smoothstep(0.96, 0.68, r);
        float alpha = corona * (0.34 + rays * 0.26) * edgeFade;
        if (alpha < 0.005) discard;
        vec3 col = mix(uAccent, uPrimary, smoothstep(-0.6, 0.6, c.y));
        col = mix(col, uCool, rays * 0.35);
        gl_FragColor = vec4(col * 1.15, alpha);
      }
    `,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.z = -4;
  haloMesh.renderOrder = -9;
  root.add(haloMesh);

  // === 4. MELTING SALVADOR DALÍ LIQUID-GOLD DRIP TENDRILS ===
  // Organic CatmullRomCurve3 tapered melt ribbons oozing downward from the bottom rim of the moon!
  const dripMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(uv.x * 9.0 - uTime * 1.1) * (1.0 - uv.x) * 2.6;
        p.x += wave;
        p.z += cos(uv.x * 7.0 - uTime * 0.85) * 1.8;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uAccent;
      uniform vec3 uCool;
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        float flow = fract(vUv.x * 3.0 - uTime * 0.18);
        float sheen = smoothstep(0.2, 0.5, flow) * smoothstep(0.85, 0.5, flow);
        vec3 col = mix(uPrimary * 1.15, uAccent, smoothstep(0.35, 0.92, vUv.x));
        col += uCool * sheen * 0.45;
        float alpha = smoothstep(1.0, 0.86, vUv.x) * smoothstep(0.0, 0.12, vUv.x) * 0.82;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const dripSpecs = [
    { x: -24, len: 44, sway: 5.5, thick: 1.9 },
    { x: -11, len: 56, sway: -6.5, thick: 2.5 },
    { x:   3, len: 68, sway: 4.5, thick: 2.9 },
    { x:  16, len: 48, sway: -5.0, thick: 2.1 },
    { x:  28, len: 38, sway: 6.0, thick: 1.6 },
  ];

  for (const ds of dripSpecs) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ds.x, -32, 10),
      new THREE.Vector3(ds.x + ds.sway * 0.45, -32 - ds.len * 0.34, 6),
      new THREE.Vector3(ds.x - ds.sway * 0.55, -32 - ds.len * 0.68, 2),
      new THREE.Vector3(ds.x + ds.sway * 0.25, -32 - ds.len, 0),
    ]);
    // Tapered organic teardrop cross-section tube
    const segs = 28;
    const radSegs = 8;
    const tGeo = new THREE.TubeGeometry(curve, segs, ds.thick, radSegs, false);
    const posAttr = tGeo.attributes.position;
    const vTmp = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const center = curve.getPointAt(t);
      // Bulge into a melted droplet tip at the bottom!
      const droplet = Math.exp(-Math.pow((t - 0.90) * 10.0, 2.0)) * 1.45;
      const scale = Math.max(0.08, (1.0 - t * 0.85) + droplet);
      for (let j = 0; j <= radSegs; j++) {
        const idx = i * (radSegs + 1) + j;
        vTmp.fromBufferAttribute(posAttr, idx).sub(center).multiplyScalar(scale).add(center);
        posAttr.setXYZ(idx, vTmp.x, vTmp.y, vTmp.z);
      }
    }
    tGeo.computeVertexNormals();
    const dripMesh = new THREE.Mesh(tGeo, dripMat);
    dripMesh.renderOrder = -5;
    root.add(dripMesh);
  }

  scene.add(root);

  return {
    mesh: root,
    syncMood(mood) {
      if (!mood) return;
      uniforms.uPrimary.value.set(mood.accentHex || '#ffd46b');
      uniforms.uAccent.value.set(mood.secondaryHex || '#ff3b8d');
      uniforms.uCool.value.copy(mood.hemiSky || new THREE.Color(0x28d6e8));
      uniforms.uZenith.value.copy(mood.zenith || new THREE.Color(0x1b0b40));
    },
    update(elapsed, focusPos, cameraPos) {
      uniforms.uTime.value = elapsed;
      if (focusPos) {
        // Infinite horizon parallax — the colossal moon looms beyond the desert horizon!
        root.position.set(
          focusPos.x + anchorOffset.x,
          anchorOffset.y,
          focusPos.z + anchorOffset.z
        );
      }
      if (cameraPos) {
        haloMesh.lookAt(cameraPos);
      }
      moonMesh.rotation.y = elapsed * 0.018;
      ringMesh.rotation.z = elapsed * 0.024;
    },
  };
}

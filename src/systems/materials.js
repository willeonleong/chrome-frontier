import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createPeelingPaintPlanksTextures, createPlazaPlateTextures } from './proceduralTextures.js';

const texLoader = new THREE.TextureLoader();

function loadTex(path, repeatX = 1, repeatY = 1, isColor = false) {
  const tex = texLoader.load(path);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Loads the real unclipped Poly Haven CC0 Midday Desert HDRI (goegap_2k.hdr)
 * through PMREMGenerator for physically accurate chrome & PBR reflections.
 */
export function loadDesertHDRI(renderer, path = './assets/hdri/goegap_2k.hdr') {
  return new Promise((resolve) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const rgbe = new RGBELoader();
    rgbe.load(
      path,
      (hdrTex) => {
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        const envRT = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        pmrem.dispose();
        resolve(envRT.texture);
      },
      undefined,
      () => {
        // Safe fallback if HDRI ever fails
        pmrem.dispose();
        resolve(null);
      }
    );
  });
}

export function loadOvercastDesertHDRI(renderer) {
  return loadDesertHDRI(renderer, './assets/library/materials/rogland_overcast_2k.hdr');
}

/**
 * Injects world-space upward desert dust + low ground-splash ochre weathering
 * onto metallic architecture via Three.js onBeforeCompile (Teardown #3).
 */
function applyDesertDustWeathering(material, dustStrength = 0.36) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDustColor = { value: new THREE.Color(0xc99a5e) };
    shader.uniforms.uDustStrength = { value: dustStrength };

    shader.vertexShader = `
      varying vec3 vDustWorldPos;
      varying vec3 vDustWorldNormal;
    ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vDustWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vDustWorldNormal = normalize(mat3(modelMatrix) * normal);
      `
    );

    shader.fragmentShader = `
      uniform vec3 uDustColor;
      uniform float uDustStrength;
      varying vec3 vDustWorldPos;
      varying vec3 vDustWorldNormal;
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float upDust = smoothstep(0.55, 0.92, clamp(vDustWorldNormal.y, 0.0, 1.0)) * 0.55;
      float lowSplash = (1.0 - smoothstep(0.15, 1.45, vDustWorldPos.y)) * 0.85;
      float totalDust = clamp((upDust + lowSplash) * uDustStrength, 0.0, 0.72);
      diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor, totalDust);
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      float upDustR = smoothstep(0.55, 0.92, clamp(vDustWorldNormal.y, 0.0, 1.0)) * 0.55;
      float lowSplashR = (1.0 - smoothstep(0.15, 1.45, vDustWorldPos.y)) * 0.85;
      float totalDustR = clamp((upDustR + lowSplashR) * uDustStrength, 0.0, 0.72);
      roughnessFactor = mix(roughnessFactor, 0.93, totalDustR);
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `
      #include <metalnessmap_fragment>
      float upDustM = smoothstep(0.55, 0.92, clamp(vDustWorldNormal.y, 0.0, 1.0)) * 0.55;
      float lowSplashM = (1.0 - smoothstep(0.15, 1.45, vDustWorldPos.y)) * 0.85;
      float totalDustM = clamp((upDustM + lowSplashM) * uDustStrength, 0.0, 0.72);
      metalnessFactor = mix(metalnessFactor, 0.05, totalDustM);
      `
    );
  };
  return material;
}

/**
 * Journey-inspired desert sand enhancement (GDC 2013 Teardown #1):
 * macro anti-tiling variation + Fresnel dune rim separation + warm crystalline micro-glitter.
 */
function applyJourneySandShader(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `
      varying vec3 vSandWorldPos;
      varying vec3 vSandWorldNormal;
    ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vSandWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vSandWorldNormal = normalize(mat3(modelMatrix) * normal);
      `
    );

    shader.fragmentShader = `
      varying vec3 vSandWorldPos;
      varying vec3 vSandWorldNormal;
      float sandHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      // Macro low-frequency desert colour variation to eliminate repeating sand tiles
      float macroWave = sin(vSandWorldPos.x * 0.045 + cos(vSandWorldPos.z * 0.038) * 1.4) * 0.5 + 0.5;
      diffuseColor.rgb *= mix(0.91, 1.07, macroWave);
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      // Smooth, jitter-free grazing desert rim sheen (zero high-frequency pixel sparkle!)
      vec3 sViewDir = normalize(cameraPosition - vSandWorldPos);
      float sFresnel = pow(1.0 - max(dot(normalize(vSandWorldNormal), sViewDir), 0.0), 3.8);
      gl_FragColor.rgb += vec3(0.96, 0.85, 0.64) * (sFresnel * 0.11);
      #include <dithering_fragment>
      `
    );
  };
  return material;
}

/**
 * Reusable 8-Metal Physical PBR Library + Real CC0 Poly Haven Desert/Rock/Iron Maps.
 */
export function createMaterials() {
  // Real CC0 Poly Haven PBR texture sets
  const sandDiff  = loadTex('./assets/textures/sand_03/diff.jpg', 46, 46, true);
  const sandNor   = loadTex('./assets/textures/sand_03/nor.jpg', 46, 46, false);
  const sandRough = loadTex('./assets/textures/sand_03/rough.jpg', 46, 46, false);

  const rockDiff  = loadTex('./assets/textures/rock_face_03/diff.jpg', 3, 3, true);
  const rockNor   = loadTex('./assets/textures/rock_face_03/nor.jpg', 3, 3, false);
  const rockRough = loadTex('./assets/textures/rock_face_03/rough.jpg', 3, 3, false);

  const ironDiff  = loadTex('./assets/textures/corrugated_iron_02/diff.jpg', 3, 2, true);
  const ironNor   = loadTex('./assets/textures/corrugated_iron_02/nor.jpg', 3, 2, false);
  const ironRough = loadTex('./assets/textures/corrugated_iron_02/rough.jpg', 3, 2, false);

  // Authentic Wild West CC0 Poly Haven PBR Sets: Aged Oak Planks + Rusted Corrugated Iron!
  const woodDiff  = loadTex('./assets/library/materials/wildwest_timber/diff.jpg', 3, 2, true);
  const woodNor   = loadTex('./assets/library/materials/wildwest_timber/nor.jpg', 3, 2, false);
  const woodRough = loadTex('./assets/library/materials/wildwest_timber/rough.jpg', 3, 2, false);

  const rustDiff  = loadTex('./assets/library/materials/wildwest_rust/diff.jpg', 3, 2, true);
  const rustNor   = loadTex('./assets/library/materials/wildwest_rust/nor.jpg', 3, 2, false);
  const rustRough = loadTex('./assets/library/materials/wildwest_rust/rough.jpg', 3, 2, false);

  // Curated CC0 Poly Haven PBR Sets completing ALL 11 Material Families!
  const peelDiff   = loadTex('./assets/library/materials/peeling_painted_planks/diff.jpg', 2, 2, true);
  const peelNor    = loadTex('./assets/library/materials/peeling_painted_planks/nor.jpg', 2, 2, false);
  const peelRough  = loadTex('./assets/library/materials/peeling_painted_planks/rough.jpg', 2, 2, false);

  const leatherDiff  = loadTex('./assets/library/materials/saddle_leather/diff.jpg', 2, 2, true);
  const leatherNor   = loadTex('./assets/library/materials/saddle_leather/nor.jpg', 2, 2, false);
  const leatherRough = loadTex('./assets/library/materials/saddle_leather/rough.jpg', 2, 2, false);

  const denimDiff  = loadTex('./assets/library/materials/frontier_denim/diff.jpg', 3, 3, true);
  const denimNor   = loadTex('./assets/library/materials/frontier_denim/nor.jpg', 3, 3, false);
  const denimRough = loadTex('./assets/library/materials/frontier_denim/rough.jpg', 3, 3, false);

  const oxDiff  = loadTex('./assets/library/materials/oxidised_metal_plate/diff.jpg', 2, 2, true);
  const oxNor   = loadTex('./assets/library/materials/oxidised_metal_plate/nor.jpg', 2, 2, false);
  const oxRough = loadTex('./assets/library/materials/oxidised_metal_plate/rough.jpg', 2, 2, false);

  const gravDiff  = loadTex('./assets/library/materials/frontier_gravel/diff.jpg', 4, 4, true);
  const gravNor   = loadTex('./assets/library/materials/frontier_gravel/nor.jpg', 4, 4, false);
  const gravRough = loadTex('./assets/library/materials/frontier_gravel/rough.jpg', 4, 4, false);

  // Newly acquired CC0 Poly Haven Heavy Flaking Rust & Spalled Cracked Concrete PBR sets!
  const hRustDiff  = loadTex('./assets/library/materials/rusty_metal_03/diff.jpg', 2, 2, true);
  const hRustNor   = loadTex('./assets/library/materials/rusty_metal_03/nor_gl.jpg', 2, 2, false);
  const hRustRough = loadTex('./assets/library/materials/rusty_metal_03/rough.jpg', 2, 2, false);

  const concDiff  = loadTex('./assets/library/materials/cracked_concrete_wall/diff.jpg', 2, 2, true);
  const concNor   = loadTex('./assets/library/materials/cracked_concrete_wall/nor_gl.jpg', 2, 2, false);
  const concRough = loadTex('./assets/library/materials/cracked_concrete_wall/rough.jpg', 2, 2, false);

  // Gritty procedural plaza plate texture
  const plazaTex   = createPlazaPlateTextures(2077);

  return {
    // === 8-METAL PHYSICAL PBR LIBRARY (Refined Luxury Satin/Brushed Chrome — Zero Harsh Glare!) ===
    // 1. Refined Brushed Chrome (controlled reflection, never blinding white)
    mirrorChrome: new THREE.MeshPhysicalMaterial({
      color: 0xd0d7df,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.45,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.98,
    }),
    // 2. Polished Silver / Satin Alloy
    polishedSilver: new THREE.MeshPhysicalMaterial({
      color: 0xc2cbd4,
      metalness: 0.90,
      roughness: 0.24,
      clearcoat: 0.25,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.92,
    }),
    // 3. Satin Chrome
    satinChrome: new THREE.MeshPhysicalMaterial({
      color: 0xb0bac4,
      metalness: 0.86,
      roughness: 0.32,
      envMapIntensity: 0.88,
    }),
    // 4. Corrugated / Brushed Galvanized Aluminium (Real Poly Haven CC0 PBR + Desert Dust!)
    brushedAluminium: applyDesertDustWeathering(new THREE.MeshPhysicalMaterial({
      color: 0xc4ced6,
      map: ironDiff,
      normalMap: ironNor,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: ironRough,
      metalness: 0.86,
      roughness: 0.40,
      envMapIntensity: 0.95,
    }), 0.42),
    // 5. Stainless / Satin Structural Steel (with Desert Dust Ground-Splash!)
    satinSteel: applyDesertDustWeathering(new THREE.MeshPhysicalMaterial({
      color: 0x828e9c,
      normalMap: ironNor,
      normalScale: new THREE.Vector2(0.28, 0.28),
      metalness: 0.84,
      roughness: 0.42,
      envMapIntensity: 0.90,
    }), 0.38),
    // === WILD WEST MATERIAL CULTURE (Aged Timber, Dark Timber, Rusted Iron) ===
    agedTimber: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0xd4aa7e,
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: woodRough,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.78,
    }), 0.42),
    darkTimber: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0x7c5a3e,
      map: woodDiff,
      normalMap: woodNor,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: woodRough,
      roughness: 0.90,
      metalness: 0.03,
      envMapIntensity: 0.65,
    }), 0.45),
    peelingPaintTimber: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0xaad0d8, // Real CC0 Poly Haven distressed_painted_planks tinted frontier slate-teal!
      map: peelDiff,
      normalMap: peelNor,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: peelRough,
      roughness: 0.88,
      metalness: 0.03,
      envMapIntensity: 0.80,
    }), 0.34),
    oxidisedSteel: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0x9aa8b4, // Real CC0 Poly Haven blue_metal_plate oxidised/scratched steel!
      map: oxDiff,
      normalMap: oxNor,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: oxRough,
      roughness: 0.52,
      metalness: 0.78,
      envMapIntensity: 0.95,
    }), 0.32),
    saddleLeatherPBR: new THREE.MeshStandardMaterial({
      color: 0xc2906c, // Real CC0 Poly Haven brown_leather PBR for Western tailoring & horse saddle!
      map: leatherDiff,
      normalMap: leatherNor,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: leatherRough,
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.75,
    }),
    frontierDenimPBR: new THREE.MeshStandardMaterial({
      color: 0x98a8b8, // Real CC0 Poly Haven denim_fabric_06 woven frontier textile!
      map: denimDiff,
      normalMap: denimNor,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: denimRough,
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),
    gothicWool: new THREE.MeshPhysicalMaterial({
      color: 0x262932, // Bloodborne-inspired weathered hunter wool with real physical Fresnel sheen!
      normalMap: denimNor,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: denimRough,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.78,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0x6e7888),
      envMapIntensity: 0.52,
    }),
    agedCanvas: new THREE.MeshPhysicalMaterial({
      color: 0xb69c74, // Sun-bleached frontier duster canvas with soft cloth sheen
      normalMap: denimNor,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.52,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xe6d4b4),
      envMapIntensity: 0.45,
    }),
    frontierGravel: new THREE.MeshStandardMaterial({
      color: 0xdcc49c, // Real CC0 Poly Haven gravel PBR for foundations & desert yards!
      map: gravDiff,
      normalMap: gravNor,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: gravRough,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.45,
    }),
    plazaSteel: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0xd8dfe6, // Gritty riveted brushed-steel & sand-grouted frontier plaza plates!
      map: plazaTex.map,
      bumpMap: plazaTex.bumpMap,
      bumpScale: 0.035,
      roughnessMap: plazaTex.roughnessMap,
      roughness: 0.56,
      metalness: 0.72,
      envMapIntensity: 1.25,
    }), 0.28),
    rustedIron: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0xb87a56,
      map: rustDiff,
      normalMap: rustNor,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: rustRough,
      roughness: 0.72,
      metalness: 0.68,
      envMapIntensity: 1.05,
    }), 0.42),
    heavyRustIron: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0xc89a78, // CC0 Poly Haven rusty_metal_03 deep flaking industrial oxidation!
      map: hRustDiff,
      normalMap: hRustNor,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: hRustRough,
      roughness: 0.78,
      metalness: 0.62,
      envMapIntensity: 0.92,
    }), 0.36),
    crackedConcrete: applyDesertDustWeathering(new THREE.MeshStandardMaterial({
      color: 0xb4aa9e, // CC0 Poly Haven cracked_concrete_wall for ruined viaduct piers & industrial plinths!
      map: concDiff,
      normalMap: concNor,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: concRough,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.52,
    }), 0.34),
    // 6. Dark Gunmetal (with Subtle Desert Dust!)
    darkGunmetal: applyDesertDustWeathering(new THREE.MeshPhysicalMaterial({
      color: 0x222731,
      metalness: 0.90,
      roughness: 0.28,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.35,
    }), 0.28),
    // 7. Weathered Desert Metal
    weatheredMetal: new THREE.MeshPhysicalMaterial({
      color: 0x7a6b5e,
      map: ironDiff,
      normalMap: ironNor,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: ironRough,
      metalness: 0.78,
      roughness: 0.56,
      envMapIntensity: 1.0,
    }),
    // 8. Oxidised Antique Brass
    oxidisedBrass: new THREE.MeshPhysicalMaterial({
      color: 0xc29248,
      metalness: 0.92,
      roughness: 0.26,
      clearcoat: 0.25,
      envMapIntensity: 1.45,
    }),

    // Accent lacquered metals
    crimsonChrome: new THREE.MeshPhysicalMaterial({
      color: 0x881d24,
      metalness: 0.86,
      roughness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    }),
    cobaltChrome: new THREE.MeshPhysicalMaterial({
      color: 0x254f80,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.8,
      envMapIntensity: 1.55,
    }),
    goldChrome: new THREE.MeshPhysicalMaterial({
      color: 0xebbf64,
      metalness: 1.0,
      roughness: 0.10,
      clearcoat: 0.7,
      envMapIntensity: 1.75,
    }),

    // === ORGANIC DESERT MATERIALS (Sun-Baked Dry Golden Desert Sand — Never Muddy!) ===
    matteSand: applyJourneySandShader(new THREE.MeshStandardMaterial({
      color: 0xf8e6c2,
      map: sandDiff,
      normalMap: sandNor,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: sandRough,
      vertexColors: true, // Dry golden sand dunes & pale sandy trails!
      metalness: 0.0,
      roughness: 0.95,
      envMapIntensity: 0.42,
    })),
    weatheredRock: new THREE.MeshStandardMaterial({
      color: 0xc87f52,
      map: rockDiff,
      normalMap: rockNor,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: rockRough,
      metalness: 0.0,
      roughness: 0.90,
      envMapIntensity: 0.4,
    }),
    dryVegetation: new THREE.MeshStandardMaterial({
      color: 0x4f643a,
      metalness: 0.0,
      roughness: 0.92,
      envMapIntensity: 0.3,
    }),

    // Emissive accents (trigger subtle UnrealBloomPass!)
    glowCyan: new THREE.MeshStandardMaterial({
      color: 0x9ef6ff,
      emissive: 0x3ed2ff,
      emissiveIntensity: 2.6,
      metalness: 0.3,
      roughness: 0.1,
    }),
    glowAmber: new THREE.MeshStandardMaterial({
      color: 0xffd078,
      emissive: 0xff8a24,
      emissiveIntensity: 2.8,
      metalness: 0.15,
      roughness: 0.2,
    }),
  };
}

# CHROME FRONTIER — Curated Asset & Licence Manifest

All external assets are **100% CC0** (verified via Poly Haven) or **MIT-licensed** open-source runtime libraries, combined with original Blender 5.3.1 GLB hero sculptures and procedural WebAudio — **zero additional expenditure**.

| Asset / Dependency | Category | Source / Creator | Licence | Attribution Required | Local Path / Integration |
|---|---|---|---|---|---|
| **Goegap 2K HDRI** (`goegap`) | Desert Environment HDRI | Poly Haven — Greg Zaal (https://polyhaven.com/a/goegap) | **CC0** | No | `public/assets/hdri/goegap_2k.hdr` (`RGBELoader` + `PMREMGenerator`) |
| **Corrugated Iron 02** (`corrugated_iron_02`) | Metallic PBR Textures (1K) | Poly Haven — Jenelle van Heerden, Sergej Majboroda (https://polyhaven.com/a/corrugated_iron_02) | **CC0** | No | `public/assets/textures/corrugated_iron_02/` (`MeshPhysicalMaterial`) |
| **Sand 03** (`sand_03`) | Desert Sand PBR Textures (1K) | Poly Haven — Charlotte Baglioni (https://polyhaven.com/a/sand_03) | **CC0** | No | `public/assets/textures/sand_03/` (Vertex-blended terrain) |
| **Rock Face 03** (`rock_face_03`) | Canyon Rock PBR Textures (1K) | Poly Haven — Dario Barresi, Rico Cilliers (https://polyhaven.com/a/rock_face_03) | **CC0** | No | `public/assets/textures/rock_face_03/` (Canyon mesas, arches, outcrops) |
| **Hero Gunslinger** (`hero_gunslinger.glb`) | Playable Protagonist GLB | Original Blender 5.3.1 Sculpt | Original / Project-Owned | No | `public/assets/models/hero_gunslinger.glb` (`GLTFLoader`) |
| **Argentum Chrome Horse** (`chrome_horse.glb`) | Rideable Mechanical Steed GLB | Original Blender 5.3.1 Sculpt | Original / Project-Owned | No | `public/assets/models/chrome_horse.glb` (`GLTFLoader`) |
| **The Mercury Saloon** (`saloon_mercury.glb`) | 2-Story Western Landmark GLB | Original Blender 5.3.1 Architecture | Original / Project-Owned | No | `public/assets/models/saloon_mercury.glb` (`GLTFLoader`) |
| **Three.js** (`three`) & **Vite** (`vite`) | 3D WebGL Engine & Bundler | https://github.com/mrdoob/three.js • https://github.com/vitejs/vite | **MIT License** | Preserve licence | `package.json` (`Sky`, `EffectComposer`, `UnrealBloomPass`, `RGBELoader`, `GLTFLoader`) |
| **Frontier Soundscape** | Procedural Audio | Original WebAudio (`src/audio/soundscape.js`) | Original / Project-Owned | No | Client-side synthesis |

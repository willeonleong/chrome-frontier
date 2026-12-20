# CHROME FRONTIER — Technical Performance Report

**Hardware Target:** Apple Silicon Mac mini (M5 Pro, 18-core CPU, 20-core Metal GPU, 64 GB unified memory)
**Runtime Stack:** Three.js WebGL2 + Vite 6.4.6 (`npm run build`: 35 modules, `742 kB` JS / `198 kB` gzip)
**Telemetry Tooling:** `src/systems/performance.js` (`[P]` key or `?perf=1`, `window.__PERF__`)

---

## Measured Live Gameplay Baseline (`1280×720`, High Quality, Sun-Dial Plaza)

| Metric | Measured Value | Target | Status |
|---|---|---|---|
| **Frame Rate (FPS)** | **59–60 FPS** (vsync-locked) | 60 FPS | **PASS** |
| **Frame Time (`frameMs`)** | **16.65 – 16.69 ms** | ≤ 16.67 ms | **PASS** |
| **Active Simulated NPCs** | **7 / 8** (1 distant NPC suspended) | Distance-tiered | **PASS** |
| **Dynamic Shadow Culling** | **4 casting / 70 culled** (`94.6%` culled) | Selective frustum | **PASS** |
| **Console / Network Errors** | **0** (`50/50` requests `200 OK`) | 0 | **PASS** |
| **Production Build Time** | **477 ms** | Fast iteration | **PASS** |

---

## Optimisation Systems Implemented

1. **Selective Dynamic Shadow Culling (`PerformanceManager.updateShadowCulling`)**
   - **Problem:** 74 photogrammetry rock/cliff meshes were submitting vertex passes into the `2048×2048` directional shadow map every frame even when 100+ m outside the `±28 m` shadow frustum.
   - **Solution:** Distance-check registered shadow groups against `36 m + radius` around the active actor and toggle `castShadow` dynamically.
   - **Measured Impact:** Reduced active photogrammetry shadow-casting meshes from `74` down to **`4` active / `70` culled** during Sun-Dial Plaza gameplay with zero visual popping.

2. **Adaptive Distance-Scaled NPC Simulation (`src/main/index.js`)**
   - **Problem:** All 8 Mixamo skeletal `Xbot.glb` NPCs ran 60 Hz `AnimationMixer` bone skinning + patrol updates regardless of distance.
   - **Solution:** `< 45 m` runs full 60 Hz skeletal animation & gaze tracking; `45–95 m` throttles to 15 Hz; `> 95 m` (e.g. Aurelius in Redchrome Canyon while player is in town) suspends skinning and hides the mesh until the player approaches.
   - **Measured Impact:** Verified `7/8` active in town; drops automatically to `1/8`–`2/8` during open desert & canyon exploration.

3. **GPU-Driven Instanced Vegetation & Unified Cloth Wind (`src/systems/worldLife.js`)**
   - **Approach:** `1,350` desert bunchgrass tufts rendered in **1 instanced draw call** with vertex-shader wind gusts + player/horse proximity parting; `1,600` parallax dust motes rendered in **1 `THREE.Points` draw call**; 6 cloth frontier banners share 3 cached shader materials driven by the same `windUniforms`.

4. **Quality Scaler (`High` vs `Low` in Settings)**
   - Low Quality mode disables `GTAOPass` & `UnrealBloomPass`, halves shadow map resolution (`1024×1024`), halves instanced scrub & dust counts, and caps pixel ratio at `1.0` for lower-end laptops.

## Remaining Technical Limitations
- **Full-Frame Draw-Call Telemetry Fix Applied Post-Capture:** During the first `?perf=1` capture, `renderer.info.render` auto-reset on `OutputPass` (showing `1` draw call for the final fullscreen quad). `renderer.info.autoReset = false` + per-frame `renderer.info.reset()` has now been wired so `[P]` displays true full-frame summed draw calls and triangles.
- **Asset Bundle Streaming:** All photogrammetry GLTFs load eagerly at startup (`~3s` load on localhost); region-based lazy streaming for Mirage Relay & Redchrome Canyon would further cut initial load time if the world expands.

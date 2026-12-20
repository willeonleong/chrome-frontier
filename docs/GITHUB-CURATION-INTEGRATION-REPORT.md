# CHROME FRONTIER — GitHub Curation, Compatibility & Integration Report

**Date:** 2026-12-20
**Current Stack:** `three@^0.172.0`, `vite@^6.1.0`, WebGL2, zero extra runtime npm dependencies, locked `60 FPS` (`16.67 ms`) at `1280×720`.
**Policy:** Zero additional expenditure. Do not import starter templates or destabilize working gameplay/physics.

---

## 1. Repository Audit & Classification Matrix

| Repository | Stars / Updated | Licence | Dependencies & Three.js Compatibility | Reusable Components & Limitations | Classification |
|---|---|---|---|---|---|
| **[Mugen87/yuka](https://github.com/Mugen87/yuka)** | `1,477` · 2026-12-03 | **MIT** | **Zero deps** (engine-agnostic JS/TS). 100% compatible with `three@0.172.0`. | Clean `StateMachine`, `Vehicle`, `SteeringManager`, `FollowPathBehavior`, `ObstacleAvoidanceBehavior`, `Vision`/`MemorySystem`. Low integration cost. | **DIRECTLY REUSABLE** *(pattern adapted directly in `npcBrain.js` & `horseBrain.js` with zero bundle bloat; can `npm install yuka` if scaling to 30+ autonomous agents)* |
| **[pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)** | `3,119` · 2026-12-20 | **Zlib** | **Zero deps**; peer `three >=0.168.0 <0.188.0`. 100% compatible with `three@0.172.0`. | Single-pass merged EffectComposer (Bloom, ToneMapping, Vignette, LUT, SMAA) — reduces post-processing pass overhead vs. stock Three.js `EffectComposer`. | **DIRECTLY REUSABLE** *(optional drop-in upgrade when adding 3D LUT / SMAA; current half-res `GTAOPass` + `FrontierGradeShader` already runs at locked 60 FPS)* |
| **[hh-hang/three-player-controller](https://github.com/hh-hang/three-player-controller)** | `335` · 2026-10-30 | **MIT** | Peer `three >=0.159.0`, `three-mesh-bvh >=0.7.8`. Compatible with `0.172.0`. | BVH-accelerated capsule-vs-triangle-mesh collision & slope handling. Adds `three-mesh-bvh` dependency; our custom rotated-OBB + ramp `PhysicsWorld` already handles decks, stairs, and interiors cleanly. | **ADAPTABLE** *(keep as reference if future terrain requires arbitrary overhang triangle collision)* |
| **[bandinopla/three-simplecloth](https://github.com/bandinopla/three-simplecloth)** | `68` · 2026-02-20 | **MIT** | Zero deps; peer **`three ^0.182.0`** (version mismatch with our `0.172.0`). | Pin-constrained cloth physics & drag simulation. Peer version mismatch (`0.182` vs `0.172`); we adapt its pinning & velocity-drag principles directly in our zero-CPU GPU vertex-shader cloth. | **ADAPTABLE** |
| **[danielsobrado/drusniel-procedural-textures](https://github.com/danielsobrado/drusniel-procedural-textures)** | `10` · 2026-11-25 | **Apache-2.0** | `three@0.187.0`, `yaml@^2.9.0` (version mismatch with our `0.172.0`). | Procedural PBR texture lab for layered weathering, edge-wear, and roughness maps. Best used as algorithmic reference for our `proceduralTextures.js` & `materials.js`. | **REFERENCE ONLY** |
| **[jango-git/animouse](https://github.com/jango-git/animouse)** | `1` · 2026-11-24 | **MIT** | `delaunator@^5.1.0`, `ferrsign@^0.0.6`, peer `three >=0.157.0 <0.188.0`. | 2D Delaunay animation blendspace concept (useful for continuous walk/trot/canter/gallop blending), but very small adoption (`1` star) and 2 extra deps. | **REFERENCE ONLY** |
| **[bandinopla/threejs-agent-game-starter](https://github.com/bandinopla/threejs-agent-game-starter)** | `4` · 2026-09-23 | **MIT** | `@dimforge/rapier3d`, `@google/genai`, `ollama`, `n8ao-webgpu`, `three@^0.184.0`. | Full starter template coupled to Rapier WASM, WebGPU N8AO, and external LLM APIs (`@google/genai`/`ollama`). Direct import would break our zero-API-key, zero-rewrite constraints. | **REJECT** *(architecture reference only)* |

---

## 2. Integration Decision (Zero Breaking Dependency Churn)
- **No risky Three.js version bump (`0.172` → `0.184+`)** and **no external LLM/WASM bloat**.
- Implement lightweight, zero-dependency, Yuka-inspired **`src/systems/npcBrain.js`** (state-driven NPC acting, work/rest schedules, social gestures, and player awareness) and **`src/systems/horseBrain.js`** (dedicated equine idle/graze/alert/paw + 4-gait + backing FSM) directly on our proven `three@0.172.0` stack.
- Upgrade **`src/systems/materials.js`** with `MeshPhysicalMaterial` wool/fabric Fresnel sheen, edge-wear patina, and world-space weathering across 6+ distinct shader families, and dress **Gothic Frontier Couture** onto Silas and 3 hero NPCs.

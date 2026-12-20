# CHROME FRONTIER — MacBook Session Handoff Brief

**GitHub Repository:** `https://github.com/willeonleong/chrome-frontier` (private)  
**Project Path (Mac mini origin):** `/Users/willeonleong/.gemini/antigravity/scratch/chrome-frontier`  
**Stack:** Three.js (`^0.172.0`) + Vite (`^6.1.0`) + WebGL2 + offline WASM `DRACOLoader` (`public/draco/`) + Blender 5.3.1 headless asset pipeline.  
**Live Dev URL:** `http://127.0.0.1:5173/` (append `?perf=1` for live FPS/draw-call HUD).

---

## 1. Quick Start on MacBook

```bash
git clone https://github.com/willeonleong/chrome-frontier.git
cd chrome-frontier
npm install
npm run dev
```

For the copy-pasteable Antigravity session kickoff prompt, see [MACBOOK-KICKOFF.md](./MACBOOK-KICKOFF.md).

*(Optional — only needed if sculpting/optimizing new GLBs on MacBook: install Blender 5.3+ and `uvx mcp-for-blender`.)*

---

## 2. Current State (Verified `60 FPS` at `1280×720`, Zero Errors)

- **Visual Identity:** **Dark Industrial Frontier / Dystopian Spaghetti Western** (Organic Desert × Deteriorating Metallic Civilisation × Gothic Frontier Couture × Steel Ball Run eccentricity × Marathon-inspired acid-lime `#d9ff4d` minimal digital HUD).
- **Render Pipeline (`src/main/index.js`, `src/systems/atmosphere.js`, `src/systems/materials.js`):**
  - Dual-HDRI PMREM reflections: `rogland_overcast_2k.hdr` (CC0) for `DARK INDUSTRIAL`, `STORM FRONT`, `BLUE HOUR`, `MOONLIT NIGHT`; `goegap_2k.hdr` (CC0) for `HARSH NOON`, `DUSTY AFTERNOON`.
  - 7-condition Time-of-Day & Weather Director (`[M]` cycles) with automatic practical `PointLight` scaling.
  - Half-resolution `GTAOPass`, `2048×2048` `PCFSoftShadowMap`, glint-only `UnrealBloomPass` (`0.06`), jitter-free `FrontierGradeShader`.
  - 13+ PBR material families (`agedTimber`, `darkTimber`, `peelingPaintTimber`, `oxidisedSteel`, `heavyRustIron` from `rusty_metal_03`, `crackedConcrete` from `cracked_concrete_wall`, `saddleLeatherPBR`, `frontierDenimPBR`, `gothicWool`, `agedCanvas`, `frontierGravel`, `matteSand`, `weatheredRock`, selective brushed/satin/mirror chrome).
- **World & Interiors (`src/world/buildWorld.js`, `src/world/buildInteriors.js`, `src/world/staticBatcher.js`):**
  - Vertical town skyline: 2-storey Silver Exchange, 3-storey Sheriff's Marshal Citadel, elevated heavy-rusted sky-bridge, sagging catenary cables, tilted NE transmission pylon, 3 cracked-concrete broken monorail viaduct piers, 4 enterable interiors (Saloon, Silver Exchange, Sheriff's Office, Gideon's Foundry), and 4 outbuildings.
  - 7 Draco+WebP photogrammetry geology `LOD1` GLBs (`public/assets/library/geology_lod1/`, `3.69 MB` total).
  - 5 newly acquired & Blender Draco+WebP optimized CC0 industrial machinery props (`public/assets/library/machinery/`: `old_military_compressor`, `portable_generator`, `barrel_stove`, `modular_industrial_pipes_01`, `industrial_caged_sconce`) + 4 Library-of-Congress-inspired weathered woodblock Western broadsides (`proceduralTextures.js`).
- **Characters, Creatures & Gameplay:**
  - **Silas** (`Soldier.glb` clothed with Gothic Frontier Couture, GPU-shader flowy scarf, `[V]` JoJo Golden Spin Pose, `[Q]` Golden Spin Shot, `[1]` Wave, `[X]` `2.35:1` Leone Standoff cam, `[G]` Guiding Wind).
  - **Argentum** (`Horse.glb` in weathered `oxidisedSteel` with fitted leather saddle, living idle FSM in `horseBrain.js`, 4-gait riding).
  - **2 Articulated Mechanical Hounds** (`hero_biomech_hound.glb`, `30.9 KB` Draco GLB) + **7 Clothed Town NPCs** (`npcBrain.js`).
- **Project-Local Antigravity Skills (included in `.agents/skills/`):**
  - `chrome-frontier-art-direction`
  - `visual-quality-review`

---

## 3. Key Reference Docs in `docs/`
- [FREE-ASSET-CRAFT-CATALOGUE.md](./FREE-ASSET-CRAFT-CATALOGUE.md) — 9-category curated CC0/PD asset catalogue, visual reference library, shortlist & reconstruction plan.
- [ASSET-MANIFEST.md](../assets/library/ASSET-MANIFEST.md) — Full licence & attribution manifest.
- [AAA-GOTHIC-INDUSTRIAL-WESTERN-BIBLE.md](./AAA-GOTHIC-INDUSTRIAL-WESTERN-BIBLE.md) & [DARK-INDUSTRIAL-REFERENCE-LIBRARY.md](./DARK-INDUSTRIAL-REFERENCE-LIBRARY.md).

---

## 4. Minor Open Items / Next Ideas
- Small string typo in `src/main/index.js`: horse unlock toast still says `[E]` instead of `[F]`.
- Continue upgrading bespoke building architecture, interior storytelling, and character/creature craft using the curated CC0 pipeline in `docs/FREE-ASSET-CRAFT-CATALOGUE.md`.
- Note on `GTAOPass`: never use un-alpha-tested `THREE.Sprite` billboards for soft dust (causes dark AO quads); use `THREE.Points` or `alphaTest >= 0.25`.

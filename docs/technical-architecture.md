# CHROME FRONTIER — Technical Architecture & Known Limitations

## Architecture Overview
- **Engine:** Three.js (WebGL2, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `PMREMGenerator`) bundled via Vite.
- **Zero-Backend Static Design:** Runs entirely client-side with `localStorage` persistence (`chrome_frontier_save_v1`) and procedural WebAudio—zero API keys, zero external servers, zero Blender dependency at runtime.
- **Key Modules:**
  - `src/systems/materials.js` — Generates the high-contrast Desert Sky + High-Noon Sun PMREM environment map and 15 distinct metallic/organic PBR materials.
  - `src/world/terrain.js` — Deterministic heightmap (`getTerrainHeight(x, z)`) and region tracker (`getRegionName(x, z)`).
  - `src/world/buildWorld.js` — Builds 4 connected regions (Quicksilver Gulch, Sulphur Dunes, Redchrome Canyon, Mirage Relay Outpost), AABB building/mesa colliders, instanced cacti & boulders, collectibles, and 3D objective beacon.
  - `src/characters/buildCharacters.js` — Articulated chrome protagonist (*Silas Quicksilver*), mechanical chrome horse (*Argentum*), and 8 distinct NPCs.
  - `src/data/npcsAndQuests.js` — 4-mission quest chain + branching NPC dialogues.
  - `src/main/index.js` — Third-person physics, camera collision avoidance, quest/inventory/save loop, and UI controller.

## Implemented vs. Unfinished Features
### Implemented
- Full 4-region seamless 3D frontier world (`520m × 520m`) with high-noon lighting & custom desert-reflecting chrome PMREM.
- Original chrome protagonist with walk/run/jump animation + rideable mechanical chrome horse (*Argentum*) with galloping stride.
- 8 distinct Chrome Frontier NPCs with unique silhouettes, names, roles, and branching dialogue.
- Complete 4-mission quest loop (*Arrival* → *The Missing Mechanism* → *The Stranger* → *The Frontier Ride*) + 4 collectible Silver Meridian Shards.
- Full game UI (Title Screen, Continue, HUD, Objective Compass, Dialogue, Inventory, Pause, Settings with High/Low graphics, Controls, Completion screen, LocalStorage save/load).
- Procedural WebAudio desert wind, footsteps/hoofbeats, and metallic chimes.

### Known Limitations / Future Enhancements
- Characters and buildings are built from clean stylized procedural geometry rather than skeletal-skinned GLB meshes; swapping in rigged CC0/Mixamo GLTFs is straightforward via Three.js `GLTFLoader`.
- Combat/revolver shooting is intentionally omitted to prioritize exploration, horseback traversal, atmosphere, and narrative completion.
- Building interiors are currently exterior-only (porches, balconies, and town square are fully explorable).
- Gamepad support is not yet wired (keyboard + mouse pointer-lock / drag-orbit are fully supported).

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

## Implemented Architecture & Features
### Implemented
- Full 4-region seamless 3D frontier world (`520m × 520m`) with directional sun shadows, PMREM desert HDRI (`goegap_2k.hdr` / `rogland_overcast_2k.hdr`), and mood presets (`?mood=golden|d4c|amber|sunset|meridian`).
- Mixamo skeletal protagonist (*Silas Quicksilver*) with GPU vertex-shader fluid cloth mantle, bone-parented couture visor, live-spinning holstered Steel Balls, sculpted morph-target horse (*Argentum*) with *Steel Ball Run* tack, and articulated skeletal NPCs + mechanical hounds.
- High-speed combat & traversal: 3-hit melee combo (`LMB/J`), deflect parry (`RMB/K`), Golden Spin ricochet shots (`Q`), Infinite Rotation overdrive (`R`), Ghoststep / mounted Spur Dash (`C`), Focus Sector Scanner (`Tab`), and `[T]` Duel Trial waves.
- 4 seamless enterable frontier interiors (Saloon with playable player-piano, General Store, Sheriff Office, Foundry Workshop) + 8 distinct NPCs with branching dialogue + 4-mission quest chain & Meridian anomalies.
- Unified Keyboard/Mouse + DualSense/Xbox Gamepad controller input (`InputManager`), adaptive WebAudio frontier soundscape + beat-reactive *Ecstasy of Gold* procedural motif, real-time performance monitor (`?perf=1`), and CC0 pipeline preview (`?benchmark=pipeline`).
- Full UI (Title Screen, Continue, Interactive HUD & Quick-Glyph Dock, Directional Compass, Dialogue, Inventory, Pause, Settings with High/Low graphics, Controls grid, Completion screen, LocalStorage save/load).

### Notes
- Optional high-resolution asset preview files for `?benchmark=pipeline` can be downloaded anytime via `python3 assets/scripts/fetch_assets.py`; when not fetched, the preview falls back seamlessly to committed repository CC0 HDRIs, PBR textures, and Draco GLBs under `public/assets/library/`.

---
name: visual-quality-review
description: Independent browser-based visual quality review skill for CHROME FRONTIER. Captures live playable-game screenshots at controlled camera positions, scores 9 quality dimensions (1-5) with visual evidence, enforces hard-fail gating on critical defects, and requires re-capture after fixes. Invoke after every significant visual, architectural, character, lighting, or UI change.
---

# Visual Quality Review (Chrome Frontier)

## Core Mandate
Code execution, clean builds, and isolated Blender renders are **never** proof of visual quality. Every approval must be backed by actual playable-game browser captures (`http://127.0.0.1:5173/` and `/?benchmark=curated`) at gameplay distances.

## Controlled Capture Protocol
For fair before-and-after comparisons, hold constant:
1. **Viewport Resolution:** `1280×720`
2. **Camera Positions:**
   - Benchmark Close-Up: `/?benchmark=curated` (characters, horse, photogrammetry rocks/flora)
   - Street & Plaza Gameplay: `/` → click `PLAY` → `2.8s` intro settle → `KeyW 2.0s` (Sun-Dial Plaza)
   - Landmark & Interior Check: Approach doorway (`Bastion & Stables Ridge` / `Saloon Crescent`) → verify hinged door opens & inspect interior
3. **Lighting State:** Default `GOLDEN FRONTIER` (`?mood=amber`) + at least one secondary mood (`?mood=sunset` or `?mood=meridian`)
4. **Runtime Hygiene:** Confirm `0` console errors, `0` page errors, `0` failed network requests, and `60 FPS` target via `?perf=1` (`[P]`).

## 9-Dimension Visual Scorecard (1–5)
Score each dimension honestly with direct visual evidence (see `checklists/review-scorecard.md`):
1. **Form** (geometry, proportion, silhouette, structural logic)
2. **Material** (PBR roughness/metalness, UV scale, wear, timber/rust/chrome contrast)
3. **Lighting** (warm-key/cool-shadow balance, contact shadows, exposure)
4. **Atmosphere** (depth haze, sky, wind, dust, horizon framing)
5. **Composition** (focal hierarchy, camera clarity, foreground/midground/background)
6. **Identity** (distinctive character fashion & building individuality)
7. **Integration** (visual cohesion across characters, buildings, terrain, UI)
8. **Gameplay** (collision, doors, actions, NPC navigation, responsiveness)
9. **Performance** (FPS, frame time, shadow culling, draw-call discipline)

## Hard-Fail Gating Rule
**A high average score never hides a critical failure.** Automatically REJECT and require fix + re-capture if ANY of the following occur:
- Any console/page error or WebGL/bloom `NaN` artifact.
- Character/NPC clipping through platforms, walls, or doorways.
- Occluded or broken UI controls (e.g., Title Screen behind canvas).
- Exterior building doorway blocked by placeholder geometry.
- Tall vegetation obscuring the player or gameplay sightlines.
- Unresolved sphere/cylinder mannequin silhouette on hero cast.

## Supporting Files
- Review Scorecard & Defect Log Template: `checklists/review-scorecard.md`

# CHROME FRONTIER — Quality Transformation Log

**Scope:** Continuous studio record of every structural, artistic, and experiential transformation from v1 baseline through the current **v5 PlayStation-Style Adventure & Technical Efficiency** build.

---

## Transformation 1 — Rendering, Reflections & Shadow Integrity
- **What was wrong:** Preetham `Sky` + low-threshold `UnrealBloomPass` washed out the upper sky to white; `±75 m` directional shadow frustum produced mushy low-res shadows; raw metallic objects looked like flat grey paint; applying custom `onBeforeCompile` dust shaders onto `SkinnedMesh` (`Xbot.glb`) and `MorphTarget` (`Horse.glb`) caused `NaN` propagation across separable Gaussian bloom passes.
- **What changed:** Switched to unclipped CC0 `goegap_2k.hdr` for `scene.background` + `PMREMGenerator` `scene.environment`, tightened `DirectionalLight` shadow frustum to `±28 m` (`2048×2048` = `~2.7 cm/texel`), added `GTAOPass` contact AO (`blendIntensity: 0.68`) + high-threshold glint-only `UnrealBloomPass` (`threshold: 1.65`), and isolated NaN-safe PBR metallic materials for skeletal/morph characters.
- **Evidence:** Verified live at `1280×720` with zero black occlusion, crisp shadow edges across Sun-Dial Plaza, and deep cobalt sky reflections on chrome.

## Transformation 2 — Physical World Integrity & Spatial Layout
- **What was wrong:** Straight corridor town ("one road with two rows of buildings"), repetitive box templates, and characters casually walking through elevated porches/platforms.
- **What changed:** Built `src/physics/collision.js` (`PhysicsWorld`) with arbitrarily rotated OBB walkable decks (`solidSides: true`), continuous walkable staircases/ramps, solid walls/cylinders, and ray-sampled third-person camera collision clamping. Reconstructed Quicksilver Gulch into an irregular multi-district radial hub: Sun-Dial Plaza (30 m Cantilevered Meridian Clock Tower), Saloon Crescent (The Mercury Grand Saloon + Sawtooth Silver Exchange), Elevated Foundry Terrace (`+1.25 m` ramp + blast furnace + rotating flywheel), Octagonal Sheriff's Bastion, Parabolic Hangar Stables, Twin-Pylon Canyon Gate, and Redchrome Watch-Bridge.
- **Evidence:** Verified smooth walk-up onto Sun-Dial Plaza, Foundry Terrace discovery trigger, and zero clipping through vertical deck walls.

## Transformation 3 — Production Asset Curation & Cyber-Fusion Character Identity
- **What was wrong:** Primitive lofted mannequins, dodecahedron boulders, and full-mirror "chrome puppet" humanoids.
- **What changed:** Built structured `assets/library/` + `ASSET-MANIFEST.md` (with active rejection governance, e.g. rejecting `CoffeeCart_01`). Integrated Mixamo-rigged `Xbot.glb` (`SkeletonUtils.clone` + `AnimationMixer`), sculpted `Horse.glb` (morph-target gallop), 7 real Poly Haven CC0 photogrammetry Namaqualand cliffs & boulders (`Box3` auto-normalized), `cliff_side` & `Rocks001` PBR sets, photogrammetry desert succulents & grass, and scanned Western props (`vintage_oil_lamp`, `wooden_barrels_01`, `wooden_crate_01`). Replaced full-chrome character bodies with **Cyber-Fusion Frontier Fashion** (matte obsidian/crimson/indigo/ochre textiles + worn saddle-leather Stetsons, bandoliers & gunbelts + satin titanium + asymmetrical mirror-chrome left pauldron).
- **Evidence:** Live browser inspection confirmed full-size cm-scaled Stetson hats, cyan visors, crimson capelet flutter, and rich photogrammetry rock/prop detail.

## Transformation 4 — Controller-First Gameplay, Living NPCs & Ghost-of-Tsushima Atmosphere
- **What was wrong:** Keyboard-only prototype controls, stationary NPCs, no dodge/whistle/guiding-wind mechanics, static camera during dialogue, generic single footstep sound, and passive world mystery.
- **What changed:** Built `InputManager` (PlayStation Gamepad API + Keyboard/Mouse with dynamic HUD prompts), Frontier Dodge (`○`/`C`), Whistle-for-Argentum (`△`/`F`), Ghost-of-Tsushima Guiding Wind (`L1`/`G`) steering global wind + sweeping luminous ribbons, autonomous NPC patrol routines (`walk` ↔ `idle` crossfades), Cinematic Over-the-Shoulder Dialogue Camera, NSP `speedField` intro fly-in + `EventRumble`, wind-reactive cloth frontier banners + cape flutter, surface-aware WebAudio (`sand`/`metal`/`rock` + gust-reactive wind), and 3 inspectable Silver Meridian anomalies logging field clues.
- **Evidence:** Full interactive playtest verified `KeyG` Guiding Wind ribbons, `KeyC` dodge onto Sun-Dial Plaza, roving NPC patrols, `KeyF` whistle feedback, and `KeyE` cinematic over-the-shoulder dialogue camera with zero console or network errors.

## Remaining Weaknesses & Next Priority
1. **Architecture Photogrammetry Upgrade:** While terrain geology, flora, props, horse, and characters now use real scanned/skeletal assets, several secondary town buildings still combine procedural structural meshes with `saloon_mercury.glb`.
2. **Enterable Building Interiors:** Saloon and Silver Exchange currently focus on walkable exterior verandas/docks rather than seamless indoor rooms.
3. **Interactive Bounty Encounter:** Adding a dynamic desert outlaw encounter or timed horse-chase side activity would deepen the mid-game loop further.

# CHROME FRONTIER — Visual World Intelligence & Approval Direction Set

**Premise:** `ORGANIC DESERT × METALLIC CIVILISATION`
**Core Rule:** Chrome is a material, not a character identity. Sky and atmosphere are active storytelling instruments, not a permanently blue backdrop.

---

## Part 1 — Curated 10-Domain Visual Reference Architecture

| Domain | Primary Benchmarks | Extracted Transferable Principles | Verified In-Game Application |
|---|---|---|---|
| **1. World Atmosphere** | *Dune: Part Two*, *Blade Runner 2049* | Oppressive desert scale, warm ochre air density, foreground/midground/background depth separation via exponential haze | `AtmosphereSystem` (`src/systems/atmosphere.js`) defaulting to **Amber Dust Afternoon** |
| **2. Sky & Weather** | *Mad Max: Fury Road*, Western cinematography | Authored environmental moods rather than static blue sky: low-sun copper/violet sunsets, heavy ochre dust fronts, surreal moonlit eclipses | 5 live-switchable moods (`[M]` / `?mood=`): `AMBER DUST`, `COPPER SUNSET`, `DUST STORM`, `MERIDIAN ECLIPSE`, `HIGH NOON` |
| **3. Desert & Geology** | *Ghost of Tsushima*, Namaqualand arid mesas | Real 3D fractured photogrammetry rock strata, sand-skirt transitions, natural overhangs & canyon arches | 7 Poly Haven CC0 photogrammetry scans (`namaqualand_cliff_01`, `boulder_01`, `namaqualand_boulder_02..06`) + `cliff_side` PBR arch |
| **4. Architecture** | Avant-garde civic/industrial architecture, frontier towns | Distinct silhouette per building typology (radial plaza, clock tower, sunburst saloon, sawtooth store, blast-furnace terrace, octagonal bastion, parabolic hangar) | Multi-district Quicksilver Gulch hub (`src/world/buildWorld.js`) |
| **5. Character Silhouettes** | *JoJo's Bizarre Adventure: Steel Ball Run* | Recognisable silhouette at 30 m through asymmetric headgear, high collars, split coattails, and theatrical shoulder/waist proportions | Silas's asymmetric twin coattails + wing-pauldron vs Sheriff's broad cobalt mantle + tall marshal hat |
| **6. Fashion & Costume** | Haute couture, editorial Western tailoring | Editorial contrast: crisp ivory silk + imperial crimson + obsidian velvet + worn saddle leather + selective gold/chrome hardware | `createCouturePalette()` (`src/characters/buildCharacters.js`) |
| **7. Mechanical Anatomy** | *Horizon Forbidden West* | Purposeful articulated joints contrasted against layered textiles rather than exposed toy pistons | Mixamo skeletal `Xbot.glb` re-materialized with matte velvet joints + tailored ivory/cobalt/ochre outer panels |
| **8. Horses & Creatures** | *Red Dead Redemption 2* | True equine musculature, morph-target gallop stride, terrain pitch/roll adaptation, and ceremonial Western tack | Sculpted `Horse.glb` + draped imperial-crimson flank caparison + saddle leather & gold breastplate medallion |
| **9. Materials & Lighting** | PBR desert optics | Unclipped `goegap_2k.hdr` PMREM reflections paired with mood-scaled `environmentIntensity`, tight `±28 m` crisp directional shadows, `GTAOPass` contact AO | `materials.js` + `AtmosphereSystem` + `PerformanceManager` selective shadow culling |
| **10. Cinematic Composition** | Manga panel framing, NSP motion principles | Purposeful `speedField` intro camera sweep, calm over-the-shoulder dialogue two-shots, Guiding Wind visual leading lines | `nspMotion.js` + `worldLife.js` Guiding Wind ribbons |

---

## Part 2 — Visual Direction Approval Set (7 Core Elements)

### 1. Definitive Protagonist — **SILAS**
- **Silhouette & Material Direction:** Ivory-silk tailored chassis over obsidian-velvet joints; high-standing imperial-crimson collar with gold rim; asymmetric wind-fluttering twin crimson/gold coattails; sculptural mirror-chrome left wing-pauldron with 3 gold starburst studs; rakishly tilted dark-velvet Stetson with gold-chrome crescent crest & glowing cyan visor.
- **Why CHROME FRONTIER:** Unmistakably editorial frontier couture — zero generic robot-in-a-hat feel.
- **In-Game Validation:** Verified at close-up (`?benchmark=curated`) and third-person gameplay distance (`/`), with live wind-coupled coattail flutter.
- **Remaining Weakness:** Uses `Xbot.glb` underlying mesh; a bespoke sculpted couture garment mesh in Blender could push sleeve/boot tailoring even further.

### 2. Three Contrasting NPC Identities
- **Sheriff Vance Alloy:** Broad-shouldered imperial-cobalt & ivory marshal trench-mantle, twin gold epaulettes, starburst chest badge, tall flat-crowned marshal hat, authoritative patrol route.
- **Blacksmith Gideon Forge:** Broad heavy-set dark-gunmetal & saddle-leather chassis, bare dark-helmeted visor head (no hat), antique-brass back furnace pack, elevated Foundry Terrace routine.
- **Aurelius the Meridian Witness:** Tall, slender mirror-chrome & obsidian-velvet silhouette crowned with an inclined golden halo, standing atop the Redchrome Watch-Bridge.
- **Remaining Weakness:** All 8 NPCs share the `Xbot.glb` base rig; sourcing a second female/stylised skeletal base rig for Clara Quicksilver would add further anatomical variety.

### 3. Distinctive Mechanical Horse — **ARGENTUM**
- **Silhouette & Material Direction:** Sculpted anatomical `Horse.glb` in liquid mirror-chrome, draped imperial-crimson flank caparison, saddle-leather & gold Western saddle, flush gold Meridian breastplate medallion, real morph-target gallop animation + terrain slope pitch/roll adaptation + whistle-to-call navigation (`[F / △]`).
- **Remaining Weakness:** Morph-target gallop loops one speed-scaled clip rather than separate walk/trot/canter skeletal clips.

### 4. Landmark Frontier Building — **THE MERCURY GRAND SALOON**
- **Silhouette & Material Direction:** Sculpted GLB veranda building elevated on a walkable `+0.95 m` deck with chrome front stairs, parabolic mirror-chrome awning, sweeping asymmetric twin gold/chrome sunburst ribs (`13.5 m` high), suspended mirror-chrome crescent & spinning cyan marquee halo, and crimson entrance drapes.
- **Remaining Weakness:** Interior saloon room is not yet enterable.

### 5. Town Street Composition — **SUN-DIAL PLAZA (QUICKSILVER GULCH)**
- **Composition:** Radial multi-district hub framing foreground (Silas + brass/steel Sun-Dial Plaza), midground (30 m Cantilevered Clock Tower, Mercury Saloon sunburst crown, Silver Exchange sawtooth roof, Sheriff's Octagonal Bastion, rippling cloth banners), and background (photogrammetry Namaqualand cliffs & atmospheric haze).

### 6. Expansive Canyon Environment — **REDCHROME CANYON**
- **Composition:** Twin-Pylon Canyon Gate leading through real photogrammetry Namaqualand cliff walls and boulders, beneath a `cliff_side`-textured natural sandstone arch, up to the walkable `+2.0 m` Chrome Watch-Bridge overlooking the dunes.

### 7. Four (+1) Atmospheric Sky & Lighting Conditions (Live `[M]` Switcher)
1. **`AMBER DUST` (Default Hero Mood):** *Dune* / *Blade Runner 2049* oppressive ochre haze, hazy Mie sun halo, warm long shadows.
2. **`COPPER SUNSET`:** Deep violet zenith to fiery copper horizon, `16°` low sun casting dramatic long architectural silhouettes.
3. **`DUST STORM`:** Brooding slate-ochre storm front, dense `0.0092` haze, `1.85×` surging desert wind & dust streaks.
4. **`MERIDIAN ECLIPSE`:** Deep indigo starlit night pierced by a luminous silver-cyan Meridian sky arc, making lanterns, visors, and anomalies glow.
5. **`HIGH NOON`:** Crisp midday Goegap desert HDRI sky preserved as an optional state.

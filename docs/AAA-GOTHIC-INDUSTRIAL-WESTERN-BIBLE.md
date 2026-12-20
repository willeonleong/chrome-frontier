# CHROME FRONTIER — AAA Development Language & Production Standards
## Identity: GOTHIC INDUSTRIAL WESTERN

**Consolidated Visual Pillars:**
- **Rockstar Games (*Red Dead Redemption 2*):** Systemic world simulation, relaxed locomotion transitions, contextual NPC daily schedules, authentic timber/leather/iron settlement construction, and living animal behaviours (GDC: *Remember to Relax*, *Wildlife of RDR2*).
- **Sucker Punch (*Ghost of Tsushima*):** Unified global wind field driving cloth, vegetation, embers, smoke, and Guiding Wind ribbons; colour-scripted lighting moods; breathable borderless UI (PlayStation Blog: *How Stunning Visual Effects Bring Ghost of Tsushima to Life*).
- **Guerrilla Games (*Horizon Forbidden West*):** Articulated mechanical creature anatomy, clear PBR material separation (gunmetal, brushed steel, oxidised brass, weathered textiles), and procedural surface weathering (GDC: *Taking a Procedural Approach*).
- **FromSoftware (*Bloodborne*):** Gothic layered tailoring (high upturned wool collars, shoulder capelets, silver clasps, asymmetrical silhouettes), atmospheric tension, and tactile worn surfaces.
- **CD Projekt RED (*The Witcher 3*) & *Steel Ball Run* (design principles only):** Narrative spaces with environmental clues, distinct regional identities, and eccentric theatrical silhouettes without copying protected designs.

---

## Production Standards Enforced in CHROME FRONTIER

1. **Dynamic Time-of-Day & Weather Lighting (No Permanent High Noon):**
   - 7 authored lighting conditions (`Golden Hour` default, `Dusty Afternoon`, `Harsh Noon`, `Copper Sunset`, `Storm Front`, `Blue Hour`, `Moonlit Night`) controlling sun elevation/azimuth, direct/hemisphere bounce, fog density, exposure, wind multiplier, sky scattering, and automatic practical lamp/window intensity boost at dusk & night.
2. **Coherent Global Environmental Choreography:**
   - One shared `windUniforms` vector drives desert bunchgrass, agave/sagebrush, Silas's GPU fluid cloth scarf, town banners, chimney smoke plumes, foundry sparks, dust puffs, and Guiding Wind ribbons.
3. **Separated AI, Animation & Interaction Reliability:**
   - `NPCBrain` separates daily schedule/behaviour decisions from `CharacterActionController` skeletal blending and contextual upper-body acting (`PATROL`, `LEAN_OBSERVE`, `WORK_HAMMER`, `SOCIAL_GESTURE`, `GREET_PLAYER`, `CONVERSE`).
   - `HorseBrain` drives authentic equine idle behaviours (`IDLE_BREATHE`, `GRAZE_DIP`, `ALERT_SCAN`, `HOOF_PAW`, `SNORT_SHAKE`) + 4-gait locomotion (`WALK`, `TROT`, `CANTER`, `GALLOP`).
   - `MechanicalHound` implements articulated 4-leg mechanical locomotion + perception FSM (`PATROL`, `SCENT_TRACK`, `INVESTIGATE_PLAYER`, `ALERT_DEFENSIVE`, `FRIENDLY_SIT`).
4. **Repeatable Live Browser Acceptance Gate:**
   - Every visual and behavioural change is validated in the live browser at `1280×720` (`60 FPS`, zero console/page/network errors) across multiple lighting conditions from consistent camera framing.

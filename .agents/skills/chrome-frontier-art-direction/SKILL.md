---
name: chrome-frontier-art-direction
description: Creative authority for CHROME FRONTIER governing the Organic Desert x Metallic Civilisation identity, 70/20/10 Wild West timber-and-chrome architectural language, Steel Ball Run-inspired haute-couture character fashion, warm-key/cool-shadow lighting, and restrained HUD design. Invoke before creating, adapting, or reviewing any character, building, prop, terrain, lighting state, or UI element in chrome-frontier.
---

# Chrome Frontier Art Direction

## Core Creative Premise
**ORGANIC DESERT × METALLIC CIVILISATION** — an original, eccentric, theatrical frontier adventure where an alternative Wild West civilisation developed around advanced metallurgy while the natural desert remains raw and organic.

**Cardinal Rule:** *Chrome is a material, not a character identity or whole-building paint bucket.*

## Mandatory Visual Language

1. **Architecture — 70 / 20 / 10 Material Ratio**
   - **70% Authentic Wild West Material Culture:** Aged oak planks (`agedTimber` / `darkTimber`), exposed timber framing, porch columns, diagonal knee-braces, wooden railings, mullioned warm-lit windows, rusted corrugated iron (`rustedIron`), aged iron brackets.
   - **20% Surgical Mirror-Chrome & Brass Trim:** Mirror-chrome boardwalk aprons, roof cornices, awning trims, perforated street grates, brass signage and clockwork hardware.
   - **10% Monumental Metallic Civilisation Landmarks:** Colossal chrome industrial mega-structures on the horizon and razor-sharp tilted mirror-chrome desert monoliths slicing cleanly out of red sandstone.
   - **Structural Logic:** Every building must show foundations, framing, roof overhang, functional hinged/swinging doors, and a seamlessly enterable furnished interior.

2. **Characters & Fashion (*Steel Ball Run*-Inspired Principles — Original IP Only)**
   - **No sphere-and-cylinder mannequins:** Characters must use authored clothed humanoid anatomy (e.g., `Soldier.glb` or sculpted couture garments, never bare `Xbot.glb` ball-joint silhouettes for hero cast).
   - **Editorial Contrast:** Pair matte tailored textiles (ivory silk, obsidian velvet, imperial crimson, marshal cobalt, ochre wool) and worn saddle leather against selective mirror-chrome and gold focal hardware.
   - **Silhouette Readability at 30 m:** Every major character must read from silhouette alone via asymmetric headgear, high architectural collars, draped Subdivision-Surface mantles, crossed gear, and distinct body proportions.

3. **Lighting, Sky & Atmosphere**
   - **Never a permanently uniform blue or uniformly orange wash.**
   - Default **`GOLDEN FRONTIER`** lighting must balance a **warm sunlit key** against **cool cerulean-slate sky shadows** (`hemiSky` cool, `sunCol` warm-white, subtle atmospheric distance haze).
   - Authored mood states (`GOLDEN FRONTIER`, `COPPER SUNSET`, `DUST STORM`, `MERIDIAN ECLIPSE`, `HIGH NOON`) must shift sky, fog, sun angle, wind intensity, and environment reflection weight as one unified system.

4. **UI & Text Restraint**
   - Keep text minimal, theatrical, and scannable (single-line quest objectives, 1-line manga-paced dialogue beats, quiet HUD panels that never compete with the 3D viewport).

## Immediate Rejection Criteria
Reject any asset, scene, or UI change that exhibits:
- Bare mannequin ball-joints or primitive box/cylinder attachments used as final visible character clothing.
- Generic box buildings without porch framing, roof overhangs, weathering, or functional interiors.
- Uniformly orange or flat shadowless ambient lighting.
- Tall vegetation obscuring the player, doorways, or main town streets.
- Verbose explanatory UI paragraphs or overlapping HUD panels.

## Supporting Files
- Reference Bible & 14-Image Teardown: `references/visual-bible.md`
- Pre-Merge Art Direction Gate: `checklists/art-direction-gate.md`

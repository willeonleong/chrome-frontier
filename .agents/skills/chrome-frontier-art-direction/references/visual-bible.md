# Chrome Frontier Visual Bible & Reference Synthesis

Distilled from the verified 14-image Reference Board 01 (`docs/VISUAL-TEARDOWN-BOARD-01.md`) and `docs/VISUAL-WORLD-INTELLIGENCE.md`.

## 1. Benchmark Principles (Zero IP Copying)
- **Steel Ball Run:** Eccentric frontier fashion, asymmetric hats/collars, bold graphic emblems (starbursts, crescents, horseshoes), theatrical poses, and unmistakable silhouettes.
- **Ghost of Tsushima:** Coherent directional wind field, Guiding Wind visual leading lines, waist-high trail-edge grass plumes (kept clear of town streets), and elevated cliff overlooks.
- **Red Dead Redemption 2:** Inhabited timber-and-iron Western towns, lived-in prop corners (barrels, crates, hitching posts, oil lamps), autonomous NPC routines, and grounded horse handling.
- **Horizon Forbidden West:** Layered textile-over-mechanical construction, purposeful dark gunmetal under-frames under sculpted outer shells.
- **Dune / Blade Runner 2049 / Mad Max:** Monumental horizon scale (55 m chrome reactor mega-structure), razor-sharp mirror-chrome desert monoliths, and dramatic authored weather/time-of-day moods.

## 2. Approved Material Families (`src/systems/materials.js`)
- **Organic Desert:** `matteSand` (Poly Haven `sand_03` + Fresnel micro-glitter), 7 Poly Haven Namaqualand photogrammetry cliffs/boulders (`Box3` auto-normalized), `cliff_side` & `Rocks001` PBR sets.
- **Wild West Construction:** `agedTimber` & `darkTimber` (`oak_wood_planks`), `rustedIron` (`corrugated_iron_03`), both layered with `applyDesertDustWeathering`.
- **Metallic Civilisation:** `mirrorChrome`, `polishedSilver`, `satinChrome`, `brushedAluminium`, `satinSteel`, `darkGunmetal`, `oxidisedBrass`, `goldChrome`.
- **Couture Character Palette:** Matte textiles (`ivorySilk`, `obsidianVelvet`, `imperialCrimson`, `marshalCobalt`, `ochreWool`) + `saddleLeather` / `darkLeather` + selective mirror-chrome/gold hardware.

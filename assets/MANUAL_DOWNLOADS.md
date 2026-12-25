# CHROME FRONTIER — Manual Browser Downloads Checklist

Some AAA-grade free assets require an interactive browser login/download token. **Never bypass login gates or download non-commercial (CC BY-NC) assets.**

Drop downloaded files into the target subfolder listed below, then run:
```bash
blender --background --python assets/scripts/process_asset.py -- assets/models/<file> assets/processed/<name>.glb --lod1-ratio 0.4 --collision
```

---

## 1. Fab / Quixel Megascans (Free Tier — Commercial-Safe Check Required)
- **Search Keywords:**
  - `desert sandstone cliff`
  - `weathered rusted steel beam`
  - `abandoned industrial generator`
  - `dried desert shrub`
- **Recommended Export Format:** `.glb` or `.glTF` (2K–4K textures)
- **Target Subfolder:** `assets/models/megascans/` (textures → `assets/textures/megascans/`)

## 2. Adobe Mixamo (Rigged Characters & Animations)
- **Search Keywords:**
  - Characters: `Y Bot`, `X Bot`, `Vanguard`, `Cowboy`, `Nomad`
  - Animations: `Idle`, `Walk`, `Run`, `Sword Slash`, `Dodge Roll`, `Horse Riding`, `Aiming`
- **Recommended Export Format:** `.fbx` (Binary, `Without Skin` for animation clips, `T-Pose` with skin for base rig)
- **Target Subfolder:** `assets/models/mixamo/`

## 3. Sketchfab (Filter: Downloadable + **CC0** / **CC-BY** Only — NO CC BY-NC)
- **Search Keywords:**
  - `western saloon interior CC0`
  - `industrial pipe valve pack CC0`
  - `horse saddle leather CC0`
  - `canyon rock photogrammetry CC0`
  - `mechanical wolf hound CC0`
- **Recommended Export Format:** `.glb` (glTF 2.0 binary)
- **Target Subfolder:** `assets/models/sketchfab/`

## 4. NASA 3D Resources / Smithsonian Open Access (Public Domain)
- **Search Keywords:**
  - `mammalian osteology skull` (canine/equine anatomical reference)
  - `desert terrain DEM` / `USGS 3DEP`
- **Recommended Export Format:** `.glb` / `.obj` / GeoTIFF
- **Target Subfolder:** `assets/models/reference/`

---

### Post-Download Processing
1. Verify license is **CC0 / Public Domain / MIT / Commercial-Safe CC-BY**.
2. Record the asset in `assets/manifest.json`.
3. Run `assets/scripts/process_asset.py` via headless Blender to normalize transforms, ground pivot, build `LOD1`, and export self-contained `.glb` into `assets/processed/`.

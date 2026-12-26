#!/usr/bin/env python3
"""
Zero-Budget AAA 3D Asset Fetcher for CHROME FRONTIER.
Queries public, unauthenticated JSON REST APIs:
  - Poly Haven  (https://api.polyhaven.com) — CC0 1.0 Public Domain
  - ambientCG   (https://ambientcg.com/api/v2) — CC0 1.0 Public Domain

Usage:
  python3 assets/scripts/fetch_assets.py
  python3 assets/scripts/fetch_assets.py --resolution 4k
  python3 assets/scripts/fetch_assets.py --test-batch   (default: 2 props, 3 PBR materials, 1 HDRI)

Skips any file that already exists locally and passes a non-zero size check.
Automatically updates assets/manifest.json with source URL, license, resolution, and local path.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS_DIR = ROOT / "assets"
MODELS_DIR = ASSETS_DIR / "models"
TEXTURES_DIR = ASSETS_DIR / "textures"
HDRIS_DIR = ASSETS_DIR / "hdris"
PUBLIC_PREVIEW_DIR = ROOT / "public" / "assets" / "pipeline_preview"
MANIFEST_PATH = ASSETS_DIR / "manifest.json"

USER_AGENT = "ChromeFrontierAssetPipeline/1.0 (+https://github.com/willeonleong/chrome-frontier)"

# Curated zero-budget CC0 starter test batch (2 props, 3 PBR materials, 1 HDRI)
TEST_BATCH = {
    "polyhaven_models": [
        {"id": "bench_vice_01", "name": "Bench Vice 01", "res": "2k"},
        {"id": "steel_frame_shelves_01", "name": "Steel Frame Shelves 01", "res": "2k"},
    ],
    "polyhaven_textures": [
        {"id": "weathered_peeling_timber", "name": "Weathered Peeling Timber", "res": "2k"},
    ],
    "ambientcg_materials": [
        {"id": "Concrete044D", "name": "Concrete 044D", "res": "2K-JPG"},
        {"id": "Rust009", "name": "Rust 009", "res": "2K-JPG"},
    ],
    "polyhaven_hdris": [
        {"id": "rogland_sunset", "name": "Rogland Sunset HDRI", "res": "2k", "fmt": "hdr"},
    ],
}


def http_get_json(url: str, retries: int = 4, backoff: float = 1.6) -> dict:
    """Fetch JSON with clean retry and HTTP 429 rate-limit handling."""
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            last_err = e
            wait = float(e.headers.get("Retry-After", backoff * (2 ** attempt)))
            if e.code in (429, 500, 502, 503, 504):
                print(f"  [retry {attempt+1}/{retries}] HTTP {e.code} on {url} — sleeping {wait:.1f}s")
                time.sleep(wait)
                continue
            raise
        except Exception as e:
            last_err = e
            wait = backoff * (2 ** attempt)
            print(f"  [retry {attempt+1}/{retries}] {e} on {url} — sleeping {wait:.1f}s")
            time.sleep(wait)
    raise RuntimeError(f"Failed GET JSON after {retries} attempts: {url} ({last_err})")


def download_file(url: str, dest: Path, retries: int = 4, backoff: float = 1.6) -> bool:
    """Download file if missing or zero bytes. Returns True if downloaded, False if skipped."""
    if dest.exists() and dest.stat().st_size > 0:
        print(f"  [skip] {dest.relative_to(ROOT)} ({dest.stat().st_size:,} bytes already present)")
        return False

    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=90) as resp, open(tmp, "wb") as out:
                shutil.copyfileobj(resp, out, length=1024 * 64)
            if tmp.stat().st_size == 0:
                raise RuntimeError("Downloaded file is 0 bytes")
            tmp.replace(dest)
            print(f"  [ok]   {dest.relative_to(ROOT)} ({dest.stat().st_size:,} bytes)")
            return True
        except urllib.error.HTTPError as e:
            last_err = e
            if tmp.exists():
                tmp.unlink()
            wait = float(e.headers.get("Retry-After", backoff * (2 ** attempt)))
            if e.code in (429, 500, 502, 503, 504):
                print(f"  [retry {attempt+1}/{retries}] HTTP {e.code} downloading {dest.name} — sleeping {wait:.1f}s")
                time.sleep(wait)
                continue
            raise
        except Exception as e:
            last_err = e
            if tmp.exists():
                tmp.unlink()
            wait = backoff * (2 ** attempt)
            print(f"  [retry {attempt+1}/{retries}] {e} downloading {dest.name} — sleeping {wait:.1f}s")
            time.sleep(wait)
    raise RuntimeError(f"Failed download after {retries} attempts: {url} ({last_err})")


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return {
        "project": "CHROME FRONTIER",
        "pipeline_version": "1.0.0",
        "policy": "Zero-budget, CC0 / Public Domain / MIT only.",
        "assets": [],
    }


def upsert_manifest(manifest: dict, entry: dict) -> None:
    assets = manifest.setdefault("assets", [])
    for i, existing in enumerate(assets):
        if existing.get("id") == entry.get("id"):
            assets[i] = entry
            return
    assets.append(entry)


def fetch_polyhaven_model(item: dict, manifest: dict) -> None:
    asset_id = item["id"]
    res = item["res"]
    print(f"\n[Poly Haven Model] {asset_id} ({res})")
    files_json = http_get_json(f"https://api.polyhaven.com/files/{asset_id}")
    gltf_root = files_json.get("gltf", {})
    if res not in gltf_root:
        # Fallback to best available resolution
        available = list(gltf_root.keys())
        if not available:
            print(f"  [warn] No glTF available for {asset_id}")
            return
        res = "2k" if "2k" in available else available[0]
    info = gltf_root[res].get("gltf") or {}
    main_url = info.get("url")
    if not main_url:
        print(f"  [warn] Missing glTF URL for {asset_id}")
        return

    out_dir = MODELS_DIR / asset_id
    main_dest = out_dir / Path(urllib.parse.urlparse(main_url).path).name
    download_file(main_url, main_dest)

    # Download included .bin and texture dependencies preserving relative paths
    includes = info.get("include") or {}
    for rel_path, inc in includes.items():
        inc_url = inc.get("url")
        if inc_url:
            download_file(inc_url, out_dir / rel_path)

    # Also mirror into public/assets/pipeline_preview/models/<id> for live browser preview
    preview_dir = PUBLIC_PREVIEW_DIR / "models" / asset_id
    if preview_dir.exists():
        shutil.rmtree(preview_dir)
    shutil.copytree(out_dir, preview_dir)

    upsert_manifest(manifest, {
        "id": asset_id,
        "name": item["name"],
        "category": "model",
        "source": "Poly Haven",
        "source_url": f"https://polyhaven.com/a/{asset_id}",
        "license": "CC0 1.0 Public Domain",
        "target_resolution": res,
        "poly_count": "source_unprocessed",
        "local_path": str(main_dest.relative_to(ROOT)),
        "preview_path": f"./assets/pipeline_preview/models/{asset_id}/{main_dest.name}",
    })


def fetch_polyhaven_texture(item: dict, manifest: dict) -> None:
    asset_id = item["id"]
    res = item["res"]
    print(f"\n[Poly Haven Texture] {asset_id} ({res})")
    files_json = http_get_json(f"https://api.polyhaven.com/files/{asset_id}")
    out_dir = TEXTURES_DIR / asset_id
    map_keys = {"Diffuse": "diff", "nor_gl": "nor", "Rough": "rough", "AO": "ao", "Displacement": "disp"}
    downloaded_maps = {}

    for api_key, short in map_keys.items():
        res_block = files_json.get(api_key, {})
        chosen_res = res if res in res_block else ("2k" if "2k" in res_block else ("1k" if "1k" in res_block else None))
        if not chosen_res:
            continue
        fmt_block = res_block[chosen_res]
        ext = "jpg" if "jpg" in fmt_block else ("png" if "png" in fmt_block else None)
        if not ext:
            continue
        url = fmt_block[ext].get("url")
        if url:
            dest = out_dir / f"{short}.{ext}"
            download_file(url, dest)
            downloaded_maps[short] = str(dest.relative_to(ROOT))

    # Mirror lightweight preview copy
    preview_dir = PUBLIC_PREVIEW_DIR / "textures" / asset_id
    if preview_dir.exists():
        shutil.rmtree(preview_dir)
    if out_dir.exists():
        shutil.copytree(out_dir, preview_dir)

    upsert_manifest(manifest, {
        "id": asset_id,
        "name": item["name"],
        "category": "texture",
        "source": "Poly Haven",
        "source_url": f"https://polyhaven.com/a/{asset_id}",
        "license": "CC0 1.0 Public Domain",
        "target_resolution": res,
        "poly_count": "N/A (PBR Material)",
        "local_path": str(out_dir.relative_to(ROOT)),
        "maps": downloaded_maps,
    })


def fetch_ambientcg_material(item: dict, manifest: dict) -> None:
    asset_id = item["id"]
    res = item["res"]
    print(f"\n[ambientCG Material] {asset_id} ({res})")
    url = f"https://ambientcg.com/api/v2/full_json?id={urllib.parse.quote(asset_id)}&include=downloadData"
    data = http_get_json(url)
    found = data.get("foundAssets") or []
    if not found:
        print(f"  [warn] Asset not found on ambientCG: {asset_id}")
        return

    dl_list = (found[0].get("downloadFolders") or {}).get("default", {}).get("downloadFiletypeCategories", {}).get("zip", {}).get("downloads", [])
    chosen = next((d for d in dl_list if d.get("attribute") == res), None)
    if not chosen:
        chosen = next((d for d in dl_list if "2K-JPG" in str(d.get("attribute"))), None)
    if not chosen and dl_list:
        chosen = dl_list[0]
    if not chosen:
        print(f"  [warn] No ZIP download found for {asset_id}")
        return

    zip_url = chosen.get("downloadLink") or chosen.get("fullDownloadPath")
    out_dir = TEXTURES_DIR / asset_id
    zip_dest = out_dir / f"{asset_id}_{chosen.get('attribute', res)}.zip"
    download_file(zip_url, zip_dest)

    # Extract PBR maps (Albedo/Color, NormalGL, Roughness, Displacement, AO) cleanly
    if zip_dest.exists() and not any(out_dir.glob("*_Color.*")):
        with zipfile.ZipFile(zip_dest, "r") as zf:
            zf.extractall(out_dir)
        print(f"  [extract] {out_dir.relative_to(ROOT)}")

    preview_dir = PUBLIC_PREVIEW_DIR / "textures" / asset_id
    if preview_dir.exists():
        shutil.rmtree(preview_dir)
    preview_dir.mkdir(parents=True, exist_ok=True)
    for f in out_dir.iterdir():
        if f.suffix.lower() in (".jpg", ".png") and any(k in f.name for k in ("Color", "NormalGL", "Roughness", "AmbientOcclusion", "Displacement")):
            shutil.copy2(f, preview_dir / f.name)

    upsert_manifest(manifest, {
        "id": asset_id,
        "name": item["name"],
        "category": "texture",
        "source": "ambientCG",
        "source_url": f"https://ambientcg.com/a/{asset_id}",
        "license": "CC0 1.0 Public Domain",
        "target_resolution": chosen.get("attribute", res),
        "poly_count": "N/A (PBR Material)",
        "local_path": str(out_dir.relative_to(ROOT)),
    })


def fetch_polyhaven_hdri(item: dict, manifest: dict) -> None:
    asset_id = item["id"]
    res = item["res"]
    fmt = item.get("fmt", "exr")
    print(f"\n[Poly Haven HDRI] {asset_id} ({res} {fmt.upper()})")
    files_json = http_get_json(f"https://api.polyhaven.com/files/{asset_id}")
    hdri_block = files_json.get("hdri", {})
    chosen_res = res if res in hdri_block else ("2k" if "2k" in hdri_block else list(hdri_block.keys())[0])
    chosen_fmt = fmt if fmt in hdri_block[chosen_res] else "hdr"
    url = hdri_block[chosen_res][chosen_fmt].get("url")
    dest = HDRIS_DIR / f"{asset_id}_{chosen_res}.{chosen_fmt}"
    download_file(url, dest)

    # Also grab a 2K .hdr for Three.js RGBELoader browser preview compatibility
    hdr_2k_url = (hdri_block.get("2k") or {}).get("hdr", {}).get("url")
    preview_rel = None
    if hdr_2k_url:
        hdr_preview = PUBLIC_PREVIEW_DIR / "hdris" / f"{asset_id}_2k.hdr"
        download_file(hdr_2k_url, hdr_preview)
        preview_rel = f"./assets/pipeline_preview/hdris/{asset_id}_2k.hdr"

    upsert_manifest(manifest, {
        "id": asset_id,
        "name": item["name"],
        "category": "hdri",
        "source": "Poly Haven",
        "source_url": f"https://polyhaven.com/a/{asset_id}",
        "license": "CC0 1.0 Public Domain",
        "target_resolution": chosen_res,
        "format": chosen_fmt,
        "poly_count": "N/A (IBL Environment)",
        "local_path": str(dest.relative_to(ROOT)),
        "preview_path": preview_rel,
    })


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch CC0 3D assets from Poly Haven & ambientCG.")
    parser.add_argument("--test-batch", action="store_true", default=True, help="Fetch starter test batch (2 props, 3 PBR materials, 1 HDRI).")
    parser.add_argument("--resolution", choices=["1k", "2k", "4k"], default="2k", help="Target texture/HDRI resolution (default: 2k).")
    args = parser.parse_args()

    res_upper = f"{args.resolution.upper()}-JPG"
    for d in (MODELS_DIR, TEXTURES_DIR, HDRIS_DIR, PUBLIC_PREVIEW_DIR):
        d.mkdir(parents=True, exist_ok=True)

    manifest = load_manifest()

    for m in TEST_BATCH["polyhaven_models"]:
        fetch_polyhaven_model({**m, "res": args.resolution if args.resolution != "4k" else "2k"}, manifest)
        time.sleep(0.25)

    for t in TEST_BATCH["polyhaven_textures"]:
        fetch_polyhaven_texture({**t, "res": args.resolution}, manifest)
        time.sleep(0.25)

    for a in TEST_BATCH["ambientcg_materials"]:
        fetch_ambientcg_material({**a, "res": res_upper}, manifest)
        time.sleep(0.25)

    for h in TEST_BATCH["polyhaven_hdris"]:
        fetch_polyhaven_hdri({**h, "res": args.resolution}, manifest)

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"\n[done] Updated {MANIFEST_PATH.relative_to(ROOT)} with {len(manifest['assets'])} assets.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

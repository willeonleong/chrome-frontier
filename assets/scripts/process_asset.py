"""
Headless Blender Normalization & LOD Pipeline for CHROME FRONTIER.

Usage:
  blender --background --python assets/scripts/process_asset.py -- <input_path> <output_path> [--lod1-ratio 0.4] [--collision]

Performs:
  1. Imports .gltf / .glb / .fbx / .obj cleanly into an empty scene.
  2. Applies all transforms (scale = 1,1,1; consistent Y-up glTF orientation).
  3. Centers the pivot point at the bottom-center of the combined bounding box (grounded props).
  4. Generates a simplified LOD1 mesh using a Decimate modifier (preserving clean UVs).
  5. Optionally creates a convex-hull collision mesh named `<name>_COL`.
  6. Exports the result as a single self-contained .glb file with embedded PBR textures into assets/processed/.
"""

import os
import sys
from pathlib import Path

try:
    import bpy
    from mathutils import Vector
except ImportError:
    print("ERROR: This script must be run inside Blender:")
    print("  blender --background --python assets/scripts/process_asset.py -- <input_path> <output_path>")
    sys.exit(1)


def parse_args():
    argv = sys.argv
    if "--" not in argv:
        raise ValueError("Missing '--' separator. Usage: blender -b -P process_asset.py -- <input> <output>")
    args = argv[argv.index("--") + 1:]
    if len(args) < 2:
        raise ValueError("Expected at least <input_path> and <output_path>.")
    input_path = Path(args[0]).resolve()
    output_path = Path(args[1]).resolve()
    lod1_ratio = 0.4
    add_collision = False
    i = 2
    while i < len(args):
        if args[i] == "--lod1-ratio" and i + 1 < len(args):
            lod1_ratio = float(args[i + 1])
            i += 2
        elif args[i] == "--collision":
            add_collision = True
            i += 1
        else:
            i += 1
    return input_path, output_path, lod1_ratio, add_collision


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_asset(path: Path):
    ext = path.suffix.lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=str(path))
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=str(path))
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=str(path))
    else:
        raise ValueError(f"Unsupported input format: {ext}")


def get_mesh_objects():
    return [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]


def apply_transforms(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def ground_pivot_bottom_center(objs):
    """Shift all meshes so the combined bounding box bottom-center sits at (0, 0, 0)."""
    min_x = min_y = min_z = float("inf")
    max_x = max_y = float("-inf")
    for obj in objs:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            min_x = min(min_x, wc.x)
            max_x = max(max_x, wc.x)
            min_y = min(min_y, wc.y)
            max_y = max(max_y, wc.y)
            min_z = min(min_z, wc.z)
    center_x = 0.5 * (min_x + max_x)
    center_y = 0.5 * (min_y + max_y)
    offset = Vector((-center_x, -center_y, -min_z))
    for obj in objs:
        obj.location += offset
    apply_transforms(objs)


def generate_lod1(objs, ratio: float):
    lod_objs = []
    for obj in objs:
        dup = obj.copy()
        dup.data = obj.data.copy()
        dup.name = f"{obj.name}_LOD1"
        bpy.context.collection.objects.link(dup)
        mod = dup.modifiers.new(name="LOD1_Decimate", type="DECIMATE")
        mod.ratio = max(0.05, min(0.95, ratio))
        mod.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = dup
        bpy.ops.object.modifier_apply(modifier=mod.name)
        lod_objs.append(dup)
    return lod_objs


def generate_collision_hull(objs):
    """Create a simplified convex hull collision mesh named ASSET_COL."""
    bpy.ops.object.select_all(action="DESELECT")
    copies = []
    for obj in objs:
        dup = obj.copy()
        dup.data = obj.data.copy()
        bpy.context.collection.objects.link(dup)
        dup.select_set(True)
        copies.append(dup)
    bpy.context.view_layer.objects.active = copies[0]
    if len(copies) > 1:
        bpy.ops.object.join()
    col_obj = bpy.context.view_layer.objects.active
    col_obj.name = "ASSET_COL"
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.convex_hull()
    bpy.ops.object.mode_set(mode="OBJECT")
    col_obj.display_type = "WIRE"
    return col_obj


def main():
    input_path, output_path, lod1_ratio, add_collision = parse_args()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    reset_scene()
    import_asset(input_path)
    meshes = get_mesh_objects()
    if not meshes:
        raise RuntimeError(f"No mesh objects found in {input_path}")

    apply_transforms(meshes)
    ground_pivot_bottom_center(meshes)

    lod1_objs = generate_lod1(meshes, lod1_ratio)
    if add_collision:
        generate_collision_hull(meshes)

    # Export self-contained GLB with embedded PBR textures and Y-up orientation
    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )
    print(f"[process_asset] Exported {output_path} ({os.path.getsize(output_path):,} bytes) | LOD1 count={len(lod1_objs)}")


if __name__ == "__main__":
    main()

# Cleans one source model for the game (plan 1.5). Run by tools/assets/build.mjs, headless:
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/prep_prop.py -- <in .gltf/.glb/.fbx/.obj> <out .glb> [options as JSON]
#
# Options: {"ground": true}   stand it on the floor (lowest point at y = 0)
#          {"center": true}   centre it on x/z
#          {"scale": 0.01}    multiply its size (sources in centimetres)
#          {"keep": ["Name"]} keep only objects whose names start with one of these
# Then: transforms applied, empty and unused data removed, exported as one glTF binary with
# Y up (the exporter converts from Blender's Z up). Optimisation happens after, in build.mjs.
import json
import os
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
src, out = args[0], args[1]
opt = json.loads(args[2]) if len(args) > 2 else {}

bpy.ops.wm.read_factory_settings(use_empty=True)
ext = os.path.splitext(src)[1].lower()
if ext in (".gltf", ".glb"):
    bpy.ops.import_scene.gltf(filepath=src)
elif ext == ".fbx":
    bpy.ops.import_scene.fbx(filepath=src)
elif ext == ".obj":
    bpy.ops.wm.obj_import(filepath=src)
else:
    raise SystemExit(f"prep_prop: unsupported source {ext}")

if opt.get("keep"):
    for o in list(bpy.data.objects):
        if o.type == "MESH" and not any(o.name.startswith(k) for k in opt["keep"]):
            bpy.data.objects.remove(o, do_unlink=True)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
if not meshes:
    raise SystemExit("prep_prop: no meshes in the source")

# Bake every transform into the meshes so the prop's root sits at the origin, unrotated.
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
for o in meshes:
    if o.parent:
        m = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = m
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o.type != "MESH":
        bpy.data.objects.remove(o, do_unlink=True)

s = float(opt.get("scale", 1.0))
pts = [v.co * s for o in meshes for v in o.data.vertices]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
shift = Vector((0, 0, 0))
if opt.get("center"):
    shift.x, shift.y = -(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2
if opt.get("ground"):
    shift.z = -lo.z
for o in meshes:
    for v in o.data.vertices:
        v.co = v.co * s + shift
    o.data.update()

size = hi - lo
tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
print(f"prep_prop: {len(meshes)} meshes, {tris} tris, size {size.x:.3f} x {size.z:.3f} (h) x {size.y:.3f} m")

bpy.ops.outliner.orphans_purge(do_recursive=True)
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
print(f"prep_prop: wrote {out}")

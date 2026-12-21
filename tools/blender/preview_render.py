# Quick Cycles preview of a model (plan 1.6 checks; Claude reads the PNG since it cannot see Blender):
#   "<blender.exe>" -b --factory-startup -P tools/blender/preview_render.py -- <.blend/.glb/.fbx> <out.png> [zoom 1=full body, 0.3=face] [action] [frame]
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--")+1:]
src, out = a[0], a[1]
if src.endswith(".blend"):
    bpy.ops.wm.open_mainfile(filepath=src)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src) if src.endswith(("gltf","glb")) else bpy.ops.import_scene.fbx(filepath=src)
for o in [o for o in bpy.data.objects if o.type in ("CAMERA","LIGHT")]: bpy.data.objects.remove(o)
zoom = float(a[2]) if len(a) > 2 else 1.0
if len(a) > 3:
    rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
    rig.animation_data_create()
    for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)
    act = bpy.data.actions[a[3]]; rig.animation_data.action = act
    if act.slots: rig.animation_data.action_slot = act.slots[0]
    bpy.context.scene.frame_set(int(a[4]) if len(a) > 4 else 10)
    print("LOOK actions", [x.name for x in bpy.data.actions])
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"]
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
print("LOOK armature", [x.name for x in arm], "bones", len(arm[0].data.bones) if arm else 0, (arm[0].data.bones[0].name, arm[0].data.bones[1].name, arm[0].data.bones[2].name) if arm else "")
print("LOOK meshes", [(m.name, len(m.data.polygons), [s.material.name for s in m.material_slots if s.material]) for m in meshes])
pts = [m.matrix_world @ Vector(c) for m in meshes for c in m.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
print("LOOK size", tuple(round(x,3) for x in (hi-lo)))
c = (lo+hi)/2; h = hi.z-lo.z
sc = bpy.context.scene
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
import os
side = os.environ.get("VIEW") == "side"
if side:
    cam.location = (c.x + h*1.9*zoom, c.y, c.z + h*0.12 + (1-zoom)*h*0.33); cam.rotation_euler = (math.radians(88), 0, math.radians(90))
else:
    cam.location = (c.x + h*0.35*zoom, c.y - h*1.9*zoom, c.z + h*0.12 + (1-zoom)*h*0.33); cam.rotation_euler = (math.radians(88), 0, math.radians(10))
cam.data.lens = 60
for loc, e in (((2,-3,3), 800), ((-3,-1,2), 300), ((0,3,3), 400)):
    L = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA")); L.data.energy = e; L.data.size = 2; L.location = loc
    L.rotation_euler = (Vector(c) - Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(L)
sc.world = bpy.data.worlds.new("w"); sc.world.color = (0.12,0.1,0.1)
sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.device = "CPU"
sc.render.resolution_x, sc.render.resolution_y = 480, 640
sc.render.filepath = out; bpy.ops.render.render(write_still=True)

# The seat every mascot sits on (art direction v3 §6): a round casino stool, red velvet cushion
# with a gold piped edge and a button, a gold column and a weighted base. Made by script, no sources.
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/casino_stool.py -- <out .glb>
#
# Blender Z up; the seat top sits at SEAT (m) above the floor, centred on the origin.
import math
import sys

import bpy

out = sys.argv[sys.argv.index("--") + 1 :][0]
SEAT = 0.5
bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough, metal=0.0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


VELVET = mat("StoolVelvet", (0.62, 0.03, 0.09), 0.7)
GOLD = mat("StoolGold", (0.92, 0.68, 0.28), 0.28, 1.0)
parts = []


def add(o, m, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    parts.append(o)
    return o


# cushion: a squat cylinder with a domed top (a scaled sphere half) and a gold piped rim
bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.27, depth=0.1, location=(0, 0, SEAT - 0.07))
add(bpy.context.object, VELVET)
bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=16, radius=0.27, location=(0, 0, SEAT - 0.03))
dome = bpy.context.object
dome.scale = (1, 1, 0.13)
bpy.ops.object.transform_apply(scale=True)
add(dome, VELVET)
bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=8, major_radius=0.27, minor_radius=0.018, location=(0, 0, SEAT - 0.025))
add(bpy.context.object, GOLD)
bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=8, major_radius=0.27, minor_radius=0.014, location=(0, 0, SEAT - 0.12))
add(bpy.context.object, GOLD)
bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.025, location=(0, 0, SEAT + 0.005))
add(bpy.context.object, GOLD)
# column, foot ring and base
bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.045, depth=SEAT - 0.14, location=(0, 0, (SEAT - 0.14) / 2))
add(bpy.context.object, GOLD)
bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=8, major_radius=0.19, minor_radius=0.014, location=(0, 0, 0.2))
add(bpy.context.object, GOLD)
for a in range(4):
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.01, depth=0.19, location=(0.095 * math.cos(a * math.pi / 2), 0.095 * math.sin(a * math.pi / 2), 0.2))
    o = bpy.context.object
    o.rotation_euler = (0, math.pi / 2, a * math.pi / 2)
    add(o, GOLD)
bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=0.24, radius2=0.2, depth=0.04, location=(0, 0, 0.02))
add(bpy.context.object, GOLD)

bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
o = bpy.context.object
o.name = "Stool"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
print(f"casino_stool: {tris} tris")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_cameras=False, export_lights=False)
print(f"casino_stool: wrote {out}")

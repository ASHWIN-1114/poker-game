# The room-shell corner for the plan 1.6 slice (art direction §5 Ring 3): floor, two walls with
# walnut wainscoting and wine damask wallpaper, a back-lit bar shelf with bottles and a counter, a
# tall night window and brass sconces. Every light (sconces, shelf glow, window spill, and the
# pendant's pool on the floor with the table's shadow) is baked with Cycles into ONE texture on ONE
# mesh, exported unlit: the whole corner is a single draw call and costs nothing to light.
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/room_corner.py -- <out .glb> <textures dir> [bake px] [samples]
#
# Blender is Z up; the exporter turns it into three.js Y up (Blender +Y = three.js -Z, the far side).
# The table (not baked, it is real-time in the game) is centred on the origin, long axis X, top at
# 0.78 m: a hidden stand-in casts its shadow into the bake.
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1 :]
out, tex = a[0], a[1]
SIZE = int(a[2]) if len(a) > 2 else 2048
SAMPLES = int(a[3]) if len(a) > 3 else 96

ROOM = dict(x0=-4.2, x1=3.4, y0=-4.0, y1=3.2, h=3.1)  # back wall at y1, side wall at x0
WAINSCOT = 1.0

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


# ---------- materials ----------
def pbr(name, stem, tint=(1, 1, 1), scale=1.0, rough=None, metal=0.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree if m.node_tree else None
    if nt is None:
        m.use_nodes = True
        nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    def img(kind, color):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(tex, f"{stem}_{kind}_1k.jpg"), check_existing=True)
        t.image.colorspace_settings.name = "sRGB" if color else "Non-Color"
        t.projection = "BOX"
        t.projection_blend = 0.2
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    d = img("diff", True)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["B"].default_value = (*tint, 1)
    nt.links.new(d.outputs["Color"], mix.inputs["A"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    if rough is None:
        nt.links.new(img("rough", False).outputs["Color"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = rough
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.6
    nt.links.new(img("nor_gl", False).outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Metallic"].default_value = metal
    return m


def plain(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def damask():
    """Muted wine wallpaper: a soft repeating medallion (procedural, baked)."""
    m = bpy.data.materials.new("Wallpaper")
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (3.2, 3.2, 3.2)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    v = nt.nodes.new("ShaderNodeTexVoronoi")
    v.feature = "DISTANCE_TO_EDGE"
    v.inputs["Randomness"].default_value = 0.0
    nt.links.new(mp.outputs["Vector"], v.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.33, 0.17, 0.19, 1)
    ramp.color_ramp.elements[1].position = 0.12
    ramp.color_ramp.elements[1].color = (0.25, 0.12, 0.14, 1)
    nt.links.new(v.outputs["Distance"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.8
    return m


M = {
    "floor": pbr("Floor", "american_walnut_veneer", (0.55, 0.42, 0.36), 0.35),
    "panel": pbr("Panel", "dark_paneled_wood", (0.75, 0.6, 0.5), 0.5),
    "walnut": pbr("Walnut", "american_walnut_veneer", (0.6, 0.45, 0.36), 1.2),
    "paper": damask(),
    "brass": plain("Brass", (0.78, 0.6, 0.33), 0.32, 1.0),
    "mirror": plain("Mirror", (0.12, 0.09, 0.08), 0.12, 0.9),
    "night": plain("Night", (0.05, 0.07, 0.12), 0.1, 0.0, (0.2, 0.26, 0.4), 0.9),
    "glow": plain("ShelfGlow", (1, 0.8, 0.55), 0.5, 0.0, (1.0, 0.72, 0.42), 12.0),
    "shade": plain("Shade", (0.95, 0.88, 0.74), 0.5, 0.0, (1.0, 0.82, 0.58), 6.0),
    "ceiling": plain("Ceiling", (0.18, 0.12, 0.1), 0.9),
}
BOTTLES = [plain(f"Bottle{i}", c, 0.15) for i, c in enumerate([(0.12, 0.2, 0.08), (0.3, 0.12, 0.05), (0.42, 0.3, 0.1), (0.08, 0.1, 0.2), (0.25, 0.05, 0.06), (0.6, 0.5, 0.35)])]

parts = []


def box(name, size, loc, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("b", "BEVEL")
        m.width, m.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(mat)
    parts.append(o)
    return o


def cyl(name, r, h, loc, mat, verts=16, r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    parts.append(o)
    return o


# ---------- shell ----------
X0, X1, Y0, Y1, H = ROOM["x0"], ROOM["x1"], ROOM["y0"], ROOM["y1"], ROOM["h"]
box("Floor", (X1 - X0, Y1 - Y0, 0.02), ((X0 + X1) / 2, (Y0 + Y1) / 2, -0.01), M["floor"])
for name, size, loc in (
    ("BackWall", (X1 - X0, 0.04, H), ((X0 + X1) / 2, Y1 + 0.02, H / 2)),
    ("SideWall", (0.04, Y1 - Y0, H), (X0 - 0.02, (Y0 + Y1) / 2, H / 2)),
):
    w = box(name + "Paper", (size[0], size[1], H - WAINSCOT), (loc[0], loc[1], WAINSCOT + (H - WAINSCOT) / 2), M["paper"])
    # wainscot panels: raised panels every ~0.6 m, rail and skirting
    along_x = size[0] > size[1]
    length = size[0] if along_x else size[1]
    n = max(1, int(length / 0.62))
    for i in range(n):
        c = -length / 2 + (i + 0.5) * length / n
        p = (loc[0] + c, loc[1] - 0.03, 0.55) if along_x else (loc[0] + 0.03, loc[1] + c, 0.55)
        box(f"{name}Panel{i}", (length / n - 0.07, 0.03, 0.62) if along_x else (0.03, length / n - 0.07, 0.62), p, M["panel"], 0.012)
    back = (loc[0], loc[1] - 0.01, WAINSCOT / 2) if along_x else (loc[0] + 0.01, loc[1], WAINSCOT / 2)
    box(name + "Wains", (size[0], 0.02, WAINSCOT) if along_x else (0.02, size[1], WAINSCOT), back, M["walnut"])
    rail = (loc[0], loc[1] - 0.04, WAINSCOT) if along_x else (loc[0] + 0.04, loc[1], WAINSCOT)
    box(name + "Rail", (size[0], 0.06, 0.07) if along_x else (0.06, size[1], 0.07), rail, M["walnut"], 0.015)
    skirt = (loc[0], loc[1] - 0.03, 0.08) if along_x else (loc[0] + 0.03, loc[1], 0.08)
    box(name + "Skirt", (size[0], 0.04, 0.16) if along_x else (0.04, size[1], 0.16), skirt, M["walnut"], 0.01)
    crown = (loc[0], loc[1] - 0.05, H - 0.07) if along_x else (loc[0] + 0.05, loc[1], H - 0.07)
    box(name + "Crown", (size[0], 0.1, 0.14) if along_x else (0.1, size[1], 0.14), crown, M["walnut"], 0.02)

# ---------- bar shelf (back wall) + counter ----------
BX, BW = 0.7, 2.6
by = Y1 - 0.16
box("BarMirror", (BW, 0.02, 1.55), (BX, Y1 - 0.03, 1.95), M["mirror"])
for s, z in enumerate((1.3, 1.78, 2.26)):
    box(f"Shelf{s}", (BW, 0.3, 0.035), (BX, by, z), M["walnut"], 0.008)
    box(f"Glow{s}", (BW - 0.1, 0.012, 0.012), (BX, by - 0.13, z + 0.03), M["glow"])
    for i in range(13):
        x = BX - BW / 2 + 0.14 + i * (BW - 0.28) / 12 + ((i * 7 + s) % 3) * 0.012
        h = 0.24 + ((i * 5 + s) % 4) * 0.035
        mat = BOTTLES[(i + s * 2) % len(BOTTLES)]
        cyl(f"Bottle{s}_{i}", 0.038, h, (x, by + 0.02, z + 0.018 + h / 2), mat, 12)
        cyl(f"Neck{s}_{i}", 0.014, 0.08, (x, by + 0.02, z + 0.018 + h + 0.04), mat, 8, 0.012)
for sx in (-1, 1):
    box(f"BarSide{sx}", (0.1, 0.32, 1.75), (BX + sx * (BW / 2 + 0.05), by, 1.85), M["walnut"], 0.01)
box("BarTop", (BW + 0.3, 0.34, 0.14), (BX, by, 2.78), M["walnut"], 0.02)
box("Counter", (BW + 0.4, 0.62, 1.04), (BX, Y1 - 0.62, 0.52), M["panel"], 0.02)
box("CounterTop", (BW + 0.5, 0.7, 0.05), (BX, Y1 - 0.62, 1.065), M["walnut"], 0.015)
box("CounterFoot", (BW + 0.4, 0.04, 0.05), (BX, Y1 - 0.95, 0.18), M["brass"], 0.01)

# ---------- tall night window (side wall) ----------
WY, WW, WZ0, WZ1 = 1.0, 1.15, 0.95, 2.75
box("WindowGlass", (0.02, WW, WZ1 - WZ0), (X0 + 0.01, WY, (WZ0 + WZ1) / 2), M["night"])
for z in (WZ0, WZ1):
    box(f"WinSill{z}", (0.14, WW + 0.16, 0.07), (X0 + 0.06, WY, z), M["walnut"], 0.012)
for dy in (-WW / 2, WW / 2):
    box(f"WinJamb{dy}", (0.12, 0.07, WZ1 - WZ0), (X0 + 0.05, WY + dy, (WZ0 + WZ1) / 2), M["walnut"], 0.01)
box("WinMullion", (0.06, 0.035, WZ1 - WZ0), (X0 + 0.04, WY, (WZ0 + WZ1) / 2), M["walnut"])
for z in (1.55, 2.15):
    box(f"WinBar{z}", (0.06, WW, 0.03), (X0 + 0.04, WY, z), M["walnut"])

# ---------- sconces ----------
SCONCES = [(-2.7, Y1 - 0.03, 1.95, "back"), (2.9, Y1 - 0.03, 1.95, "back"), (X0 + 0.03, -1.4, 1.95, "side")]
for i, (x, y, z, wall) in enumerate(SCONCES):
    off = Vector((0, -1, 0)) if wall == "back" else Vector((1, 0, 0))
    plate = box(f"SconcePlate{i}", (0.12, 0.025, 0.24) if wall == "back" else (0.025, 0.12, 0.24), (x, y, z), M["brass"], 0.008)
    arm = Vector((x, y, z)) + off * 0.12
    box(f"SconceArm{i}", (0.025, 0.12, 0.025) if wall == "back" else (0.12, 0.025, 0.025), tuple(Vector((x, y, z)) + off * 0.06), M["brass"])
    cyl(f"SconceShade{i}", 0.075, 0.15, (arm.x, arm.y, z + 0.08), M["shade"], 16, 0.05)

# ---------- a framed photo between window and bar ----------
box("PhotoFrame", (0.62, 0.035, 0.48), (-1.55, Y1 - 0.02, 1.85), M["walnut"], 0.012)
box("Photo", (0.5, 0.01, 0.36), (-1.55, Y1 - 0.04, 1.85), plain("Photo", (0.45, 0.36, 0.26), 0.6))

# ---------- lights (bake only) ----------
def light(kind, loc, energy, color, size=0.1, rot=None, spot=None):
    d = bpy.data.lights.new(kind + "L", kind)
    d.energy, d.color = energy, color
    if kind == "AREA":
        d.size = size
    if kind == "POINT":
        d.shadow_soft_size = size
    if spot:
        d.spot_size, d.spot_blend = spot
        d.shadow_soft_size = size
    o = bpy.data.objects.new(kind, d)
    o.location = loc
    if rot:
        o.rotation_euler = rot
    col.objects.link(o)


for x, y, z, wall in SCONCES:
    off = Vector((0, -1, 0)) if wall == "back" else Vector((1, 0, 0))
    p = Vector((x, y, z)) + off * 0.13
    light("POINT", (p.x, p.y, z + 0.06), 55, (1.0, 0.74, 0.46), 0.05)
light("AREA", (BX, by - 0.2, 1.6), 60, (1.0, 0.72, 0.44), 2.4, (math.radians(90), 0, 0))  # shelf glow spill
light("AREA", (X0 + 0.3, WY, 1.85), 40, (0.55, 0.65, 0.95), 1.4, (0, math.radians(-90), 0))  # window spill (cool)
light("SPOT", (0, -0.1, 2.5), 900, (1.0, 0.85, 0.65), 0.35, None, (math.radians(95), 0.8))  # the pendant's pool
light("AREA", (0, 0, H - 0.2), 45, (1.0, 0.8, 0.62), 5.0)  # soft ceiling bounce

# Hidden table stand-in: casts the table's shadow into the floor bake, never baked itself.
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.16, depth=0.12, location=(0, 0, 0.74))
occ = bpy.context.object
occ.scale = (1.0 + 0.78 / 1.16, 1.0, 1.0)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.45, depth=0.66, location=(0, 0, 0.35))
stem = bpy.context.object
for o in (occ, stem):
    o.visible_camera = False
    o.name = "TableOccluder"

w = bpy.data.worlds.new("World")
sc.world = w
if not w.node_tree:
    w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.03, 0.022, 0.02, 1)
w.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0

# ---------- join, lightmap UVs, bake ----------
bpy.ops.object.select_all(action="DESELECT")
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
corner = bpy.context.object
corner.name = "Corner"
me = corner.data
base_uv = me.uv_layers[0]
lm = me.uv_layers.new(name="Lightmap")
me.uv_layers.active = lm
base_uv.active_render = True
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002, scale_to_bounds=True)
bpy.ops.object.mode_set(mode="OBJECT")

img = bpy.data.images.new("CornerBake", SIZE, SIZE, float_buffer=True)
for m in me.materials:
    n = m.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = img
    m.node_tree.nodes.active = n
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = SAMPLES
sc.render.bake.margin = 6
tris = sum(len(p.vertices) - 2 for p in me.polygons)
print(f"room_corner: {tris} tris, baking {SIZE}px at {SAMPLES} samples...")
bpy.ops.object.select_all(action="DESELECT")
corner.select_set(True)
bpy.context.view_layer.objects.active = corner
bpy.ops.object.bake(type="COMBINED", use_clear=True)

# Denoise the bake (Open Image Denoise through the compositor), then save it as 8-bit sRGB.
raw = os.path.join(os.path.dirname(os.path.abspath(out)), "_corner_raw.exr")
img.filepath_raw = raw
img.file_format = "OPEN_EXR"
img.save()
final = os.path.join(os.path.dirname(os.path.abspath(out)), "corner_bake.png")
try:
    sc.use_nodes = True
    tree = sc.node_tree if hasattr(sc, "node_tree") and sc.node_tree else None
    if tree is None and hasattr(sc, "compositing_node_group"):
        tree = bpy.data.node_groups.new("Denoise", "CompositorNodeTree")
        sc.compositing_node_group = tree
    for n in list(tree.nodes):
        tree.nodes.remove(n)
    i = tree.nodes.new("CompositorNodeImage")
    i.image = bpy.data.images.load(raw)
    d = tree.nodes.new("CompositorNodeDenoise")
    tree.links.new(i.outputs["Image"], d.inputs["Image"])
    if hasattr(sc, "compositing_node_group"):
        o = tree.nodes.new("NodeGroupOutput")
        tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        tree.links.new(d.outputs["Image"], o.inputs[0])
    else:
        o = tree.nodes.new("CompositorNodeComposite")
        tree.links.new(d.outputs["Image"], o.inputs["Image"])
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"
    sc.render.filepath = final
    for o2 in list(sc.objects):
        o2.hide_render = True
    bpy.ops.render.render(write_still=True)
    print("room_corner: denoised")
except Exception as e:  # keep the raw bake if the compositor path changes between Blender versions
    print(f"room_corner: denoise skipped ({e})")
    img.file_format = "PNG"
    img.filepath_raw = final
    img.save()

# Export: one material, the baked image on the lightmap UVs (marked unlit by build.mjs).
baked = bpy.data.images.load(final)
for o2 in sc.objects:
    o2.hide_render = False
m = bpy.data.materials.new("CornerBaked")
if not m.node_tree:
    m.use_nodes = True
t = m.node_tree.nodes.new("ShaderNodeTexImage")
t.image = baked
m.node_tree.links.new(t.outputs["Color"], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1.0
me.materials.clear()
me.materials.append(m)
me.uv_layers.remove(me.uv_layers[0])
me.uv_layers[0].name = "UVMap"
for o2 in list(sc.objects):
    if o2 is not corner:
        bpy.data.objects.remove(o2, do_unlink=True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_cameras=False, export_lights=False)
print(f"room_corner: wrote {out}")

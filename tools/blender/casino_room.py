# The casino card room for the v3 slice (art direction v3 §5): a colourful, busy room around the
# table. Back wall: slot machines, a red velvet stage with the neon "THE VELVET ROOM" sign and card
# suits, a back-lit bar. Side walls: more slots and a roulette table (left), a bulb-lit JACKPOT
# marquee and palms (right). A patterned casino carpet. Columns with gold trim.
#
# Light is baked with Cycles into two textures (the carpet, and everything else), exported unlit:
# two draw calls. The neon and the marquee bulbs stay separate, unbaked meshes ("Neon", "Bulbs") so
# the game can make them glow and chase; each bulb's UV.x holds its place in the chase (0..1).
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/casino_room.py -- <out .glb> [bake px] [samples]
#
# Blender is Z up; three.js gets Y up (Blender +Y = three.js -Z, the far side, away from the camera).
# The table is centred on the origin, long axis X, top at 0.78 m: a hidden stand-in casts its shadow.
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

a = sys.argv[sys.argv.index("--") + 1 :]
out = a[0]
SIZE = int(a[1]) if len(a) > 1 else 2048
SAMPLES = int(a[2]) if len(a) > 2 else 64

X0, X1, Y0, Y1, H = -5.4, 5.4, -4.6, 3.9, 3.4
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


# ---------- materials ----------
def node_mat(name):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


def plain(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m, nt, b = node_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def carpet():
    """Casino carpet: a deep plum ground, a gold diamond lattice, and scattered bright chip rosettes."""
    m, nt, b = node_mat("Carpet")
    L = nt.links
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.6, 1.6, 1.6)
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    # lattice: two diagonal wave bands multiplied
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    L.new(mp.outputs["Vector"], sep.inputs["Vector"])
    add = nt.nodes.new("ShaderNodeMath")
    add.operation = "ADD"
    sub = nt.nodes.new("ShaderNodeMath")
    sub.operation = "SUBTRACT"
    for n in (add, sub):
        L.new(sep.outputs["X"], n.inputs[0])
        L.new(sep.outputs["Y"], n.inputs[1])
    bands = []
    for n in (add, sub):
        fr = nt.nodes.new("ShaderNodeMath")
        fr.operation = "PINGPONG"
        fr.inputs[1].default_value = 0.5
        L.new(n.outputs[0], fr.inputs[0])
        st = nt.nodes.new("ShaderNodeMath")
        st.operation = "LESS_THAN"
        st.inputs[1].default_value = 0.035
        L.new(fr.outputs[0], st.inputs[0])
        bands.append(st)
    lat = nt.nodes.new("ShaderNodeMath")
    lat.operation = "MAXIMUM"
    L.new(bands[0].outputs[0], lat.inputs[0])
    L.new(bands[1].outputs[0], lat.inputs[1])
    # rosettes: Voronoi cells, a ring and a dot per cell, coloured by cell
    vo = nt.nodes.new("ShaderNodeTexVoronoi")
    vo.inputs["Scale"].default_value = 1.0
    vo.inputs["Randomness"].default_value = 0.0
    L.new(mp.outputs["Vector"], vo.inputs["Vector"])
    ring = nt.nodes.new("ShaderNodeMapRange")
    ring.inputs["From Min"].default_value = 0.0
    ring.inputs["From Max"].default_value = 1.0
    L.new(vo.outputs["Distance"], ring.inputs["Value"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")  # distance -> rosette mask (dot, gap, ring)
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (1, 1, 1, 1)
    e[1].position, e[1].color = 0.1, (1, 1, 1, 1)
    for pos, c in ((0.11, 0), (0.17, 0), (0.18, 1), (0.24, 1), (0.25, 0)):
        el = e.new(pos)
        el.color = (c, c, c, 1)
    ramp.color_ramp.interpolation = "CONSTANT"
    L.new(vo.outputs["Distance"], ramp.inputs["Fac"])
    hue = nt.nodes.new("ShaderNodeValToRGB")  # cell colour -> palette
    hue.color_ramp.interpolation = "CONSTANT"
    he = hue.color_ramp.elements
    he[0].position, he[0].color = 0.0, (0.0, 0.42, 0.45, 1)  # teal
    he[1].position, he[1].color = 0.75, (0.95, 0.45, 0.05, 1)  # orange
    for pos, c in ((0.25, (0.85, 0.08, 0.38, 1)), (0.5, (0.95, 0.72, 0.15, 1))):  # magenta, gold
        el = he.new(pos)
        el.color = c
    L.new(vo.outputs["Color"], hue.inputs["Fac"])
    ground = nt.nodes.new("ShaderNodeMix")
    ground.data_type = "RGBA"
    ground.inputs["A"].default_value = (0.11, 0.015, 0.07, 1)  # plum
    ground.inputs["B"].default_value = (0.6, 0.4, 0.1, 1)  # gold lattice
    L.new(lat.outputs[0], ground.inputs["Factor"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    L.new(ground.outputs["Result"], mix.inputs["A"])
    L.new(hue.outputs["Color"], mix.inputs["B"])
    L.new(ramp.outputs["Color"], mix.inputs["Factor"])
    L.new(mix.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    return m


def deco_wall():
    """Deep teal upper wall with thin gold art-deco pinstripes."""
    m, nt, b = node_mat("WallDeco")
    L = nt.links
    tc = nt.nodes.new("ShaderNodeTexCoord")
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type, w.bands_direction = "BANDS", "X"
    w.inputs["Scale"].default_value = 1.4
    w.inputs["Distortion"].default_value = 0
    L.new(tc.outputs["Object"], w.inputs["Vector"])
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.interpolation = "CONSTANT"
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.02, 0.2, 0.24, 1)
    e[1].position, e[1].color = 0.94, (0.75, 0.55, 0.2, 1)
    L.new(w.outputs["Fac"], r.inputs["Fac"])
    L.new(r.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.7
    return m


M = {
    "carpet": carpet(),
    "wall": deco_wall(),
    "wains": plain("Wainscot", (0.42, 0.04, 0.09), 0.5),
    "gold": plain("Gold", (0.9, 0.66, 0.26), 0.3, 1.0),
    "wood": plain("Wood", (0.3, 0.13, 0.07), 0.45),
    "velvet": plain("Velvet", (0.6, 0.02, 0.08), 0.75),
    "felt": plain("RouletteFelt", (0.04, 0.38, 0.2), 0.85),
    "black": plain("Black", (0.04, 0.035, 0.05), 0.35),
    "white": plain("Ivory", (0.92, 0.88, 0.8), 0.4),
    "leaf": plain("Leaf", (0.08, 0.42, 0.18), 0.6),
    "pot": plain("Pot", (0.08, 0.06, 0.1), 0.3, 0.3),
    "mirror": plain("BarBack", (0.5, 0.24, 0.12), 0.3, 0.0, (1.0, 0.55, 0.2), 1.6),
    "column": plain("Column", (0.5, 0.06, 0.12), 0.45),
    "ceiling": plain("Ceiling", (0.12, 0.05, 0.1), 0.8),
}
CABINETS = [plain(f"Cabinet{i}", c, 0.35, 0.2) for i, c in enumerate([(0.75, 0.05, 0.1), (0.08, 0.2, 0.7), (0.45, 0.08, 0.6), (0.85, 0.55, 0.05), (0.05, 0.5, 0.45)])]
GLOW = {k: plain(f"Glow{k}", c, 0.4, 0.0, c, s) for k, c, s in (("screen", (0.6, 0.9, 1.0), 4.0), ("pink", (1.0, 0.25, 0.6), 8.0), ("amber", (1.0, 0.62, 0.2), 8.0), ("cyan", (0.2, 0.85, 1.0), 8.0), ("white", (1.0, 0.95, 0.85), 5.0))}
BOTTLES = [plain(f"Bottle{i}", c, 0.15, 0.0, c, 0.7) for i, c in enumerate([(0.1, 0.6, 0.2), (0.7, 0.25, 0.05), (0.9, 0.6, 0.1), (0.15, 0.25, 0.8), (0.7, 0.05, 0.2), (0.9, 0.85, 0.6)])]
NEON = {k: plain(f"Neon_{k}", c, 0.3, 0.0, c, 14.0) for k, c in (("pink", (1.0, 0.2, 0.6)), ("cyan", (0.15, 0.85, 1.0)), ("yellow", (1.0, 0.8, 0.15)), ("red", (1.0, 0.15, 0.15)))}
BULB = plain("Bulbs", (1.0, 0.85, 0.55), 0.3, 0.0, (1.0, 0.82, 0.5), 10.0)

baked, floor_parts, neon_parts, bulb_parts = [], [], [], []

# Walls: where they are and which way is "out" (into the room). u runs left-to-right as you face it.
WALLS = {
    "back": (Vector((0, Y1, 0)), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.0),
    "left": (Vector((X0, 0, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), math.pi / 2),
    "right": (Vector((X1, 0, 0)), Vector((0, -1, 0)), Vector((-1, 0, 0)), -math.pi / 2),
}


def at(wall, u, v, w):
    o, U, O, _ = WALLS[wall]
    return o + U * u + O * w + Vector((0, 0, v))


def place(o, wall, u, v, w, into=baked):
    o.rotation_euler = (o.rotation_euler.x, o.rotation_euler.y, o.rotation_euler.z + WALLS[wall][3])
    o.location = at(wall, u, v, w)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.select_set(False)
    into.append(o)
    return o


def box(wall, u, v, w, su, sv, sw, mat, bevel=0.0, into=baked):
    """A box on a wall: su wide (along the wall), sv tall, sw deep (out from the wall); v,w = its centre."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = (su, sw, sv)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("b", "BEVEL")
        m.width, m.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(mat)
    return place(o, wall, u, v, w, into)


def cyl(x, y, z, r, h, mat, verts=24, r2=None, into=baked, rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z))
    o = bpy.context.object
    if rot:
        o.rotation_euler = rot
        bpy.ops.object.transform_apply(rotation=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    into.append(o)
    return o


def sphere(x, y, z, r, mat, seg=12, rings=8, scale=(1, 1, 1), into=baked):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    into.append(o)
    return o


def flat_shape(pts, depth, mat, wall, u, v, w, into):
    """Extrude a 2D outline (u, v points, facing out of the wall) into a slab."""
    bm = bmesh.new()
    vs = [bm.verts.new((p[0], 0, p[1])) for p in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for e in r["geom"]:
        if isinstance(e, bmesh.types.BMVert):
            e.co.y += depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
    me = bpy.data.meshes.new("shape")
    bm.to_mesh(me)
    o = bpy.data.objects.new("shape", me)
    col.objects.link(o)
    o.data.materials.append(mat)
    return place(o, wall, u, v, w, into)


def suit(kind, s):
    """Outline of a card suit, about 2*s tall, centred on (0, 0)."""
    pts = []
    if kind == "diamond":
        return [(0, s), (0.72 * s, 0), (0, -s), (-0.72 * s, 0)]
    if kind in ("heart", "spade"):
        for i in range(48):
            t = 2 * math.pi * i / 48
            x = 16 * math.sin(t) ** 3
            y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
            pts.append((x / 17 * s, (y + 2) / 15 * s))
        if kind == "spade":
            pts = [(x, -y + 0.25 * s) for x, y in pts][::-1]
        return pts
    # club: three lobes around the centre
    for i in range(60):
        t = 2 * math.pi * i / 60
        r = 0.5 * s * (1 + 0.55 * math.cos(3 * (t - math.pi / 2)) ** 2)
        pts.append((r * math.cos(t) * 0.9, r * math.sin(t) * 0.9 + 0.1 * s))
    return pts


def text(body, size, mat, wall, u, v, w, into, extrude=0.02):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    o = bpy.data.objects.new("txt", cu)
    col.objects.link(o)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o.select_set(False)
    o = bpy.context.view_layer.objects.active
    o.data.materials.clear()
    o.data.materials.append(mat)
    return place(o, wall, u, v, w, into)


BULBS = []  # (position) in chase order per string


def bulb_string(points):
    for p in points:
        BULBS.append(p)


def rect_bulbs(wall, u0, u1, v0, v1, w, step=0.16):
    pts = []
    for (ua, va), (ub, vb) in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
        n = max(1, int(math.hypot(ub - ua, vb - va) / step))
        for i in range(n):
            t = i / n
            pts.append(at(wall, ua + (ub - ua) * t, va + (vb - va) * t, w))
    bulb_string(pts)


# ---------- shell ----------
bpy.ops.mesh.primitive_plane_add(size=1, location=((X0 + X1) / 2, (Y0 + Y1) / 2, 0))
fl = bpy.context.object
fl.scale = (X1 - X0, Y1 - Y0, 1)
bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.subdivide(number_cuts=12)
bpy.ops.object.mode_set(mode="OBJECT")
fl.data.materials.append(M["carpet"])
floor_parts.append(fl)

for wall, length in (("back", X1 - X0), ("left", Y1 - Y0), ("right", Y1 - Y0)):
    mid = 0.0 if wall == "back" else (Y0 + Y1) / 2 * (1 if wall == "left" else -1)
    box(wall, mid, 1.0 + (H - 1.0) / 2, -0.03, length, H - 1.0, 0.06, M["wall"])
    box(wall, mid, 0.5, -0.02, length, 1.0, 0.06, M["wains"])
    box(wall, mid, 1.0, 0.03, length, 0.07, 0.07, M["gold"], 0.01)  # chair rail
    box(wall, mid, 0.06, 0.02, length, 0.12, 0.05, M["gold"], 0.008)  # skirting
    box(wall, mid, H - 0.1, 0.05, length, 0.2, 0.12, M["gold"], 0.02)  # crown
    n = int(length / 0.9)
    for i in range(n):  # raised wainscot panels with gold edges
        c = mid - length / 2 + (i + 0.5) * length / n
        box(wall, c, 0.52, 0.015, length / n - 0.16, 0.66, 0.03, M["wains"], 0.012)
        box(wall, c, 0.52, 0.0, length / n - 0.1, 0.72, 0.02, M["gold"])

# columns in the back corners, and two flanking the stage (none at the front: they would block the camera)
for x, y in ((X0 + 0.25, Y1 - 0.25), (X1 - 0.25, Y1 - 0.25), (-1.75, Y1 - 0.3), (1.75, Y1 - 0.3)):
    cyl(x, y, H / 2, 0.2, H, M["column"], 24)
    for z in (0.12, 1.0, H - 0.25):
        cyl(x, y, z, 0.24, 0.1 if z != H - 0.25 else 0.3, M["gold"], 24, 0.22)

# ---------- back wall: velvet stage with the neon sign ----------
STAGE = 1.55
bm = bmesh.new()  # a pleated curtain: a sine-rippled sheet
nu, nv = 64, 8
for j in range(nv + 1):
    for i in range(nu + 1):
        u = -STAGE + 2 * STAGE * i / nu
        z = 0.1 + 2.3 * j / nv
        bm.verts.new((u, 0.08 * math.sin(i * math.pi / 2) ** 2 + 0.02, z))
bm.verts.ensure_lookup_table()
for j in range(nv):
    for i in range(nu):
        a0 = j * (nu + 1) + i
        bm.faces.new([bm.verts[a0], bm.verts[a0 + 1], bm.verts[a0 + nu + 2], bm.verts[a0 + nu + 1]])
me = bpy.data.meshes.new("curtain")
bm.to_mesh(me)
o = bpy.data.objects.new("curtain", me)
col.objects.link(o)
o.data.materials.append(M["velvet"])
for p in o.data.polygons:
    p.use_smooth = True
place(o, "back", 0, 0, 0.1)
box("back", 0, 2.5, 0.2, 2 * STAGE + 0.3, 0.22, 0.28, M["gold"], 0.03)  # valance
box("back", 0, 0.08, 0.6, 2 * STAGE + 0.4, 0.16, 1.0, M["wood"], 0.02)  # low stage
box("back", 0, 0.17, 1.1, 2 * STAGE + 0.4, 0.03, 0.02, M["gold"])
# the sign board above the stage
box("back", 0, 2.95, 0.08, 2.9, 0.62, 0.1, M["black"], 0.03)
text("THE VELVET ROOM", 0.3, NEON["pink"], "back", 0, 2.95, 0.15, neon_parts)
rect_bulbs("back", -1.5, 1.5, 2.6, 3.3, 0.16)
for k, (kind, u, mat) in enumerate((("spade", -2.6, NEON["cyan"]), ("heart", -2.05, NEON["red"]), ("diamond", 2.05, NEON["red"]), ("club", 2.6, NEON["cyan"]))):
    flat_shape(suit(kind, 0.2), -0.03, mat, "back", u, 2.95, 0.12, neon_parts)
# velvet ropes in front of the stage
for u in (-1.4, -0.47, 0.47, 1.4):
    p = at("back", u, 0, 1.25)
    cyl(p.x, p.y, 0.45, 0.03, 0.9, M["gold"], 12)
    sphere(p.x, p.y, 0.93, 0.055, M["gold"])
    cyl(p.x, p.y, 0.02, 0.14, 0.04, M["gold"], 20)
for u0, u1 in ((-1.4, -0.47), (-0.47, 0.47), (0.47, 1.4)):
    pts = [at("back", u0 + (u1 - u0) * t / 10, 0.86 - 0.16 * math.sin(math.pi * t / 10), 1.25) for t in range(11)]
    for a1, b1 in zip(pts, pts[1:]):
        mid = (a1 + b1) / 2
        d = b1 - a1
        cyl(mid.x, mid.y, mid.z, 0.02, d.length + 0.02, M["velvet"], 8, rot=Vector((0, 0, 1)).rotation_difference(d).to_euler())


# ---------- slot machines ----------
def slot(wall, u, k):
    cab = CABINETS[k % len(CABINETS)]
    box(wall, u, 0.55, 0.32, 0.66, 1.1, 0.58, cab, 0.04)  # base cabinet
    box(wall, u, 1.42, 0.24, 0.62, 0.72, 0.42, cab, 0.04)  # upper body
    box(wall, u, 1.45, 0.46, 0.5, 0.42, 0.02, M["black"], 0.01)  # screen bezel
    for r in (-1, 0, 1):  # three reels with a symbol each
        box(wall, u + r * 0.155, 1.45, 0.475, 0.14, 0.34, 0.01, GLOW["white"])
        sym = [GLOW["pink"], GLOW["amber"], GLOW["cyan"]][(k + r) % 3]
        p = at(wall, u + r * 0.155, 1.45, 0.485)
        sphere(p.x, p.y, p.z, 0.04, sym, 10, 6, (1, 0.3, 1) if wall == "back" else (0.3, 1, 1))
    box(wall, u, 1.97, 0.22, 0.66, 0.3, 0.4, [GLOW["pink"], GLOW["cyan"], GLOW["amber"]][k % 3], 0.06)  # topper
    box(wall, u, 1.08, 0.62, 0.62, 0.05, 0.16, M["gold"], 0.01)  # button deck
    for i in range(4):
        p = at(wall, u - 0.21 + i * 0.14, 1.12, 0.64)
        sphere(p.x, p.y, p.z, 0.025, [GLOW["pink"], GLOW["amber"], GLOW["cyan"], GLOW["white"]][i], 8, 5)
    lever = at(wall, u + 0.37, 1.35, 0.35)
    cyl(lever.x, lever.y, lever.z, 0.015, 0.4, M["gold"], 8)
    sphere(lever.x, lever.y, lever.z + 0.22, 0.045, NEON["red"], 12, 8)
    box(wall, u, 0.72, 0.62, 0.4, 0.08, 0.12, M["gold"], 0.01)  # coin tray
    # a little round stool in front
    p = at(wall, u, 0, 1.0)
    cyl(p.x, p.y, 0.3, 0.035, 0.6, M["gold"], 10)
    cyl(p.x, p.y, 0.64, 0.2, 0.1, CABINETS[(k + 2) % len(CABINETS)], 20)
    cyl(p.x, p.y, 0.02, 0.18, 0.04, M["gold"], 16)


for i, u in enumerate((-4.45, -3.72, -2.99, -2.26)):
    slot("back", u, i)
for i, u in enumerate((-0.2, 0.55, 1.3, 2.05)):
    slot("left", u, i + 2)
rect_bulbs("back", -4.85, -1.9, 2.2, 2.55, 0.12, 0.2)
text("SLOTS", 0.26, NEON["yellow"], "back", -3.35, 2.75, 0.1, neon_parts)

# ---------- bar (back wall, right) ----------
BU, BW = 3.5, 2.8
box("back", BU, 1.75, 0.03, BW, 1.7, 0.04, M["mirror"])  # glowing amber back panel
for s, z in enumerate((1.15, 1.6, 2.05, 2.5)):
    box("back", BU, z, 0.17, BW, 0.035, 0.3, M["gold"], 0.008)
    for i in range(16):
        u = BU - BW / 2 + 0.12 + i * (BW - 0.24) / 15
        h = 0.22 + ((i * 5 + s) % 4) * 0.03
        mat = BOTTLES[(i + s * 2) % len(BOTTLES)]
        p = at("back", u, z + 0.018 + h / 2, 0.18)
        cyl(p.x, p.y, p.z, 0.036, h, mat, 10)
        cyl(p.x, p.y, p.z + h / 2 + 0.04, 0.013, 0.08, mat, 6, 0.011)
box("back", BU, 2.9, 0.15, BW + 0.2, 0.26, 0.3, M["wood"], 0.02)
text("BAR", 0.2, NEON["cyan"], "back", BU, 2.9, 0.31, neon_parts)
box("back", BU, 0.55, 1.05, BW + 0.2, 1.1, 0.6, M["wains"], 0.03)  # counter
box("back", BU, 1.12, 1.05, BW + 0.35, 0.06, 0.72, M["wood"], 0.02)
box("back", BU, 0.12, 1.37, BW + 0.2, 0.04, 0.04, M["gold"])  # foot rail
for i in range(int(BW / 0.3)):
    box("back", BU - BW / 2 + 0.15 + i * 0.3, 0.55, 1.36, 0.02, 0.9, 0.02, M["gold"])  # gold fluting
for i in range(4):  # bar stools
    p = at("back", BU - 1.1 + i * 0.73, 0, 1.75)
    cyl(p.x, p.y, 0.4, 0.035, 0.8, M["gold"], 10)
    cyl(p.x, p.y, 0.84, 0.21, 0.12, M["velvet"], 20)
    cyl(p.x, p.y, 0.02, 0.2, 0.04, M["gold"], 16)

# ---------- right wall: JACKPOT marquee, palms ----------
box("right", -0.4, 2.35, 0.08, 3.2, 0.9, 0.12, M["black"], 0.04)
text("JACKPOT", 0.48, NEON["yellow"], "right", -0.4, 2.35, 0.16, neon_parts)
rect_bulbs("right", -2.05, 1.25, 1.85, 2.85, 0.16)
for u in (-2.6, 1.8):  # big framed playing cards
    box("right", u, 1.7, 0.04, 0.78, 1.08, 0.05, M["gold"], 0.02)
    box("right", u, 1.7, 0.07, 0.68, 0.98, 0.02, M["white"], 0.01)
    flat_shape(suit("heart" if u < 0 else "spade", 0.2), -0.02, NEON["red"] if u < 0 else M["black"], "right", u, 1.7, 0.085, baked)


def palm(x, y, s=1.0):
    cyl(x, y, 0.22 * s, 0.22 * s, 0.44 * s, M["pot"], 20, 0.17 * s)
    cyl(x, y, 0.45 * s, 0.235 * s, 0.05 * s, M["gold"], 20)
    cyl(x, y, 0.95 * s, 0.035 * s, 1.0 * s, M["wood"], 8, 0.025 * s)
    for i in range(9):
        a = 2 * math.pi * i / 9
        d = Vector((math.cos(a), math.sin(a), 0))
        o = sphere(x + d.x * 0.32 * s, y + d.y * 0.32 * s, 1.42 * s - 0.08 * (i % 2), 0.35 * s, M["leaf"], 10, 6, (1, 0.28, 0.06))
        o.rotation_euler = (0, -0.5, a)
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.transform_apply(rotation=True)
        o.select_set(False)


for x, y in ((X1 - 0.6, -2.8), (X0 + 0.6, -3.1), (X1 - 0.6, 1.9)):
    palm(x, y)

# ---------- roulette table (left front) ----------
RX, RY = -4.0, -1.6
RW = Y1 - RY  # the "back" frame: u = x, w = distance from the back wall (y = Y1 - w)
box("back", RX, 0.42, RW, 1.0, 0.84, 1.9, M["wood"], 0.06)
box("back", RX, 0.86, RW, 0.9, 0.04, 1.8, M["felt"], 0.03)
p = at("back", RX, 0, RW - 0.5)
cyl(p.x, p.y, 0.92, 0.36, 0.1, M["wood"], 36)
cyl(p.x, p.y, 0.975, 0.3, 0.02, NEON["red"], 36)
cyl(p.x, p.y, 0.99, 0.18, 0.02, M["black"], 36)
cyl(p.x, p.y, 1.05, 0.03, 0.12, M["gold"], 12)
for i in range(3):
    for j in range(6):
        box("back", RX - 0.25 + i * 0.25, 0.885, RW + 0.05 + j * 0.13, 0.22, 0.005, 0.11, M["white"] if (i + j) % 2 else NEON["red"])

# ---------- lights (bake only) ----------
def light(kind, loc, energy, color, size=0.1, rot=None, spot=None):
    d = bpy.data.lights.new(kind + "L", kind)
    d.energy, d.color = energy, color
    if kind == "AREA":
        d.size = size
    if kind in ("POINT", "SPOT"):
        d.shadow_soft_size = size
    if spot:
        d.spot_size, d.spot_blend = spot
    o = bpy.data.objects.new(kind, d)
    o.location = loc
    if rot:
        o.rotation_euler = rot
    col.objects.link(o)


light("AREA", (0, -0.4, H - 0.15), 520, (1.0, 0.9, 0.78), 7.5)  # the room's soft ceiling glow
light("SPOT", (0, -0.1, 2.6), 800, (1.0, 0.86, 0.66), 0.35, None, (math.radians(100), 0.8))  # table pendant pool
for x, y, c in ((-3.4, 2.6, (0.9, 0.45, 1.0)), (3.4, 2.6, (1.0, 0.7, 0.35)), (-4.2, -0.5, (0.35, 0.65, 1.0)), (4.2, 0.0, (1.0, 0.85, 0.4)), (0, 2.8, (1.0, 0.55, 0.45))):
    light("POINT", (x, y, 2.2), 110, c, 0.6)
for x, y in ((X0 + 0.25, Y1 - 0.25), (X1 - 0.25, Y1 - 0.25), (-1.75, Y1 - 0.3), (1.75, Y1 - 0.3)):
    light("SPOT", (x, y - 0.35, 0.2), 120, (1.0, 0.7, 0.4), 0.1, (math.radians(168), 0, 0), (math.radians(40), 0.6))  # column up-lights

# Hidden table stand-in: casts the table's shadow into the bake, never baked itself.
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.16, depth=0.12, location=(0, 0, 0.74))
occ = bpy.context.object
occ.scale = (1.0 + 0.78 / 1.16, 1.0, 1.0)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.45, depth=0.66, location=(0, 0, 0.35))
stem = bpy.context.object
for o in (occ, stem):
    o.visible_camera = False

w = bpy.data.worlds.new("World")
sc.world = w
if not w.node_tree:
    w.use_nodes = True
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.03, 0.05, 1)


# ---------- emissive meshes kept out of the bake ----------
def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    return o


neon = join(neon_parts, "Neon")
# Bulbs: one small sphere per point; UV.x = place in the chase.
bm = bmesh.new()
uvl = bm.loops.layers.uv.new("UVMap")
for k, p in enumerate(BULBS):
    r = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=0.028, matrix=Matrix.Translation(p))
    phase = (k % 24) / 24
    faces = {f for v in r["verts"] for f in v.link_faces}
    for f in faces:
        for lp in f.loops:
            lp[uvl].uv = (phase, 0.5)
me = bpy.data.meshes.new("Bulbs")
bm.to_mesh(me)
bulbs = bpy.data.objects.new("Bulbs", me)
col.objects.link(bulbs)
bulbs.data.materials.append(BULB)
for p in bulbs.data.polygons:
    p.use_smooth = True

# ---------- join, lightmap UVs, bake ----------
room = join(baked, "Room")
carpet_obj = join(floor_parts, "Carpet")


def lightmap(o):
    me = o.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    lm = me.uv_layers.new(name="Lightmap")
    me.uv_layers.active = lm
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    if o is carpet_obj:  # the floor is one flat rectangle: a plain top-down projection uses all the texture
        bpy.ops.uv.smart_project(angle_limit=math.radians(80), island_margin=0.0, scale_to_bounds=True)
    else:
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.002, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")


sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = SAMPLES
sc.render.bake.margin = 6
outdir = os.path.dirname(os.path.abspath(out))


def bake(o, name):
    lightmap(o)
    img = bpy.data.images.new(name, SIZE, SIZE, float_buffer=True)
    for m in o.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        m.node_tree.nodes.active = n
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print(f"casino_room: {name}: {tris} tris, baking {SIZE}px at {SAMPLES} samples...")
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="COMBINED", use_clear=True)
    for m in o.data.materials:  # the next bake must not write into this image
        m.node_tree.nodes.remove(m.node_tree.nodes.active)
    raw = os.path.join(outdir, f"_{name}_raw.exr")
    img.filepath_raw = raw
    img.file_format = "OPEN_EXR"
    img.save()
    return raw, img


def denoise(raw, name):
    final = os.path.join(outdir, f"{name}.png")
    hidden = [(o2, o2.hide_render) for o2 in sc.objects]
    try:
        tree = bpy.data.node_groups.new("Denoise_" + name, "CompositorNodeTree")
        sc.compositing_node_group = tree
        i = tree.nodes.new("CompositorNodeImage")
        i.image = bpy.data.images.load(raw)
        d = tree.nodes.new("CompositorNodeDenoise")
        tree.links.new(i.outputs["Image"], d.inputs["Image"])
        o = tree.nodes.new("NodeGroupOutput")
        tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        tree.links.new(d.outputs["Image"], o.inputs[0])
        sc.render.resolution_x = sc.render.resolution_y = SIZE
        sc.render.resolution_percentage = 100
        sc.render.image_settings.file_format = "PNG"
        sc.view_settings.view_transform = "Standard"
        sc.render.filepath = final
        for o2 in sc.objects:
            o2.hide_render = True
        bpy.ops.render.render(write_still=True)
        print(f"casino_room: {name} denoised")
    except Exception as e:  # keep the raw bake if the compositor path changes between Blender versions
        print(f"casino_room: denoise skipped ({e})")
        img = bpy.data.images.load(raw)
        img.file_format = "PNG"
        img.filepath_raw = final
        img.save()
    for o2, h in hidden:
        o2.hide_render = h
    return final


results = [(o, n, bake(o, n)[0]) for o, n in ((room, "RoomBake"), (carpet_obj, "CarpetBake"))]
finals = [(o, n, denoise(raw, n)) for o, n, raw in results]

# Export: one baked material per mesh on its lightmap UVs (build.mjs marks every material unlit).
for o, name, final in finals:
    m = bpy.data.materials.new(name.replace("Bake", "Baked"))
    if not m.node_tree:
        m.use_nodes = True
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(final)
    m.node_tree.links.new(t.outputs["Color"], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    me = o.data
    me.materials.clear()
    me.materials.append(m)
    while len(me.uv_layers) > 1:
        me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers[0].name = "UVMap"
# Neon and bulbs: their glow colour as the base colour (they draw unlit; the game boosts them for bloom).
for o in (neon, bulbs):
    for m in o.data.materials:
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = b.inputs["Emission Color"].default_value
        b.inputs["Emission Strength"].default_value = 0.0
keep = {room, carpet_obj, neon, bulbs}
for o2 in list(sc.objects):
    if o2 not in keep:
        bpy.data.objects.remove(o2, do_unlink=True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_cameras=False, export_lights=False)
print(f"casino_room: wrote {out} ({len(BULBS)} bulbs)")

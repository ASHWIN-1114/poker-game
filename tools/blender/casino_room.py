# The casino lounge for the v4 slice (art direction v4 §5, "Jackpot Night"): an indigo-and-brass
# card room at night around the table. Back wall: a curved bar with back-lit shelves under a neon
# POKER sign ringed with bulbs; brass lattice dividers either side with plum booths behind. Side
# walls: rows of slot machines with glowing toppers and screens, framed pictures, brass-framed deco
# panels and warm sconces. A plum swirl carpet, potted plants (CC0, poly.pizza / Isa Lousberg), a
# warm cove glow along the top of every wall. Every hard edge is bevelled.
#
# Light is baked with Cycles into two textures (the carpet, and everything else), exported unlit:
# two draw calls. Neon, sconce shades, slot screens and the bulbs stay separate, unbaked meshes
# ("Neon", "Bulbs") so the game can make them glow and chase; each bulb's UV.x is its chase phase.
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/casino_room.py -- <out .glb> [bake px] [samples] [plants dir]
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
SAMPLES = int(a[2]) if len(a) > 2 else 96
PLANTS = a[3] if len(a) > 3 else ""

X0, X1, Y0, Y1, H = -5.4, 5.4, -4.6, 3.9, 3.4
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


# ---------- materials (palette: art direction v4 §4) ----------
def node_mat(name):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


def plain(name, color, rough=0.55, metal=0.0, emit=None, strength=0.0, coat=0.0):
    m, nt, b = node_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def carpet():
    """Plum casino carpet: soft swirl rosettes in plum and indigo, a thin brass ring, a teal dot."""
    m, nt, b = node_mat("Carpet")
    L = nt.links
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.1, 1.1, 1.1)
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    # swirl: a wave texture distorted by noise gives soft scrolling bands
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "RINGS"
    wv.inputs["Scale"].default_value = 0.9
    wv.inputs["Distortion"].default_value = 9.0
    wv.inputs["Detail"].default_value = 1.5
    L.new(mp.outputs["Vector"], wv.inputs["Vector"])
    sw = nt.nodes.new("ShaderNodeValToRGB")
    e = sw.color_ramp.elements
    e[0].position, e[0].color = 0.3, (*srgb("#341A44"), 1)
    e[1].position, e[1].color = 0.85, (*srgb("#45225A"), 1)
    L.new(wv.outputs["Fac"], sw.inputs["Fac"])
    # rosettes: Voronoi cells with a brass ring and a teal centre
    vo = nt.nodes.new("ShaderNodeTexVoronoi")
    vo.inputs["Scale"].default_value = 0.6
    vo.inputs["Randomness"].default_value = 0.0
    L.new(mp.outputs["Vector"], vo.inputs["Vector"])
    ring = nt.nodes.new("ShaderNodeValToRGB")
    ring.color_ramp.interpolation = "EASE"
    re = ring.color_ramp.elements
    re[0].position, re[0].color = 0.0, (0, 0, 0, 1)
    re[1].position, re[1].color = 1.0, (0, 0, 0, 1)
    for pos, c in ((0.2, 0), (0.21, 0.7), (0.22, 0)):
        el = re.new(pos)
        el.color = (c, c, c, 1)
    L.new(vo.outputs["Distance"], ring.inputs["Fac"])
    dot = nt.nodes.new("ShaderNodeValToRGB")
    dot.color_ramp.interpolation = "EASE"
    de = dot.color_ramp.elements
    de[0].position, de[0].color = 0.0, (1, 1, 1, 1)
    de[1].position, de[1].color = 0.035, (0, 0, 0, 1)
    L.new(vo.outputs["Distance"], dot.inputs["Fac"])
    petal = nt.nodes.new("ShaderNodeValToRGB")  # a soft lighter plum flower inside each ring
    petal.color_ramp.interpolation = "EASE"
    pe = petal.color_ramp.elements
    pe[0].position, pe[0].color = 0.06, (0.4, 0.4, 0.4, 1)
    pe[1].position, pe[1].color = 0.2, (0, 0, 0, 1)
    L.new(vo.outputs["Distance"], petal.inputs["Fac"])
    m1 = nt.nodes.new("ShaderNodeMix")
    m1.data_type = "RGBA"
    m1.inputs["B"].default_value = (*srgb("#6A3478"), 1)
    L.new(sw.outputs["Color"], m1.inputs["A"])
    L.new(petal.outputs["Color"], m1.inputs["Factor"])
    m2 = nt.nodes.new("ShaderNodeMix")
    m2.data_type = "RGBA"
    m2.inputs["B"].default_value = (*srgb("#C8902E"), 1)
    L.new(m1.outputs["Result"], m2.inputs["A"])
    L.new(ring.outputs["Color"], m2.inputs["Factor"])
    m3 = nt.nodes.new("ShaderNodeMix")
    m3.data_type = "RGBA"
    m3.inputs["B"].default_value = (*srgb("#0E8FA6"), 1)
    L.new(m2.outputs["Result"], m3.inputs["A"])
    L.new(dot.outputs["Color"], m3.inputs["Factor"])
    L.new(m3.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    return m


M = {
    "carpet": carpet(),
    "wall": plain("Wall", srgb("#221D58"), 0.75),
    "wains": plain("Wainscot", srgb("#1E194B"), 0.6),
    "panel": plain("Panel", srgb("#2B2470"), 0.7),
    "brass": plain("Brass", srgb("#D9A441"), 0.32, 1.0),
    "wood": plain("Wood", srgb("#5A3424"), 0.45, 0.0, None, 0.0, 0.4),
    "indigo": plain("Indigo", srgb("#262059"), 0.5, 0.0, None, 0.0, 0.3),
    "plum": plain("Velvet", srgb("#5A2E6E"), 0.8),
    "ivory": plain("Ivory", srgb("#F3EBD6"), 0.45),
    "ink": plain("Ink", srgb("#14112E"), 0.4),
    "leaf": plain("Leaf", srgb("#3E7A55"), 0.6),
    "leaf2": plain("Leaf2", srgb("#2F6446"), 0.6),
    "pot": plain("Pot", srgb("#262059"), 0.35, 0.0, None, 0.0, 0.5),
    "barback": plain("BarBack", srgb("#6A3A2A"), 0.4, 0.0, srgb("#FFB566"), 1.2),
    "teal": plain("TealCab", srgb("#0B6F80"), 0.4, 0.0, None, 0.0, 0.4),
    "coral": plain("CoralCab", srgb("#B8324A"), 0.4, 0.0, None, 0.0, 0.4),
    "art1": plain("Art1", srgb("#0E8FA6"), 0.6),
    "art2": plain("Art2", srgb("#8B5CF6"), 0.6),
}
CABINETS = [M["indigo"], plain("PlumCab", srgb("#4A2466"), 0.4, 0.0, None, 0.0, 0.4), M["teal"], M["indigo"], M["coral"]]
BOTTLES = [plain(f"Bottle{i}", srgb(c), 0.15, 0.0, srgb(c), 0.6) for i, c in enumerate(["#3E9E6A", "#C8702A", "#E8B040", "#3A5CC8", "#B8324A", "#E8DCB8"])]
# Unbaked glowing parts: the game boosts every Neon_* for bloom (and gives it a hum).
NEON = {k: plain(f"Neon_{k}", srgb(c), 0.3, 0.0, srgb(c), 14.0) for k, c in (("teal", "#22D3EE"), ("ivory", "#FFF4D6"), ("plum", "#B488FF"), ("coral", "#FF5A78"), ("brass", "#FFC24A"), ("warm", "#FFC98A"), ("screen", "#BFEFFF"))}
BULB = plain("Bulbs", srgb("#FFE2A8"), 0.3, 0.0, srgb("#FFD898"), 10.0)

baked, floor_parts, neon_parts = [], [], []

# Walls: where they are and which way is "out" (into the room). u runs left-to-right as you face it.
WALLS = {
    "back": (Vector((0, Y1, 0)), Vector((1, 0, 0)), Vector((0, -1, 0)), 0.0),
    "left": (Vector((X0, 0, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), math.pi / 2),
    "right": (Vector((X1, 0, 0)), Vector((0, -1, 0)), Vector((-1, 0, 0)), -math.pi / 2),
}


def at(wall, u, v, w):
    o, U, O, _ = WALLS[wall]
    return o + U * u + O * w + Vector((0, 0, v))


def link(name, bm, mat, into):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    into.append(o)
    return o


def place(o, wall, u, v, w, into=None):
    o.rotation_euler = (o.rotation_euler.x, o.rotation_euler.y, o.rotation_euler.z + WALLS[wall][3])
    o.location = at(wall, u, v, w)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.select_set(False)
    if into is not None:
        into.append(o)
    return o


def box(wall, u, v, w, su, sv, sw, mat, bevel=0.012, into=baked):
    """A rounded box on a wall: su wide (along it), sv tall, sw deep (out of it); (v, w) its centre."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = (su, sw, sv)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("b", "BEVEL")
        m.width, m.segments, m.limit_method = min(bevel, su / 2.2, sv / 2.2, sw / 2.2), 3, "NONE"
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    m = o.modifiers.new("wn", "WEIGHTED_NORMAL")
    m.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier="wn")
    return place(o, wall, u, v, w, into)


def cyl(x, y, z, r, h, mat, verts=28, r2=None, into=baked, rot=None, bevel=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z))
    o = bpy.context.object
    if bevel:
        m = o.modifiers.new("b", "BEVEL")
        m.width, m.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier="b")
    if rot:
        o.rotation_euler = rot
        bpy.ops.object.transform_apply(rotation=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    into.append(o)
    return o


def sphere(x, y, z, r, mat, seg=16, rings=10, scale=(1, 1, 1), into=baked):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    into.append(o)
    return o


def rrect(w, h, r, n=4):
    """Rounded rectangle outline (centred), counter-clockwise."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def circle(r, n=10):
    return [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def sweep(path, profile, mat, into=baked, closed=False, name="sweep"):
    """Sweep a 2D profile (side, up) along a 3D path; open ends are capped."""
    bm = bmesh.new()
    rings = []
    n = len(path)
    for i, p in enumerate(path):
        if closed:
            t = (path[(i + 1) % n] - path[i - 1]).normalized()
        else:
            t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        up0 = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        side = t.cross(up0).normalized()
        up = side.cross(t).normalized()
        rings.append([bm.verts.new(p + side * s + up * u) for s, u in profile])
    m = len(profile)
    for i in range(n if closed else n - 1):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for j in range(m):
            bm.faces.new([r0[j], r0[(j + 1) % m], r1[(j + 1) % m], r1[j]])
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(name, bm, mat, into)


def frame_path(wall, u, v, w, fw, fh, r=0.08, n=4):
    return [at(wall, u + x, v + y, w) for x, y in rrect(fw, fh, r, n)]


def text(body, size, mat, wall, u, v, w, into, extrude=0.03, bevel=0.008):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.space_character = 1.08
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


BULBS = []


def rect_bulbs(wall, u0, u1, v0, v1, w, step=0.15):
    for (ua, va), (ub, vb) in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
        k = max(1, int(math.hypot(ub - ua, vb - va) / step))
        for i in range(k):
            t = i / k
            BULBS.append(at(wall, ua + (ub - ua) * t, va + (vb - va) * t, w))


# ---------- shell ----------
bpy.ops.mesh.primitive_plane_add(size=1, location=((X0 + X1) / 2, (Y0 + Y1) / 2, 0))
fl = bpy.context.object
fl.scale = (X1 - X0, Y1 - Y0, 1)
bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.subdivide(number_cuts=16)
bpy.ops.object.mode_set(mode="OBJECT")
fl.data.materials.append(M["carpet"])
floor_parts.append(fl)

PANEL_V = 2.0  # centre height of the upper deco panels
for wall, length in (("back", X1 - X0), ("left", Y1 - Y0), ("right", Y1 - Y0)):
    mid = 0.0 if wall == "back" else (Y0 + Y1) / 2 * (1 if wall == "left" else -1)
    box(wall, mid, 1.05 + (H - 1.05) / 2, -0.03, length, H - 1.05, 0.06, M["wall"], 0)
    box(wall, mid, 0.52, -0.02, length, 1.05, 0.06, M["wains"], 0)
    box(wall, mid, 1.06, 0.03, length, 0.06, 0.07, M["brass"], 0.02)  # chair rail
    box(wall, mid, 0.06, 0.03, length, 0.12, 0.05, M["indigo"], 0.02)  # skirting
    box(wall, mid, H - 0.12, 0.08, length, 0.24, 0.16, M["indigo"], 0.04)  # crown
    box(wall, mid, H - 0.255, 0.16, length, 0.03, 0.05, NEON["warm"], 0.01, neon_parts)  # cove glow strip
    n = int(length / 1.35)
    for i in range(n):  # brass-framed deco panels, a sconce between each pair
        c = mid - length / 2 + (i + 0.5) * length / n
        box(wall, c, 0.55, 0.012, length / n - 0.3, 0.68, 0.03, M["indigo"], 0.02)
        sweep(frame_path(wall, c, PANEL_V, 0.015, length / n - 0.42, 1.25, 0.12), circle(0.014, 8), M["brass"], closed=True)
        box(wall, c, PANEL_V, 0.0, length / n - 0.46, 1.21, 0.02, M["panel"], 0.01)
        if i < n - 1:
            s = c + length / n / 2
            p = at(wall, s, 1.9, 0.08)
            box(wall, s, 1.9, 0.03, 0.12, 0.2, 0.05, M["brass"], 0.02)
            box(wall, s, 1.97, 0.11, 0.17, 0.2, 0.12, NEON["warm"], 0.05, neon_parts)  # glowing shade

# ---------- back wall: the bar under the POKER sign ----------
BU, BW, BD = 0.0, 3.4, 1.0  # centre, width, distance of the counter front from the wall
arc = []
for k in range(33):  # the counter bows out toward the room
    t = -1 + 2 * k / 32
    arc.append(at("back", BU + t * BW / 2, 0, BD - 0.25 * (1 - t * t)))
front = rrect(0.5, 1.02, 0.06)
sweep([p + Vector((0, 0, 0.51)) for p in arc], [(x, y) for x, y in front], M["indigo"], name="counter")
sweep([p + Vector((0, 0, 1.06)) for p in arc], rrect(0.62, 0.07, 0.03), M["wood"], name="countertop")
sweep([p + Vector((0, 0, 1.105)) + Vector((0, -0.31, 0)) for p in arc], circle(0.018, 10), M["brass"], name="toprail")
sweep([p + Vector((0, -0.34, 0.16)) for p in arc], circle(0.02, 10), M["brass"], name="footrail")
for k in range(1, 32, 2):  # brass fluting on the bowed front
    p = arc[k]
    cyl(p.x, p.y - 0.255, 0.55, 0.012, 0.78, M["brass"], 8)
box("back", BU, 1.75, 0.03, BW, 1.5, 0.04, M["barback"], 0.01)  # glowing back panel
for s, z in enumerate((1.2, 1.62, 2.04)):
    box("back", BU, z, 0.17, BW, 0.035, 0.3, M["brass"], 0.01)
    for i in range(18):
        u = BU - BW / 2 + 0.12 + i * (BW - 0.24) / 17
        h = 0.2 + ((i * 5 + s) % 4) * 0.03
        mat = BOTTLES[(i + s * 2) % len(BOTTLES)]
        p = at("back", u, z + 0.018 + h / 2, 0.18)
        cyl(p.x, p.y, p.z, 0.034, h, mat, 12)
        cyl(p.x, p.y, p.z + h / 2 + 0.035, 0.012, 0.07, mat, 8, 0.01)
for i in range(4):  # bar stools: round plum cushions on brass
    p = at("back", BU - 1.2 + i * 0.8, 0, BD + 0.45 - 0.12 * (1 - ((-1.2 + i * 0.8) / (BW / 2)) ** 2))
    cyl(p.x, p.y, 0.38, 0.03, 0.76, M["brass"], 12)
    cyl(p.x, p.y, 0.8, 0.2, 0.11, M["plum"], 28, None, baked, None, 0.03)
    cyl(p.x, p.y, 0.025, 0.19, 0.05, M["brass"], 24, None, baked, None, 0.01)
    sweep([Vector((p.x + 0.15 * math.cos(2 * math.pi * k / 24), p.y + 0.15 * math.sin(2 * math.pi * k / 24), 0.28)) for k in range(24)], circle(0.01, 6), M["brass"], closed=True)
# the sign: an indigo board, a teal neon outline, ivory neon letters, a bulb ring
box("back", BU, 2.78, 0.06, 2.6, 0.82, 0.08, M["ink"], 0.05)
sweep(frame_path("back", BU, 2.78, 0.115, 2.36, 0.62, 0.14, 6), circle(0.016, 8), NEON["teal"], neon_parts, closed=True, name="sign")
text("POKER", 0.42, NEON["ivory"], "back", BU, 2.78, 0.12, neon_parts, 0.03, 0.01)
rect_bulbs("back", BU - 1.24, BU + 1.24, 2.4, 3.16, 0.12, 0.13)
for u, kind in ((-1.7, "♠"), (1.7, "♥")):
    text(kind, 0.36, NEON["teal"] if kind == "♠" else NEON["coral"], "back", BU + u, 2.78, 0.12, neon_parts, 0.02, 0.006)


# ---------- brass lattice dividers with plum booths behind ----------
def lattice(cx, cy, yaw, w=1.2, h=2.3):
    """An interlocking-circles brass screen in a brass frame, standing on the floor."""
    rot = Matrix.Rotation(yaw, 4, "Z")
    o = Vector((cx, cy, 0))
    r = 0.1
    cols, rows = int(w / (2 * r)), int((h - 0.2) / (2 * r))
    for i in range(cols):
        for j in range(rows):
            for dx, dz in ((0, 0), (r, r)):
                if dx and (i == cols - 1 or j == rows - 1):
                    continue
                cxl = -w / 2 + r + i * 2 * r + dx
                czl = 0.15 + r + j * 2 * r + dz
                pts = [o + rot @ Vector((cxl + r * math.cos(2 * math.pi * k / 14), 0, czl + r * math.sin(2 * math.pi * k / 14))) for k in range(14)]
                sweep(pts, circle(0.008, 5), M["brass"], closed=True, name="ring")
    outline = [o + rot @ Vector((x, 0, h / 2 + 0.05 + y)) for x, y in rrect(w + 0.04, h, 0.06)]
    sweep(outline, rrect(0.045, 0.06, 0.015, 2), M["brass"], closed=True, name="frame")


for sx in (-1, 1):
    lattice(sx * 2.55, Y1 - 1.0, math.radians(-25 * sx))
    # booth: a curved plum sofa against the back corner with a little round table and lamp
    cxb = sx * 4.1
    seat = [Vector((cxb + 0.95 * math.cos(a), Y1 - 0.15 - 0.75 * math.sin(a), 0)) for a in [math.pi * (0.05 + 0.9 * k / 20) for k in range(21)]]
    sweep([p + Vector((0, 0, 0.23)) for p in seat], rrect(0.55, 0.46, 0.12), M["plum"], name="booth")
    sweep([p + Vector((0, 0, 0.75)) + (Vector((cxb, Y1 - 0.15, 0)) - p).normalized() * -0.22 for p in seat], rrect(0.16, 0.6, 0.07), M["plum"], name="boothback")
    cyl(cxb, Y1 - 0.85, 0.36, 0.035, 0.72, M["brass"], 12)
    cyl(cxb, Y1 - 0.85, 0.73, 0.34, 0.05, M["wood"], 36, None, baked, None, 0.015)
    cyl(cxb, Y1 - 0.85, 0.025, 0.2, 0.05, M["brass"], 24)
    cyl(cxb, Y1 - 0.85, 0.83, 0.02, 0.16, M["brass"], 8)
    sphere(cxb, Y1 - 0.85, 0.95, 0.075, NEON["warm"], 16, 10, (1, 1, 0.8), neon_parts)


# ---------- slot machines (both side walls) ----------
SYMBOLS = (("7", "coral"), ("★", "brass"), ("♦", "teal"))


def slot(wall, u, k):
    cab = CABINETS[k % len(CABINETS)]
    box(wall, u, 0.5, 0.33, 0.68, 1.0, 0.6, cab, 0.06)  # base cabinet
    box(wall, u, 1.3, 0.26, 0.64, 0.66, 0.46, cab, 0.07)  # upper body
    box(wall, u, 1.02, 0.6, 0.66, 0.06, 0.18, M["brass"], 0.025)  # button deck
    sweep(frame_path(wall, u, 1.32, 0.5, 0.52, 0.42, 0.06), circle(0.014, 8), M["brass"], closed=True)
    box(wall, u, 1.32, 0.485, 0.5, 0.4, 0.02, NEON["screen"], 0.02, neon_parts)  # glowing screen
    for r, (sym, c) in zip((-1, 0, 1), SYMBOLS[k % 3 :] + SYMBOLS[: k % 3]):
        text(sym, 0.15, NEON[c], wall, u + r * 0.15, 1.32, 0.5, neon_parts, 0.006, 0.002)
    topper = NEON[("teal", "plum", "coral", "brass")[k % 4]]
    box(wall, u, 1.83, 0.24, 0.64, 0.3, 0.38, topper, 0.12, neon_parts)  # lit topper
    box(wall, u, 1.67, 0.24, 0.68, 0.04, 0.42, M["brass"], 0.015)
    for i in range(3):
        p = at(wall, u - 0.15 + i * 0.15, 1.06, 0.66)
        sphere(p.x, p.y, p.z, 0.026, NEON[("coral", "brass", "teal")[i]], 10, 6, (1, 1, 1), neon_parts)
    lever = at(wall, u + 0.38, 1.25, 0.34)
    cyl(lever.x, lever.y, lever.z, 0.014, 0.36, M["brass"], 10)
    sphere(lever.x, lever.y, lever.z + 0.2, 0.045, NEON["coral"], 14, 8, (1, 1, 1), neon_parts)
    # a round stool in front
    p = at(wall, u, 0, 1.05)
    cyl(p.x, p.y, 0.3, 0.03, 0.6, M["brass"], 10)
    cyl(p.x, p.y, 0.64, 0.19, 0.1, M["plum"], 28, None, baked, None, 0.03)
    cyl(p.x, p.y, 0.02, 0.17, 0.04, M["brass"], 20)


for wall in ("left", "right"):
    us = (-0.3, 0.45, 1.2, 1.95) if wall == "left" else (-1.95, -1.2, -0.45, 0.3)
    for i, u in enumerate(us):
        slot(wall, u, i + (0 if wall == "left" else 2))
    c = sum(us) / 4
    box(wall, c, 2.42, 0.08, 3.1, 0.42, 0.1, M["ink"], 0.04)
    text("SLOTS", 0.26, NEON["plum"] if wall == "left" else NEON["teal"], wall, c, 2.42, 0.14, neon_parts, 0.025, 0.008)
    rect_bulbs(wall, c - 1.5, c + 1.5, 2.24, 2.6, 0.14, 0.15)
    # framed pictures further along the wall (abstract chip and card art)
    fu = -2.9 if wall == "left" else 2.9
    sweep(frame_path(wall, fu, 1.9, 0.04, 0.9, 1.15, 0.04), rrect(0.06, 0.05, 0.015, 2), M["brass"], closed=True)
    box(wall, fu, 1.9, 0.025, 0.84, 1.09, 0.02, M["art1"] if wall == "left" else M["art2"], 0.005)
    p = at(wall, fu, 1.9, 0.045)
    sphere(p.x, p.y, p.z, 0.26, M["ivory"], 32, 4, (0.08, 1, 1) if wall != "back" else (1, 0.08, 1))
    sphere(p.x, p.y, p.z, 0.17, M["coral"] if wall == "left" else M["brass"], 32, 4, (0.12, 1, 1))


# ---------- plants (CC0 poly.pizza "House Plants set" by Isa Lousberg), recoloured to the palette ----------
def load_plant(path):
    """Import a plant; leaves in two palette greens, its own pot (the lowest fifth) in indigo."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    zs = [(o.matrix_world @ Vector(c)).z for o in new for c in o.bound_box]
    z0, z1 = min(zs), max(zs)
    for o in new:
        me = o.data
        me.materials.clear()
        for m in (M["leaf"], M["leaf2"], M["pot"]):
            me.materials.append(m)
        mw = o.matrix_world
        for k, poly in enumerate(me.polygons):
            z = (mw @ poly.center).z
            poly.material_index = 2 if z < z0 + 0.2 * (z1 - z0) else (k // 7) % 2
    return new


def plant(path, x, y, s):
    for o in load_plant(path):
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        o.parent = None
        o.location = o.location * s + Vector((x, y, 0))
        o.scale = o.scale * s
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.select_set(False)
        for p in o.data.polygons:
            p.use_smooth = True
        baked.append(o)
    # a brass-rimmed indigo planter under it
    cyl(x, y, 0.2, 0.26 * s, 0.4 * s, M["pot"], 28, 0.21 * s, baked, None, 0.03)
    cyl(x, y, 0.4 * s, 0.27 * s, 0.03, M["brass"], 28)


plant_files = {}
if PLANTS and os.path.isdir(PLANTS):
    for f in os.listdir(PLANTS):
        if f.endswith(".glb"):
            plant_files[f] = os.path.join(PLANTS, f)
names = sorted(plant_files)
spots = [(-1.9, Y1 - 0.5, 1.2), (1.9, Y1 - 0.5, 1.2), (X0 + 0.55, Y1 - 2.3, 1.4), (X1 - 0.55, Y1 - 2.3, 1.4), (X0 + 0.55, -1.9, 1.3), (X1 - 0.55, -1.9, 1.3)]
for i, (x, y, s) in enumerate(spots):
    if names:
        plant(plant_files[names[i % len(names)]], x, y, s)

# ---------- lights (bake only): warm, soft, balanced ----------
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


light("AREA", (0, -0.3, H + 0.4), 480, srgb("#FFDDB8"), 9.0)  # big soft ceiling wash
light("SPOT", (0, 0, 2.7), 650, srgb("#FFD9A8"), 0.6, None, (math.radians(95), 0.9))  # chandelier pool on the table
for x, y, c, e in ((0, Y1 - 0.6, "#FFB870", 140), (-2.6, Y1 - 0.4, "#B488FF", 70), (2.6, Y1 - 0.4, "#22D3EE", 60), (X0 + 0.8, 0.8, "#22D3EE", 80), (X1 - 0.8, -0.8, "#B488FF", 80), (X0 + 0.8, -2.6, "#FFC98A", 60), (X1 - 0.8, 2.4, "#FFC98A", 60)):
    light("POINT", (x, y, 2.1), e, srgb(c), 0.8)
for wall in ("back", "left", "right"):  # the cove glow: long thin area lights along the top of each wall
    length = X1 - X0 if wall == "back" else Y1 - Y0
    mid = 0.0 if wall == "back" else (Y0 + Y1) / 2 * (1 if wall == "left" else -1)
    p = at(wall, mid, H - 0.35, 0.3)
    rot = (math.radians(120), 0, WALLS[wall][3])
    d = bpy.data.lights.new("cove", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", length, 0.1, 170, srgb("#FFC07A")
    o = bpy.data.objects.new("cove", d)
    o.location, o.rotation_euler = p, rot
    col.objects.link(o)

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
w.node_tree.nodes["Background"].inputs["Color"].default_value = (*srgb("#1E194B"), 1)
w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6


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
bm = bmesh.new()
uvl = bm.loops.layers.uv.new("UVMap")
for k, p in enumerate(BULBS):
    r = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.026, matrix=Matrix.Translation(p))
    phase = (k % 24) / 24
    for f in {f for v in r["verts"] for f in v.link_faces}:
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
    if o is carpet_obj:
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
    for m in o.data.materials:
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
    except Exception as e:
        print(f"casino_room: denoise skipped ({e})")
        img = bpy.data.images.load(raw)
        img.file_format = "PNG"
        img.filepath_raw = final
        img.save()
    for o2, h in hidden:
        o2.hide_render = h
    return final


if os.environ.get("ROOM_BLEND"):  # a pre-bake copy for camera previews
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["ROOM_BLEND"], copy=True)
    if os.environ.get("ROOM_STOP"):
        print("casino_room: saved the pre-bake scene, stopping (ROOM_STOP)")
        sys.exit(0)
results = [(o, n, bake(o, n)[0]) for o, n in ((room, "RoomBake"), (carpet_obj, "CarpetBake"))]
finals = [(o, n, denoise(raw, n)) for o, n, raw in results]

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

# The table mascot (art direction v3 §6): one standard cartoon body every player shares, built and
# rigged entirely by script. Players change it at runtime, not here:
#   - colours: the "Body" and "Accent" materials are tinted per player (body, chip belt, cap/beanie)
#   - shape:   the root is scaled per player (tall / round / short; see scene/Mascot.tsx)
#   - face:    shape keys on the face meshes (blink, brows, mouth shapes) drive expressions
#   - parts:   every hat and accessory is in the file, hidden by name except the one chosen
# Signature details (ours, not any other game's): a pear-shaped body that sits like a bean bag,
# a poker-chip belt with edge inserts, white cartoon mitts, a big friendly face on the front.
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/mascot.py -- <out .glb>
#
# Blender is Z up, the mascot faces -Y (three.js +Z after export). Units are metres: 0.86 m tall.
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

out = sys.argv[sys.argv.index("--") + 1 :][0]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection
H = 0.86  # body height
TB = 0.36  # where the body is widest (fraction of H)


# ---------- the body profile ----------
def radius(z):
    """Body half-width at height z: a soft pear, flat-ish bottom, round dome on top."""
    t = min(max(z / H, 0.0), 1.0)
    w = 0.29 - 0.05 * t
    if t < TB:
        k = 2.6
        f = max(0.0, 1 - ((TB - t) / TB) ** k) ** (1 / k)
    else:
        k = 2.1
        f = max(0.0, 1 - ((t - TB) / (1 - TB)) ** k) ** (1 / k)
    return w * f


DEPTH = 0.92  # front-to-back vs side-to-side


def front_y(x, z, off=0.0):
    """Y of the body's front surface at (x, z), pushed out by `off` along the normal-ish."""
    r = radius(z)
    return -DEPTH * math.sqrt(max(r * r - x * x, 1e-6)) - off


def z_at_radius(r):
    """Height on the top dome where the body is `r` wide (for seating hats)."""
    lo, hi = TB * H, H
    for _ in range(40):
        mid = (lo + hi) / 2
        if radius(mid) > r:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# ---------- materials ----------
def mat(name, color, rough=0.45, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    return m


M = {
    "Body": mat("Body", (0.85, 0.22, 0.2), 0.42),
    "Accent": mat("Accent", (0.96, 0.78, 0.3), 0.38),
    "White": mat("White", (0.95, 0.94, 0.92), 0.35),
    "Dark": mat("Dark", (0.06, 0.05, 0.06), 0.3),
    "Mouth": mat("Mouth", (0.32, 0.07, 0.1), 0.5),
    "Face": None,  # vertex-coloured: eyes, brows, mouth, mitts, shoes, belt inserts in one mesh (set below)
    "Gold": mat("Gold", (0.95, 0.72, 0.3), 0.28, 1.0),
    "Felt": mat("Felt", (0.28, 0.27, 0.3), 0.8),
    "Leather": mat("Leather", (0.45, 0.26, 0.14), 0.6),
    "Red": mat("Red", (0.8, 0.1, 0.14), 0.5),
    "Visor": mat("Visor", (0.12, 0.55, 0.3), 0.35),
}

# ---------- bones (armature space; Z up, front -Y) ----------
SHOULDER = 0.42
ARM_DIR = Vector((0.62, -0.28, -0.73)).normalized()  # rest: hanging down, a little forward and out
UPPER, FORE = 0.13, 0.13
LEG_DIR = Vector((0.0, -0.75, -0.66)).normalized()  # rest: seated, stubby legs out in front
BONES = {
    "root": ((0, 0, 0), (0, 0, 0.1), None),
    "hips": ((0, 0, 0.1), (0, 0, 0.25), "root"),
    "spine": ((0, 0, 0.25), (0, 0, 0.44), "hips"),
    "head": ((0, 0, 0.44), (0, 0, H), "spine"),
}
for side, sx in (("L", 1), ("R", -1)):
    sh = Vector((0.235 * sx, -0.01, SHOULDER))
    d = Vector((ARM_DIR.x * sx, ARM_DIR.y, ARM_DIR.z))
    el, wr = sh + d * UPPER, sh + d * (UPPER + FORE)
    BONES[f"upperarm.{side}"] = (tuple(sh), tuple(el), "spine")
    BONES[f"forearm.{side}"] = (tuple(el), tuple(wr), f"upperarm.{side}")
    BONES[f"hand.{side}"] = (tuple(wr), tuple(wr + d * 0.07), f"forearm.{side}")
    hp = Vector((0.1 * sx, -0.06, 0.09))
    kn = hp + LEG_DIR * 0.11
    BONES[f"leg.{side}"] = (tuple(hp), tuple(kn), "hips")
    BONES[f"foot.{side}"] = (tuple(kn), tuple(kn + Vector((0, -0.08, -0.02))), f"leg.{side}")


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def torso_weights(z):
    """Hips -> spine -> head by height; everything on the body surface uses this (face included)."""
    s = smooth(0.18, 0.3, z)
    h = smooth(0.36, 0.46, z)
    return {"hips": (1 - s), "spine": s * (1 - h), "head": s * h}


# ---------- mesh building: parts collected per material ----------
class Part:
    def __init__(self):
        self.v, self.f, self.w, self.c, self.groups = [], [], [], [], {}

    def add(self, verts, faces, weight, group=None, color=None):
        base = len(self.v)
        self.v += [Vector(p) for p in verts]
        self.f += [[i + base for i in f] for f in faces]
        for p in verts:
            self.w.append(weight(Vector(p)) if callable(weight) else weight)
            self.c.append(color)
        if group:
            self.groups.setdefault(group, []).extend(range(base, base + len(verts)))


class Colour:
    """Adds to a shared vertex-coloured part in one colour (fewer meshes = fewer draw calls)."""

    def __init__(self, part, color):
        self.part, self.color = part, color

    def add(self, verts, faces, weight, group=None):
        self.part.add(verts, faces, weight, group, self.color)


def vcol_mat(name, rough=0.38):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    b = nt.nodes["Principled BSDF"]
    nt.links.new(vc.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    return m


M["Face"] = vcol_mat("Face")
COL = {k: tuple(M[k].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value) for k in ("White", "Dark", "Mouth", "Gold", "Felt", "Leather", "Red")}
FACE = Part()
PARTS = {"Body": Part(), "Accent": Part(), "Face": FACE, "White": Colour(FACE, COL["White"]), "Dark": Colour(FACE, COL["Dark"]), "Mouth": Colour(FACE, COL["Mouth"])}


def ellipsoid(center, rx, ry, rz, seg=20, rings=12, orient=None):
    """Ellipsoid verts/faces; `orient` (3x3) rotates its local axes (Z = long axis)."""
    vs, fs = [], []
    for i in range(rings + 1):
        th = math.pi * i / rings
        for j in range(seg):
            ph = 2 * math.pi * j / seg
            p = Vector((rx * math.sin(th) * math.cos(ph), ry * math.sin(th) * math.sin(ph), rz * math.cos(th)))
            if orient:
                p = orient @ p
            vs.append(tuple(Vector(center) + p))
    for i in range(rings):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            fs.append([a, b, b + seg, a + seg])
    return vs, fs


def look_rot(d):
    """3x3 turning local +Z onto direction d."""
    return Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()


# Body: rings of the profile.
SEG, RINGS = 48, 36
vs, fs = [(0, 0, 0.0)], []
for i in range(1, RINGS):
    z = H * (1 - math.cos(math.pi * i / RINGS)) / 2  # rings bunch up at the poles: no pinch
    r = radius(z)
    for j in range(SEG):
        a = 2 * math.pi * j / SEG
        vs.append((r * math.cos(a), DEPTH * r * math.sin(a), z))
vs.append((0, 0, H))
for j in range(SEG):
    fs.append([0, 1 + (j + 1) % SEG, 1 + j])
for i in range(RINGS - 2):
    for j in range(SEG):
        a, b = 1 + i * SEG + j, 1 + i * SEG + (j + 1) % SEG
        fs.append([a, b, b + SEG, a + SEG])
top = len(vs) - 1
for j in range(SEG):
    a = 1 + (RINGS - 2) * SEG
    fs.append([a + j, a + (j + 1) % SEG, top])
PARTS["Body"].add(vs, fs, lambda p: torso_weights(p.z))

# Arms (body colour) and mitts (white).
for side, sx in (("L", 1), ("R", -1)):
    (sh, el, _), (_, wr, _) = BONES[f"upperarm.{side}"], BONES[f"forearm.{side}"]
    sh, wr = Vector(sh), Vector(wr)
    d = (wr - sh).normalized()
    L = (wr - sh).length + 0.03
    mid = sh + d * (L / 2 - 0.015)
    v, f = ellipsoid(mid, 0.046, 0.046, L / 2, 16, 14, look_rot(d))

    def arm_w(p, sh=sh, d=d, side=side):
        s = smooth(0.09, 0.17, (p - sh).dot(d))
        return {f"upperarm.{side}": 1 - s, f"forearm.{side}": s}

    PARTS["Body"].add(v, f, arm_w)
    hc = wr + d * 0.045
    v, f = ellipsoid(hc, 0.058, 0.05, 0.062, 18, 12, look_rot(d))
    PARTS["White"].add(v, f, {f"hand.{side}": 1.0})
    th = hc + Vector((-0.045 * sx, -0.03, 0.02))
    v, f = ellipsoid(th, 0.022, 0.022, 0.032, 12, 8, look_rot(Vector((-sx, -0.6, 0.6))))
    PARTS["White"].add(v, f, {f"hand.{side}": 1.0})
    # Legs: short body-coloured stubs and dark round shoes.
    (hp, kn, _) = BONES[f"leg.{side}"]
    hp, kn = Vector(hp), Vector(kn)
    v, f = ellipsoid((hp + kn) / 2, 0.052, 0.052, 0.085, 14, 10, look_rot(kn - hp))
    PARTS["Body"].add(v, f, {f"leg.{side}": 1.0})
    v, f = ellipsoid(kn + Vector((0, -0.035, -0.015)), 0.062, 0.085, 0.05, 16, 10)
    PARTS["Dark"].add(v, f, {f"foot.{side}": 1.0})

# The chip belt: an open band just outside the body, with white edge inserts like a poker chip.
BZ, BH = 0.3, 0.075
vs, fs = [], []
for k, z in enumerate((BZ - BH / 2, BZ + BH / 2)):
    for j in range(SEG):
        a = 2 * math.pi * j / SEG
        r = radius(z) + 0.012
        vs.append((r * math.cos(a), DEPTH * r * math.sin(a), z))
# outer wall plus rounded lips top and bottom (a short inward step) so the edge reads as thick
for z, rr in ((BZ - BH / 2 - 0.006, -0.002), (BZ + BH / 2 + 0.006, -0.002)):
    for j in range(SEG):
        a = 2 * math.pi * j / SEG
        r = radius(z) + 0.004 + rr
        vs.append((r * math.cos(a), DEPTH * r * math.sin(a), z))
for j in range(SEG):
    n = (j + 1) % SEG
    fs.append([j, n, SEG + n, SEG + j])  # outer wall
    fs.append([2 * SEG + j, 2 * SEG + n, n, j])  # bottom lip
    fs.append([SEG + j, SEG + n, 3 * SEG + n, 3 * SEG + j])  # top lip
PARTS["Accent"].add(vs, fs, lambda p: torso_weights(p.z))
for j in range(8):
    a = 2 * math.pi * (j + 0.5) / 8
    r = radius(BZ) + 0.011
    c = Vector((r * math.cos(a), DEPTH * r * math.sin(a), BZ))
    nrm = Vector((math.cos(a), math.sin(a) / DEPTH, 0)).normalized()
    v, f = ellipsoid(c, 0.03, 0.005, 0.03, 12, 6, Vector((0, 1, 0)).rotation_difference(nrm).to_matrix() @ Matrix.Rotation(math.pi / 2, 3, "X"))
    PARTS["White"].add(v, f, lambda p: torso_weights(p.z))

# ---------- the face ----------
EYE_Z, EYE_X = 0.61, 0.078
MOUTH_Z, MOUTH_W = 0.495, 0.075
BROW_Z = 0.705
EYES = {}
for side, sx in (("L", 1), ("R", -1)):
    x = EYE_X * sx
    y = front_y(x, EYE_Z, -0.022)
    out_dir = Vector((x * 1.4, -1, 0)).normalized()
    rot = Vector((0, -1, 0)).rotation_difference(out_dir).to_matrix()
    c = Vector((x, y, EYE_Z))
    EYES[side] = c
    v, f = ellipsoid(c, 0.062, 0.04, 0.078, 22, 14, rot)
    PARTS["White"].add(v, f, lambda p: torso_weights(p.z), f"eye.{side}")
    pc = c + out_dir * 0.032 + Vector((-0.01 * sx, 0, -0.006))
    v, f = ellipsoid(pc, 0.032, 0.014, 0.04, 16, 10, rot)
    PARTS["Dark"].add(v, f, lambda p: torso_weights(p.z), f"eye.{side}")
    hc = pc + out_dir * 0.012 + Vector((0.012 * sx, 0, 0.016))
    v, f = ellipsoid(hc, 0.009, 0.004, 0.011, 8, 6, rot)
    PARTS["White"].add(v, f, lambda p: torso_weights(p.z), f"eye.{side}")
    # Brow: a soft dark capsule above the eye, tilted down at the outer end.
    bc = Vector((x * 1.05, front_y(x * 1.05, BROW_Z, -0.004), BROW_Z))
    brot = Matrix.Rotation(math.radians(90 - 8 * sx), 3, "Y")
    v, f = ellipsoid(bc, 0.011, 0.01, 0.045, 12, 8, rot @ brot)
    PARTS["Dark"].add(v, f, lambda p: torso_weights(p.z), f"brow.{side}")

# Mouth: a strip of columns (top edge, bottom edge) so every shape key keeps clean quads.
COLS = 14


def mouth_shape(kind):
    """(top_z, bottom_z) offsets from MOUTH_Z for u in [-1, 1]."""
    pts = []
    for i in range(COLS + 1):
        u = -1 + 2 * i / COLS
        if kind == "smile":
            t, b = 0.012 * u * u - 0.002, -0.022 * (1 - u * u) ** 0.8 + 0.012 * u * u - 0.006
            b = min(b, t - 0.004)
        elif kind == "grin":  # open, a D shape
            t, b = 0.006 + 0.008 * u * u, 0.006 - 0.05 * (1 - u * u) ** 0.65
        elif kind == "open":  # a surprised O
            s = math.sqrt(max(0.0, 1 - u * u))
            t, b = 0.022 * s, -0.03 * s
        elif kind == "frown":
            t, b = -0.012 * u * u + 0.008, -0.012 * u * u + 0.008 - 0.012 * (1 - u * u) ** 0.8 - 0.004
        elif kind == "smirk":  # one side up
            lift = 0.016 * (u + 1) / 2
            t, b = lift + 0.002, lift - 0.004 - 0.012 * (1 - u * u) ** 0.8
        else:  # flat
            t, b = 0.002, -0.004
        pts.append((u, t, b))
    return pts


def mouth_verts(kind):
    w = MOUTH_W * (0.55 if kind == "open" else 1.0)
    vs = []
    for u, t, b in mouth_shape(kind):
        x = u * w
        for dz in (t, b):
            z = MOUTH_Z + dz
            vs.append((x, front_y(x, z, 0.003), z))
    return vs


mv = mouth_verts("smile")
mf = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(COLS)]
PARTS["Mouth"].add(mv, mf, lambda p: torso_weights(p.z), "mouth")


def make_object(name, part, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in part.v], [], part.f)
    me.validate()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    o.data.materials.append(material)
    for p in me.polygons:
        p.use_smooth = True
    if any(c is not None for c in part.c):
        ca = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
        for i, c in enumerate(part.c):
            ca.data[i].color = c or (1, 1, 1, 1)
    for i, w in enumerate(part.w):
        for bone, val in w.items():
            if val > 1e-4:
                g = o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)
                g.add([i], val, "REPLACE")
    return o


OBJ = {k: make_object(k, PARTS[k], M[k]) for k in ("Body", "Accent", "Face")}


# ---------- shape keys (expressions) ----------
def keyed(o, name, fn, idx):
    if not o.data.shape_keys:
        o.shape_key_add(name="Basis")
    k = o.shape_key_add(name=name, from_mix=False)
    k.value = 0.0  # Blender 5 starts new keys at 1
    for i in idx:
        k.data[i].co = fn(Vector(o.data.vertices[i].co), i)


face = OBJ["Face"]
eye_idx = [i for g in ("eye.L", "eye.R") for i in FACE.groups.get(g, [])]


def blink(p, i):
    c = EYES["L"] if p.x > 0 else EYES["R"]
    return Vector((p.x, p.y + 0.004, c.z + (p.z - c.z) * 0.08 - 0.006))


keyed(face, "blink", blink, eye_idx)
brow_idx = FACE.groups["brow.L"] + FACE.groups["brow.R"]


def brow(kind):
    def fn(p, i):
        inner = 1 - min(abs(p.x) / (EYE_X * 1.6), 1.0)  # 1 near the middle of the face
        if kind == "angry":
            return p + Vector((0, 0, -0.022 * inner - 0.006))
        if kind == "raised":
            return p + Vector((0, -0.004, 0.026))
        return p + Vector((0, 0, 0.02 * inner - 0.004))  # sad: inner ends up

    return fn


for kind in ("angry", "raised", "sad"):
    keyed(face, f"brow_{kind}", brow(kind), brow_idx)
mouth_idx = FACE.groups["mouth"]
for kind in ("grin", "open", "frown", "smirk", "flat"):
    target = mouth_verts(kind)
    keyed(face, kind, lambda p, i, target=target: Vector(target[i - mouth_idx[0]]), mouth_idx)


# ---------- hats and accessories (hidden in the game unless chosen) ----------
def rigid(name, verts_faces_list, material, bone="head"):
    """One mesh per hat/accessory. Items may be (verts, faces, colour): then it is vertex-coloured."""
    p = Part()
    multi = any(len(x) == 3 for x in verts_faces_list)
    for x in verts_faces_list:
        v, f = x[0], x[1]
        c = x[2] if len(x) == 3 else COL.get(material.name)
        p.add(v, f, {bone: 1.0}, None, c if multi else None)
    return make_object(name, p, M["Face"] if multi else material)


def cyl(c, r, h, seg=32, ry=None, cap=True, taper=1.0):
    """Closed cylinder from z=c.z to c.z+h (elliptical if ry), top radius r*taper."""
    ry = ry or r * DEPTH
    vs, fs = [], []
    for k, (z, s) in enumerate(((0, 1.0), (h, taper))):
        for j in range(seg):
            a = 2 * math.pi * j / seg
            vs.append((c[0] + r * s * math.cos(a), c[1] + ry * s * math.sin(a), c[2] + z))
    for j in range(seg):
        n = (j + 1) % seg
        fs.append([j, n, seg + n, seg + j])
    if cap:
        fs.append(list(range(seg))[::-1])
        fs.append(list(range(seg, 2 * seg)))
    return vs, fs


def brim(z, r_in, r_out, thick=0.012, seg=40, curl=0.0, front=0.0):
    """A flat ring (hat brim). `curl` lifts the sides (cowboy); `front` stretches the front (cap)."""
    vs, fs = [], []
    for k, (rr, dz) in enumerate(((r_in, 0), (r_out, 0), (r_out, thick), (r_in, thick))):
        for j in range(seg):
            a = 2 * math.pi * j / seg
            side = abs(math.cos(a))
            ext = 1 + front * max(0.0, -math.sin(a)) ** 2 if k in (1, 2) else 1
            lift = curl * side ** 2 if k in (1, 2) else 0
            vs.append((rr * ext * math.cos(a), DEPTH * rr * ext * math.sin(a), z + dz + lift))
    for k in range(4):
        for j in range(seg):
            n = (j + 1) % seg
            a, b = k * seg, ((k + 1) % 4) * seg
            fs.append([a + j, a + n, b + n, b + j])
    return vs, fs


HATS = {}
z = z_at_radius(0.13)
HATS["hat_tophat"] = [
    rigid("hat_tophat", [(*cyl((0, 0, z - 0.01), 0.125, 0.2, taper=1.04), COL["Dark"]), (*brim(z - 0.012, 0.11, 0.2, curl=0.02), COL["Dark"]), (*cyl((0, 0, z + 0.005), 0.128, 0.04, cap=False), COL["Red"])], M["Face"]),
]
z = z_at_radius(0.16)
HATS["hat_fedora"] = [
    rigid("hat_fedora", [(*cyl((0, 0, z - 0.01), 0.155, 0.13, taper=0.82), COL["Felt"]), (*brim(z - 0.012, 0.14, 0.25, curl=0.015), COL["Felt"]), (*cyl((0, 0, z + 0.004), 0.153, 0.032, cap=False, taper=0.97), COL["Dark"])], M["Face"]),
]
z = z_at_radius(0.155)
HATS["hat_cowboy"] = [rigid("hat_cowboy", [cyl((0, 0, z - 0.01), 0.15, 0.14, taper=0.85), brim(z - 0.01, 0.14, 0.29, curl=0.07)], M["Leather"])]
z = z_at_radius(0.16)
cap_dome = ellipsoid((0, 0, z - 0.01), 0.168, 0.168 * DEPTH, 0.12, 28, 10)
cap_dome = (cap_dome[0], cap_dome[1][: 28 * 5])
HATS["hat_cap"] = [
    rigid("hat_cap", [cap_dome, brim(z - 0.006, 0.15, 0.168, front=1.0, thick=0.01)], M["Accent"]),
]
z = z_at_radius(0.17)
beanie = ellipsoid((0, 0, z - 0.02), 0.178, 0.178 * DEPTH, 0.16, 28, 12)
beanie = (beanie[0], beanie[1][: 28 * 6])
HATS["hat_beanie"] = [
    rigid("hat_beanie", [beanie, cyl((0, 0, z - 0.035), 0.182, 0.05, seg=28, cap=False), ellipsoid((0, 0, z + 0.15), 0.05, 0.05, 0.045, 12, 8)], M["Accent"]),
]
z = z_at_radius(0.15)
pts = []
for j in range(6):  # crown spikes with gold balls
    a = 2 * math.pi * j / 6
    pts.append(ellipsoid((0.15 * math.cos(a), 0.15 * DEPTH * math.sin(a), z + 0.11), 0.018, 0.018, 0.018, 8, 6))
HATS["hat_crown"] = [
    rigid("hat_crown", [(*cyl((0, 0, z - 0.01), 0.155, 0.1, taper=1.08), COL["Gold"])] + [(*q, COL["Gold"]) for q in pts] + [(*ellipsoid((0, -0.152 * DEPTH, z + 0.04), 0.022, 0.012, 0.026, 10, 8), COL["Red"])], M["Face"]),
]
z = z_at_radius(0.168)
HATS["hat_visor"] = [rigid("hat_visor", [brim(z - 0.01, 0.166, 0.17, thick=0.028), brim(z - 0.01, 0.16, 0.17, front=1.2, thick=0.008)], M["Visor"])]

ACC = {}
# bow tie on the chest above the belt
bz = 0.4
by = front_y(0, bz, 0.012)
ACC["acc_bowtie"] = [
    rigid(
        "acc_bowtie",
        [
            ellipsoid((0.035, by, bz), 0.035, 0.014, 0.024, 12, 8),
            ellipsoid((-0.035, by, bz), 0.035, 0.014, 0.024, 12, 8),
            ellipsoid((0, by - 0.006, bz), 0.014, 0.012, 0.016, 10, 6),
        ],
        M["Red"],
        "spine",
    )
]
# sunglasses and glasses: round rims (a tube on an oval) in front of the eyes, a bridge between
def rim(c, ax, az, tube, seg=28, ts=8):
    vs, fs = [], []
    for j in range(seg):
        a = 2 * math.pi * j / seg
        centre = Vector((ax * math.cos(a), 0, az * math.sin(a)))
        n = Vector((math.cos(a) / ax, 0, math.sin(a) / az)).normalized()
        for k in range(ts):
            b = 2 * math.pi * k / ts
            p = centre + n * (tube * math.cos(b)) + Vector((0, tube * math.sin(b), 0))
            vs.append(tuple(Vector(c) + p))
    for j in range(seg):
        for k in range(ts):
            a0, a1 = j * ts + k, ((j + 1) % seg) * ts + k
            fs.append([a0, a1, ((j + 1) % seg) * ts + (k + 1) % ts, j * ts + (k + 1) % ts])
    return vs, fs


def lens_at(side):
    return EYES[side] + Vector((0, -0.034, 0.004))


ACC["acc_sunglasses"] = [
    rigid("acc_sunglasses", [(*ellipsoid(lens_at(s), 0.072, 0.01, 0.058, 20, 8), COL["Dark"]) for s in ("L", "R")] + [(*rim(lens_at(s), 0.074, 0.06, 0.007), COL["Gold"]) for s in ("L", "R")] + [(*ellipsoid((0, lens_at("L").y, EYE_Z + 0.02), 0.03, 0.006, 0.007, 10, 4), COL["Gold"])], M["Face"]),
]
ACC["acc_glasses"] = [rigid("acc_glasses", [rim(lens_at(s), 0.07, 0.07, 0.0065) for s in ("L", "R")] + [ellipsoid((0, lens_at("L").y, EYE_Z + 0.012), 0.024, 0.006, 0.006, 10, 4)], M["Gold"])]
chain = []
for j in range(26):  # a gold chain hanging on the chest with a chip medallion
    a = math.pi * (0.15 + 0.7 * j / 25)
    x = 0.2 * math.cos(a)
    zc = 0.43 - 0.06 * math.sin(a)
    chain.append(ellipsoid((x, front_y(x, zc, 0.008), zc), 0.012, 0.008, 0.009, 6, 4))
chain.append(ellipsoid((0, front_y(0, 0.345, 0.014), 0.345), 0.032, 0.01, 0.032, 16, 8))
ACC["acc_chain"] = [rigid("acc_chain", chain, M["Gold"], "spine")]

# ---------- armature ----------
ad = bpy.data.armatures.new("MascotRig")
arm = bpy.data.objects.new("MascotRig", ad)
col.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, (h, t, parent) in BONES.items():
    b = ad.edit_bones.new(name)
    b.head, b.tail = h, t
    b.roll = 0
    if parent:
        b.parent = ad.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
for o in [o for o in col.objects if o.type == "MESH"]:
    o.parent = arm
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = arm
    if o.name.startswith(("hat_", "acc_")):
        o.hide_render = False

# ---------- clips ----------
fps = 30
sc.render.fps = fps
ORDER = list(BONES.keys())
REST = {n: arm.data.bones[n].matrix_local.copy() for n in ORDER}

# Seated "home" pose: arms forward resting on the table rail, hands near the cards.
HOME = {
    "armL": (Vector((0.35, -0.7, -0.55)), Vector((0.05, -1.0, -0.12))),
    "armR": (Vector((-0.35, -0.7, -0.55)), Vector((-0.05, -1.0, -0.12))),
}


def pose_world(p):
    """Armature-space matrices for a pose dict (degrees; arm targets are world directions)."""
    world = {}
    rx = lambda deg: Matrix.Rotation(math.radians(deg), 4, "X")  # noqa: E731 (+ = lean forward)
    ry = lambda deg: Matrix.Rotation(math.radians(deg), 4, "Y")  # noqa: E731 (side bend)
    rz = lambda deg: Matrix.Rotation(math.radians(deg), 4, "Z")  # noqa: E731 (turn)
    local = {
        "hips": rz(p.get("turn", 0) * 0.4) @ rx(-p.get("lean", 0) * 0.5),
        "spine": rz(p.get("turn", 0) * 0.6) @ rx(-p.get("lean", 0) * 0.5) @ ry(p.get("side", 0)),
        "head": rx(-p.get("nod", 0)) @ ry(p.get("tilt", 0)),
    }
    arms = {"L": p.get("armL", HOME["armL"]), "R": p.get("armR", HOME["armR"])}
    for n in ORDER:
        b = arm.data.bones[n]
        parent = b.parent.name if b.parent else None
        base = REST[n] if parent is None else world[parent] @ REST[parent].inverted() @ REST[n]
        if n == "root":
            world[n] = Matrix.Translation((0, 0, p.get("lift", 0))) @ REST[n]
            continue
        if n in local:  # rotate about the bone's own head, in armature axes
            head = base.translation
            world[n] = Matrix.Translation(head) @ local[n] @ Matrix.Translation(-head) @ base
            continue
        side = n[-1]
        target = None
        if n.startswith("upperarm"):
            target = arms[side][0]
        elif n.startswith("forearm"):
            target = arms[side][1]
        if target is not None:
            cur = base.to_3x3() @ Vector((0, 1, 0))
            q = cur.rotation_difference(target.normalized()).to_matrix().to_4x4()
            head = base.translation
            world[n] = Matrix.Translation(head) @ q @ Matrix.Translation(-head) @ base
        else:
            world[n] = base
    return world


def key(p, frame):
    world = pose_world(p)
    for n in ORDER:
        b = arm.data.bones[n]
        pb = arm.pose.bones[n]
        if b.parent:
            loc_m = (REST[b.parent.name].inverted() @ REST[n]).inverted() @ world[b.parent.name].inverted() @ world[n]
        else:
            loc_m = REST[n].inverted() @ world[n]
        loc, rot, _ = loc_m.decompose()
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = rot
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        pb.location = loc
        pb.keyframe_insert("location", frame=frame)
        s = p.get("squash", 1.0) if n == "hips" else 1.0
        pb.scale = (1 / math.sqrt(s), s, 1 / math.sqrt(s))
        pb.keyframe_insert("scale", frame=frame)


UP = lambda x, y, z: Vector((x, y, z))  # noqa: E731
CLIPS = {
    # breathing: a soft squash and a slow sway
    "idle": [(0, {}), (30, {"squash": 0.975, "lean": 2, "nod": -2, "side": 1.5}), (60, {})],
    "talk": [
        (0, {}),
        (10, {"nod": 6, "tilt": 5, "armR": (UP(-0.6, -0.5, -0.1), UP(-0.1, -0.5, 0.85)), "squash": 1.02}),
        (22, {"nod": -4, "tilt": -3, "armR": (UP(-0.55, -0.6, -0.2), UP(-0.3, -0.7, 0.6))}),
        (34, {"nod": 5, "tilt": 6, "armR": (UP(-0.6, -0.5, -0.1), UP(-0.1, -0.5, 0.85)), "squash": 1.02}),
        (48, {}),
    ],
    # bet: a lean in and a push of the right mitt across the felt
    "bet": [
        (0, {}),
        (8, {"lean": -6, "squash": 1.04, "armR": (UP(-0.3, -0.4, -0.3), UP(-0.2, -0.6, 0.4))}),
        (16, {"lean": 16, "squash": 0.94, "nod": -6, "armR": (UP(-0.1, -0.95, -0.3), UP(0.0, -1.0, -0.15))}),
        (26, {"lean": 12, "squash": 0.97, "armR": (UP(-0.1, -0.95, -0.3), UP(0.0, -1.0, -0.15))}),
        (42, {}),
    ],
    # fold: a flick of both mitts, then a slump back
    "fold": [
        (0, {}),
        (6, {"lean": 8, "armL": (UP(0.2, -0.9, -0.2), UP(0.1, -0.8, 0.5)), "armR": (UP(-0.2, -0.9, -0.2), UP(-0.1, -0.8, 0.5))}),
        (16, {"lean": -12, "squash": 1.05, "nod": -8, "armL": (UP(0.8, -0.1, -0.6), UP(0.6, -0.2, -0.75)), "armR": (UP(-0.8, -0.1, -0.6), UP(-0.6, -0.2, -0.75))}),
        (30, {"lean": -8, "squash": 0.97, "armL": (UP(0.8, -0.1, -0.6), UP(0.6, -0.2, -0.75)), "armR": (UP(-0.8, -0.1, -0.6), UP(-0.6, -0.2, -0.75))}),
        (46, {}),
    ],
    # win: wind up, then hop with both mitts up
    "win": [
        (0, {}),
        (8, {"squash": 0.84, "lean": 6}),
        (15, {"squash": 1.14, "lift": 0.07, "nod": -10, "armL": (UP(0.5, -0.1, 0.85), UP(0.3, 0, 1)), "armR": (UP(-0.5, -0.1, 0.85), UP(-0.3, 0, 1))}),
        (24, {"squash": 0.92, "lift": 0.0, "armL": (UP(0.55, -0.1, 0.8), UP(0.4, 0, 1)), "armR": (UP(-0.55, -0.1, 0.8), UP(-0.4, 0, 1))}),
        (31, {"squash": 1.1, "lift": 0.05, "nod": -8, "tilt": 6, "armL": (UP(0.5, -0.1, 0.85), UP(0.2, 0, 1)), "armR": (UP(-0.5, -0.1, 0.85), UP(-0.2, 0, 1))}),
        (40, {"squash": 0.96, "armL": (UP(0.6, -0.2, 0.6), UP(0.5, -0.2, 0.8)), "armR": (UP(-0.6, -0.2, 0.6), UP(-0.5, -0.2, 0.8))}),
        (60, {}),
    ],
    # lose: deflate and droop
    "lose": [
        (0, {}),
        (14, {"squash": 0.88, "lean": 16, "nod": 18, "armL": (UP(0.5, -0.2, -0.85), UP(0.3, -0.3, -0.9)), "armR": (UP(-0.5, -0.2, -0.85), UP(-0.3, -0.3, -0.9))}),
        (38, {"squash": 0.9, "lean": 14, "nod": 20, "tilt": 6, "armL": (UP(0.5, -0.2, -0.85), UP(0.3, -0.3, -0.9)), "armR": (UP(-0.5, -0.2, -0.85), UP(-0.3, -0.3, -0.9))}),
        (52, {}),
    ],
}

arm.animation_data_create()
actions = []
for name, keys in CLIPS.items():
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    for frame, p in keys:
        key(p, frame)
    act.use_fake_user = True
    actions.append(act)
arm.animation_data.action = None
for act in actions:
    tr = arm.animation_data.nla_tracks.new()
    tr.name = act.name
    tr.strips.new(act.name, 0, act)

meshes = [o for o in col.objects if o.type == "MESH"]
tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
print(f"mascot: {len(meshes)} meshes, {tris} tris, {len(M)} materials, clips {list(CLIPS)}")
print("mascot: parts", sorted(o.name for o in meshes if o.name.startswith(("hat_", "acc_"))))
if os.environ.get("MASCOT_BLEND"):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["MASCOT_BLEND"])
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", export_yup=True, export_animations=True, export_animation_mode="NLA_TRACKS",
    export_skins=True, export_morph=True, export_cameras=False, export_lights=False, export_apply=False,
)
print(f"mascot: wrote {out}")

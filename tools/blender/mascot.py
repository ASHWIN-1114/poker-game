# The table mascot (art direction v4 §6): one standard bean every player shares, built, rigged and
# animated by script. Players change it at runtime, not here:
#   - colours: every mesh carries a `_MASK` attribute (x = body tint, y = accent tint); the rest of the
#     colour is the literal vertex colour (COLOR_0). scene/characters/Mascot.tsx mixes the player's two colours in.
#   - shape:   the root is scaled per player (tall / round / short)
#   - face:    shape keys on the "Face" mesh (blink, squint, wide, brows, mouths)
#   - parts:   every hat, outfit and accessory is in the file, hidden by name except the ones chosen
# The body is a metaball (one smooth skin: arms, mitts and legs melt into it, no seams, no facets);
# the face and the chip badge are drawn onto that surface as thin decals that follow it exactly.
# Ours, not any other game's: a low wide pear base that sits like a bean bag, a mouth and floating
# brows, mitten hands with a thumb, and a poker-chip badge on the belly.
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/mascot.py -- <out .glb> [<UAL1 .glb> <UAL2 .glb>]
#
# The two optional paths are the CC0 Quaternius Universal Animation Libraries; when given, the
# seated idle, the seated talk, the nod and the head shake are retargeted from them. Without them
# those clips are keyed by hand. Blender is Z up, the mascot faces -Y (three.js +Z). Metres, 0.9 m.
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1 :]
out = args[0]
UAL = [p for p in args[1:3] if os.path.exists(p)]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection
K = 0.574  # a metaball's surface sits at 0.574 x its radius (measured)

# ---------- palette (art direction v4 §4; linear-ish values for vertex colours) ----------
def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)


IVORY = srgb("#FFFBEB")
INK = srgb("#1A1530")  # pupils, brows (a deep indigo, never pure black)
MOUTH = srgb("#5A1830")
TONGUE = srgb("#E0607A")
BRASS = srgb("#E0A63A")
CORAL = srgb("#F43F5E")
INDIGO = srgb("#2A2466")
TEAL = srgb("#06B6D4")
LEATHER = srgb("#8A5A3A")
FELT = srgb("#3A3360")
WHITE = (1, 1, 1, 1)
BODY, ACCENT = "BODY", "ACCENT"  # colour slots tinted at runtime


# ---------- one material for everything (the game swaps in its own shader) ----------
def make_material():
    m = bpy.data.materials.new("Mascot")
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    at = nt.nodes.new("ShaderNodeAttribute")
    at.attribute_name = "_MASK"
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(at.outputs["Vector"], sep.inputs[0])
    m1 = nt.nodes.new("ShaderNodeMix")
    m1.data_type = "RGBA"
    m1.name = "BodyMix"
    m1.inputs["B"].default_value = (0.9, 0.55, 0.08, 1)  # preview body colour
    nt.links.new(sep.outputs["X"], m1.inputs["Factor"])
    nt.links.new(vc.outputs["Color"], m1.inputs["A"])
    m2 = nt.nodes.new("ShaderNodeMix")
    m2.data_type = "RGBA"
    m2.name = "AccentMix"
    m2.inputs["B"].default_value = (0.02, 0.35, 0.45, 1)  # preview accent colour
    nt.links.new(sep.outputs["Y"], m2.inputs["Factor"])
    nt.links.new(m1.outputs["Result"], m2.inputs["A"])
    nt.links.new(m2.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.5
    b.inputs["Coat Weight"].default_value = 0.15
    b.inputs["Sheen Weight"].default_value = 0.3
    return m


MAT = make_material()


def finish(o, colour=WHITE, mask=(1.0, 0.0)):
    """Smooth shading, the material, and the colour/mask attributes (per vertex: callables allowed)."""
    me = o.data
    for p in me.polygons:
        p.use_smooth = True
    me.materials.clear()
    me.materials.append(MAT)
    ca = me.color_attributes.get("Col") or me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    ma = me.attributes.get("_MASK") or me.attributes.new("_MASK", "FLOAT2", "POINT")
    for i, v in enumerate(me.vertices):
        c = colour(v.co, i) if callable(colour) else colour
        k = mask(v.co, i) if callable(mask) else mask
        ca.data[i].color = c
        ma.data[i].vector = k


# ---------- the body: metaball elements in the rest pose (arms out in a T so they don't fuse) ----------
H = 0.9
SHOULDER = Vector((0.19, -0.01, 0.44))
ARM_REST = Vector((1, -0.12, -0.18)).normalized()  # T-ish, a little forward and down
UPPER, FORE = 0.13, 0.12
HIP = Vector((0.11, -0.1, 0.11))
LEG_DIR = Vector((0, -0.8, -0.6)).normalized()  # seated: stubby legs out in front
LEG = 0.11


def element(mb, kind, co, half, rot=None, stiff=2.0, neg=False):
    e = mb.elements.new()
    e.type = kind
    e.co = co
    e.stiffness = stiff
    e.use_negative = neg
    if kind == "BALL":
        e.radius = half / K
    elif kind == "CAPSULE":  # half = (half length of the core segment, surface radius)
        e.radius = half[1] / K
        e.size_x = half[0]
    else:  # ELLIPSOID: half = surface half extents
        e.radius = 1 / K
        e.size_x, e.size_y, e.size_z = half
    if rot is not None:
        e.rotation = rot
    return e


def along_x(d):
    return Vector((1, 0, 0)).rotation_difference(d.normalized())


mbd = bpy.data.metaballs.new("BodyBall")
mbd.resolution = mbd.render_resolution = 0.011
mbd.threshold = 0.6
mbo = bpy.data.objects.new("BodyBall", mbd)
col.objects.link(mbo)
# The pear: a wide low base and a softer dome; the field sum melts them into one bean.
element(mbd, "ELLIPSOID", (0, 0, 0.25), (0.265, 0.24, 0.24))
element(mbd, "ELLIPSOID", (0, 0, 0.55), (0.205, 0.19, 0.31))
for sx in (1, -1):
    sh = Vector((SHOULDER.x * sx, SHOULDER.y, SHOULDER.z))
    d = Vector((ARM_REST.x * sx, ARM_REST.y, ARM_REST.z))
    L = UPPER + FORE
    element(mbd, "CAPSULE", sh + d * (L / 2), (L / 2, 0.043), along_x(d), 2.0)
    hand = sh + d * (L + 0.035)
    element(mbd, "ELLIPSOID", hand, (0.058, 0.05, 0.052), along_x(d), 2.0)
    element(mbd, "BALL", hand + Vector((-0.01 * sx, -0.042, 0.03)), 0.022, None, 2.0)  # thumb
    hp = Vector((HIP.x * sx, HIP.y, HIP.z))
    element(mbd, "CAPSULE", hp + LEG_DIR * (LEG / 2), (LEG / 2, 0.05), along_x(LEG_DIR), 2.0)
    element(mbd, "ELLIPSOID", hp + LEG_DIR * LEG + Vector((0, -0.04, -0.01)), (0.06, 0.08, 0.05), None, 2.0)  # foot

bpy.context.view_layer.objects.active = mbo
mbo.select_set(True)
bpy.ops.object.convert(target="MESH")
body = bpy.context.view_layer.objects.active
body.name = body.data.name = "Body"
# Even out the metaball's uneven triangles a little, then thin them out.
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
bm.to_mesh(body.data)
bm.free()
dec = body.modifiers.new("dec", "DECIMATE")
dec.ratio = float(os.environ.get("MASCOT_DECIMATE", "0.32"))
sm = body.modifiers.new("smooth", "SMOOTH")
sm.factor, sm.iterations = 0.4, 3
bpy.ops.object.modifier_apply(modifier="dec")
bpy.ops.object.modifier_apply(modifier="smooth")
finish(body)
bot = min(v.co.z for v in body.data.vertices)
top = max(v.co.z for v in body.data.vertices)
print(f"mascot: body z {bot:.3f}..{top:.3f}")

dg = bpy.context.evaluated_depsgraph_get()
BVH = BVHTree.FromObject(body, dg)


def surface(x, z, off=0.0):
    """Point on the body's front surface at (x, z), pushed `off` out along its normal."""
    hit = BVH.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))
    if hit[0] is None:
        hit = BVH.find_nearest(Vector((x, -0.3, z)))
    return hit[0] + hit[1].normalized() * off


def half_width(z):
    hit = BVH.ray_cast(Vector((1.0, 0, z)), Vector((-1, 0, 0)))
    return hit[0].x if hit[0] is not None else 0.0


def z_at_radius(r):
    """Height on the dome where the body is `r` wide (for seating hats)."""
    lo, hi = 0.6, top - 0.005
    for _ in range(40):
        mid = (lo + hi) / 2
        if half_width(mid) > r:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# ---------- decals: 2D shapes on the front, projected onto the surface ----------
class Decal:
    """Collects (x, z, off) params so shape keys can move them in 2D and project again."""

    def __init__(self):
        self.p, self.f, self.c, self.m, self.groups = [], [], [], [], {}

    def add(self, pts, faces, colour, group=None, mask=(0.0, 0.0)):
        base = len(self.p)
        self.p += pts
        self.f += [[i + base for i in f] for f in faces]
        self.c += [colour] * len(pts)
        self.m += [mask] * len(pts)
        if group:
            self.groups.setdefault(group, []).extend(range(base, base + len(pts)))
        return range(base, base + len(pts))


def oval(cx, cz, ax, az, off, dome=0.0, rings=5, seg=28, tilt=0.0):
    """Filled ellipse as (x, z, off) points: centre + rings; `dome` bulges the middle out."""
    pts, fs = [(cx, cz, off + dome)], []
    ct, st = math.cos(tilt), math.sin(tilt)
    for r in range(1, rings + 1):
        t = r / rings
        for j in range(seg):
            a = 2 * math.pi * j / seg
            x, z = ax * t * math.cos(a), az * t * math.sin(a)
            pts.append((cx + x * ct - z * st, cz + x * st + z * ct, off + dome * (1 - t * t)))
    for j in range(seg):
        fs.append([0, 1 + j, 1 + (j + 1) % seg])
    for r in range(rings - 1):
        for j in range(seg):
            a, b = 1 + r * seg + j, 1 + r * seg + (j + 1) % seg
            fs.append([a, a + seg, b + seg, b])
    return pts, fs


FACE = Decal()
EYE_Z, EYE_X, EYE_AX, EYE_AZ = 0.655, 0.072, 0.046, 0.064
BROW_Z, MOUTH_Z, MOUTH_W = 0.752, 0.548, 0.052
for side, sx in (("L", 1), ("R", -1)):
    x = EYE_X * sx
    FACE.add(*oval(x, EYE_Z, EYE_AX, EYE_AZ, 0.0025, 0.004), IVORY, f"eye.{side}")
    FACE.add(*oval(x - 0.008 * sx, EYE_Z - 0.008, 0.026, 0.036, 0.0075, 0.002, 4, 24), INK, f"eye.{side}")
    FACE.add(*oval(x - 0.0 * sx + 0.008, EYE_Z + 0.012, 0.009, 0.011, 0.0105, 0.0, 2, 12), IVORY, f"eye.{side}")
    # brow: a tapered soft arc (a strip of quads with a raised middle)
    pts, fs, N = [], [], 12
    for i in range(N + 1):
        u = i / N
        bx = x + (u - 0.5) * 0.075 * sx
        bz = BROW_Z + 0.012 * math.sin(math.pi * u) - 0.006 * (u - 0.5) * sx * sx
        th = 0.007 + 0.006 * math.sin(math.pi * u)
        pts += [(bx, bz + th, 0.004), (bx, bz - th, 0.004)]
    for i in range(N):
        fs.append([2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2])
    FACE.add(pts, fs, INK, f"brow.{side}")

COLS = 14


def mouth_shape(kind):
    """(top, bottom) offsets from MOUTH_Z for u in [-1, 1]."""
    out_ = []
    for i in range(COLS + 1):
        u = -1 + 2 * i / COLS
        s = 1 - u * u
        if kind == "smile":
            t, b = 0.01 * u * u - 0.001, 0.01 * u * u - 0.004 - 0.02 * s**0.8
        elif kind == "grin":
            t, b = 0.006 + 0.008 * u * u, 0.006 - 0.046 * s**0.65
        elif kind == "open":
            q = math.sqrt(max(0.0, s))
            t, b = 0.02 * q, -0.03 * q
        elif kind == "frown":
            t, b = -0.012 * u * u + 0.006, -0.012 * u * u + 0.002 - 0.01 * s**0.8
        elif kind == "smirk":
            lift = 0.016 * (u + 1) / 2
            t, b = lift + 0.001, lift - 0.004 - 0.011 * s**0.8
        else:  # flat
            t, b = 0.002, -0.004
        out_.append((u, t, b))
    return out_


def mouth_pts(kind):
    w = MOUTH_W * (0.55 if kind == "open" else 1.0)
    pts = []
    for u, t, b in mouth_shape(kind):
        pts += [(u * w, MOUTH_Z + t, 0.003), (u * w, MOUTH_Z + b, 0.003)]
    return pts


FACE.add(mouth_pts("smile"), [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(COLS)], MOUTH, "mouth")

# The chip badge on the belly (accent tinted, ivory edge spots and inner ring): our signature.
BADGE_Z, BADGE_R = 0.33, 0.066
FACE.add(*oval(0, BADGE_Z, BADGE_R, BADGE_R, 0.003, 0.003, 4, 32), WHITE, "badge", (0.0, 1.0))
FACE.add(*oval(0, BADGE_Z, BADGE_R * 0.62, BADGE_R * 0.62, 0.0055, 0.003, 3, 32), WHITE, "badge", (0.0, 0.8))
for j in range(6):
    a = 2 * math.pi * (j + 0.5) / 6
    FACE.add(*oval(BADGE_R * 0.82 * math.cos(a), BADGE_Z + BADGE_R * 0.82 * math.sin(a), 0.012, 0.012, 0.006, 0.001, 2, 12, a), IVORY, "badge")


def project(params):
    return [surface(x, z, off) for x, z, off in params]


def make_mesh(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o


face = make_mesh("Face", project(FACE.p), FACE.f)
finish(face, lambda co, i: FACE.c[i], lambda co, i: FACE.m[i])


# ---------- shape keys (expressions), defined in 2D then projected ----------
def keyed(o, name, fn, idx):
    if not o.data.shape_keys:
        o.shape_key_add(name="Basis")
    k = o.shape_key_add(name=name, from_mix=False)
    k.value = 0.0  # Blender 5 starts new keys at 1
    for i in idx:
        x, z, off = fn(*FACE.p[i], i)
        k.data[i].co = surface(x, z, off)


eyes = FACE.groups["eye.L"] + FACE.groups["eye.R"]
LID = EYE_Z - 0.01


def eye_key(scale, shift=0.0):
    return lambda x, z, off, i: (x, LID + (z - LID) * scale + shift, off)


keyed(face, "blink", eye_key(0.08, -0.004), eyes)
keyed(face, "squint", lambda x, z, off, i: (x, z + max(0.0, (EYE_Z - 0.02) - z) * 0.7 - (z - EYE_Z) * 0.25, off), eyes)
keyed(face, "wide", lambda x, z, off, i: (EYE_X * (1 if x > 0 else -1) + (x - EYE_X * (1 if x > 0 else -1)) * 1.12, EYE_Z + (z - EYE_Z) * 1.14, off), eyes)
brows = FACE.groups["brow.L"] + FACE.groups["brow.R"]


def brow(kind):
    def fn(x, z, off, i):
        inner = 1 - min(abs(x) / (EYE_X * 1.5), 1.0)
        if kind == "angry":
            return (x, z - 0.024 * inner - 0.004, off)
        if kind == "raised":
            return (x, z + 0.026, off)
        return (x, z + 0.02 * inner - 0.006, off)  # sad: inner ends up

    return fn


for kind in ("angry", "raised", "sad"):
    keyed(face, f"brow_{kind}", brow(kind), brows)
mouth = FACE.groups["mouth"]
for kind in ("grin", "open", "frown", "smirk", "flat"):
    target = mouth_pts(kind)
    keyed(face, kind, lambda x, z, off, i, t=target: t[i - mouth[0]], mouth)


# ---------- rigid parts: hats and accessories ----------
def ellipsoid(center, rx, ry, rz, seg=24, rings=14, orient=None, cut=None):
    vs, fs = [], []
    rings_used = rings if cut is None else cut
    for i in range(rings_used + 1):
        th = math.pi * i / rings
        for j in range(seg):
            ph = 2 * math.pi * j / seg
            p = Vector((rx * math.sin(th) * math.cos(ph), ry * math.sin(th) * math.sin(ph), rz * math.cos(th)))
            if orient:
                p = orient @ p
            vs.append(tuple(Vector(center) + p))
    for i in range(rings_used):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            fs.append([a, b, b + seg, a + seg])
    return vs, fs


def lathe(profile, seg=40, depth=0.92, front=0.0):
    """Surface of revolution from (r, z) points (bottom to top), closed by the first/last point if r=0.
    `front` stretches the front (-Y) half (cap brims)."""
    vs, fs = [], []
    for r, z in profile:
        for j in range(seg):
            a = 2 * math.pi * j / seg
            ext = 1 + front * max(0.0, -math.sin(a)) ** 2
            vs.append((r * ext * math.cos(a), depth * r * ext * math.sin(a), z))
    for i in range(len(profile) - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            fs.append([a, b, b + seg, a + seg])
    return vs, fs


def torus(c, R, r, seg=36, ts=10, depth=0.92, axis="Z"):
    vs, fs = [], []
    for j in range(seg):
        a = 2 * math.pi * j / seg
        for k in range(ts):
            b = 2 * math.pi * k / ts
            rr = R + r * math.cos(b)
            p = Vector((rr * math.cos(a), depth * rr * math.sin(a), r * math.sin(b)))
            if axis == "Y":  # ring facing the viewer (glasses rims)
                p = Vector((rr * math.cos(a), r * math.sin(b), depth * rr * math.sin(a)))
            vs.append(tuple(Vector(c) + p))
    for j in range(seg):
        for k in range(ts):
            a0, a1 = j * ts + k, ((j + 1) % seg) * ts + k
            fs.append([a0, a1, ((j + 1) % seg) * ts + (k + 1) % ts, j * ts + (k + 1) % ts])
    return vs, fs


def soft_profile(points, n=6):
    """Rounds the corners of a lathe profile (r, z) by inserting arcs: chunky, no hard edges."""
    out_ = [points[0]]
    for i in range(1, len(points) - 1):
        p0, p1, p2 = Vector(points[i - 1]), Vector(points[i]), Vector(points[i + 1])
        rad = min((p1 - p0).length, (p2 - p1).length) * 0.35
        a = p1 + (p0 - p1).normalized() * rad
        b = p1 + (p2 - p1).normalized() * rad
        for k in range(n + 1):
            t = k / n
            q = (1 - t) ** 2 * a + 2 * (1 - t) * t * p1 + t * t * b
            out_.append((q.x, q.y))
    out_.append(points[-1])
    return out_


def rigid(name, items, bone):
    """One mesh from (verts, faces, colour) items; colour may be ACCENT (tinted at runtime)."""
    vs, fs, cs, ms = [], [], [], []
    for v, f, c in items:
        base = len(vs)
        vs += v
        fs += [[i + base for i in q] for q in f]
        cs += [WHITE if c == ACCENT else c] * len(v)
        ms += [(0.0, 1.0) if c == ACCENT else (0.0, 0.0)] * len(v)
    o = make_mesh(name, vs, fs)
    finish(o, lambda co, i: cs[i], lambda co, i: ms[i])
    o["bone"] = bone
    return o


def hat_profile(z0, r0, crown_h, top_r, brim_r, brim_t=0.014, lift=0.0):
    p = [(0.0, z0 + crown_h), (top_r, z0 + crown_h), (r0, z0), (brim_r, z0 - 0.002 + lift), (brim_r, z0 + brim_t + lift), (r0 + 0.004, z0 + brim_t), (r0 - 0.002, z0 + 0.001)]
    return p


HATS = {}
z = z_at_radius(0.135)
HATS["hat_tophat"] = rigid("hat_tophat", [
    (*lathe(soft_profile([(0.0, z + 0.2), (0.13, z + 0.2), (0.122, z + 0.01), (0.2, z + 0.005), (0.205, z + 0.022), (0.0, z + 0.022)], 4)), INDIGO),
    (*lathe([(0.124, z + 0.03), (0.126, z + 0.07)]), CORAL),
], "hat")
z = z_at_radius(0.16)
HATS["hat_fedora"] = rigid("hat_fedora", [
    (*lathe(soft_profile([(0.0, z + 0.13), (0.11, z + 0.135), (0.155, z + 0.005), (0.25, z + 0.02), (0.255, z + 0.034), (0.0, z + 0.03)], 4)), FELT),
    (*lathe([(0.156, z + 0.025), (0.146, z + 0.055)]), INK),
], "hat")
z = z_at_radius(0.155)
cow = []
for r, zz in soft_profile([(0.0, z + 0.14), (0.12, z + 0.145), (0.152, z + 0.005), (0.29, z + 0.03), (0.3, z + 0.045), (0.0, z + 0.04)], 4):
    cow.append((r, zz))
v, f = lathe(cow)
for i, p in enumerate(v):  # curl the brim's sides up
    rr = math.hypot(p[0], p[1] / 0.92)
    if rr > 0.16:
        a = math.atan2(p[1] / 0.92, p[0])
        v[i] = (p[0], p[1], p[2] + 0.07 * ((rr - 0.16) / 0.14) ** 1.5 * abs(math.cos(a)) ** 2)
HATS["hat_cowboy"] = rigid("hat_cowboy", [(v, f, LEATHER), (*lathe([(0.15, z + 0.02), (0.142, z + 0.05)]), INK)], "hat")
def peak(z, r_in, reach, thick=0.012, seg=24, droop=0.02):
    """A cap peak: a rounded half-moon in front only (-Y), slightly drooping, closed all round."""
    vs, fs = [], []
    rows = 5
    for k in range(rows + 1):  # from the head (k=0) out to the tip
        t = k / rows
        for j in range(seg + 1):
            a = math.pi + math.pi * j / seg  # pi..2pi: the front half
            sfac = max(0.0, -math.sin(a))  # 0 at the sides, 1 at the front
            r = r_in + reach * t * sfac ** 0.7
            zz = z - droop * (t * sfac) ** 1.5
            for dz in (0.0, thick * (1 - 0.5 * t)):
                vs.append((r * math.cos(a), 0.92 * r * math.sin(a), zz + dz))
    W = (seg + 1) * 2
    for k in range(rows):
        for j in range(seg):
            a0 = k * W + j * 2
            b0 = (k + 1) * W + j * 2
            fs.append([a0, a0 + 2, b0 + 2, b0])  # bottom
            fs.append([a0 + 1, b0 + 1, b0 + 3, a0 + 3])  # top
    last = rows * W
    for j in range(seg):
        fs.append([last + j * 2, last + j * 2 + 2, last + j * 2 + 3, last + j * 2 + 1])  # tip edge
    return vs, fs


z = z_at_radius(0.168)
dome = ellipsoid((0, 0, z - 0.012), 0.175, 0.175 * 0.92, 0.13, 32, 14, cut=7)
HATS["hat_cap"] = rigid("hat_cap", [(*dome, ACCENT), (*peak(z - 0.012, 0.165, 0.11), ACCENT), (*ellipsoid((0, 0, z + 0.117), 0.016, 0.016, 0.01, 10, 6), ACCENT)], "hat")
z = z_at_radius(0.178)
bean = ellipsoid((0, 0, z - 0.03), 0.186, 0.186 * 0.92, 0.17, 32, 16, cut=8)
HATS["hat_beanie"] = rigid("hat_beanie", [(*bean, ACCENT), (*torus((0, 0, z - 0.03), 0.19, 0.026, 40, 10), IVORY), (*ellipsoid((0, 0, z + 0.16), 0.05, 0.05, 0.046, 16, 10), IVORY)], "hat")
z = z_at_radius(0.15)
crown = [(*lathe(soft_profile([(0.148, z - 0.006), (0.158, z + 0.1), (0.152, z + 0.1), (0.14, z - 0.002)], 3)), BRASS)]
for j in range(6):
    a = 2 * math.pi * j / 6
    crown.append((*ellipsoid((0.158 * math.cos(a), 0.158 * 0.92 * math.sin(a), z + 0.125), 0.02, 0.02, 0.02, 12, 8), BRASS))
crown.append((*ellipsoid((0, -0.15 * 0.92, z + 0.045), 0.024, 0.012, 0.03, 14, 8), CORAL))
crown.append((*ellipsoid((0.15 * 0.7, -0.15 * 0.92 * 0.7, z + 0.045), 0.016, 0.01, 0.018, 10, 6), TEAL))
crown.append((*ellipsoid((-0.15 * 0.7, -0.15 * 0.92 * 0.7, z + 0.045), 0.016, 0.01, 0.018, 10, 6), TEAL))
HATS["hat_crown"] = rigid("hat_crown", crown, "hat")
z = z_at_radius(0.17)
HATS["hat_visor"] = rigid("hat_visor", [
    (*torus((0, 0, z), 0.172, 0.014, 48, 10), ACCENT),
    (*peak(z - 0.006, 0.165, 0.12, 0.008, droop=0.035), TEAL),
], "hat")

ACC = {}
bz = 0.465
by = surface(0, bz, 0.016)
ACC["acc_bowtie"] = rigid("acc_bowtie", [
    (*ellipsoid((0.036, by.y, bz), 0.038, 0.016, 0.026, 16, 10, Matrix.Rotation(0.15, 3, "Y")), CORAL),
    (*ellipsoid((-0.036, by.y, bz), 0.038, 0.016, 0.026, 16, 10, Matrix.Rotation(-0.15, 3, "Y")), CORAL),
    (*ellipsoid((0, by.y - 0.006, bz), 0.015, 0.014, 0.017, 12, 8), CORAL),
], "spine")


def lens(side):
    return surface(EYE_X * (1 if side == "L" else -1), EYE_Z, 0.03)


ACC["acc_sunglasses"] = rigid("acc_sunglasses", [
    *[(*ellipsoid(lens(s), 0.066, 0.012, 0.056, 24, 10), INK) for s in ("L", "R")],
    *[(*torus(lens(s), 0.066, 0.007, 36, 8, 0.85, "Y"), BRASS) for s in ("L", "R")],
    (*ellipsoid((0, lens("L").y, EYE_Z + 0.02), 0.028, 0.007, 0.008, 12, 6), BRASS),
], "head")
ACC["acc_glasses"] = rigid("acc_glasses", [
    *[(*torus(lens(s), 0.06, 0.0065, 36, 8, 1.0, "Y"), INK) for s in ("L", "R")],
    (*ellipsoid((0, lens("L").y, EYE_Z + 0.012), 0.024, 0.007, 0.007, 12, 6), INK),
], "head")
chain = []
for j in range(28):
    a = math.pi * (0.12 + 0.76 * j / 27)
    x = 0.17 * math.cos(a)
    zc = 0.5 - 0.075 * math.sin(a)
    chain.append((*ellipsoid(surface(x, zc, 0.012), 0.012, 0.009, 0.01, 8, 6), BRASS))
chain.append((*ellipsoid(surface(0, 0.415, 0.02), 0.034, 0.012, 0.034, 20, 10), BRASS))
ACC["acc_chain"] = rigid("acc_chain", chain, "spine")
z = z_at_radius(0.19)
ACC["acc_headband"] = rigid("acc_headband", [(*torus((0, 0, z - 0.01), 0.19, 0.016, 48, 10), ACCENT)], "head")


# ---------- armature ----------
BONES = {
    "root": ((0, 0, 0), (0, 0, 0.1), None),
    "hips": ((0, 0, 0.1), (0, 0, 0.26), "root"),
    "spine": ((0, 0, 0.26), (0, 0, 0.46), "hips"),
    "head": ((0, 0, 0.46), (0, 0, top - 0.06), "spine"),
    "hat": ((0, 0, top - 0.06), (0, 0, top + 0.06), "head"),
}
for side, sx in (("L", 1), ("R", -1)):
    sh = Vector((SHOULDER.x * sx, SHOULDER.y, SHOULDER.z))
    d = Vector((ARM_REST.x * sx, ARM_REST.y, ARM_REST.z))
    el, wr = sh + d * UPPER, sh + d * (UPPER + FORE)
    BONES[f"upperarm.{side}"] = (tuple(sh), tuple(el), "spine")
    BONES[f"forearm.{side}"] = (tuple(el), tuple(wr), f"upperarm.{side}")
    BONES[f"hand.{side}"] = (tuple(wr), tuple(wr + d * 0.08), f"forearm.{side}")
    hp = Vector((HIP.x * sx, HIP.y, HIP.z))
    kn = hp + LEG_DIR * LEG
    BONES[f"leg.{side}"] = (tuple(hp), tuple(kn), "hips")
    BONES[f"foot.{side}"] = (tuple(kn), tuple(kn + Vector((0, -0.08, -0.01))), f"leg.{side}")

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
    b.use_deform = name != "root"
bpy.ops.object.mode_set(mode="OBJECT")


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length, t


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def body_weights(p):
    """Skin weights by hand (deterministic): arms and legs by distance to their bones, blended into
    the torso around the shoulders/hips; the torso by height (hips -> spine -> head)."""
    w = {}
    s = smooth(0.17, 0.32, p.z)
    hd = smooth(0.4, 0.52, p.z)
    torso = {"hips": 1 - s, "spine": s * (1 - hd), "head": s * hd}
    limb = None
    for side, sx in (("L", 1), ("R", -1)):
        if p.x * sx < 0.05:
            continue
        sh, el = Vector(BONES[f"upperarm.{side}"][0]), Vector(BONES[f"upperarm.{side}"][1])
        wr = Vector(BONES[f"forearm.{side}"][1])
        out_along = (p - sh).dot(Vector((ARM_REST.x * sx, ARM_REST.y, ARM_REST.z)))
        if out_along > -0.02 and abs(p.z - (sh.z + out_along * ARM_REST.z)) < 0.09 and seg_dist(p, sh, wr + (wr - sh).normalized() * 0.1)[0] < 0.1:
            k = smooth(0.0, 0.035, out_along)  # 0 at the shoulder, 1 once clear of the body
            if out_along < UPPER * 0.9:
                lw = {f"upperarm.{side}": 1.0}
            elif out_along < UPPER + FORE * 0.8:
                t = smooth(UPPER * 0.9, UPPER * 1.25, out_along)
                lw = {f"upperarm.{side}": 1 - t, f"forearm.{side}": t}
            else:
                t = smooth(UPPER + FORE * 0.8, UPPER + FORE + 0.02, out_along)
                lw = {f"forearm.{side}": 1 - t, f"hand.{side}": t}
            limb = (k, lw)
        hp = Vector(BONES[f"leg.{side}"][0])
        kn = Vector(BONES[f"leg.{side}"][1])
        dl, t = seg_dist(p, hp, kn + LEG_DIR * 0.08)
        if limb is None and dl < 0.085 and p.z < 0.16 and p.y < -0.12:
            k = smooth(-0.13, -0.2, p.y)
            limb = (k, {f"leg.{side}": 1 - smooth(0.6, 0.9, t), f"foot.{side}": smooth(0.6, 0.9, t)})
    if limb:
        k, lw = limb
        for n, v in torso.items():
            w[n] = v * (1 - k)
        for n, v in lw.items():
            w[n] = w.get(n, 0) + v * k
    else:
        w = torso
    return w


def weigh(o, fn):
    o.vertex_groups.clear()
    groups = {}
    for v in o.data.vertices:
        for n, val in fn(o.matrix_world @ v.co).items():
            if val > 1e-4:
                g = groups.get(n) or o.vertex_groups.new(name=n)
                groups[n] = g
                g.add([v.index], val, "REPLACE")


weigh(body, body_weights)
weigh(face, lambda p: body_weights(p))


# ---------- outfits: shells grown from the skinned body (they inherit its weights) ----------
# Every edge of a shell follows a plane cut (hem, collar, sleeve ends, the front opening), so the
# edges are clean lines, not the body's triangle boundary. Each outfit carries its own copy of the
# chip badge on top, in the body colour, so the signature stays visible.
ARMS = [f"{b}.{s}" for b in ("upperarm", "forearm", "hand") for s in ("L", "R")]
GROUP = {g.name: g.index for g in body.vertex_groups}


def arm_weight(dv):
    return sum(dv.get(GROUP[n], 0.0) for n in ARMS if n in GROUP)


def shell(name, z0, z1, sleeve, opening, off, thick, colour, mask):
    o = body.copy()
    o.data = body.data.copy()
    o.name = o.data.name = name
    col.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    planes = [((0, 0, z0), (0, 0, 1)), ((0, 0, z1), (0, 0, 1))]
    arms = []
    for sx in (1, -1):
        sh = Vector((SHOULDER.x * sx, SHOULDER.y, SHOULDER.z))
        d = Vector((ARM_REST.x * sx, ARM_REST.y, ARM_REST.z))
        arms.append((sx, sh, d))
        planes.append((sh + d * sleeve, d))
    kind = opening[0] if opening else None
    if kind == "V":
        _, k, zf = opening
        planes += [((0, 0, zf), (1, 0, -k)), ((0, 0, zf), (-1, 0, -k))]
    elif kind == "straight":
        _, w, zf = opening
        planes += [((w, 0, 0), (1, 0, 0)), ((-w, 0, 0), (1, 0, 0)), ((0, 0, zf), (0, 0, 1))]
    for co, no in planes:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
    dl = bm.verts.layers.deform.verify()

    def keep(f):
        c = f.calc_center_median()
        if not (z0 < c.z < z1):
            return False
        aw = sum(arm_weight(v[dl]) for v in f.verts) / len(f.verts)
        if aw > 0.5:
            for sx, sh, d in arms:
                if c.x * sx > 0 and (c - sh).dot(d) > sleeve:
                    return False
        if c.y < -0.03 and kind == "V" and c.z > opening[2] and abs(c.x) < opening[1] * (c.z - opening[2]):
            return False
        if c.y < -0.03 and kind == "straight" and c.z > opening[2] and abs(c.x) < opening[1]:
            return False
        return True

    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * off(v.co)
    bm.to_mesh(o.data)
    bm.free()
    so = o.modifiers.new("thick", "SOLIDIFY")
    so.thickness, so.offset, so.use_rim = thick, 1.0, True
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier="thick")
    # the badge on top (projected like the face decals, lifted over the cloth)
    me = o.data
    base = len(me.vertices)
    idx = FACE.groups["badge"]
    lift = off(Vector((0, -0.2, BADGE_Z))) + thick + 0.002
    bm = bmesh.new()
    bm.from_mesh(me)
    vmap = {}
    for i in idx:
        x, z, d = FACE.p[i]
        vmap[i] = bm.verts.new(surface(x, z, d + lift))
    for f in FACE.f:
        if f[0] in vmap:
            bm.faces.new([vmap[i] for i in f])
    bm.to_mesh(me)
    bm.free()
    badge_c = [FACE.c[i] for i in idx]
    badge_m = [((1.0, 0.0) if FACE.m[i][1] == 1.0 else (0.75, 0.0) if FACE.m[i][1] > 0 else (0.0, 0.0)) for i in idx]
    finish(
        o,
        lambda co, i: badge_c[i - base] if i >= base else (colour(co, i) if callable(colour) else colour),
        lambda co, i: badge_m[i - base] if i >= base else (mask(co, i) if callable(mask) else mask),
    )
    # badge verts follow the spine like the body there
    for i in range(base, len(me.vertices)):
        p = me.vertices[i].co
        for n, val in body_weights(p).items():
            g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
            g.add([i], val, "REPLACE")
    return o


def flower(co):
    """Hawaiian print: ivory and coral blossoms (brass centres) on a jittered lattice."""
    cell = 0.07
    gx, gz = math.floor(co.x / cell), math.floor(co.z / cell)
    best, kind = 9, 0
    for ix in (gx - 1, gx, gx + 1):
        for iz in (gz - 1, gz, gz + 1):
            h = math.sin(ix * 12.9898 + iz * 78.233) * 43758.5453
            j = h - math.floor(h)
            cx, cz = (ix + 0.3 + 0.4 * j) * cell, (iz + 0.3 + 0.4 * ((j * 7.1) % 1)) * cell
            a = math.atan2(co.z - cz, co.x - cx)
            r = math.hypot(co.x - cx, co.z - cz) / (0.6 + 0.4 * abs(math.cos(2.5 * a)))
            if r < best:
                best, kind = r, (ix + iz) % 2
    if best < 0.022:
        return 2 if best < 0.007 else (1 if kind else 3)
    return 0


HAW = {0: WHITE, 1: IVORY, 2: BRASS, 3: CORAL}
OUT = {
    # dealer vest: accent, V neck, no sleeves, ivory buttons down the front edge
    "out_vest": shell("out_vest", 0.2, 0.53, 0.02, ("V", 0.55, 0.36), lambda co: 0.006, 0.011, WHITE, (0.0, 1.0)),
    # hoodie: accent, short sleeves to the elbow, a darker ribbed hem, a puffy collar at the back
    "out_hoodie": shell("out_hoodie", 0.19, 0.53, 0.13, None, lambda co: 0.008 + 0.014 * smooth(0.44, 0.53, co.z) * smooth(-0.02, 0.08, co.y), 0.012,
                        WHITE, lambda co, i: (0.0, 0.8 if co.z < 0.225 else 1.0)),
    # knit cardigan: accent, long sleeves, open straight front, darker ribbed hem and cuffs
    "out_cardigan": shell("out_cardigan", 0.18, 0.58, 0.24, ("straight", 0.05, 0.18), lambda co: 0.007, 0.011,
                          WHITE, lambda co, i: (0.0, 0.8 if co.z < 0.215 else 1.0)),
    # Hawaiian shirt: accent with blossoms, short sleeves, open collar
    "out_hawaiian": shell("out_hawaiian", 0.19, 0.56, 0.1, ("V", 0.45, 0.42), lambda co: 0.006, 0.009,
                          lambda co, i: HAW[flower(co)], lambda co, i: (0.0, 1.0 if flower(co) == 0 else 0.0)),
}

# ---------- parent and skin ----------
for o in [o for o in col.objects if o.type == "MESH"]:
    o.parent = arm
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = arm
    if "bone" in o:  # rigid parts: all weight on one bone
        o.vertex_groups.clear()
        g = o.vertex_groups.new(name=o["bone"])
        g.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")

# ---------- clips ----------
fps = 30
sc.render.fps = fps
ORDER = list(BONES.keys())
REST = {n: arm.data.bones[n].matrix_local.copy() for n in ORDER}
UP = lambda x, y, z: Vector((x, y, z)).normalized()  # noqa: E731
# Seated home: arms forward resting on the rail, mitts near the cards.
HOME = {"armL": (UP(0.45, -0.75, -0.45), UP(0.05, -1.0, -0.1)), "armR": (UP(-0.45, -0.75, -0.45), UP(-0.05, -1.0, -0.1))}


def pose_world(p):
    """Armature-space matrices for a pose dict (degrees; arm targets are world directions;
    optional quaternions q_hips/q_spine/q_head are extra armature-space rotations from a retarget)."""
    world = {}
    rx = lambda deg: Matrix.Rotation(math.radians(deg), 4, "X")  # noqa: E731 (+ = lean back; we negate)
    ry = lambda deg: Matrix.Rotation(math.radians(deg), 4, "Y")  # noqa: E731
    rz = lambda deg: Matrix.Rotation(math.radians(deg), 4, "Z")  # noqa: E731
    qm = lambda k: p[k].to_matrix().to_4x4() if k in p else Matrix.Identity(4)  # noqa: E731
    local = {
        "hips": qm("q_hips") @ rz(p.get("turn", 0) * 0.4) @ rx(-p.get("lean", 0) * 0.5),
        "spine": qm("q_spine") @ rz(p.get("turn", 0) * 0.6) @ rx(-p.get("lean", 0) * 0.5) @ ry(p.get("side", 0)),
        "head": qm("q_head") @ rx(-p.get("nod", 0)) @ ry(p.get("tilt", 0)) @ rz(p.get("look", 0)),
        "hat": rx(-p.get("hat", 0)),
    }
    arms = {"L": p.get("armL", HOME["armL"]), "R": p.get("armR", HOME["armR"])}
    for n in ORDER:
        b = arm.data.bones[n]
        parent = b.parent.name if b.parent else None
        base = REST[n] if parent is None else world[parent] @ REST[parent].inverted() @ REST[n]
        if n == "root":
            world[n] = Matrix.Translation((0, 0, p.get("lift", 0))) @ REST[n]
            continue
        head = base.translation
        if n in local:
            world[n] = Matrix.Translation(head) @ local[n] @ Matrix.Translation(-head) @ base
            continue
        side = n[-1]
        target = None
        if n.startswith("upperarm"):
            target = arms[side][0].copy()
            sx = 1 if side == "L" else -1
            if target.y < -0.2 and target.x * sx < 0.62:  # forward reaches go out and around the body
                target.x = 0.62 * sx
                target.normalize()
        elif n.startswith("forearm"):
            target = arms[side][1]
        elif n.startswith("hand"):
            target = arms[side][2] if len(arms[side]) > 2 else None
        if target is not None:
            cur = base.to_3x3() @ Vector((0, 1, 0))
            q = cur.rotation_difference(target.normalized()).to_matrix().to_4x4()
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
        pb.scale = (1 / math.sqrt(s), s, 1 / math.sqrt(s))  # keeps the volume
        pb.keyframe_insert("scale", frame=frame)


# Arm targets used by several clips
RAIL_L, RAIL_R = HOME["armL"], HOME["armR"]
UP_L = (UP(0.55, -0.15, 0.82), UP(0.3, -0.05, 1))
UP_R = (UP(-0.55, -0.15, 0.82), UP(-0.3, -0.05, 1))
DOWN_L = (UP(0.5, -0.25, -0.85), UP(0.3, -0.35, -0.9))
DOWN_R = (UP(-0.5, -0.25, -0.85), UP(-0.3, -0.35, -0.9))
KNOCK_UP = (UP(-0.25, -0.8, -0.3), UP(-0.1, -0.55, 0.55))
KNOCK_DN = (UP(-0.25, -0.85, -0.45), UP(-0.05, -0.95, -0.35))
CHIN_R = (UP(-0.45, -0.75, -0.3), UP(0.35, -0.45, 0.82))

CLIPS = {
    # breathing: a soft squash, a slow sway and a little look around (replaced by the retarget if given)
    "idle": [(0, {}), (25, {"squash": 0.975, "lean": 2, "nod": -2, "side": 1.5, "look": 4}), (50, {"side": -1, "look": -3}), (75, {})],
    "talk": [
        (0, {}),
        (8, {"nod": 6, "tilt": 6, "squash": 1.03, "armR": (UP(-0.6, -0.55, 0.0), UP(-0.1, -0.45, 0.88))}),
        (18, {"nod": -4, "tilt": -4, "squash": 0.98, "armR": (UP(-0.55, -0.65, -0.15), UP(-0.35, -0.75, 0.55))}),
        (28, {"nod": 6, "tilt": 7, "squash": 1.03, "armR": (UP(-0.6, -0.55, 0.0), UP(-0.1, -0.45, 0.88)), "armL": (UP(0.5, -0.7, -0.2), UP(0.3, -0.7, 0.5))}),
        (40, {"nod": -2, "squash": 0.99}),
        (52, {}),
    ],
    # check: two quick knuckle knocks on the felt (contacts at 9 and 17)
    "check": [(0, {}), (5, {"lean": 5, "squash": 1.03, "armR": KNOCK_UP}), (9, {"lean": 9, "squash": 0.95, "armR": KNOCK_DN, "nod": -4}),
              (13, {"lean": 7, "squash": 1.02, "armR": KNOCK_UP}), (17, {"lean": 10, "squash": 0.94, "armR": KNOCK_DN, "nod": -5}), (24, {"lean": 4, "squash": 1.01}), (36, {})],
    # bet: wind back, lean in and slide the chips (contact at 16)
    "bet": [(0, {}), (7, {"lean": -7, "squash": 1.05, "armR": (UP(-0.35, -0.35, -0.3), UP(-0.2, -0.55, 0.45))}),
            (16, {"lean": 17, "squash": 0.93, "nod": -6, "armR": (UP(-0.1, -0.95, -0.3), UP(0.0, -1.0, -0.12))}),
            (24, {"lean": 13, "squash": 0.99, "armR": (UP(-0.1, -0.95, -0.3), UP(0.0, -1.0, -0.12))}), (40, {"lean": -2, "squash": 1.01}), (52, {})],
    # raise: like a bet but with both mitts and a confident sit-back
    "raise": [(0, {}), (8, {"lean": -9, "squash": 1.06, "armL": (UP(0.35, -0.35, -0.3), UP(0.2, -0.55, 0.45)), "armR": (UP(-0.35, -0.35, -0.3), UP(-0.2, -0.55, 0.45))}),
              (17, {"lean": 19, "squash": 0.92, "nod": -6, "armL": (UP(0.12, -0.95, -0.3), UP(0.0, -1.0, -0.12)), "armR": (UP(-0.12, -0.95, -0.3), UP(0.0, -1.0, -0.12))}),
              (30, {"lean": -8, "squash": 1.03, "nod": 6, "tilt": -5}), (46, {"lean": -4, "nod": 3}), (60, {})],
    # all-in: a big wind-up, a two-mitt shove with a hop, then a bounce
    "all_in": [(0, {}), (10, {"lean": -14, "squash": 1.1, "nod": 8, "armL": (UP(0.5, -0.1, 0.3), UP(0.3, -0.4, 0.85)), "armR": (UP(-0.5, -0.1, 0.3), UP(-0.3, -0.4, 0.85))}),
               (18, {"lean": 24, "squash": 0.86, "nod": -10, "lift": 0.03, "armL": (UP(0.1, -1.0, -0.15), UP(0.0, -1.0, 0.0)), "armR": (UP(-0.1, -1.0, -0.15), UP(0.0, -1.0, 0.0))}),
               (26, {"lean": 14, "squash": 1.06, "lift": 0.0, "armL": (UP(0.1, -1.0, -0.15), UP(0.0, -1.0, 0.0)), "armR": (UP(-0.1, -1.0, -0.15), UP(0.0, -1.0, 0.0))}),
               (34, {"lean": 6, "squash": 0.97}), (48, {"lean": -4, "squash": 1.02, "tilt": 5}), (64, {})],
    # fold: flick both mitts, then a slump back
    "fold": [(0, {}), (6, {"lean": 8, "armL": (UP(0.2, -0.9, -0.2), UP(0.1, -0.8, 0.5)), "armR": (UP(-0.2, -0.9, -0.2), UP(-0.1, -0.8, 0.5))}),
             (15, {"lean": -13, "squash": 1.05, "nod": -9, "armL": DOWN_L, "armR": DOWN_R}), (30, {"lean": -9, "squash": 0.96, "nod": -5, "armL": DOWN_L, "armR": DOWN_R}), (48, {})],
    # win: wind up, two hops with arms up, a wiggle
    "win": [(0, {}), (8, {"squash": 0.82, "lean": 7}), (15, {"squash": 1.16, "lift": 0.08, "nod": -10, "armL": UP_L, "armR": UP_R, "hat": 8}),
            (23, {"squash": 0.9, "lift": 0.0, "armL": UP_L, "armR": UP_R, "hat": -6}), (31, {"squash": 1.12, "lift": 0.06, "nod": -8, "tilt": 7, "armL": UP_L, "armR": UP_R, "hat": 8}),
            (39, {"squash": 0.94, "tilt": -6, "armL": UP_L, "armR": UP_R, "side": 5}), (47, {"tilt": 6, "side": -5, "armL": (UP(0.6, -0.2, 0.6), UP(0.5, -0.2, 0.8)), "armR": (UP(-0.6, -0.2, 0.6), UP(-0.5, -0.2, 0.8))}), (64, {})],
    # lose: deflate and droop, a sigh
    "lose": [(0, {}), (10, {"squash": 1.04, "nod": -6}), (22, {"squash": 0.86, "lean": 16, "nod": 18, "armL": DOWN_L, "armR": DOWN_R}),
             (44, {"squash": 0.89, "lean": 14, "nod": 21, "tilt": 6, "armL": DOWN_L, "armR": DOWN_R}), (60, {})],
    # think: mitt to the chin, head tilts, a slow sway
    "think": [(0, {}), (12, {"armR": CHIN_R, "tilt": 9, "nod": 5, "look": 6}), (36, {"armR": CHIN_R, "tilt": 12, "nod": 7, "look": -5, "squash": 0.99}), (60, {"armR": CHIN_R, "tilt": 9, "nod": 5, "look": 6}), (72, {})],
    # away: slumped and dozing, a slow deep breath
    "away": [(0, {"lean": 10, "nod": 22, "squash": 0.95, "armL": DOWN_L, "armR": DOWN_R}), (45, {"lean": 12, "nod": 26, "squash": 0.9, "armL": DOWN_L, "armR": DOWN_R, "tilt": 4}), (90, {"lean": 10, "nod": 22, "squash": 0.95, "armL": DOWN_L, "armR": DOWN_R})],
    # nod and no (replaced by the retarget if given)
    "nod": [(0, {}), (8, {"nod": -14}), (16, {"nod": 6}), (24, {"nod": -12}), (32, {"nod": 4}), (44, {})],
    "no": [(0, {}), (8, {"look": 18}), (18, {"look": -18}), (28, {"look": 14}), (38, {"look": -8}), (48, {})],
}


# ---------- retarget from the Universal Animation Library (CC0) ----------
def retarget_sources():
    found = {}
    want = {"Sitting_Idle_Loop": "idle", "Sitting_Talking_Loop": "talk", "Yes": "nod", "Idle_No_Loop": "no"}
    for path in UAL:
        before = set(bpy.data.objects)
        acts_before = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        src = [o for o in new if o.type == "ARMATURE"][0]
        for a in set(bpy.data.actions) - acts_before:
            base = a.name.split("|")[-1]
            if base in want and want[base] not in found:
                found[want[base]] = (src, a)
        for o in new:
            if o.type == "MESH":
                o.hide_render = True
    return found


ALIAS = {
    "hips": ("DEF-hips", "pelvis"),
    "chest": ("DEF-spine.003", "spine_03"),
    "head": ("DEF-head", "Head"),
    "upperarm.L": ("DEF-upper_arm.L", "upperarm_l"),
    "forearm.L": ("DEF-forearm.L", "lowerarm_l"),
    "upperarm.R": ("DEF-upper_arm.R", "upperarm_r"),
    "forearm.R": ("DEF-forearm.R", "lowerarm_r"),
    "toe": ("DEF-toe.L", "ball_l"),
    "foot": ("DEF-foot.L", "foot_l"),
}


def sbone(src, key):
    for n in ALIAS[key]:
        if n in src.pose.bones:
            return src.pose.bones[n]
    return None


def retarget(src, act, name, arms=True, scale=1.0, squash=0.0):
    src.animation_data_create()
    for t in list(src.animation_data.nla_tracks):
        src.animation_data.nla_tracks.remove(t)
    src.animation_data.action = act
    if act.slots:
        src.animation_data.action_slot = act.slots[0]
    f0, f1 = (int(x) for x in act.frame_range)
    sc.frame_set(f0)
    # which way does the source face? (toe direction, flattened) -> rotate it onto our -Y
    ft, toe = sbone(src, "foot"), sbone(src, "toe")
    fwd = (src.matrix_world.to_3x3() @ (toe.head - ft.head)) if (ft and toe) else Vector((0, -1, 0))
    fwd.z = 0
    F = fwd.normalized().rotation_difference(Vector((0, -1, 0))) if fwd.length > 1e-6 else Quaternion()
    W = src.matrix_world.to_quaternion()

    def q_of(pb):
        return F @ W @ pb.matrix.to_quaternion()

    def dir_of(pb):
        return F @ (W @ (pb.matrix.to_3x3() @ Vector((0, 1, 0))))

    rest = {}
    for k in ("hips", "chest", "head", "upperarm.L", "forearm.L", "upperarm.R", "forearm.R"):
        pb = sbone(src, k)
        rest[k] = (q_of(pb), dir_of(pb)) if pb else None
    keys = []
    step = 2
    for f in range(f0, f1 + 1, step):
        sc.frame_set(f)
        p = {}

        def delta(k):
            pb = sbone(src, k)
            q = q_of(pb) @ rest[k][0].inverted()
            if scale == 1.0:
                return q
            axis, ang = q.to_axis_angle()
            return Quaternion(axis, ang * scale)

        qh, qc, qd = delta("hips"), delta("chest"), delta("head")
        p["q_hips"] = qh
        p["q_spine"] = qc @ qh.inverted()
        p["q_head"] = qd @ qc.inverted()
        if arms:
            for side in ("L", "R"):
                ua, fa = sbone(src, f"upperarm.{side}"), sbone(src, f"forearm.{side}")
                d_u = rest[f"upperarm.{side}"][1].rotation_difference(dir_of(ua))
                d_f = rest[f"forearm.{side}"][1].rotation_difference(dir_of(fa))
                home = HOME["arm" + side]
                p["arm" + side] = ((d_u @ home[0]).normalized(), (d_f @ home[1]).normalized())
        if squash:
            p["squash"] = 1 - squash * (0.5 - 0.5 * math.cos(2 * math.pi * (f - f0) / max(1, f1 - f0)))
        keys.append((f - f0, p))
    print(f"mascot: retargeted {act.name} -> {name} ({len(keys)} keys)")
    return keys


if UAL:
    srcs = retarget_sources()
    # The seated clips compare against their own first frame (the sitting rest), so only the motion
    # carries over; the nod/no only drive the head and spine.
    if "idle" in srcs:
        CLIPS["idle"] = retarget(*srcs["idle"], "idle", arms=False, squash=0.025)
    if "talk" in srcs:
        CLIPS["talk"] = retarget(*srcs["talk"], "talk", arms=True, scale=1.3)
    if "nod" in srcs:
        CLIPS["nod"] = retarget(*srcs["nod"], "nod", arms=False, scale=1.4)
    if "no" in srcs:
        CLIPS["no"] = retarget(*srcs["no"], "no", arms=False, scale=1.2)
    for o in [o for o in bpy.data.objects if o.parent is None and o is not arm and o.type == "ARMATURE"] + [o for o in bpy.data.objects if o.type == "MESH" and o.hide_render]:
        bpy.data.objects.remove(o, do_unlink=True)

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
for act in [a for a in bpy.data.actions if a not in actions]:
    bpy.data.actions.remove(act)
for act in actions:
    tr = arm.animation_data.nla_tracks.new()
    tr.name = act.name
    tr.strips.new(act.name, 0, act)

meshes = [o for o in col.objects if o.type == "MESH"]
tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
print(f"mascot: {len(meshes)} meshes, {tris} tris (body {sum(len(p.vertices) - 2 for p in body.data.polygons)}), clips {list(CLIPS)}")
print("mascot: parts", sorted(o.name for o in meshes if o.name.startswith(("hat_", "acc_", "out_"))))
if os.environ.get("MASCOT_BLEND"):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["MASCOT_BLEND"])
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", export_yup=True, export_animations=True, export_animation_mode="NLA_TRACKS",
    export_skins=True, export_morph=True, export_cameras=False, export_lights=False, export_apply=False,
    export_vertex_color="ACTIVE", export_attributes=True,
)
print(f"mascot: wrote {out}")

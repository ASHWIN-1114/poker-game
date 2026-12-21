# Turns a built character into a game-ready skinned glTF with its seated clips (plan 1.6 slice).
# Run headless (Blender profile not needed):
#
#   "<blender.exe>" -b -P tools/blender/character_export.py -- <character .blend/.gltf/.glb> <out .glb> <options.json>
#
# options.json:
#   {"clips": [{"name": "idle", "from": "<anim .glb/.fbx>", "action": "Sitting_Idle_Loop", "fps": 30}],
#    "acted": ["bet", "fold"],            clips keyed here on top of "idle" (see ACTED)
#    "decimate": {"suit": 0.35, "*": 0.6}, share of triangles kept per part (or one number); hands and face protected
#    "scale": 1.0,                        character scale (optional)
#    "posture": {"spine_02": 6}}          degrees about the character's left-right axis added to every
#                                         frame (positive sits up / leans back; corrects a hunched idle)
#
# Retargeting: source and target skeletons may name bones differently (BONE_MAP) and rest in
# different poses (T-pose vs A-pose). Each target bone copies its source bone's *direction*: its
# world rotation = (source pose · source rest⁻¹) · align · target rest, where `align` turns the
# target bone's rest direction onto the source's. The pelvis also follows the source's movement,
# scaled by leg length. Locals are computed directly from armature-space matrices (no depsgraph
# round trips), then keyed.
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

args = sys.argv[sys.argv.index("--") + 1 :]
src, out, opt = args[0], args[1], json.load(open(args[2], encoding="utf-8"))

# Quaternius UAL1 (Rigify-style DEF- names) -> Unreal-style names (UAL2, Universal Base
# Characters, MPFB game_engine rig). Unknown names fall through unchanged (lower-cased).
BONE_MAP = {
    "DEF-hips": "pelvis", "DEF-spine.001": "spine_01", "DEF-spine.002": "spine_02", "DEF-spine.003": "spine_03",
    "DEF-neck": "neck_01", "DEF-head": "head",
}
for s, side in (("L", "l"), ("R", "r")):
    BONE_MAP.update({
        f"DEF-shoulder.{s}": f"clavicle_{side}", f"DEF-upper_arm.{s}": f"upperarm_{side}", f"DEF-forearm.{s}": f"lowerarm_{side}",
        f"DEF-hand.{s}": f"hand_{side}", f"DEF-thigh.{s}": f"thigh_{side}", f"DEF-shin.{s}": f"calf_{side}",
        f"DEF-foot.{s}": f"foot_{side}", f"DEF-toe.{s}": f"ball_{side}",
    })
    for f in ("index", "middle", "ring", "pinky"):
        for i in (1, 2, 3):
            BONE_MAP[f"DEF-f_{f}.0{i}.{s}"] = f"{f}_0{i}_{side}"
    for i in (1, 2, 3):
        BONE_MAP[f"DEF-thumb.0{i}.{s}"] = f"thumb_0{i}_{side}"


def canon(name):
    return BONE_MAP.get(name, name).lower()


def load(path):
    before = set(bpy.data.objects)
    if path.endswith(".blend"):
        with bpy.data.libraries.load(path) as (src_data, dst):
            dst.objects = src_data.objects
        for o in dst.objects:
            if o is not None:
                bpy.context.scene.collection.objects.link(o)
    elif path.endswith((".gltf", ".glb")):
        bpy.ops.import_scene.gltf(filepath=path)
    elif path.endswith(".fbx"):
        bpy.ops.import_scene.fbx(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
objs = load(src)
arm = next(o for o in objs if o.type == "ARMATURE")
arm.name = "Rig"
meshes = [o for o in objs if o.type == "MESH" and o.find_armature() == arm]
for o in objs:
    if o.type == "MESH" and o not in meshes:
        bpy.data.objects.remove(o, do_unlink=True)  # stray helpers (e.g. Quaternius's Icosphere)
    elif o.type not in ("MESH", "ARMATURE"):
        bpy.data.objects.remove(o, do_unlink=True)
if opt.get("scale"):
    arm.scale = (opt["scale"],) * 3
bpy.context.view_layer.update()

T_BONES = {canon(b.name): b.name for b in arm.data.bones}
T_REST = {b.name: arm.matrix_world @ b.matrix_local for b in arm.data.bones}


def order(armature):
    """Bones parents-first."""
    out, todo = [], [b for b in armature.data.bones if b.parent is None]
    while todo:
        b = todo.pop(0)
        out.append(b)
        todo = list(b.children) + todo
    return out


T_ORDER = order(arm)


def locals_from_world(world):
    """Armature-space pose matrices -> pose-bone local (basis) matrices."""
    inv = arm.matrix_world.inverted()
    res = {}
    for b in T_ORDER:
        pose = inv @ world[b.name]
        rest = b.matrix_local
        if b.parent:
            prest, ppose = b.parent.matrix_local, inv @ world[b.parent.name]
            res[b.name] = (prest.inverted() @ rest).inverted() @ ppose.inverted() @ pose
        else:
            res[b.name] = rest.inverted() @ pose
    return res


def key(world, frame):
    world = {k: v.copy() for k, v in world.items()}
    for bc, deg in opt.get("posture", {}).items():
        if bc in T_BONES:
            rotate_subtree(world, T_BONES[bc], (arm.matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized(), math.radians(-deg))
    for name, m in locals_from_world(world).items():
        pb = arm.pose.bones[name]
        loc, rot, _ = m.decompose()
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = rot
        pb.keyframe_insert("rotation_quaternion", frame=frame)
        if pb.bone.parent is None or name.lower() == "pelvis":
            pb.location = loc
            pb.keyframe_insert("location", frame=frame)


def leg_length(armature, rest):
    names = {canon(b.name): b.name for b in armature.data.bones}
    t, f = names.get("thigh_l"), names.get("foot_l")
    return (rest[t].translation - rest[f].translation).length if t and f else 1.0


def retarget(clip):
    objs = load(clip["from"])
    sarm = next(o for o in objs if o.type == "ARMATURE")
    for o in objs:
        if o.type == "MESH":
            o.hide_render = True
    act = bpy.data.actions.get(clip["action"])
    if act is None:
        raise SystemExit(f"character_export: no action {clip['action']} in {clip['from']}")
    sarm.animation_data_create()
    sarm.animation_data.action = act
    if hasattr(sarm.animation_data, "action_slot") and act.slots:
        sarm.animation_data.action_slot = act.slots[0]
    bpy.context.view_layer.update()
    s_rest = {b.name: sarm.matrix_world @ b.matrix_local for b in sarm.data.bones}
    s_by = {canon(b.name): b.name for b in sarm.data.bones}
    ratio = leg_length(arm, T_REST) / max(1e-6, leg_length(sarm, s_rest))

    # align: rotation taking each target bone's rest direction onto its source bone's rest direction
    align = {}
    for b in arm.data.bones:
        sn = s_by.get(canon(b.name))
        if sn:
            td = (T_REST[b.name].to_3x3() @ Vector((0, 1, 0))).normalized()
            sd = (s_rest[sn].to_3x3() @ Vector((0, 1, 0))).normalized()
            align[b.name] = (sn, td.rotation_difference(sd))

    f0, f1 = (int(x) for x in act.frame_range)
    out_act = bpy.data.actions.new(clip["name"])
    arm.animation_data_create()
    arm.animation_data.action = out_act
    frames = []
    for f in range(f0, f1 + 1):
        scene.frame_set(f)
        world = {}
        for b in T_ORDER:
            if b.name in align:
                sn, al = align[b.name]
                sp = sarm.matrix_world @ sarm.pose.bones[sn].matrix
                delta = sp.to_quaternion() @ s_rest[sn].to_quaternion().inverted()
                rot = (delta @ al @ T_REST[b.name].to_quaternion()).to_matrix().to_4x4()
                if b.parent is None or canon(b.name) == "pelvis":
                    move = (sp.translation - s_rest[sn].translation) * ratio
                    pos = T_REST[b.name].translation + move
                else:
                    # keep bone lengths: place the head where the parent's pose puts it
                    p = b.parent
                    rel = (T_REST[p.name].inverted() @ T_REST[b.name]).translation
                    pos = world[p.name] @ rel
                world[b.name] = Matrix.Translation(pos) @ rot
            else:
                p = b.parent
                world[b.name] = (world[p.name] @ (T_REST[p.name].inverted() @ T_REST[b.name])) if p else T_REST[b.name]
        frames.append(world)
        key(world, f - f0)
    for o in objs:
        if o.type == "ARMATURE" or o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    return out_act, frames


def rotate_subtree(world, bone_name, axis_world, angle):
    """Rotate a bone and everything under it about its head, around a world axis."""
    b = arm.data.bones[bone_name]
    pivot = world[bone_name].translation
    r = Matrix.Translation(pivot) @ Quaternion(axis_world, angle).to_matrix().to_4x4() @ Matrix.Translation(-pivot)
    stack = [b]
    while stack:
        x = stack.pop()
        world[x.name] = r @ world[x.name]
        stack.extend(x.children)


def ease(t):
    return 0.5 - 0.5 * math.cos(math.pi * max(0.0, min(1.0, t)))


# Clips the library lacks, keyed on the rig on top of a frame of the seated idle. Each is a list of
# (bone, world axis, peak angle in degrees, start, peak, end as 0..1 of the clip), about the
# character's left-right axis. Sign: for bones pointing down (arms) positive swings forward; for
# bones pointing up (spine, neck, head) positive leans *back*, negative leans in.
ACTED = {
    # Bet: lean in, the right arm reaches forward to slide chips out, then settles back.
    "bet": (1.3, [("spine_02", "X", -8, 0.0, 0.35, 0.9), ("upperarm_r", "X", 38, 0.05, 0.4, 0.85), ("lowerarm_r", "X", -22, 0.05, 0.4, 0.85), ("hand_r", "X", 12, 0.2, 0.45, 0.85)]),
    # Fold: both hands flick the cards forward, then a lean back.
    "fold": (1.5, [("upperarm_r", "X", 30, 0.0, 0.2, 0.5), ("upperarm_l", "X", 24, 0.0, 0.2, 0.5), ("lowerarm_r", "X", -20, 0.0, 0.2, 0.5), ("spine_02", "X", 18, 0.3, 0.6, 1.0), ("spine_03", "X", 8, 0.3, 0.6, 1.0), ("head", "X", 10, 0.35, 0.65, 1.0)]),
}


def acted(name, base_world, fps):
    dur, moves = ACTED[name]
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    n = int(dur * fps)
    fwd = Vector((1, 0, 0))  # pitch axis: the character's left-right
    for f in range(n + 1):
        t = f / n
        world = {k: v.copy() for k, v in base_world.items()}
        for bone_canon, _axis, deg, a, p, e in moves:
            bn = T_BONES.get(bone_canon)
            if not bn:
                continue
            w = ease((t - a) / max(1e-6, p - a)) if t < p else 1 - ease((t - p) / max(1e-6, e - p))
            # world X in the rig's frame; the sign makes positive angles lean/reach forward
            rotate_subtree(world, bn, (arm.matrix_world.to_3x3() @ fwd).normalized(), math.radians(-deg) * w)
        key(world, f)
    return act


fps = 30
scene.render.fps = fps
actions = []
base = None
for clip in opt.get("clips", []):
    act, frames = retarget(clip)
    actions.append(act)
    if clip["name"] == "idle":
        base = frames[0]
for name in opt.get("acted", []):
    if base is None:
        raise SystemExit("character_export: acted clips need an 'idle' clip")
    actions.append(acted(name, base, fps))

# Keep every clip on the export: one NLA track each, so the glTF exporter writes them all.
arm.animation_data.action = None
for act in actions:
    act.use_fake_user = True
    tr = arm.animation_data.nla_tracks.new()
    tr.name = act.name
    tr.strips.new(act.name, 0, act)

# Decimate per part: "decimate" is one ratio, or {"<part name contains>": ratio, "*": default}.
# On the body mesh, hands and fingers are protected (a vertex group the decimator leaves alone):
# thin fingers tear. Other parts (hair, hats, clothes) decimate freely.
PROTECT = tuple(opt.get("protect", ["hand_", "thumb_", "index_", "middle_", "ring_", "pinky_"]))


def ratio_for(name):
    d = opt.get("decimate")
    if isinstance(d, (int, float)):
        return float(d)
    if not d:
        return 1.0
    for k, v in d.items():
        if k != "*" and k.lower() in name.lower():
            return float(v)
    return float(d.get("*", 1.0))


for o in meshes:
    r = ratio_for(o.name)
    if r >= 1.0:
        continue
    keep = o.vertex_groups.new(name="__keep")
    is_body = o.find_armature() == arm and "." not in o.name
    idx = {g.index for g in o.vertex_groups if is_body and any(g.name.lower().startswith(p) for p in PROTECT)}
    for v in o.data.vertices:
        w = max((g.weight for g in v.groups if g.group in idx), default=0.0)
        if w > 0.25:
            keep.add([v.index], 1.0, "REPLACE")
    m = o.modifiers.new("decimate", "DECIMATE")
    m.ratio = r
    m.vertex_group = "__keep"
    m.invert_vertex_group = True
    m.vertex_group_factor = 1.0
    o.modifiers.move(o.modifiers.find("decimate"), 0)
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier="decimate")
    o.vertex_groups.remove(o.vertex_groups["__keep"])

for o in meshes:
    print(f"character_export:   {o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} tris")
tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
mats = {s.material.name for o in meshes for s in o.material_slots if s.material}
print(f"character_export: {len(meshes)} meshes, {tris} tris, {len(mats)} materials, clips {[a.name for a in actions]}")
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", export_yup=True, export_animations=True, export_animation_mode="NLA_TRACKS",
    export_skins=True, export_cameras=False, export_lights=False, export_apply=False,
)
print(f"character_export: wrote {out}")

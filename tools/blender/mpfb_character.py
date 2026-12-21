# Builds one character with MPFB (MakeHuman for Blender, CC0 system assets) for the plan 1.6 slice.
# Run headless with the project's Blender profile (MPFB is installed there, see docs/runbook.md "Assets"):
#
#   BLENDER_USER_RESOURCES=%LOCALAPPDATA%/poker_game/blender  "<blender.exe>" -b -P tools/blender/mpfb_character.py -- <spec.json> <out.blend>
#
# spec.json: {"macro": {"gender": 1, "age": 0.6, ...}, "skin": "middleage_caucasian_male",
#             "eyebrows": "eyebrow001", "eyelashes": "eyelashes01", "hair": "short02",
#             "clothes": ["male_elegantsuit01", "fedora01", "shoes02"], "rig": "game_engine",
#             "targets": {"head/head-scale-vert-incr": 0.3}}   extra shape targets (stylization), 0..1
# Writes a .blend with one armature and its meshes, modifiers applied (shape keys baked, hidden
# body under clothes deleted, no subdivision), ready for character_export.py.
import json
import os
import sys

import bpy

args = sys.argv[sys.argv.index("--") + 1 :]
spec = json.load(open(args[0], encoding="utf-8"))
out = args[1]

from bl_ext.user_default.mpfb.services.humanservice import HumanService  # noqa: E402
from bl_ext.user_default.mpfb.services.locationservice import LocationService  # noqa: E402
from bl_ext.user_default.mpfb.services.targetservice import TargetService  # noqa: E402

DATA = LocationService.get_user_data()


def asset(kind, name, ext):
    """Find <data>/<kind>/<name>/<name>.<ext> (or the first .<ext> in that folder)."""
    d = os.path.join(DATA, kind, name)
    p = os.path.join(d, f"{name}.{ext}")
    if os.path.exists(p):
        return p
    for f in sorted(os.listdir(d)):
        if f.endswith("." + ext):
            return os.path.join(d, f)
    raise SystemExit(f"mpfb_character: no {ext} in {d}")


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)

macro = TargetService.get_default_macro_info_dict()
for k, v in spec.get("macro", {}).items():
    if k == "race":
        macro["race"].update(v)
    else:
        macro[k] = v
human = HumanService.create_human(macro_detail_dict=macro, feet_on_ground=True, scale=0.1)
human.name = "Body"
# Stylization (art direction §2.3: slightly larger head, eyes and hands for table distance). Loaded
# before the rig and clothes so both fit the final shape.
for t, w in spec.get("targets", {}).items():
    TargetService.load_target(human, LocationService.get_mpfb_data(f"targets/{t}.target.gz"), weight=w)

if spec.get("rig"):
    HumanService.add_builtin_rig(human, spec["rig"])

if spec.get("skin"):
    HumanService.set_character_skin(asset("skins", spec["skin"], "mhmat"), human, skin_type="GAMEENGINE", material_instances=False)

for kind, key in (("eyes", "eyes"), ("eyebrows", "eyebrows"), ("eyelashes", "eyelashes")):
    name = spec.get(key) or {"eyes": "high-poly"}.get(key)
    if name:
        t = {"eyes": "Eyes", "eyebrows": "Eyebrows", "eyelashes": "Eyelashes"}[kind]
        HumanService.add_mhclo_asset(asset(kind, name, "mhclo"), human, asset_type=t, subdiv_levels=0, material_type="MAKESKIN")

if spec.get("hair"):
    HumanService.add_mhclo_asset(asset("hair", spec["hair"], "mhclo"), human, asset_type="Hair", subdiv_levels=0, material_type="MAKESKIN")
for c in spec.get("clothes", []):
    HumanService.add_mhclo_asset(asset("clothes", c, "mhclo"), human, asset_type="Clothes", subdiv_levels=0, material_type="MAKESKIN")

# Bake: apply shape keys (the body sliders) and modifiers except the armature, so the export is a
# plain skinned mesh. MPFB hides body parts under clothes with mask modifiers: applying them deletes
# those faces.
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    bpy.context.view_layer.objects.active = o
    if o.data.shape_keys:
        o.shape_key_add(name="__mix", from_mix=True)
        keys = o.data.shape_keys.key_blocks
        mix = keys["__mix"]
        for v, kv in zip(o.data.vertices, mix.data):
            v.co = kv.co
        o.shape_key_clear()
    for m in list(o.modifiers):
        if m.type == "ARMATURE":
            continue
        if m.type == "SUBSURF":
            o.modifiers.remove(m)
            continue
        with bpy.context.temp_override(object=o, active_object=o):
            try:
                bpy.ops.object.modifier_apply(modifier=m.name)
            except RuntimeError as e:
                print(f"mpfb_character: could not apply {m.name} on {o.name}: {e}")
                o.modifiers.remove(m)

tris = 0
for o in bpy.data.objects:
    if o.type == "MESH":
        n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        tris += n
        print(f"mpfb_character: {o.name}: {n} tris, materials {[s.material.name for s in o.material_slots if s.material]}")
print(f"mpfb_character: total {tris} tris")
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
print(f"mpfb_character: wrote {out}")

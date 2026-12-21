# Candidate (a) for the plan 1.6 slice: a Quaternius Universal Base Character dressed by script.
# The free pack ships bodies without clothes, so this grows a jacket and trousers from the body
# surface (vertices weighted to torso/arm/leg bones, pushed out along their normals), gives them
# Poly Haven fabric textures, deletes the skin they cover, and adds the pack's own hair.
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/ubc_outfit.py -- <body .gltf> <hair .gltf> <textures dir> <out .blend>
import os
import sys

import bmesh
import bpy

a = sys.argv[sys.argv.index("--") + 1 :]
body_src, hair_src, tex, out = a

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=body_src)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
for o in list(bpy.data.objects):
    if o.type == "MESH" and not o.vertex_groups:
        bpy.data.objects.remove(o, do_unlink=True)  # the stray Icosphere helper
body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
body.name = "Body"

bpy.ops.import_scene.gltf(filepath=hair_src)
for o in list(bpy.data.objects):
    if o.type == "ARMATURE" and o is not arm:
        for c in o.children:
            if c.type == "MESH":
                m = c.matrix_world.copy()
                c.parent = arm
                c.matrix_world = m
                for mod in c.modifiers:
                    if mod.type == "ARMATURE":
                        mod.object = arm
        bpy.data.objects.remove(o, do_unlink=True)

TOP = ("spine", "clavicle", "upperarm", "lowerarm", "pelvis")
BOTTOM = ("thigh", "calf", "foot", "ball")


def weights(v, obj):
    out = {}
    for g in v.groups:
        out[obj.vertex_groups[g.group].name.lower()] = g.weight
    return out


def region(v, obj, prefixes):
    w = weights(v, obj)
    return sum(x for n, x in w.items() if n.startswith(prefixes)) > 0.6


def fabric(name, stem, tint, scale):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    uv = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, 1)
    nt.links.new(uv.outputs["UV"], mp.inputs["Vector"])

    def img(kind, color):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(tex, f"{stem}_{kind}_1k.jpg"))
        t.image.colorspace_settings.name = "sRGB" if color else "Non-Color"
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    d = img("diff", True)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["B"].default_value = (*tint, 1)
    nt.links.new(d.outputs["Color"], mix.inputs["A"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    r = img("rough", False)
    nt.links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
    n = img("nor_gl", False)
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def garment(name, prefixes, offset, mat):
    g = body.copy()
    g.data = body.data.copy()
    g.name = name
    bpy.context.scene.collection.objects.link(g)
    bm = bmesh.new()
    bm.from_mesh(g.data)
    dl = bm.verts.layers.deform.active
    names = [vg.name.lower() for vg in g.vertex_groups]
    kill = []
    for v in bm.verts:
        w = {names[k]: x for k, x in v[dl].items()} if dl else {}
        if sum(x for n, x in w.items() if n.startswith(prefixes)) <= 0.6:
            kill.append(v)
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    for v in bm.verts:
        v.co += v.normal * offset
    bm.to_mesh(g.data)
    bm.free()
    g.data.materials.clear()
    g.data.materials.append(mat)
    for p in g.data.polygons:
        p.use_smooth = True
    return g


jacket = garment("Jacket", TOP, 0.018, fabric("Jacket", "poly_wool_herringbone", (0.3, 0.12, 0.11), 6))
trousers = garment("Trousers", BOTTOM + ("pelvis",), 0.014, fabric("Trousers", "poly_wool_herringbone", (0.1, 0.095, 0.1), 7))

# Delete the skin the clothes cover (keeps hands, neck and head).
bm = bmesh.new()
bm.from_mesh(body.data)
dl = bm.verts.layers.deform.active
names = [vg.name.lower() for vg in body.vertex_groups]
covered = []
for v in bm.verts:
    w = {names[k]: x for k, x in v[dl].items()} if dl else {}
    if sum(x for n, x in w.items() if n.startswith(TOP + BOTTOM)) > 0.95:
        covered.append(v)
bmesh.ops.delete(bm, geom=covered, context="VERTS")
bm.to_mesh(body.data)
bm.free()

for o in bpy.data.objects:
    if o.type == "MESH":
        print(f"ubc_outfit: {o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} tris")
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
print(f"ubc_outfit: wrote {out}")

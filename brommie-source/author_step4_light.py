"""Make the light Brommie (DASH-9 step 4) from the open master, for helpers.

Run: blender -b brommie-master.blend --python brommie-source/author_step4_light.py
It reduces the open file in place and saves it as brommie-<today>-light.blend next to the master
(the master itself is never overwritten, and earlier dated copies are kept). Same design, same node, material and clip names; only the mesh is lighter:
  1. drop parts that are too small to see at helper size (tread, the second seam)
  2. apply each mesh's modifiers, then collapse-decimate by a ratio per part
  3. join static meshes that share a parent pivot and a material into one object
Pivots (empties), the clips and every name in brommie-source/README.md are left alone.
"""
import datetime
import os
import bpy

OUT = os.path.join(os.path.dirname(bpy.data.filepath), f'brommie-{datetime.date.today().isoformat()}-light.blend')
KEEP = {'visor', 'face_screen'}  # named in the README contract: never merged or removed
DROP = {'tyre_tread', 'seam_upper'}
# collapse ratio per part (1.0 = keep); anything not listed uses DEFAULT
RATIO = {
    'torso': 0.3, 'rim': 0.18, 'tyre': 0.2, 'seam': 0.25, 'glow_ring': 0.18, 'chest_ring': 0.25, 'chest_lamp_ring': 0.2,
    'ear_ring_l': 0.2, 'ear_ring_r': 0.2, 'cuff_l': 0.25, 'cuff_r': 0.25, 'head_shell': 0.35, 'antenna_bead': 0.15,
    'spokes': 0.5,
}
DEFAULT = 0.2  # arms, balls, mittens, thumbs: round shapes lose a lot before they read as polygons at 1x


def deselect():
    for o in bpy.context.view_layer.objects:
        o.select_set(False)


def activate(objs):
    deselect()
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def apply_all_modifiers(o):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    mesh = bpy.data.meshes.new_from_object(ev, depsgraph=dg)
    old = o.data
    o.modifiers.clear()
    o.data = mesh
    mesh.name = old.name
    if old.users == 0:
        bpy.data.meshes.remove(old)


def decimate(o, ratio):
    if ratio >= 1.0:
        return
    activate([o])
    md = o.modifiers.new('light', 'DECIMATE')
    md.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=md.name)


def tris(objs):
    return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == 'MESH')


def main():
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    before = tris(meshes)
    for o in list(meshes):
        if o.name in DROP:
            bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in meshes:
        if o.modifiers:
            apply_all_modifiers(o)
    for o in meshes:
        if o.name not in KEEP:
            decimate(o, RATIO.get(o.name, DEFAULT))
    # join static meshes sharing a parent pivot and a material
    groups = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name not in KEEP]:
        mat = o.data.materials[0].name if o.data.materials else ''
        groups.setdefault((o.parent.name if o.parent else '', mat), []).append(o)
    for (parent, mat), objs in groups.items():
        if len(objs) < 2:
            continue
        objs.sort(key=lambda o: -len(o.data.polygons))
        target = objs[0]
        activate(objs)
        bpy.context.view_layer.objects.active = target
        bpy.ops.object.join()
        target.name = f'{parent}_{mat}'
        target.data.name = target.name
    after = [o for o in bpy.data.objects if o.type == 'MESH']
    print(f'LIGHT meshes {len(meshes)} -> {len(after)}, triangles {before} -> {tris(after)}')
    bpy.ops.wm.save_as_mainfile(filepath=OUT, copy=False)
    print('LIGHT saved', OUT)


main()

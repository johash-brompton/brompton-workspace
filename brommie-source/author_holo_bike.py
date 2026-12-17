"""Build Brommie's Brompton hologram in Blender and export it (DASH-9, 2026-12-17).

The lead's role prop is a glass hologram cube with a Brompton turning inside it. Until now the bike was a
handful of code-built tubes (`bikeGeometry` in RobotMesh.tsx). This script models it in Blender from the
developer's reference photo of a Brompton (side view): the curved main tube with the arch tube under it,
the tall seat post and saddle, the tall stem with its hinge and flat bar, the fork, the rear frame that
folds under, the rack with its roller wheels, mudguards, chainring, cranks and a front disc rotor.

Run with a fresh Blender (it builds everything from nothing):
  blender -b --factory-startup --python brommie-source/author_holo_bike.py
  blender -b --factory-startup --python brommie-source/author_holo_bike.py -- preview   (also renders a PNG)

It saves C:\\Users\\johash.perera\\Brommie-Blender\\brommie-holo-bike.blend and writes
dashboard-v2/public/brommie/holo-bike.glb. Code finds these names (keep them in step with GlbRobotMesh.tsx):
  nodes      holo_root (whole hologram), holo_bike (the turning bike; code spins its Y), holo_scan (scan plane)
  materials  holo_glow (accent colour, solid), holo_glass (accent colour, see-through), holo_line (cube edges)
The cube is 0.3 m on a side, centred on the origin, the same size as the code-built cube it replaces.
"""
import json
import math
import os
import struct
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
WORKSPACE = os.path.dirname(HERE)
OUT_GLB = os.path.join(WORKSPACE, 'dashboard-v2', 'public', 'brommie', 'holo-bike.glb')
OUT_BLEND = r'C:\Users\johash.perera\Brommie-Blender\brommie-holo-bike.blend'
PREVIEW = os.path.join(os.environ.get('TEMP', HERE), 'holo-bike-preview.png')
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

CUBE = 0.3        # hologram cube edge, metres
BIKE_FIT = 0.262  # the bike's longest side inside the cube
TILT = 0.3        # the bike leans its top toward the viewer, like the code-built one
NAMES = {'node': ['holo_root', 'holo_bike', 'holo_scan'], 'material': ['holo_glow', 'holo_glass', 'holo_line']}

# Side profile traced from the reference photo: pixels to metres, origin at the rear axle, axle 0.205 m up.
PX = 0.0014


def P(px, py, y=0.0):
    return Vector(((px - 205) * PX, y, (610 - py) * PX + 0.205))


REAR, FRONT, BB = P(205, 610), P(950, 610), P(490, 580)
TUBE, THIN, FINE = 0.03, 0.02, 0.012   # tube radii in bike metres (stylised: thick enough to read at hologram size)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, rgb, alpha=1.0, strength=2.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
    bsdf.inputs['Emission Strength'].default_value = strength
    bsdf.inputs['Alpha'].default_value = alpha
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    return m


class Parts:
    """Collects bmesh pieces per material, then makes one mesh object per material."""

    def __init__(self):
        self.bm = {'holo_glow': bmesh.new(), 'holo_glass': bmesh.new()}

    def add_curve(self, mat, points, radius, cyclic=False, smooth=True):
        cu = bpy.data.curves.new('tmp', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = radius
        cu.bevel_resolution = 1
        cu.resolution_u = 4 if smooth else 1
        cu.use_fill_caps = True
        if smooth and len(points) > 2:
            sp = cu.splines.new('BEZIER')
            sp.bezier_points.add(len(points) - 1)
            for bp, p in zip(sp.bezier_points, points):
                bp.co = p
                bp.handle_left_type = bp.handle_right_type = 'AUTO'
        else:
            sp = cu.splines.new('POLY')
            sp.points.add(len(points) - 1)
            for pt, p in zip(sp.points, points):
                pt.co = (*p, 1)
        sp.use_cyclic_u = cyclic
        ob = bpy.data.objects.new('tmp', cu)
        bpy.context.scene.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        self.bm[mat].from_mesh(me)
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(cu)
        bpy.data.meshes.remove(me)

    def tube(self, a, b, radius, mat='holo_glow'):
        self.add_curve(mat, [a, b], radius, smooth=False)

    def path(self, points, radius, mat='holo_glow'):
        self.add_curve(mat, points, radius)

    def ring(self, centre, radius, minor, mat='holo_glow', start=0.0, end=360.0, seg=28, y=0.0):
        """Ring in the bike's side plane (XZ) around centre; an arc when start/end are given (degrees from +X)."""
        full = (end - start) >= 360
        n = seg if full else max(4, int(seg * (end - start) / 360))
        pts = []
        for i in range(n if full else n + 1):
            a = math.radians(start + (end - start) * i / n)
            pts.append(centre + Vector((math.cos(a) * radius, y, math.sin(a) * radius)))
        self.add_curve(mat, pts, minor, cyclic=full, smooth=False)

    def disc(self, centre, radius, mat='holo_glass', seg=24, y=0.0):
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=True, segments=seg, radius=radius,
                                matrix=Matrix.Translation(centre + Vector((0, y, 0))) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        self._merge(bm, mat)

    def blob(self, centre, size, rot=0.0, mat='holo_glow'):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=1.0,
                                  matrix=Matrix.Translation(centre) @ Matrix.Rotation(rot, 4, 'Y') @ Matrix.Diagonal((*size, 1)))
        self._merge(bm, mat)

    def box(self, centre, size, mat='holo_glow'):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(centre) @ Matrix.Diagonal((*size, 1)))
        self._merge(bm, mat)

    def _merge(self, bm, mat):
        me = bpy.data.meshes.new('tmp')
        bm.to_mesh(me)
        bm.free()
        self.bm[mat].from_mesh(me)
        bpy.data.meshes.remove(me)

    def objects(self, mats):
        out = []
        for name, bm in self.bm.items():
            me = bpy.data.meshes.new(f'bike_{name[5:]}')
            bm.to_mesh(me)
            bm.free()
            me.materials.append(mats[name])
            out.append(bpy.data.objects.new(me.name, me))
        return out


def model_bike(parts):
    w = parts
    # wheels: tyre, rim, glass fill and hub; 16-inch wheels with balloon tyres like the photo
    for c in (REAR, FRONT):
        w.ring(c, 0.185, TUBE)               # tyre
        w.ring(c, 0.14, FINE)                # rim
        w.disc(c, 0.17)                      # glass wheel face
        w.tube(c + Vector((0, -0.06, 0)), c + Vector((0, 0.06, 0)), 0.025)   # hub
        for k in range(8):                   # a few spokes, enough to read as a wheel when it turns side-on
            a = math.radians(k * 45 + 10)
            w.tube(c, c + Vector((math.cos(a) * 0.14, 0, math.sin(a) * 0.14)), 0.006)
    w.ring(FRONT, 0.07, 0.008, y=-0.05)     # disc brake rotor

    # mainframe: the long curved main tube from the seat tube to the head tube, and the arch tube under it
    w.path([P(432, 415), P(520, 386), P(650, 368), P(790, 374), P(866, 398)], TUBE)
    w.path([P(735, 377), P(625, 412), P(545, 488), P(497, 568)], TUBE)
    w.box(P(748, 378), (0.05, 0.075, 0.06))  # main hinge clamp
    w.tube(P(855, 360), P(885, 448), 0.034)  # head tube

    # seat tube from the bottom bracket, the tall seat post above it, the saddle on top
    w.tube(P(483, 575), P(432, 415), TUBE)
    w.tube(P(432, 415), P(332, 98), 0.016)
    w.box(P(432, 413), (0.05, 0.06, 0.04))   # seat clamp
    w.blob(P(360, 76), (0.13, 0.055, 0.028), rot=math.radians(2))
    w.blob(P(300, 78), (0.06, 0.075, 0.03))  # wide back of the saddle

    # fork and the tall stem with its hinge, flat bar and grips
    for y in (-0.04, 0.04):
        w.path([P(880, 446, y), P(915, 525, y), P(950, 610, y)], THIN)
    w.path([P(858, 362), P(846, 285), P(822, 185), P(803, 108)], 0.024)
    w.box(P(846, 292), (0.05, 0.06, 0.05))   # stem hinge
    bar = P(803, 100)
    w.tube(bar + Vector((0, -0.27, 0)), bar + Vector((0, 0.27, 0)), 0.016)
    for s in (-1, 1):
        w.tube(bar + Vector((0, s * 0.19, 0)), bar + Vector((0, s * 0.28, 0)), 0.026)  # grips

    # rear frame (folds under on the real bike): chain stays and seat stays on both sides of the wheel
    for y in (-0.05, 0.05):
        w.tube(P(465, 540, y), REAR + Vector((0, y, 0)), THIN)
        w.tube(REAR + Vector((0, y, 0)), P(418, 432, y), FINE)
    w.ring(P(388, 426), 0.035, 0.01, y=0.0)  # frame roller under the seat

    # rack with its two roller wheels, and the struts down to the axle
    for y in (-0.085, 0.085):
        w.tube(P(130, 425, y), P(345, 425, y), FINE)
        w.tube(P(170, 428, y), REAR + Vector((0, y, 0)), 0.01)
        w.ring(P(112, 440), 0.035, 0.01, y=y * 1.25)
    for x in (140, 245, 340):
        w.tube(P(x, 425, -0.085), P(x, 425, 0.085), 0.009)

    # mudguards: arcs just outside the tyres; the front one runs down past the axle like the photo
    w.ring(REAR, 0.235, 0.014, start=20, end=170, seg=40)
    w.ring(FRONT, 0.235, 0.014, start=-30, end=150, seg=40)

    # drivetrain: chainring, cranks with pedals, chain to the rear sprocket
    w.ring(BB, 0.1, 0.012, y=-0.07)
    w.disc(BB, 0.095, y=-0.07)
    for s, ang in ((-1, -35), (1, 145)):
        a = math.radians(ang)
        end = BB + Vector((math.cos(a) * 0.17, s * 0.09, math.sin(a) * 0.17))
        w.tube(BB + Vector((0, s * 0.07, 0)), end, 0.012)
        w.box(end + Vector((0, s * 0.05, 0)), (0.06, 0.09, 0.02))
    w.ring(REAR, 0.04, 0.01, y=-0.07)
    w.tube(BB + Vector((0, -0.07, 0.1)), REAR + Vector((0, -0.07, 0.04)), 0.006)
    w.tube(BB + Vector((0, -0.07, -0.1)), REAR + Vector((0, -0.07, -0.04)), 0.006)


def cube_edges(mat):
    h = CUBE / 2
    verts = [(x, y, z) for x in (-h, h) for y in (-h, h) for z in (-h, h)]
    edges = [(a, b) for a in range(8) for b in range(a + 1, 8) if sum(verts[a][i] != verts[b][i] for i in range(3)) == 1]
    me = bpy.data.meshes.new('holo_cube_edges')
    me.from_pydata(verts, edges, [])
    me.materials.append(mat)
    return bpy.data.objects.new('holo_cube_edges', me)


def glass_box(mat):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=CUBE)
    me = bpy.data.meshes.new('holo_cube_glass')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    return bpy.data.objects.new('holo_cube_glass', me)


def build():
    reset()
    sc = bpy.context.scene
    mats = {
        'holo_glow': material('holo_glow', (0.23, 0.51, 0.96), strength=3.0),
        'holo_glass': material('holo_glass', (0.23, 0.51, 0.96), alpha=0.22, strength=0.8),
        'holo_line': material('holo_line', (0.6, 0.8, 1.0), strength=3.0),
    }
    root = bpy.data.objects.new('holo_root', None)
    tilt = bpy.data.objects.new('holo_tilt', None)
    bike = bpy.data.objects.new('holo_bike', None)
    for o in (root, tilt, bike):
        sc.collection.objects.link(o)
    tilt.parent = root
    tilt.rotation_euler = (TILT, 0, 0)    # +X turns the top toward -Y, the robot's front
    bike.parent = tilt

    parts = Parts()
    model_bike(parts)
    pieces = parts.objects(mats)
    # centre the bike on its bounding box and scale it to fit the cube
    lo = Vector((1e9,) * 3)
    hi = Vector((-1e9,) * 3)
    for ob in pieces:
        for v in ob.data.vertices:
            lo = Vector(map(min, lo, v.co))
            hi = Vector(map(max, hi, v.co))
    centre = (lo + hi) / 2
    scale = BIKE_FIT / max(hi - lo)
    for ob in pieces:
        ob.data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation(-centre))
        sc.collection.objects.link(ob)
        ob.parent = bike

    for ob in (glass_box(mats['holo_glass']), cube_edges(mats['holo_line'])):
        sc.collection.objects.link(ob)
        ob.parent = root

    # projector ring under the cube, and a thin scan plane that code sweeps up and down
    rp = Parts()
    rp.ring(Vector((0, 0, 0)), 0.17, 0.006, seg=40)
    base = rp.objects(mats)[0]
    base.name = base.data.name = 'holo_base'
    base.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation((0, 0, 0)))
    base.location = (0, 0, -CUBE / 2 - 0.02)
    sc.collection.objects.link(base)
    base.parent = root
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=CUBE / 2 * 0.98)
    me = bpy.data.meshes.new('holo_scan')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mats['holo_glass'])
    scan = bpy.data.objects.new('holo_scan', me)
    sc.collection.objects.link(scan)
    scan.parent = root
    return {'bike_scale': round(scale, 4), 'bike_size_m': [round(x, 3) for x in (hi - lo)]}


def read_glb_json(path):
    with open(path, 'rb') as f:
        f.read(12)
        n, _ = struct.unpack('<II', f.read(8))
        return json.loads(f.read(n))


def export():
    tmp = OUT_GLB + '.tmp.glb'
    bpy.ops.export_scene.gltf(filepath=tmp, export_format='GLB', export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False, export_animations=False, export_extras=False,
                              use_mesh_edges=True)
    g = read_glb_json(tmp)
    have = {'node': {n.get('name') for n in g.get('nodes', [])}, 'material': {m.get('name') for m in g.get('materials', [])}}
    missing = [f'{k} {n}' for k, names in NAMES.items() for n in names if n not in have[k]]
    if missing:
        os.remove(tmp)
        raise SystemExit('HOLO EXPORT REFUSED: missing ' + ', '.join(missing))
    os.replace(tmp, OUT_GLB)
    tris = 0
    for mesh in g['meshes']:
        for prim in mesh['primitives']:
            if prim.get('mode', 4) == 4:
                tris += g['accessors'][prim['indices']]['count'] // 3
    return {'file': OUT_GLB, 'bytes': os.path.getsize(OUT_GLB), 'triangles': tris,
            'primitives': sum(len(m['primitives']) for m in g['meshes'])}


def preview():
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = sc.render.resolution_y = 640
    sc.render.film_transparent = False
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.01, 0.012, 0.02, 1)
    sc.world = world
    cam = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
    sc.collection.objects.link(cam)
    eye = Vector((0.25, -0.75, 0.18))
    cam.location = eye
    cam.rotation_euler = (-eye).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 50
    sc.camera = cam
    sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    return PREVIEW


def main():
    info = build()
    os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    info['export'] = export()
    if 'preview' in ARGS:
        info['preview'] = preview()
    print('HOLO BIKE OK ' + json.dumps(info))


main()

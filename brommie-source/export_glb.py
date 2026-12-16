"""Export Brommie from the open Blender file to dashboard-v2/public/brommie/brommie-full.glb (default) or brommie-light.glb.

Run inside Blender (Scripting tab) or: blender -b <master.blend> --python brommie-source/export_glb.py
Light version (helpers, DASH-9 step 4): open the light .blend (brommie-2026-12-16-step4.blend) and add `-- light`:
  blender -b <light.blend> --python brommie-source/export_glb.py -- light
Both modes run the same name check below.
The name contract lives in brommie-source/README.md (the ```brommie-names block). The export goes to a
temporary file first; when any listed node, material or animation is missing, the script fails and
leaves the committed .glb untouched (DASH-9 grill G4).
"""
import json
import os
import re
import shutil
import struct
import sys
import tempfile

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
WORKSPACE = os.path.dirname(HERE)
README = os.path.join(HERE, 'README.md')
OUT_DIR = os.path.join(WORKSPACE, 'dashboard-v2', 'public', 'brommie')
MODE = 'light' if '--' in sys.argv and 'light' in sys.argv[sys.argv.index('--') + 1:] else 'full'
OUT = os.path.join(OUT_DIR, f'brommie-{MODE}.glb')


def read_contract(path):
    text = open(path, encoding='utf-8').read()
    m = re.search(r'```brommie-names\n(.*?)```', text, re.S)
    if not m:
        raise SystemExit(f'No ```brommie-names block in {path}')
    want = {'node': [], 'material': [], 'animation': []}
    for line in m.group(1).splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        kind, name = line.split()[:2]
        if kind not in want:
            raise SystemExit(f'Unknown kind "{kind}" in the name list: {line}')
        want[kind].append(name)
    return want


def read_glb_json(path):
    with open(path, 'rb') as f:
        magic, _version, _length = struct.unpack('<III', f.read(12))
        if magic != 0x46546C67:
            raise SystemExit(f'{path} is not a GLB file')
        chunk_len, chunk_type = struct.unpack('<II', f.read(8))
        if chunk_type != 0x4E4F534A:
            raise SystemExit(f'{path}: first chunk is not JSON')
        return json.loads(f.read(chunk_len))


def triangles(gltf):
    total = 0
    for mesh in gltf.get('meshes', []):
        for prim in mesh['primitives']:
            if 'indices' in prim:
                total += gltf['accessors'][prim['indices']]['count'] // 3
            else:
                total += gltf['accessors'][prim['attributes']['POSITION']]['count'] // 3
    return total


def main():
    want = read_contract(README)
    tmp_dir = tempfile.mkdtemp(prefix='brommie-export-')
    tmp = os.path.join(tmp_dir, f'brommie-{MODE}.glb')
    try:
        bpy.ops.export_scene.gltf(
            filepath=tmp,
            export_format='GLB',
            export_apply=True,
            export_yup=True,
            export_cameras=False,
            export_lights=False,
            export_animations=True,
            export_animation_mode='ACTIONS',
            export_force_sampling=True,
            export_frame_step=1,
            export_optimize_animation_size=True,
            export_skins=False,
            export_morph=False,
            export_extras=False,
        )
        gltf = read_glb_json(tmp)
        have = {
            'node': {n.get('name') for n in gltf.get('nodes', [])},
            'material': {m.get('name') for m in gltf.get('materials', [])},
            'animation': {a.get('name') for a in gltf.get('animations', [])},
        }
        missing = [f'{kind} {name}' for kind, names in want.items() for name in names if name not in have[kind]]
        if missing:
            print('BROMMIE EXPORT REFUSED: the .glb is missing ' + ', '.join(missing), file=sys.stderr)
            print('Nothing was written. Rename the part in Blender, or change the list in brommie-source/README.md and the code together.', file=sys.stderr)
            raise SystemExit(1)
        os.makedirs(OUT_DIR, exist_ok=True)
        shutil.copyfile(tmp, OUT)
        report = {
            'file': OUT,
            'bytes': os.path.getsize(OUT),
            'triangles': triangles(gltf),
            'meshes': len(gltf.get('meshes', [])),
            'primitives': sum(len(m['primitives']) for m in gltf.get('meshes', [])),
            'materials': len(gltf.get('materials', [])),
            'animations': sorted(have['animation']),
        }
        print('BROMMIE EXPORT OK ' + json.dumps(report))
        return report
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


report = main()

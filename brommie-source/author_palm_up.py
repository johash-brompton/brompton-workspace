"""Turn Brommie's prop hand palm-up in the clips where it holds the hologram (DASH-9, 2026-12-17).

The prop hand is `hand_r` (screen right, the robot's own left hand). Before this script its palm faced the
body, like a handshake, so the hologram cube floated beside a sideways hand. This script keys `hand_r`'s
roll about the forearm (local Z) in every clip: a quarter turn in the clips where the hand holds the role
prop (the state poses `isHolstered` in model.ts leaves in the hand), and zero in the others, so the
dashboard's cross-fade turns the palm up and back.

Run inside Blender on the master (Scripting tab, or `blender -b <master.blend> --python <this file>`), then
save, re-run author_step4_light.py for the light copy, and export both. It is safe to run again: it
replaces its own `hand_r` channel each time.
"""
import math

import bpy

HAND = 'hand_r'
PALM_UP = math.radians(90)
# State clips whose pose keeps the role prop on the palm (model.ts: isHolstered is false for these).
HOLDING = {'idle', 'refining', 'scanning', 'reviewing', 'stowing', 'blocked'}


def main():
    ob = bpy.data.objects[HAND]
    ob.rotation_mode = 'XYZ'
    ad = ob.animation_data or ob.animation_data_create()
    done = {}
    for act in bpy.data.actions:
        if not act.layers or not act.layers[0].strips:
            continue
        slot = next((s for s in act.slots if s.identifier == 'OB' + HAND), None)
        if slot is None:
            slot = act.slots.new(id_type='OBJECT', name=HAND)
        cb = act.layers[0].strips[0].channelbag(slot, ensure=True)
        for fc in [f for f in cb.fcurves if f.data_path == 'rotation_euler']:
            cb.fcurves.remove(fc)
        start, end = act.frame_range
        roll = PALM_UP if act.name in HOLDING else 0.0
        for i in range(3):
            fc = cb.fcurves.new('rotation_euler', index=i)
            fc.keyframe_points.add(2)
            for kp, f in zip(fc.keyframe_points, (start, end)):
                kp.co = (f, roll if i == 2 else 0.0)
                kp.interpolation = 'LINEAR'
            fc.update()
        for tr in [t for t in ad.nla_tracks if t.name == act.name]:
            ad.nla_tracks.remove(tr)
        tr = ad.nla_tracks.new()
        tr.name = act.name
        st = tr.strips.new(act.name, int(start), act)
        st.action_slot = slot
        tr.mute = True
        done[act.name] = round(math.degrees(roll))
    ob.rotation_euler = (0, 0, 0)
    return done


result = {'palm_roll_deg': main()}

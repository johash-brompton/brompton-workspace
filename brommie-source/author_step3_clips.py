"""Author the step 3 clips (DASH-9) in the open Blender master: 12 loops plus the wave, cheer and dizzy one-shots.

Run inside Blender with {'__file__': <this path>} in the globals. It copies the existing 'thinking' action (so the
seven slots and their channels are right), rewrites every channel from the STATE_POSES / ACTION_POSES tables in
dashboard-v2/src/brommie/model.ts, and adds one muted NLA track per object and clip, like the step 2 clips.
Fidgets (breathing, tap, swing, pan, nod, bob, wheel) are baked at whole cycles per loop so each loop is seamless.
Joint mapping from the code-built robot (three.js, Y up) to the Blender rig (Z up, -Y front, rotation mode YZX):
  left shoulder  (x=-(fwd+breathe), y=+(out+cheer))      left elbow  (x=-(elbow+tapL), y=+roll)
  right shoulder (x=-(fwd-breathe+sweep*.6), y=-(out+sweep+cheer))   right elbow (x=-(elbow+tapR), y=-(roll+flap))
  head (x=pitch, y=-tilt, z=yaw)   float z = bob   wheel z = spin
Existing clips are never touched. Re-running replaces only the clips named here.
"""
import math
import bpy

FPS = 60
TAU = math.pi * 2


def arm(fwd, out, elbow, roll=0.0):
    return dict(fwd=fwd, out=out, elbow=elbow, roll=roll)


def make(**kw):
    p = dict(left=arm(0.1, 0.16, 0.25), right=arm(0.62, 0.2, 1.0), pitch=0.0, yaw=0.0, tilt=0.0, tap=0.0, pan=0.0, swing=0.0, nod=0.0)
    p.update(kw)
    return p


CHEER = arm(0.3, 2.3, 0.3)
POSES = {
    'refining': make(left=arm(0.9, 0.3, 1.0), right=arm(0.7, 0.22, 1.0), pitch=0.08, tilt=-0.05, nod=0.04, swing=0.06),
    'scanning': make(left=arm(0.25, 0.2, 0.5), right=arm(1.0, 0.3, 0.45), pan=0.12, swing=0.16),
    'coding': make(left=arm(0.35, 0.1, 1.15), right=arm(0.35, 0.1, 1.15), pitch=0.14, tap=1, nod=0.02),
    'reviewing': make(left=arm(0.9, 0.3, 1.0), right=arm(0.95, 0.24, 0.8), pitch=0.06, nod=0.06, swing=0.08),
    'stowing': make(left=arm(0.7, 0.08, 1.1), right=arm(0.7, 0.08, 1.1), pitch=0.14, nod=0.05),
    'blocked': make(left=arm(0.15, 0.25, 0.6), right=arm(0.8, 0.4, 1.9), pitch=0.06, tilt=0.2, pan=0.06),
    'celebrating': make(left=CHEER, right=CHEER, pitch=-0.14, tap=0.5),
    'testing': make(left=arm(0.95, 0.34, 1.05), right=arm(0.8, 0.26, 1.2), pitch=0.06, tap=0.4, nod=0.05),
    'terminal': make(left=arm(0.25, 0.18, 0.5), right=arm(0.95, 0.3, 1.0), pitch=0.06, yaw=0.12, tap=0.7),
    'consulting': make(left=arm(0.9, 0.22, 1.0), right=arm(0.9, 0.22, 1.0), pitch=0.04),
    'delegating': make(left=arm(0.2, 0.2, 0.5), right=arm(1.0, 0.2, 0.9), yaw=0.14, pitch=-0.1, swing=0.06),
    'replying': make(left=arm(0.25, 0.2, 0.55), right=arm(0.75, 0.4, 1.0), pitch=-0.04, swing=0.18),
}
BUSY = {k: True for k in POSES}
LOOPS = {name: 4.0 for name in POSES}
LOOPS['consulting'] = 3.2  # ritual clip: beats at 0.5 (arrive), 2.3 (inspect ends), 2.85 (file ends)
ONESHOTS = {'wave': 1.9, 'cheer': 0.7, 'dizzy': 2.6}


def kcycles(freq, dur):
    """Whole cycles per clip nearest to a code frequency (rad/s), at least one."""
    return max(1, round(freq * dur / TAU))


def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def values(name, t, dur):
    """Every channel's value at time t (s) for one clip."""
    w = lambda f: TAU * kcycles(f, dur) / dur
    loop = name in POSES
    pose = POSES.get(name) or make()
    L, R = dict(pose['left']), dict(pose['right'])
    tap, swing = pose['tap'], pose['swing']
    pitch, yaw, tilt = pose['pitch'], pose['yaw'], pose['tilt']
    flap_env = 0.0
    cheer = 0.0
    bob_amp = 0.03 if loop else 0.02
    bob_off = -0.03 if name == 'blocked' else 0.0
    spin_k = 1 if name in ('blocked', 'stowing') else 2 if loop else 1
    if name == 'celebrating':
        cheer = math.sin(w(9) * t) * 0.12
    if name == 'cheer':
        L, R = dict(CHEER), dict(CHEER)
        cheer = math.sin(TAU * t / dur) * 0.12  # one whole cycle per 0.7 s loop (code's sin(9 t) is 0.698 s)
        pitch, tap, swing = -0.08, 0.0, 0.0
        bob_amp = 0.0
    if name == 'wave':
        base = make()['right']
        a = smooth(min(t / 0.25, (dur - t) / 0.3))
        R = {k: base[k] + (arm(0.2, 1.3, 0.15, 1.55)[k] - base[k]) * a for k in base}
        flap_env = min(1.0, t / 0.25, (dur - t) / 0.3)
        pitch, tilt = -0.08 * a, -0.12 * a
        bob_amp = 0.02
    if name == 'dizzy':
        env = smooth(min(t / 0.25, (dur - t) / 0.5))
        tilt = math.sin(5 * t) * 0.16 * env
        yaw = math.cos(5 * t) * 0.12 * env
        bob_amp = 0.02
    breathe = math.sin(w(1.6) * t) * 0.025
    tapL = tap * 0.13 * math.sin(w(14) * t)
    tapR = tap * 0.13 * math.sin(w(14) * t + 1.9)
    sweep = swing * math.sin(w(2.2) * t)
    hp = pitch + pose['nod'] * math.sin(w(2.6) * t)
    hy = yaw + pose['pan'] * math.sin(w(1.3) * t)
    hz = tilt
    return {
        ('OBfloat', 'location', 2): math.sin(w(1.6) * t) * bob_amp + bob_off,
        ('OBwheel', 'rotation_euler', 2): TAU * spin_k * t / dur if loop else TAU * t / 4.0,
        ('OBshoulder_l', 'rotation_euler', 0): -(L['fwd'] + breathe),
        ('OBshoulder_l', 'rotation_euler', 1): L['out'] + cheer,
        ('OBelbow_l', 'rotation_euler', 0): -(L['elbow'] + tapL),
        ('OBelbow_l', 'rotation_euler', 1): L['roll'],
        ('OBshoulder_r', 'rotation_euler', 0): -(R['fwd'] - breathe + sweep * 0.6),
        ('OBshoulder_r', 'rotation_euler', 1): -(R['out'] + sweep + cheer),
        ('OBelbow_r', 'rotation_euler', 0): -(R['elbow'] + tapR),
        ('OBelbow_r', 'rotation_euler', 1): -(R['roll'] + math.sin(11 * t) * 0.45 * flap_env),
        ('OBhead', 'rotation_euler', 0): hp,
        ('OBhead', 'rotation_euler', 1): -hz,
        ('OBhead', 'rotation_euler', 2): hy,
    }


def consulting_head():
    """Ritual head targets (RobotMesh gaze), low-passed like approach(.., 10). Returns {frame: (pitch, yaw)} for one cycle."""
    base = POSES['consulting']['pitch']

    def target(s):
        s %= 3.2
        if s < 0.5:
            return -0.2, -0.3
        if s < 2.3:
            return 0.1, 0.0
        if s < 2.85:
            return 0.3, 0.0
        return base, 0.0

    n = round(3.2 * FPS)
    k = 1 - math.exp(-10 / FPS)
    hp, hy = target(0)
    out = {}
    for i in range(2 * n + 1):  # two cycles so the second one is periodic
        tp, ty = target(i / FPS)
        hp += (tp - hp) * k
        hy += (ty - hy) * k
        if i >= n:
            out[i - n] = (hp, hy)
    return out


def rebuild(name, dur, template):
    old = bpy.data.actions.get(name)
    if old:
        for ob in bpy.data.objects:
            ad = ob.animation_data
            if ad:
                for tr in [t for t in ad.nla_tracks if t.name == name]:
                    ad.nla_tracks.remove(tr)
        bpy.data.actions.remove(old)
    act = template.copy()
    act.name = name
    act.use_fake_user = True
    frames = round(dur * FPS)
    cons = None
    if name == 'consulting':
        cons = consulting_head()
    for slot in act.slots:
        cb = act.layers[0].strips[0].channelbag(slot)
        for fc in cb.fcurves:
            key = (slot.identifier, fc.data_path, fc.array_index)
            fc.keyframe_points.clear()
            fc.keyframe_points.add(frames + 1)
            for f in range(frames + 1):
                t = f / FPS
                v = values(name, t, dur)[key]
                if cons and key[0] == 'OBhead':
                    if key[2] == 0:
                        v = cons[f][0]
                    elif key[2] == 2:
                        v = cons[f][1]
                kp = fc.keyframe_points[f]
                kp.co = (f, v)
                kp.interpolation = 'LINEAR'
            fc.update()
    for slot in act.slots:
        ob = bpy.data.objects[slot.identifier[2:]]
        ad = ob.animation_data
        tr = ad.nla_tracks.new()
        tr.name = name
        st = tr.strips.new(name, 0, act)
        st.action_slot = slot
        tr.mute = True
    return act


def main():
    template = bpy.data.actions['thinking']
    bpy.context.scene.render.fps = FPS
    done = {}
    for name, dur in list(LOOPS.items()) + list(ONESHOTS.items()):
        done[name] = rebuild(name, dur, template).frame_range[:]
    return done


result = main()

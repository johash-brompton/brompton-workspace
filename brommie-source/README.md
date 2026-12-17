# Brommie source (DASH-9)

Brommie, the robot in Dashboard V2, is modelled and animated in Blender. The dashboard only plays the exported `.glb` files in `dashboard-v2/public/brommie/`; it never runs Blender. The decision is [ADR-005](../.wiki/decisions/ADR-005-brommie-authored-in-blender.md) and the build plan is [DASH-9](../.scratch/work/DASH-9/plan.md).

## Where the master is

- **Master**: `C:\Users\johash.perera\Brommie-Blender\brommie-master.blend`. It sits outside the workspace and outside OneDrive.
- **There is no backup.** The dated copies in that folder (`brommie-YYYY-MM-DD-<step>.blend`) are versions, nothing more. If the master is lost, the committed `.glb` files still run the dashboard, but the source has to be rebuilt.
- **Blender version**: 5.3.1. The idle clip uses slotted actions, which means one action animates several parts, so use Blender 4.4 or later.

## How to export

1. Open the master in Blender.
2. Run [`export_glb.py`](export_glb.py), either from the Scripting tab or with:

   ```powershell
   & "$env:LOCALAPPDATA\Programs\Blender\blender-5.3.1-windows-x64\blender.exe" -b "C:\Users\johash.perera\Brommie-Blender\brommie-master.blend" --python "brommie-source\export_glb.py"
   ```

3. The script exports to a temporary file first and checks it against the name list below. If any name is missing it fails and writes nothing. If every name is there, it replaces `dashboard-v2/public/brommie/brommie-full.glb` and prints the triangle, mesh, material and size counts.

## Coordinates and units

The units are metres. Since the 2026-12-17 redesign the robot stands about 2.65 m tall to the antenna tip (head pivot at 1.49 m), so Dashboard V2 frames the Blender body with its own camera in `Stage.tsx`, and `GlbRobotMesh.tsx` keeps its own `CHEST_SLOT` and `VISOR_AT`. The floor is at the origin. In Blender the robot faces −Y with Z up. glTF export turns this into Y up with the front at +Z, which is the three.js view the dashboard camera expects.

## Name contract

Code finds these nodes and materials by name, so renaming one in Blender breaks the robot. The export script reads the list from the fenced block below. Edit the list and the code together.

```brommie-names
# nodes: pivots code writes to or reads world positions from
node brommie        root; code spins and banks the whole robot from its own groups above this
node float          the idle bob
node hover          hover base (wheel, glow ring, thruster); shrinks when folded
node wheel          the flat Brompton wheel; turns
node body           torso, chest, arms
node chest_core     chest light centre; packets file into it
node shoulder_l     left arm pivot (screen left, the hologram hand)
node elbow_l
node hand_l         hologram anchor
node shoulder_r     right arm pivot (screen right, the prop hand)
node elbow_r
node hand_r         drone, radar and terminal anchor
node prop_socket    where the role prop floats, above the right palm
node head           head pivot at the neck; code adds the mouse follow after the animation
node antenna        antenna pivot; code adds the spring after the animation
node visor          dark glass behind the face
node face_screen    plane with 0..1 UVs; code paints the face canvas on it
# materials: the only ones code recolours
material shell        shell colour by theme
material chest_light  role colour, or the status colour (amber, red, green)
material face         replaced by the code-painted face canvas
# animations
animation idle
animation thinking
animation waiting
animation reading
animation searching
animation fold
animation shake
animation refining
animation scanning
animation coding
animation reviewing
animation stowing
animation blocked
animation celebrating
animation testing
animation terminal
animation consulting
animation delegating
animation replying
animation wave
animation cheer
animation dizzy
```

Every other finish (trim, rubber, gap, glass, plate) is fixed in Blender.

Step 3 clips are authored by [`author_step3_clips.py`](author_step3_clips.py) from the pose tables in `model.ts`. `coding` also plays for the `editing` action. `consulting` is a 3.2 s ritual clip (beats at 0.5, 2.3 and 2.85 s); `wave`, `cheer` and `dizzy` are one-shots that code starts and times.

## Redesign (2026-12-17)

The master was remodelled after a reference image chosen by the developer: a round helmet head with a wrap-around glossy visor, black ear pods, a visible black neck, a white armour chest over a black ribbed waist, black glossy joints, fingered hands, and legs with sneaker boots standing on the Brompton wheel. Node, material and clip names are unchanged, so the code contract holds. The legs are static and ride on `body`. The previous master is kept as `brommie-2026-12-17-before-redesign.blend`.

## Light version (step 4, helpers)

[`author_step4_light.py`](author_step4_light.py) reduces a copy of the master (tread and second seam dropped, each part collapse-decimated, static meshes joined per pivot and material) and saves `C:\Users\johash.perera\Brommie-Blender\brommie-<today>-light.blend` (the current one is `brommie-2026-12-17-light.blend`). The master and earlier dated copies are not touched. Every name in the list above is kept, so the same name check applies. To export the light file, open that copy and add `-- light`:

```powershell
& "$env:LOCALAPPDATA\Programs\Blender\blender-5.3.1-windows-x64\blender.exe" -b "C:\Users\johash.perera\Brommie-Blender\brommie-2026-12-17-light.blend" --python "brommie-source\export_glb.py" -- light
```

If the master's design changes, re-run the author script on it to make a fresh light copy.

## Measured

The full and light numbers are also recorded in [`.scratch/work/DASH-9/plan.md`](../.scratch/work/DASH-9/plan.md).

| File | Triangles | Draw calls | Bytes | Clips |
| :--- | ---: | ---: | ---: | ---: |
| `brommie-full.glb` (selected, lead) | 44,290 | 41 | 1,151,508 | 22 |
| `brommie-light.glb` (helpers) | 13,086 | 40 | 600,712 | 22 |

Numbers are from the 2026-12-17 redesign export. Draw calls are the mesh primitive count the export script reports. The step 4 body measured 35,160 and 8,124 triangles.

## Palm-up hold and the Brompton hologram (2026-12-17)

The prop hand (`hand_r`, the robot's own left hand) now turns its palm up while it holds the role prop. [`author_palm_up.py`](author_palm_up.py) keys `hand_r`'s roll about the forearm in every clip: a quarter turn in `idle`, `refining`, `scanning`, `reviewing`, `stowing` and `blocked` (the clips where `isHolstered` leaves the prop in the hand), zero in the rest, so the cross-fade turns the palm. Run it on the master, then re-make the light copy and export both. The dated copy is `brommie-2026-12-17-palm-up.blend`.

The default role prop, a glass cube with a Brompton turning inside, is modelled in Blender by [`author_holo_bike.py`](author_holo_bike.py) from a side photo of a Brompton: curved main tube and arch tube, tall seat post and stem with hinges, flat bar, fork, folding rear frame, rack with rollers, mudguards, chainring, cranks and disc rotor. It builds from nothing and writes `C:\Users\johash.perera\Brommie-Blender\brommie-holo-bike.blend` and `dashboard-v2/public/brommie/holo-bike.glb` (6,160 triangles, 6 draw calls, 197,252 bytes):

```powershell
& "$env:LOCALAPPDATA\Programs\Blender\blender-5.3.1-windows-x64\blender.exe" -b --factory-startup --python "brommie-source\author_holo_bike.py"
```

Code finds the nodes `holo_root`, `holo_bike` (spun about Y) and `holo_scan` (swept up and down), and the materials `holo_glow`, `holo_glass` and `holo_line`, which `GlbRobotMesh.tsx` swaps for the role-accent materials. The script refuses to write the `.glb` when one of those names is missing. The other role props are still built in code.

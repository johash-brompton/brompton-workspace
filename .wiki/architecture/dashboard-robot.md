---
category: architecture
repos:
  - workspace
verifiedCommit: []
verifiedOn: 2026-10-29
status: current
tickets: []
aliases:
  - Brommie
---
# Dashboard robot rendering contract

Brommie is the local engineering dashboard's 3D companion. The page loads Three.js r186 (`three@0.186.1`) through `/vendor/three/build/three.module.js` and `/vendor/three/addons/`. `dashboard/three-vendor.mjs` resolves those URLs only inside `node_modules/three/build` and `node_modules/three/examples/jsm`.

`createAgentRobotMesh()` in `dashboard/public/robot-companion.js` builds the character. `createRobotStage()` owns one transparent WebGL canvas per robot. `dashboard/public/robot-render-policy.js` picks the tier:

| Tier | When | Pixel ratio cap | Frame target | Studio environment | Highlights |
| :--- | :--- | :--- | :--- | :--- | :--- |
| selected | The robot whose menu is active | 2 | 60 fps | Yes | Emissive eyes, lamp, and hologram, plus a soft sprite |
| lead | Any other full-size robot | 2 | 30 fps | Yes | Same highlights as selected |
| helper | A robot with a parent session | 1 | 24 fps | No | Simple materials and a soft sprite |
| static | Hidden, background tab, reduced motion, or `?robotFrozen=1` | 1 | Draw when the pose changes | Follows the resting tier | Pose is held still |

The shell is a powder coat (`MeshPhysicalMaterial`, low metalness, light clearcoat). Trim is brushed metal. Joints are machined brass. The visor is smoked glass without transmission. Role colour is limited to the eyes, the chest status lamp, the role prop, the active hologram, and a 35% tint on the back rim light (`tintRim()` in `createWebglStage`). The shell stays neutral. A soft radial sprite tints the highlights, and each eye's two catch-lights are one merged mesh (`mergeFlatGeometries()`). The stage draws the scene directly. The old bloom pass spread those bright pixels into a rectangle on the transparent canvas. The robot hovers over two flat bicycle wheels (`bikeWheel()`: rubber tyre, rim, brass hub, alternately laced spokes, 16 at full detail and 8 at simple) that spin opposite ways in `ringInnerGroup` and `ringOuterGroup`. A soft radial plane sits under them. There is no dynamic shadow map.

The light theme uses a darker shell (`PALETTE.light.shell` `#bcc6d3`) and lower exposure (0.96) than before 29 Oct, so the silhouette holds on the white dashboard. Thin `gapMat` seams sit on the torso sides, back, and under the chest plate. Helpers, which skip the studio environment, get a soft streak across the top of the visor; full robots rely on the environment reflection instead.

## Brompton frame details

The neck is a hinge after the Brompton frame hinge: two clamp plates, a brass pin, and a lever across the front. Each shoulder is a brass drum whose end shows through clamp collars on the plate faces, with a small lever. A curved main tube (`TubeGeometry` on a `CatmullRomCurve3`) runs from the hover base behind the waist and torso to the neck hinge; it shows from the side and while spinning. The waist, upper arms, and neck are flared lathe lugs (`createLugGeometry()`), which replaced plain cylinders at no draw-call cost.

## Reading the robot at a glance

- **Role prop**: state poses hold it in hand. Action poses holster it at 0.45 scale (0.6 on helpers) on the left shoulder, or behind the right shoulder for `reading` and `testing`, where the left hand holds the hologram (`HOLSTER_SPOTS`). The bike inside the blueprint cube is hidden while holstered, which saves about 12 draw calls.
- **Holograms**: doc is a page with a folded corner and the file label; code is a `</>` mark over indented lines that type in from the left; tests is a checklist whose running row shows a red cross; terminal is a dark screen with a `> _` prompt.
- **Status lamp** (`lampForStatus()`): waiting breathes amber, error blinks red twice, and done holds green while the robot celebrates. Those three also colour the core ring, which is otherwise brass. Blocked without waiting is amber with no pulse. Everything else uses the role accent. `robot-pod.js` passes `runStatus` (or `reconnecting`) to `stage.setAgent({ status })`.

## Fold transitions

`foldPose()` blends any pose toward `FOLDED_ARMS`; past `FOLD_STOW_AT` (0.35) the prop, holograms, key deck, and gaze are put away. The mesh also lowers the torso and shoulders by 0.1, lowers the head by 0.26 and tilts it forward, shrinks the hover wheels, damps the bob and thruster, and narrows the eyes. The fold runs on a spring (omega 7) that overshoots slightly when opening; quiet rendering snaps it.

- **Arrival**: a pod created after the first render starts folded and opens (`pod.arriving`). Robots on screen at page load stand still.
- **Parked**: `restingFold()` returns 0.85 for a `done` or `stopped` run once it is `idle`, so a finished robot folds after its celebration. An `error` robot stays standing so the red lamp shows.
- **Departure**: `removePod()` drops the pod from `model.pods` at once, folds the robot, and adds `.is-leaving` (the pod drops and fades after a 0.35 s delay); the stage is disposed 650 ms later. Reduced motion or a hidden squad removes it immediately.
- **Idle glance**: every 7 to 14 s, an idle standing robot turns its head toward its nearest neighbour (`pointNeighbours()` in `robot-pod.js`), unless the pointer is near.

The fold spring steps at most 0.05 s per frame, as the arm joints do, so a throttled tab plays it slower. At 2 fps the unfold took about 10 s; at 60 fps it is about 0.8 s.

The flat 2D fallback draws the same status lamp colour on the chest and a folded silhouette (head sunk, slit eyes, tucked arms).

## Data ritual (reading, searching, consulting)

While the agent reads a file, searches, or calls a remote tool, Brommie runs a looping ritual (`ritualPhase()`, 3.2 s per packet). In the arrive phase (0.5 s), a small packet card flies in from the speech-bubble side. During inspect (1.8 s), the card unfolds into the action hologram while the visor beam runs. During file (0.55 s), the hologram folds back and the card drops into the chest slot. The chest lamp pulses at the start of rest (0.35 s). The head follows the packet the whole time, so looking up at the start is motivated by the incoming packet. The search radar stays in hand, and its packet sits at the cone tip. `nextRitualStart()` keeps the cycle running when `setAgent` repeats the same action and label. A new action starts a packet straight away. A new label on the same action lets the current packet finish filing first. Thinking looks down at the chest slot instead of up and to the right. The scanning state's head pan is ±0.1 rad.

A pointer within about 1.5 canvas widths (`pointerNearness()`) pulls the inspected packet up to 0.12 units toward itself (`packetPointerOffset()`). It also draws up to 28% of the gaze during inspect and thinking. Clicking Brommie while a ritual runs calls `stage.acknowledge()`, which pulses the chest lamp instead of waving, and the menu still toggles. Outside a ritual, the same click waves as before. The menu Wave button and roster clicks always wave. The packet adds about 6 draw calls (76 in total).

Reduced motion stops bobbing, spinning, blinking, scan sweeps, and pointer following. The ritual holds the inspect pose with the hologram settled and no travel or pulse. The stage calls `renderer.setAnimationLoop(null)` and draws again after a state, theme, size, or direct gesture change. The flat canvas uses the same shell, visor, and brass colours when the local module or WebGL cannot start.

Frame checks in the dashboard browser on 26 Oct 2026, at `http://127.0.0.1:4391`:

While the selected robot still ran a bloom pass, `?robotBench=8` recorded about 1.1 to 2.1 ms p95 for one selected robot. Adding the eight per-robot p95 values came to about 4.7 ms. The bloom pass replaced the draw counters, so the direct scene underneath was about 72 to 85 draw calls and about 44,000 triangles.

After the pass was removed, with the tab visible and `?robotBench=2`:

- Selected robot at 1 device pixel per CSS pixel: about 1.2 ms p95, about 70 draw calls, about 45,000 triangles, 15 programs, canvas backing 204×216.
- Selected robot at 2 device pixels: about 1.7 ms p95, canvas backing 408×432.
- Full-size robot that is not selected, at 2 device pixels: about 3 ms p95, canvas backing 408×432, 15 programs.
- Helper canvas stays 136×144, about 10 programs, and about 0.8 to 2.1 ms p95.

A hidden tab uses the static tier, so a later eight-robot load in a hidden tab only captured the first frames. One visible full-size robot at 2 device pixels stays around 2 to 3 ms, inside the 16.7 ms gate. Helpers still skip the studio environment.

Draw-call budget after the 29 Oct visual upgrade (branch `robot-visual-upgrade`, commits `5664d11`, `4363eea`, `a92e665`, and the materials change after them), measured with `?robotBench=2&robotStats=1&robotPreview=1` at 1.5 device pixels on an Intel GPU (ANGLE D3D11):

- Every state and action draws at most 89 calls (`blocked`, with both brow shutters showing). Idle with the blueprint cube in hand is 87. The budget is 90.
- Full robots use 15 shader programs and helpers 11; triangles stay under 47,000.
- Frame time was not measured. Chrome throttled the automated tab to about 2 fps while its window was behind other windows, so `frameMsP95` samples from that session are not meaningful. Re-run the frame check on a foreground window.

## Dashboard V2 Brommie (`dashboard-v2/src/brommie/`, 30 Nov 2026)

Everything above describes the V1 robot in `dashboard/public/`, which is unchanged. Dashboard V2 has its own Brommie, written with React Three Fiber. It keeps the V1 behaviour contract (tiers, status lamp, fold, data ritual, holstered prop) and has a different look, made for the V2 glass dashboard. Verified in the working tree on 30 Nov 2026; the files were not committed at that time.

| File | What it holds |
| :--- | :--- |
| `model.ts` | Pure logic: tiers, lamp, ritual, poses, `EXPRESSIONS` and `expressionFor()`, and the dock (`dockLayout()`, `dockOrder()`). |
| `face.ts` | `drawFace()` paints the visor on a 256×160 canvas. `faceKey()` says when to repaint. |
| `holograms.ts` | `drawScreen()` (doc, code, tests, terminal) and `drawDeck()` (the key deck). |
| `RobotMesh.tsx` | The character and its frame loop. Reads the shared `Control` object every frame. |
| `Stage.tsx` | One transparent canvas per robot, the frame driver, and a flat fallback behind an error boundary. |
| `Pod.tsx` | One robot on the page: gestures, the speech bubble, the hit area. |
| `Hud.tsx` | The speech bubble and the control card. |
| `index.tsx` | The squad: who is shown, where each stands, selection, tethers. |
| `preview.ts` | `?robotPreview=`, `?robotBench=`, `?robotFrozen=1`. |

**Look.** The shell is glossy ceramic: pearl on the dark theme (`PALETTE.dark.shell` `#e6e9ef`), a cooler satin on the light theme (`#cdd3dd`). The torso is one lathe shell, the head a rounded box, the arms capsules with ball joints and mitten hands. There is no brass. The role colour sits on the eyes, the ear rings, the wrist cuffs, the hover light ring, the prop and the holograms. The status colour sits on the chest core, the antenna bead and the pool of light under the robot. The hover base is one flat Brompton wheel; V1 has two.

**The visor is a display.** The eyes, mouth and glyphs are painted on a canvas texture, so an expression is a table row in `EXPRESSIONS` (eye shape, openness, tilt, mouth, glyph, saccade, scan beam). Gestures win over the run, and the run status wins over the activity (`expressionFor()`). The visor glass is `MeshPhongMaterial` on purpose. A physical material mirrors the bright ceiling of the studio environment and turns grey when the head tilts up, even at a low `envMapIntensity`. Its sheen is painted on the face canvas instead.

**Gestures.** The DOM writes a `Control` object and the frame loop reads it, so a pointer move never re-renders React. Click opens the card and waves (or pulses the lamp during a ritual). Double-click plays a trick, alternating a backflip and a twirl. Drag moves the robot; it banks into the move and glides to a stop, and the spot is saved in `localStorage` key `dash.brommie.spots` as distances from the right and bottom edges. Shift-drag or right-drag spins it, and about one and a half turns makes it dizzy. Rubbing the pointer over it (four direction changes in 1.1 s) pets it. Arrow keys nudge it. An idle robot dozes off after 75 s (`DOZE_AFTER`) and wakes when the pointer comes near.

**Rules that are easy to break.**

- The detail level follows the helper flag, not the tier. A hidden tab switches the tier to `static`, and rebuilding the geometry on every tab switch would be wasted work.
- `useDisposable()` disposes a three.js resource when it is replaced or the robot unmounts. React StrictMode disposes once in development and three.js uploads the resource again, which is harmless.
- The hit area is a button over the robot, smaller than the canvas, and the canvas has `pointer-events: none`. The page under the canvas corners stays clickable.
- The control card calls only routes the server already has: `/api/fallback/clear`, `/api/runs/:id/park`, `/api/runs/:id/stop`, `/api/runs/:id/message` and `DELETE /api/runs/:id`. Stop and remove need a second click. A run that edits code cannot be answered from V2, because `/api/runs/authorise` needs the ship secret that only the page on port 4321 carries.
- A WebGL failure in one robot shows the flat robot for that pod and leaves the dashboard running (`StageBoundary`).

Checked in the Cursor browser on 30 Nov 2026 at `http://127.0.0.1:5173`: every action, state and mood through `?robotPreview=`, both themes, the frozen still frame, the card on a live Cursor session, and Agent Bot off and on (no canvas left behind). The gestures (click, double-click, drag with a saved spot, shift-drag spin, petting, arrow keys, Esc) were driven with simulated pointer and key events, not a real mouse. Four animated robots held 16.7 ms per frame (p95 16.8 ms) on a foreground tab. `npm run build` in `dashboard-v2/` passes. The stop, remove, answer and reply calls were not exercised against a live bot run.

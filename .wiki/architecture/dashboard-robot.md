# Dashboard robot rendering contract

Brommie is the local engineering dashboard's 3D companion. The page loads Three.js r186 (`three@0.186.1`) through `/vendor/three/build/three.module.js` and `/vendor/three/addons/`. `dashboard/three-vendor.mjs` resolves those URLs only inside `node_modules/three/build` and `node_modules/three/examples/jsm`.

`createAgentRobotMesh()` in `dashboard/public/robot-companion.js` builds the character. `createRobotStage()` owns one transparent WebGL canvas per robot. `dashboard/public/robot-render-policy.js` picks the tier:

| Tier | When | Pixel ratio cap | Frame target | Studio environment | Highlights |
| :--- | :--- | :--- | :--- | :--- | :--- |
| selected | The robot whose menu is active | 2 | 60 fps | Yes | Emissive eyes, lamp, and hologram, plus a soft sprite |
| lead | Any other full-size robot | 2 | 30 fps | Yes | Same highlights as selected |
| helper | A robot with a parent session | 1 | 24 fps | No | Simple materials and a soft sprite |
| static | Hidden, background tab, reduced motion, or `?robotFrozen=1` | 1 | Draw when the pose changes | Follows the resting tier | Pose is held still |

The shell is a powder coat (`MeshPhysicalMaterial`, low metalness, light clearcoat). Trim is brushed metal. Joints are machined brass. The visor is smoked glass without transmission. Role colour is limited to the eyes, the chest status lamp, and the active hologram. A soft radial sprite tints those highlights, and the eye glints are small circles. The stage draws the scene directly. The old bloom pass spread those bright pixels into a rectangle on the transparent canvas. A soft radial plane sits under the hover ring. There is no dynamic shadow map.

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

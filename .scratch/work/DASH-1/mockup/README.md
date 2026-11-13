# DASH-1 mockup

This folder holds the mockup the developer approved on 2026-11-13. It is the visual reference for Phase 1. Phases 3 and 4 update it first, before any port, as `plan.md` says.

- `agent-office.html`: eight task rooms, room names on the floor, boards fed by real workspace data, and the real Brommie walking a scripted `/refine-story` → `/technical-analysis` → `/implement-ticket` → `/senior-review` → `/stow-knowledge` run.
- `build-office-data.mjs`: reads the workspace (ticket manifests, wiki frontmatter, `.cursor/rules`, `.scratch/work/_security/*.json`, `.wiki/LOG.md`, git) and writes `office-data.js` next to the page. It is read-only and writes nothing else.

## Run it

The page needs a few files beside it that are not tracked here: Three.js, two add-ons, and the dashboard's robot modules. Copy them into the git-ignored `.scratch/galaxy-mockups/` folder and serve it from there. From the workspace root:

```bash
mkdir -p .scratch/galaxy-mockups/vendor/three .scratch/galaxy-mockups/vendor/brommie
```

```bash
cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js node_modules/three/examples/jsm/environments/RoomEnvironment.js .scratch/galaxy-mockups/vendor/three/
```

```bash
cp -r node_modules/three/examples/jsm/postprocessing node_modules/three/examples/jsm/shaders node_modules/three/examples/jsm/lights node_modules/three/examples/jsm/math node_modules/three/examples/jsm/utils .scratch/galaxy-mockups/vendor/jsm/
```

```bash
cp dashboard/public/robot-companion.js dashboard/public/robot-render-policy.js .scratch/galaxy-mockups/vendor/brommie/
```

```bash
cp .scratch/work/DASH-1/mockup/agent-office.html .scratch/work/DASH-1/mockup/office-materials.js .scratch/work/DASH-1/mockup/office-post.js .scratch/work/DASH-1/mockup/build-office-data.mjs .scratch/galaxy-mockups/
```

(Create `.scratch/galaxy-mockups/vendor/jsm` first with `mkdir -p`. The page maps `three/addons/` to it, as the dashboard does.)

## Phase 3 look (2026-11-13, waiting for approval)

- `office-materials.js`: procedural PBR maps (concrete, brushed and anodised aluminium, oak, fabric weave, painted wall, rubber, leather), drawn once on canvas, shared by both themes, UVs projected in world metres.
- `office-post.js`: GTAO, selective bloom (emissive materials only), optional tilt-shift, vignette, tone mapping, SMAA; the Low / Medium / High tier table and the pure Auto step.
- In the page: a ceiling area light per room, a low sun through the back-left windows with window light on the floor, VSM soft shadows on High, contact shadows under furniture, light spill under screens, frosted bands on the glass. The Wiki Library is the fully dressed room (leather chairs, oak, brass).
- URL switches: `?look=before` (Phase 1 look), `?tier=low|medium|high`, `?theme=light`, `?focus=<room>&zoom=<n>`, `?tilt=1`, `?officeBench=1` (frame-time and draw-call overlay), `?bots=3` (extra parked Brommies for the frame budget check). The top bar has the same look, quality and tilt-shift controls.

```bash
node .scratch/galaxy-mockups/build-office-data.mjs
```

Then start the `galaxy-mockups` preview from `.claude/launch.json` and open `http://localhost:8765/agent-office.html`.

Copy edits back here when a phase changes the mockup, so the tracked reference stays current.

## Debug hook

`window.__office` in the browser console:
- `advance(seconds)` and `until(fn)` fast-forward the run.
- `focus('library')` and `overview()` move the camera.
- `bots` lists every Brommie's position.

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
cp dashboard/public/robot-companion.js dashboard/public/robot-render-policy.js .scratch/galaxy-mockups/vendor/brommie/
```

```bash
cp .scratch/work/DASH-1/mockup/agent-office.html .scratch/work/DASH-1/mockup/build-office-data.mjs .scratch/galaxy-mockups/
```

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

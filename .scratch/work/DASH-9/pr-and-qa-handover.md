<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (the branch and commit heading), followed by its three-backtick `text` fence
- `## 2.` (the pull request description heading), whose four-backtick `markdown` fence is the first in the file
- `## 3.` (the Jira QA handover heading), whose four-backtick `markdown` fence is the second in the file
- The dashboard finds these headings by their title text, so keep the three titles below byte-exact; this comment paraphrases them on purpose
-->
# `DASH-9`: Pull Request & QA Handover (`pr-and-qa-handover.md`)

> **Human-Controlled Git Rule**: Agents never run `git commit`, `git push`, or open a pull request. Use the copy-ready blocks below when you create your PR and hand the ticket over to QA.

This handover covers **step 4 of 4** (light version for helpers) from [`plan.md`](plan.md), on top of steps 1 to 3, which the developer passed. DASH-9 is a workspace ticket with no Jira issue, so the QA block is a note for whoever reviews the dashboard, not a Jira comment. It ships with `/ship-workspace`. The earlier steps' details are in `plan.md`'s session log. The step 3 shots are still in `shots/`.

---

## 1. Suggested Branch & Commit Message

```text
Branch: workflow/dash-9-brommie-blender-step4
Commit: feat(DASH-9): light Brommie for helpers, with the same clips and names (step 4)
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (DASH-9)
- **Jira Ticket**: none, local workspace ticket (`.scratch/work/DASH-9/`)
- **Parent Epic**: none
- **What Changed**:
  - `brommie-source/author_step4_light.py` builds the light Brommie from the master design: tread and second seam dropped, each part collapse-decimated, static meshes joined per pivot and material. Every README node, material and all 22 clips are kept. The master is untouched; the light file is saved as `brommie-2026-12-16-step4.blend`.
  - `export_glb.py` takes `-- light` and writes `brommie-light.glb` through the same name check, and writes nothing when a name is missing. The README records the numbers.
  - `GlbRobotMesh.tsx` loads the light file when `detail` is `'simple'`, turns physical materials into standard ones (no clearcoat) and skips the studio environment, as `RobotMesh` does for helpers.
  - `Stage.tsx` uses the Blender body for every robot, helpers included. The developer decided on 2026-12-16 to make it the default: `ROBOT_BODY` in `preview.ts` is `'glb'` unless the URL has `?robotBody=code`, which brings back the code-built `RobotMesh` for all robots. `RobotMesh.tsx` is unchanged and stays as the fallback. `?robotBody=glb` is a harmless no-op.
- **AC deviations**: None.
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: DASH-9 (step 4 of 4, light version for helpers)

**Where this build differs from the acceptance criteria (please test against this):**
None. The build follows every acceptance criterion as written. The Blender body is now the default for every robot (the developer's decision). The code-built body stays behind `?robotBody=code`; nothing was removed.

**What was built:**
- Every robot now uses the Blender body by default. Helpers (the small ones) use a light version: about a quarter of the triangles of the full body, standard materials and no studio reflections. Same clips, names and colours.
- Add `?robotBody=code` to the URL to get the old code-built robots back.

**Environment / Config / Bloomreach Dependencies:**
- No flag needed. `?robotBody=code` (before the `#`) restores the code-built body. Use `localhost`, not `127.0.0.1`.
- No new dependency.

**Local browser smoke (dev machine):**
- `PASS` for what is visible, `PARTIAL` for speed. The Browser pane was hidden (no animation frames), so a separate headless Chrome with software GL drove the developer's running Vite at `http://localhost:5173/?robotBench=8&robotBody=code#/` and `?robotBench=8&robotBody=glb#/`, dark and light (taken while the Blender body was still opt-in; `glb` is now the default). Shots: `shots/step4-<dark|light>-bench-<code-built|blender>.png`.
- Method: a script wrapped the WebGL draw calls and counted draws and triangles per canvas per frame (three's `renderer.info` is not reachable from outside the page). One helper canvas: code-built 54-57 draws and about 10.3k triangles; Blender light 37-40 draws and about 8.2k triangles. Full robots for reference: code-built about 20.4k triangles, Blender full about 35.8k.
- Not measured: real-speed frame time. Software GL ran at about 2 fps, so the timing says nothing about a GPU. Whether helpers run no slower than today is the developer's call on the live dashboard.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: Open `http://localhost:5173/?robotBench=8#/` (no flag). The odd-numbered (small) robots are helpers; compare them with `shots/step4-*-bench-blender.png`.
2. **Speed**: Open the same page with and without `robotBody=code` on a real GPU and watch the small robots for dropped frames.
3. **Regression Check (Untouched Flows)**: Open `http://localhost:5173/?robotBench=8&robotBody=code#/`. The code-built robot should look and move as before.
4. **Multi-Market / Cloudflare Note**: Not applicable. Only the developer's judgement decides whether step 4 is done (G7).
````

---

## Notes

- **Measured (step 4)**: light version 8,124 triangles, 32 draw calls, 494,652 bytes, 22 clips; full version re-exported at 992,700 bytes (35,160 triangles, 44 meshes). Together about 1.49 MB.
- **System invariants**: `npm run build` in `dashboard-v2` passes. No unit tests, per G7. With `?robotBody=code` every caller still gets `RobotMesh`, unchanged.
- **Blender detail**: the master is untouched. `author_step4_light.py` reduced a copy and saved it as `brommie-2026-12-16-step4.blend`; export the light file by opening that copy and running `export_glb.py -- light` (see the README).
- **Look**: the light body is visibly coarser only in the rings and balls; at helper size the dark and light shots read as the same robot.
- **Local browser gotcha**: the Browser pane stayed hidden, so the shots and counts came from headless Chrome. A first load of the dev server sometimes drew no canvases; a repeat run was fine.
- **Decision (2026-12-16)**: "Make it the default but keep the old one behind a flag". Done as above; build passes and both URLs were smoked (no flag: Blender bodies; `?robotBody=code`: code-built bodies). Removing `RobotMesh` waits until the developer has lived with the default. Known gaps stay open: the wave keeps the idle left arm, the drag and asleep poses are not authored, the neighbour glance is not ported, and the fold's slower bob is not baked.

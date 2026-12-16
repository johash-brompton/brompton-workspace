# DASH-9 plan: Brommie authored in Blender (Dashboard V2)

Source: `.scratch/work/_discussions/2026-12-15-brommie-in-blender/notes.md` (Q1-Q8) and `grill-log.md` (G1-G8, refinement 2026-12-15). Refined in `brief.md`; the decision is `.wiki/decisions/ADR-005-brommie-authored-in-blender.md` (accepted 2026-12-15). Nothing is built yet and no Blender file exists.

## Decisions (from the discussion)

- **Blender owns** shape, materials, rig, 17 looping clips (one per state and action in `model.ts:104-106`; coding and editing share one), 4 one-shots (wave, cheer, shake, dizzy), one `fold` clip that code scrubs from the fold spring (G2), and 3.2 s ritual clips for reading, searching and consulting timed by code's clock (G3). Fidgets are baked into the loops (G5). The dashboard plays the exported `.glb`; Blender is never called at runtime.
- **Code keeps**: picking and cross-fading animations (about 0.3 s), the head-and-eyes follow-the-mouse layer, drag lean, the antenna spring, whole-body spins (backflip, twirl, party spin, user spin), the live face, the floating displays (doc, code, tests, terminal), and runtime colour for three named materials (shell by theme, eyes, chest light by role and status).
- **Rig**: separate rigid parts on named pivots, no skinned mesh.
- **Two versions** from one design, same animations: full (selected and lead) and light (helpers). File size capped at about a couple of MB; exact numbers measured in step 1.
- **Blender project**: never in the workspace: `C:\Users\johash.perera\Brommie-Blender\`, dated copies as versions, no backup and not in OneDrive (G6).
- **Workspace gets**: `.glb` exports in `dashboard-v2/public/brommie/`, `brommie-source/README.md` (where the master is, Blender version, how to export, the node and material name list) and one export script that refuses a `.glb` missing a listed name (G4).
- **Proof**: the developer judges each step from dark and light screenshots; no automatic tests (G7).
- **Code today**: `dashboard-v2/src/brommie/` (`RobotMesh.tsx`, `model.ts`, `face.ts`, `holograms.ts`). It stays until step 3 is finished.

## Steps (each leaves the dashboard working)

1. **Full body.** Shell, joints, head, arms, Brompton bike parts, the three recolourable materials, one idle animation, loaded in dashboard-v2 in dark and light mode. Done when the developer says it looks better than today and the selected Brommie runs smoothly.
2. **Key animations.** Thinking, reading, waiting, the fold clip, the shake one-shot, plus the head-and-eyes mouse layer and the cross-fade.
3. **Remaining activities.** The other loops (states and actions), wave, cheer, dizzy, and the role tools. Remove the code-built Brommie only after this.
4. **Light version for helpers.** Done when several helpers on screen run no slower than today.

## Open items

- Default switch and removal of the code-built `RobotMesh`: waiting for the developer (asked at the end of step 4).

## Measured

- **Full version, step 1 (2026-12-15)**: 35,160 triangles, 44 meshes (44 draw calls), 7 materials, 690,956 bytes, one clip (`idle`). The node and material names are in `brommie-source/README.md`.
- **Light version, step 4 (2026-12-16)**: 8,124 triangles, 32 meshes (32 draw calls), 7 materials, 494,652 bytes, 22 clips. From `brommie-2026-12-16-step4.blend` via `author_step4_light.py` (tread and second seam dropped, collapse-decimated, static meshes joined per pivot and material). Re-exported full version: 992,700 bytes, same geometry. Total for the two: 1,487,352 bytes.
- **Helper bench, step 4 (2026-12-16)**, `?robotBench=8`, headless Chrome with software GL (so about 2 fps; frame time is not meaningful), WebGL draw calls counted per canvas per frame. One helper (136x144 canvas): code-built 54-57 draws and about 10.3k triangles; Blender light 37-40 draws and about 8.2k triangles. Full robots (204x216) for reference: code-built 54-55 draws, about 20.4k triangles; Blender full 49-50 draws, about 35.8k triangles. Real-speed frame time was not measured.
- **Full version, step 3 (2026-12-15)**: same geometry, 992,780 bytes, 22 clips.
- **Full version, step 2 (2026-12-15)**: same geometry, 794,704 bytes, 7 clips (`idle`, `thinking`, `waiting`, `reading`, `searching`, `fold`, `shake`).

## Session log

- 2026-12-15: ticket created from the sparring discussion. No code or Blender work yet.
- 2026-12-15: refined. Recon of `dashboard-v2/src/brommie` @ `21e3833`, grill G1-G8 settled, ADR-005 accepted, `brief.md` written. Next: step 1.
- 2026-12-15: step 1 built (`/implement-ticket`). The master was made in Blender 5.3.1 from the `RobotMesh.tsx` dimensions, at `C:\Users\johash.perera\Brommie-Blender\brommie-master.blend`, with a dated copy `brommie-2026-12-15-step1.blend`. It is rigid named parts plus one 4 s `idle` clip held in one slotted action. `brommie-source/README.md` and `export_glb.py` are written, and the name check refused a renamed `antenna`. `GlbRobotMesh.tsx` plays the clip and adds the head and eye follow, the antenna spring, spin, drag bank, the face canvas, the shell colour by theme and the chest light by role and status. It shows only for the selected and lead robots with `?robotBody=glb`. The visor glass lost its coat after the first look showed a light smear. Dark and light shots of both bodies are in `shots/`. Waiting for the developer's verdict on step 1; step 2 is next.
- 2026-12-15: the developer passed step 1 ("Looks good"). Step 2 handed to its own session.
- 2026-12-15: step 2 built (`/implement-ticket`). Six clips authored in the Blender master (now 60 fps so the 2.85 s ritual beat is a whole frame; dated copy `brommie-2026-12-15-step2.blend`) and exported: `thinking` and `waiting` (4 s loops), `reading` and `searching` (3.2 s, beats 0.5, 2.3, 2.85 s), `fold` (1 s) and `shake` (0.7 s). `GlbRobotMesh.tsx` picks the clip like `poseFor`, cross-fades 0.3 s, scrubs fold from the fold spring (arms by weight, head, body and hover additive), sets the ritual clip time from the ritual clock and plays shake on `error`. Build passes. Dark and light shots are in `shots/step2-*.png`; the pane ran at about 1 fps, so speed and cross-fade smoothness are for the developer to judge live. Not yet baked: the fold's slower bob and wheel. Waiting for the developer's verdict on step 2; step 3 next.
- 2026-12-15: the developer passed step 2 ("Step 2 passes"). Step 3 (remaining activities, role tools, then removal of the code-built Brommie) is next.
- 2026-12-15: step 3 built (`/implement-ticket`). 12 loops (`refining`, `scanning`, `coding`, `reviewing`, `stowing`, `blocked`, `celebrating`, `testing`, `terminal`, `consulting`, `delegating`, `replying`) and the `wave`, `cheer` and `dizzy` one-shots were generated in the Blender master by `brommie-source/author_step3_clips.py` and exported (22 clips, 992,780 bytes; dated copy `brommie-2026-12-15-step3.blend`). `GlbRobotMesh.tsx` plays them (editing uses `coding`), starts the gestures from the same triggers as `RobotMesh`, and now owns the spins, role prop, holograms, packet, beam, confetti, and the dizzy, pet and happy faces. `RobotMesh.tsx` only gained `export`s. Build passes; shots in `shots/step3-*.png` (dark and light, taken from headless Chrome because the browser pane was hidden). Not seen: the wave and all real-speed motion. The default switch and the removal of the code-built robot wait for the developer (helpers still need it until step 4).
- 2026-12-16: the developer passed step 3 ("Step 3 passed"). The default switch and the removal of the code-built robot are still undecided; step 4 (light version for helpers) is next.
- 2026-12-16: step 4 built (`/implement-ticket`). `brommie-source/author_step4_light.py` makes the light file from the master (the master is untouched) and saves `brommie-2026-12-16-step4.blend`; `export_glb.py -- light` writes `brommie-light.glb` with the same name check. `GlbRobotMesh` loads it for `detail: 'simple'`, swaps physical for standard materials and skips the studio environment; `Stage.tsx` now gives helpers the Blender body under `?robotBody=glb`. Build passes. Bench numbers are in Measured; shots in `shots/step4-*-bench-*.png` (headless Chrome, pane hidden). Speed at real frame rate is for the developer to judge. Asked the developer whether to make the Blender body the default and whether to remove the code-built body; nothing changed.

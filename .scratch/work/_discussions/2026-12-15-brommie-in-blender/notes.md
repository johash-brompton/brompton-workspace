---
title: Brommie authored in Blender
status: done
created: 2026-12-15
lastTouched: 2026-12-15
sessions: []
openQuestions: 0
---

## Summary

**Final idea.** Brommie in Dashboard V2 is authored in Blender and exported as a `.glb` that the dashboard plays, instead of being assembled from code.

**Settled.**
- Q1/Q3: Blender owns shape, materials, rig and one animation per activity (idle, thinking, reading, searching, consulting, editing, testing, terminal, delegating, waiting, error, done, parked, plus transitions). Code only picks which animation plays and fades between them, and runs one small live layer: head and eyes following the mouse. Blender is only the authoring tool; the dashboard never calls it.
- Q2: separate rigid parts on named pivots, no skinned mesh.
- Q4: Blender sets the finish of every material; code recolours only the shell (theme), eyes and chest light (role and status).
- Q5: full and light versions from one design, same animations, a file-size cap of about a couple of MB; exact numbers measured in the dashboard.
- Q6: Blender models bike parts, role tools, visor and screen shapes; the face and floating displays stay in code.
- Q7: `.blend` master in a dedicated folder under `C:\Users\johash.perera\` (proposed `Brommie-Blender`), never in the workspace; `.glb` in `dashboard-v2/public/brommie/`; `brommie-source/README.md` and an export script in the workspace.
- Q8: four steps (body, key animations, remaining activities, light version); old code-built Brommie stays until step 3 finishes.

**Left open.** Exact triangle, draw-call and size numbers (settle by measuring step 1). Confirm the folder name `Brommie-Blender` and decide on a backup of the master. Not yet checked: how many animation clips V2's pose maths implies in detail, and whether the current pose code can be reused for the head-and-eyes layer.

**Research files used.** None.

## Idea

Today Brommie, the dashboard's 3D robot companion, is built entirely in code: Dashboard V2 assembles it from Three.js geometry in `RobotMesh.tsx` (React Three Fiber), and its motion comes from hand-written spring and pose maths. The developer feels the visuals, physics and overall look and feel do not read as made in a 3D tool. The idea is to author Brommie in Blender so it looks more polished and finely tuned, then load it into Dashboard V2.

(Restatement not yet confirmed by the developer; the developer's own words are in the first message of the session: "Currently our Brommie is purely javascript based. So some visuals, physics, look and feel does not feel like it was created through a 3d tool like Blender. I want create the Brommie in blender so it has a polished more fine tuned look.")

## Open questions

| Q | Title | Depends on | Settled by |
| :-- | :-- | :-- | :-- |
| Q1 | What Blender owns (shape, materials, rig, animation) and what stays code-driven | — | Developer (settled 2026-12-15) |
| Q2 | Rig shape: skinned skeleton, or rigid named parts the code moves | Q1 | Developer (settled 2026-12-15) |
| Q3 | Which motions become Blender clips and which stay live spring/pose code | Q1, Q2 | Developer (settled 2026-12-15) |
| Q4 | Who owns colour: baked in Blender, or code recolours (theme, role accent, lamp, eyes) | Q1 | Developer (settled 2026-12-15) |
| Q5 | Budget: triangles, draw calls, file size per render tier (selected, lead, helper) | Q1, Q2 | Developer (settled 2026-12-15; exact numbers to be measured in the dashboard) |
| Q6 | The face (canvas texture today) and the holograms/props: stay code or move to Blender | Q1, Q4 | Developer (settled 2026-12-15) |
| Q7 | Pipeline: where the `.blend` lives, glTF export, who re-exports, Blender MCP use | Q1 | Developer (settled 2026-12-15) |
| Q8 | Definition of done and slice order (what ships first) | Q1-Q7 | Developer (settled 2026-12-15) |

## Settled

### Q1 — What Blender owns (2026-12-15)

Question: Blender owns the shape, materials and rig; code keeps the state-driven motion (springs, gaze, data ritual, fold) and drives the rig; only fixed gestures like wave and celebrate become Blender clips.

Developer's answer: "yes" (to the recommendation as written).

Confirmed reading: Blender is the source of Brommie's geometry, materials and rig. The V2 code stops building geometry and instead loads the exported file and moves its named parts from agent state. Fixed gestures (wave, celebrate) may be authored as Blender clips. Everything reactive stays in code.

### Q2 — Rig shape (2026-12-15)

Question: separate rigid pieces joined at hinges (A), or one skinned mesh over a skeleton (B)? Asked twice; the first wording was too technical, so it was restated in plain terms.

Developer's answer: "yes" (to Option A).

Confirmed reading: Brommie is modelled as separate rigid parts (head, torso, arms, hands, wheels) on named pivot points. Code rotates each part by name. No skinned mesh. The curved main tube stays a rigid curved piece.

### Q3 — Clips versus live motion (2026-12-15)

Question (asked after the developer pushed back on my first split): "Cant we create the whole thing in blender and still represent agent activity like today?" Then asked whether Blender is called every time the robot reacts (answered: no, Blender is only the authoring tool; the dashboard plays the exported `.glb`).

Developer's answer: "yes" to one Blender animation per activity plus a small live head-and-eyes layer.

Confirmed reading: Every activity Brommie shows today gets its own animation authored in Blender (idle, thinking, reading, searching, consulting, editing, testing, terminal, delegating, waiting, error, done, parked, plus transitions in and out). The code only picks which animation plays and fades between them. One small live layer stays in code: the head and eyes following the mouse. This revises the wider reading of Q1: reactive motion is no longer code-made, only the choice of clip and the head/eye layer are.

### Q4 — Who decides colours (2026-12-15)

Question: Blender owns the finish of every material; a few named materials stay open to code for colour only (shell, eyes, chest light).

Developer's answer: "yes".

Confirmed reading: Blender defines material finish (powder coat, brass, glass, rubber). The shell, eyes and chest light are named materials whose colour the code sets at runtime for theme (dark/light), agent role and status (amber waiting, red error, green done). All other colours are fixed in the Blender file.

### Q5 — How detailed (2026-12-15)

Question: one Blender design, built as two versions (full and light) that share the same animations, plus a file-size limit.

Developer's answer: "yes".

Confirmed reading: Blender produces a full version (selected and lead Brommies) and a light version (helpers: fewer fine details, simpler materials), from the same design and with the same named parts and animations. A file-size limit of about a couple of megabytes applies. Exact triangle, draw-call and size numbers are not set yet; they are measured when the first version runs in the dashboard.

### Q6 — Extras (2026-12-15)

Question: Blender makes the objects; code keeps the live screens.

Developer's answer: "yes".

Confirmed reading: Blender models the bike wheels, frame parts and each role's tool as separate named pieces, which code shows or hides. The face and the floating displays (doc, code, tests, terminal) stay in code because their content changes live. Blender provides the visor and the screen shapes they appear on.

### Q7 — Where the files live (2026-12-15)

Question: where the `.blend` master and the `.glb` exports live, and how exports are made.

Developer's answers: first "Don't keep the blend file in the workspace if it is too large. We should keep the .glb files in a dedicated folder. And a blender project should be maintained to work on Brommie in the future." Then, after the "too large" rule was restated: "No. Keep blend file out of the workspace." Then: "keep it in a dedicated folder in "C:\Users\johash.perera"".

Confirmed reading (restated by the assistant from the answers; the folder name is the assistant's proposal until the developer says otherwise): The Blender project is the permanent master for future Brommie work. It never goes in the workspace, at any size. It lives in a dedicated folder under `C:\Users\johash.perera\`, proposed name `Brommie-Blender`, with dated copies kept as versions. That location has no backup unless the developer copies it elsewhere. The `.glb` exports live in `dashboard-v2/public/brommie/` and are committed. The workspace gets a short `brommie-source/README.md` (where the master is, which Blender version, how to export) and a small export script so every `.glb` is made the same way. Nothing is created yet.

### Q8 — Build order and done (2026-12-15)

Question: build in four steps, each leaving the dashboard working; the code-built Brommie stays until step 3 is finished.

Developer's answer: "yes".

Confirmed reading: (1) full-version body with the three recolourable materials, loaded in dashboard-v2 in dark and light mode, one idle animation; done when the developer says it looks better than today and the selected Brommie runs smoothly. (2) Key activity animations (thinking, reading, error, done, waiting) plus the head-and-eyes mouse layer. (3) Remaining activities (searching, consulting, editing, testing, terminal, delegating, parked) and the role tools; the old code-built Brommie is removed only after this step. (4) Light version for helpers; done when several helpers on screen run no slower than today.

## Facts found

- V2 Brommie is `dashboard-v2/src/brommie/` (3449 lines): `RobotMesh.tsx` 1076 lines of procedural geometry and materials, `model.ts` 525 lines holding `poseFor`, `springStep`, `ritualPhase`, `lampForStatus`, `face.ts` for the canvas face, `holograms.ts`. `dashboard-v2/src/brommie/RobotMesh.tsx @ workspace 21e3833`.
- V2 already uses `@react-three/fiber ^8.18.0` and `@react-three/drei ^9.122.0`, so a glTF can be loaded with drei's `useGLTF`. `dashboard-v2/package.json:25-26 @ 21e3833`.
- The wiki's rendering contract: three render tiers (selected 60 fps, lead 30 fps, helper 24 fps, static), about 76 draw calls on the old robot, shell is powder-coat `MeshPhysicalMaterial`, role colour limited to eyes, chest lamp, prop, hologram and a rim tint, light and dark themes change shell colour. `.wiki/architecture/dashboard-robot.md` (verifiedOn 2026-10-29, written for the old dashboard; V2 was rebuilt later, so treat it as background).
- The Dashboard V2 discussion settled that Galaxy, Office and Brommie are rewritten from scratch with React Three Fiber (Q4 there). `.scratch/work/_discussions/2026-11-29-dashboard-react/notes.md`.
- Activity states in V2 `model.ts`: hologram kinds doc, orb, radar, code, tests, terminal, drone map from reading, consulting, searching, editing, testing, terminal, delegating (`dashboard-v2/src/brommie/model.ts:327-340 @ 21e3833`); status adds waiting, error, done, stopped; palettes differ for dark and light themes (`model.ts:169-170`).
- Blender MCP server is available in this session (`mcp__blender__*`), so Blender work can be scripted and inspected from chat once a scene is open.

## Next question

None. Discussion done.

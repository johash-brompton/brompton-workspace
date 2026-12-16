# DASH-9 grill log

Source of settled design: `.scratch/work/_discussions/2026-12-15-brommie-in-blender/notes.md` (Q1-Q8). This log covers what the recon on 2026-12-15 (`brompton-workspace` @ `21e3833`) left open. One question per turn, recommended answer first.

## Open

| G | Topic | Why it is open | Status |
| :-- | :-- | :-- | :-- |
| G1 | Clip list: the plan names 13 activities, the code has 8 states, 10 actions and about 8 gestures | `model.ts:104-106`, `STATE_POSES`/`ACTION_POSES` `:295-317`, gestures in `RobotMesh.tsx` | settled |
| G2 | Fold is a 0..1 spring that bends every joint, not a switch | `RobotMesh.tsx:497-500`, `:538-542`; `model.ts:254-258` | settled |
| G3 | Reading, searching, consulting run a 3.2 s ritual synced to code-drawn packets and holograms | `model.ts:207-226`, `RobotMesh.tsx:567-571`, `:763-864` | settled |
| G4 | Named nodes the .glb must expose (hands, head, antenna, prop socket, visor, materials) | hand world positions place holograms and props, `RobotMesh.tsx:752-756`, `:867` | settled |
| G5 | Motion that stays procedural: user spin, drag bank, antenna spring, tricks | `RobotMesh.tsx:572`, `:600-617` | settled |
| G6 | Blender folder name and backup of the master | notes Q7 left both open | settled |
| G7 | Proof: no tests cover `src/brommie`; done is the developer's look-and-feel call | only spec is `src/prs/model.test.mjs` | settled |
| G8 | Approve the ADR draft in the discussion's `proposals.md` | waiting since 2026-12-15 | settled |

## Settled

### G1: which animations Blender makes (2026-12-15)

Question (restated in plain words after "I dont understand the question"): Blender makes the 18 "busy doing X" poses (17, since coding and editing share one) plus wave, cheer, error head-shake and dizzy; the backflip, twirl and mouse spin stay in code because they spin the whole robot.

Developer's answer: "yes, that split works".

Confirmed reading: Blender authors 17 looping clips, one per state in `STATES` and action in `ACTIONS` (`model.ts:104-106`), with `coding` and `editing` sharing one clip, and 4 one-shot clips: wave, cheer, shake, dizzy. Backflip, twirl, party spin and user spin stay procedural rotations of the rig root in code. This replaces the plan's list of 13 activity names; error, done and parked are not clips (error is the shake plus the red lamp, done and parked are the fold, see G2).

### G2: the fold-up (2026-12-15)

Question: Blender makes one "fold up" animation (standing to fully folded) that code scrubs like a slider, or two plain fold and unfold animations that always run to the end.

Developer's answer: "yes, the slider approach".

Confirmed reading: Blender authors one `fold` clip from standing (0) to fully folded (1). Code never plays it through; it sets the clip's time from the existing fold spring each frame (`springStep` on `r.fold`, `RobotMesh.tsx:497-500`), so a finished or stopped idle robot rests at 0.85 (`restingFold`, `model.ts:254-258`), a leaving robot goes to 1, and a robot that wakes mid-fold unfolds smoothly from wherever it is. The fold is layered over whichever activity clip is playing, as today's arm `lerp` toward `FOLDED_ARMS` does (`RobotMesh.tsx:538-542`).

### G3: the fetch-and-file routine (2026-12-15)

Question: Blender makes the reading, searching and consulting animations exactly 3.2 s with the four beats (reach 0.5, inspect 1.8, file 0.55, rest 0.35) and code's clock sets their position; or the animation runs freely and code's packet timing follows it.

Developer's answer: "yes, fixed 3.2-second beats".

Confirmed reading: the `reading`, `searching` and `consulting` clips are each authored at exactly 3.2 s with beat boundaries at 0.5, 2.3 and 2.85 s, matching `RITUAL_TIMING` (`model.ts:207-226`). Code keeps `ritualPhase` and `nextRitualStart` as the clock and sets the clip time from it each frame, so the code-drawn hologram, packet flight, visor beam and chest pulse (`RobotMesh.tsx:763-864`) stay in step. Changing the timing means changing both `RITUAL_TIMING` and the three clips.

### G4: names Blender must use (2026-12-15)

Question: one fixed list of node and material names in `brommie-source/README.md`, checked by the export script, which refuses to write a `.glb` that misses one; or the list alone.

Developer's answer: "yes, list plus export check".

Confirmed reading: `brommie-source/README.md` holds the name contract: nodes for the head pivot, antenna, both hands (placement points for holograms, packets and role props, as `lHand`/`rHand` world positions do today, `RobotMesh.tsx:752-756`, `:867`), visor/face screen, wheel and prop socket, plus the recolourable materials (shell, chest light, and the face/eye colour). The export script reads the exported `.glb` and fails, writing nothing, when any listed name is missing. The exact names are written in step 1, from the parts in `RobotMesh.tsx:388-418`.

### G5: the small live movements (2026-12-15)

Question: fidgets (breathing, tapping, nods, arm swing) go into each Blender loop; drag lean and antenna wobble stay in code; easing between poses becomes a short cross-fade of about 0.3 s.

Developer's answer: "yes".

Confirmed reading: the time-based layers `tap`, `swing`, `pan`, `nod` and breathing (`RobotMesh.tsx:553-555` and the `Pose` amplitudes, `model.ts:264-280`) are baked into each looping clip by hand in Blender. Drag-driven head turn and bank (`RobotMesh.tsx:572`, `:614-617`) and the antenna spring (`:600-608`) stay in code, written to the named head and antenna nodes after the animation mixer updates. The exponential `approach` smoothing between poses is replaced by an animation cross-fade of about 0.3 s, tuned in step 2.

### G6: where the Blender file lives (2026-12-15)

Question: folder `Brommie-Blender`, placed inside OneDrive when the laptop syncs one so it is backed up; otherwise the plain folder with a dated copy after each step.

Developer's answer: "yes".

Confirmed reading (revised 2026-12-15 after "don't keep one drive backups"): the master lives in the plain folder `C:\Users\johash.perera\Brommie-Blender\`, outside the workspace and outside OneDrive. There is no backup; dated copies in that folder are versions only. `brommie-source/README.md` records this path and says it has no backup.

### G7: how each step is proven (2026-12-15)

Question: small `node --test` tests for the clip-choice, fold-slider and ritual-time logic, a test for the export name check, and a browser screenshot plus frame-rate reading per step; the look stays the developer's call.

Developer's answer: "I will be the judge." Restated: each step is done when the developer says so, with no automatic tests and no frame-rate target; the G4 export name check stays as part of the export script; dark and light screenshots are shown at each step as evidence, not as a gate. Developer: "yes".

Confirmed reading: no unit tests and no frame-rate gate are added for DASH-9. Each step's done is the developer's judgement. The export script's name check (G4) still runs on every export. Each step ends with a dark-mode and a light-mode screenshot of dashboard-v2 for the developer to judge. `npm run build` in `dashboard-v2` must still pass (the existing type check).

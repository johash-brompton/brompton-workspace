---
category: decision
repos:
  - workspace
verifiedCommit: []
verifiedOn: 2026-12-15
status: current
tickets:
  - "[[DASH-9]]"
aliases:
  - ADR-005
---
# ADR-005 — Brommie is authored in Blender and played as exported animations

- **Status**: Developer decision, 2026-12-15. Drafted in the sparring discussion (`.scratch/work/_discussions/2026-12-15-brommie-in-blender/notes.md`, Q1 and Q3, details Q2 and Q4-Q8) and approved with the DASH-9 grill answers G1-G7 (`.scratch/work/DASH-9/grill-log.md`). A workflow and tooling decision for the local dashboard, not a Product confirmation.
- **Ticket**: DASH-9 (`.scratch/work/DASH-9/plan.md`).

## Context

Dashboard V2's robot companion, Brommie, is built from Three.js geometry in code (`dashboard-v2/src/brommie/RobotMesh.tsx`, 1076 lines @ workspace `21e3833`) and moved by hand-written pose tables and spring maths (`model.ts`). The developer felt it does not look or move like something made in a 3D tool.

## Decision

1. Blender owns Brommie's shape, material finishes and rig: separate rigid parts on named pivots, no skinned mesh. The dashboard loads an exported `.glb`. Blender is never called at runtime.
2. Blender authors 17 looping clips, one per state and action in `model.ts:104-106` (`coding` and `editing` share one), and 4 one-shots: wave, cheer, shake, dizzy. Breathing, tapping, nods and arm swing are baked into each loop.
3. One `fold` clip (standing to folded) is scrubbed by the existing fold spring, so the 0.85 rest and a mid-fold wake still work.
4. The `reading`, `searching` and `consulting` clips are exactly 3.2 s with the `RITUAL_TIMING` beats; code's ritual clock sets their time so the code-drawn packet and hologram stay in step.
5. Code keeps: choosing and cross-fading clips (about 0.3 s), the head-and-eyes mouse follow, drag lean, the antenna spring, whole-body spins (backflip, twirl, party spin, user spin), the canvas face, the floating displays, and runtime colour of the shell, chest light and face.
6. A full and a light version share one design and one set of animations. The file-size cap is about a couple of MB.
7. The `.blend` master lives in `C:\Users\johash.perera\Brommie-Blender\`, outside the workspace, with no backup. Exports go to `dashboard-v2/public/brommie/`. `brommie-source/README.md` holds the node and material name list, and the export script refuses a `.glb` that misses a listed name.

## Considered Options

- **Keep Brommie built in code**: rejected. It is the look the developer wants to leave behind.
- **Blender shape with code-made motion**: rejected in Q3. Hand-authored animation is where most of the polish comes from.
- **Skinned mesh over a skeleton**: rejected in Q2. Rigid parts keep the robot look and let code address each part by name.
- **Fold and unfold as play-through clips**: rejected in G2. They would lose the 0.85 rest and smooth wake-up.

## Consequences

- Every new activity needs a new Blender clip and a re-export before it shows a distinct pose.
- Changing the ritual timing means changing `RITUAL_TIMING` and three clips together.
- The master has no backup. A lost disk loses the modelling work, but the committed `.glb` exports survive.
- The code-built Brommie stays until DASH-9 step 3 is finished, so the dashboard keeps working during the move.

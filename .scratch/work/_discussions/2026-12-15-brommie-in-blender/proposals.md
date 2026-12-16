# Proposals

> Approved by the developer on 2026-12-15 during the DASH-9 grill (G8), with the G1-G7 answers folded in. Written as `.wiki/decisions/ADR-005-brommie-authored-in-blender.md`.

## ADR draft: Brommie is authored in Blender and played as exported animations

- **Decision.** Brommie's shape, materials, rig and one animation per activity are authored in Blender and exported as a `.glb` that Dashboard V2 loads. Code selects and fades between animations and keeps only a live head-and-eyes layer, the face, the floating displays and runtime recolouring of three named materials.
- **Alternative it beat.** Keeping the robot built from code, with live spring and pose maths, or a hybrid with Blender shape but code-made motion.
- **Why it passes the gates.** Hard to reverse (the code geometry and pose maths are replaced), surprising without context (a dashboard robot driven by a Blender pipeline), and a real trade-off (polish versus an animation to author for every new activity).
- **From.** Q1, Q3 (Q2, Q4 to Q7 for the details).

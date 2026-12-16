---
title: Blender-authored 3D Office world
status: open
created: 2026-12-15
lastTouched: 2026-12-15
sessions: []
openQuestions: 7
---

## Idea

_Confirmed by the developer on 2026-12-15 ("Yes")._

Dashboard V2's Office (today a code-built floor of eight rooms off one corridor, with Brommies walking in and out) becomes a new 3D world authored in Blender and loaded as `.glb`. It follows the attached reference image (an isometric floating platform with zones joined by glowing conduits, holographic panels and a control desk) but in the Apple-premium look of the dashboard, with Brommies and drones moving through it. All real work is visible in the world, and clicking a zone, Brommie, drone or panel opens ticket info and other useful information.

## Open questions

| Q | Title | Depends on | Settled by |
| :-- | :-- | :-- | :-- |
| Q1 | Replace today's Office or add a second view | — | Developer (settled 2026-12-15: replace) |
| Q2 | What a zone stands for (skill rooms, ticket stages, or both) | Q1 | Developer |
| Q3 | What a drone is and what it carries (subagent, data packet, or Jira/GitHub fetch) | Q2 | Developer |
| Q4 | How "work fully represented" maps to data (ticket = object, stage = place, status = light) | Q2 | Developer |
| Q5 | Click-through: what opens (existing chat panels, ticket drawer, hover cards) and what stays in 2D | Q4 | Developer |
| Q6 | How the reference's busy look fits the earlier rejection of dense scenes and the "smoothness over detail" rule | Q1 | Developer |
| Q7 | Blender split: static world baked in Blender vs. parts code moves; scene budget | Q2, Q6 | Developer |
| Q8 | Slice order and done | Q1-Q7 | Developer |

## Settled

### Q1 — Replace or build beside (2026-12-15)

Question: build the world beside the Office behind a switch (A, recommended) or replace the Office outright (B).

Developer's answer: "B. We need to remove the current office completely."

Confirmed reading: the Blender world replaces the current Office; the code-built Office scene is removed completely, not kept behind a switch. Not yet said: what the Office tab shows while the world is being built, and which parts of `dashboard-v2/src/office/` survive because they are not the scene (the data hook `useOffice.ts`, `useTokens.ts`, chat-panel docking). Carried to Q8.

## Facts found

- The Office today: `dashboard-v2/src/office/` (Scene.tsx 273 lines, layout.ts 94, crew.ts 109, index.tsx 182). `layout.ts` defines a 24 x 16 m floor, a 7.75 m corridor and eight rooms: Wiki Library, Refinement Studio, Spec Forge, Workflow Lab, Security Lab, Workshop, Review Room, General room, each tied to slash skills. `dashboard-v2/src/office/layout.ts:1-60 @ workspace 21e3833`.
- Drones exist today only as a hologram a Brommie shows while delegating (`Holo = ... 'drone' ...`, `dashboard-v2/src/brommie/model.ts:327,338`; flight animation `RobotMesh.tsx:811-817`). There is no drone as a scene actor.
- A Blender-built Brommie is already settled and under way: ADR-005 and `2026-12-15-brommie-in-blender`; `dashboard-v2/public/brommie/brommie-full.glb` exists, `GlbRobotMesh.tsx` is uncommitted.
- Earlier developer rulings that bear on this idea (memory notes, 2026-11-13): a dense one-building-per-file city was rejected as ugly; the Office must be calm, meaningful and elegant, no floating labels over the scene (names inside rooms), neutral base with Brompton Blue as the only accent and red/amber/green for state only, one entrance, no idle Brommie, smoothness over detail (mid tier by default).
- The Office was settled as the daily driver: 3D on by default, p95 frame time 16.7 ms with 2 chats, 2 helpers, 4 Brommies (`2026-11-24-agent-office-daily-driver`, Q6, Q14).
- Blender MCP tools are available in this session.

## Next question

Q2: what a zone stands for (recommended: today's eight skill rooms, kept as zones, laid out on one platform in lifecycle order and joined by conduits).

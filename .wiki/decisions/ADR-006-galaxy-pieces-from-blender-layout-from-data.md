---
category: decision
repos:
  - workspace
verifiedCommit: []
verifiedOn: 2026-12-17
status: current
tickets:
  - "[[DASH-10]]"
decisions:
  - "[[ADR-005-brommie-authored-in-blender]]"
aliases:
  - ADR-006
---
# ADR-006: Galaxy pieces come from Blender, and layout stays in data

- **Status**: Developer decision, 2026-12-17, taken in chat while refining DASH-10 (D1-D6 in `.scratch/work/DASH-10/grill-log.md`). Points 3 and 4 started as colleague recommendations and were confirmed by the developer on 2026-12-17 ("Both are fine"). This is a workflow and tooling decision for the local dashboard, not a Product confirmation.
- **Ticket**: DASH-10 (`.scratch/work/DASH-10/plan.md`, `brief.md`).

## Context

The Dashboard V2 Galaxy (`dashboard-v2/src/galaxy/`) draws every node as the same shaded sphere in a per-node `Body` group (`Scene.tsx:796-869` @ `ab6b381`). Positions come from `.wiki/workflow.json` and the repo data through `scripts/workflow-galaxy-build.mjs` and `scene-model.ts`. The developer wanted the Workflow map to read better for new developers, and asked whether Blender could help. DASH-9 had already set up a Blender → `.glb` → drei pipeline for Brommie (ADR-005).

## Decision

1. Blender makes the **pieces**: the six stage tools (compass, clipboard, set square plus roll, hammer, loupe, open book on a chainring-rim base), the guardrail gate, baked shading textures, and an optional light and dark sky image. The dashboard loads `.glb` and image exports from `dashboard-v2/public/galaxy/`.
2. Data and code keep the **layout and behaviour**: every position, the focus and fade, picking, labels, the coloured halo sprite, and guided tours. No export carries world positions or camera paths.
3. Tools are picked by stage id (`orient` … `compound`). An unknown id keeps today's sphere, so a new stage never breaks the map.
4. The tools are shaded with the Galaxy's own fake-light shader (`BODY_FRAG`, `Scene.tsx:483-505`), with named recolourable materials. No scene lights are added.
5. The `.blend` master lives in `C:\Users\johash.perera\Galaxy-Blender\`, outside the workspace, with dated copies. `galaxy-source/README.md` holds the name list, and the export script refuses a `.glb` with a missing name, as `brommie-source/export_glb.py` does.

## Considered Options

- **Lay out the map in Blender**: rejected. It would go stale with the next `workflow.json` or repo change.
- **Tour camera paths or easing curves from Blender**: rejected in D5. Tour stops frame data positions, so a fixed path points at empty space after a layout change.
- **Standard glTF materials with scene lights**: rejected. It adds a lighting setup the Galaxy never needed, and the tools would look unlike the rest of the map.
- **Bike-part stages, or abstract crystals**: both were mocked up and rejected in D1. The bike metaphors felt forced, and the crystals said nothing about the stage.

## Consequences

- A new stage shows as a sphere until someone models a tool and re-exports.
- A renamed part or material in Blender is caught at export, not in the browser.
- The master has no backup beyond dated copies. The committed exports still run the dashboard if it is lost.
- `?galaxyAssets=code` brings back today's spheres, so each step can be judged against the original.

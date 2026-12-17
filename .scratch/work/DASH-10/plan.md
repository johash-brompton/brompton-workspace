# DASH-10 plan: Galaxy pieces made in Blender (Dashboard V2)

Status: **refined 2026-12-17 (`brief.md`, `manifest.json`, `grill-log.md`, ADR-006). Nothing is built.** On 2026-12-17 the developer picked ideas 1-5 from the "Blender for the Galaxy" suggestions. This plan reuses the DASH-9 pipeline ([ADR-005](../../../.wiki/decisions/ADR-005-brommie-authored-in-blender.md), `brommie-source/export_glb.py`, drei `useGLTF`). Open decisions sit at the bottom, and each one gets asked separately before refinement.

## The rule that shapes everything

Blender makes **pieces**. Data still decides **where they go**. Every position in the Galaxy comes from `dashboard-v2/src/galaxy/scene-model.ts`, which takes it from `/api/galaxy`. A layout drawn in Blender would go stale with the next repo or workflow change, so no `.glb` carries world positions. Code keeps labels, colours by layer and theme, instancing, focus and brightness, and anything with many copies.

## How the scene is drawn today (`brompton-workspace` @ `ab6b381`)

- Every node is its own `Body` group (glow sprite, core sphere from the shared `SphereGeometry` at `Scene.tsx:557-560`, hit mesh), not an instanced mesh (`Scene.tsx:796-869`). There are no scene lights. It is shaded by `BODY_FRAG` (`Scene.tsx:483-505`), which fakes a key light from the upper left in view space and gives stars a white-hot centre. Colour comes from `instanceColor`, which is set from layer and kind tokens.
- Workflow stages and stations are stars on lanes (`scene-model.ts:450-482`): stage radius 30, station radius 22. The road between stages is a tube.
- The backdrop is a procedural shader quad (`Scene.tsx:581-665`) using theme colours (`uSpace`, `uA`, `uB`, `uC`) plus a vignette. On top of that, a `Points` starfield follows the camera (`Scene.tsx:715-762`).
- Tours fly the camera onto **data positions**: one node, or the two ends of a line (`Scene.tsx:248-314`, `rt.tour.frame`), with a `lerp` ease.
- Nothing in `src/galaxy` loads a `.glb` yet.

## Steps (each one leaves the Galaxy working, behind `?galaxyAssets=code`)

1. **Workflow stage tools.** One tool per stage id (`orient`, `refine`, `design`, `build`, `review`, `compound`; D1), replacing the core sphere of those six bodies only. Other stations stay spheres (colleague recommendation, see `brief.md`). Each model has one recolourable material, so layer colours and focus dimming still work. Done when the developer prefers it in dark and light mode, and the default tier holds 60 fps.
2. **Guardrail gates.** A gate model where the workflow map draws a guard fence today. It's recolourable (it turns red when a guard denies) and placed by code at the fence position.
3. **Baked shading.** Bake ambient occlusion and soft shading for the step 1-2 models into a small texture in Blender. `BODY_FRAG`'s fake key light stays, and the bake adds depth that doesn't depend on the view angle. Measured cost: one texture per model, no extra lights.
4. **Painted sky.** Blender renders the nebula and far starfield to a sky texture. It replaces the procedural nebula and the `Points` layer only if it looks better **in both themes**, so a light and a dark version, or one greyscale version tinted by the theme colours in code.
5. ~~**System-mode planets.**~~ Moved out by D6. One model per repo (vsf, cornerstone, integrations) with a baked surface, and domains as moons. Positions still come from `galaxy-model`. Stars keep their white-hot look.

Ideas 6 (comets and W4 replays) and 7 (offline onboarding video) are out of scope here. Tour camera moves (originally idea 5 in the chat) became open decision D5 below, because tours frame data positions.

## Fail-loud limits found during recon

- **Tour paths can't be fixed in Blender.** Each tour stop frames a node or line wherever the data puts it, so an absolute camera path would point at empty space after a layout change. Blender could at most make an easing curve or a camera-move style that code applies between data positions (D5).
- **The sky has to follow the theme.** Today's nebula changes with the theme tokens. One baked image would be wrong in one of the two themes (step 4).
- **No lights.** The Galaxy has no scene lights. Every body uses the fake-light `BODY_FRAG` shader, so the tools reuse it with per-material colour instead of standard glTF lighting. Each tool adds draw calls per material. This is measured in step 1.

## Open decisions (to be asked one at a time)

- **D1 Look: SETTLED 2026-12-17.** The workshop-bench family (compass, clipboard, set square plus roll, hammer, loupe, open book), each on a shared base with a chainring-tooth glowing rim. Developer: "Happy, carry on". Bike parts and crystals were rejected. D4 (mockup first) is done.
- **D2 Readability: SETTLED 2026-12-17.** Keep a soft halo in the stage colour behind each tool, so the road still reads as a line of lights when zoomed out. The halo is drawn in code (it fades with focus like today's glow sprite), not baked into the `.glb`. Developer: "Keep the glow".
- **D3 Where the master lives: SETTLED 2026-12-17.** In `C:\Users\johash.perera\Galaxy-Blender\`, outside the workspace and not in OneDrive, with dated copies as versions (same as G6 in DASH-9). The workspace gets only the `.glb` exports, a README naming the master's location, and the export script with its name check. Developer: "Yes, Galaxy-Blender".
- **D4 Mockup first:** one stage station rendered in Blender and composited onto a dark Galaxy screenshot before any code?
- **D5 Tours: SETTLED 2026-12-17.** Tours stay entirely in code (`Scene.tsx` director, data-framed stops). Blender makes no camera paths or easing curves. Any smoothing is done in code. Developer: "Leave tours in code".
- **D6 Planets: SETTLED 2026-12-17.** Step 5 (System-mode planets) leaves this ticket and becomes its own ticket, decided after steps 1-4 have been lived with. Developer: "Yes, planets later".

## Session log

- 2026-12-17: plan drafted from the chat suggestions after reading `Scene.tsx` and `scene-model.ts` @ `ab6b381`. No Blender file or code yet.
- 2026-12-17: D1 mockup made (D4 in practice). All six stages in two styles, bike parts (headlight, spanner, frame, chainring, bell, wheel) and glowing crystals or rings, modelled in `C:\Users\johash.perera\Galaxy-Blender\dash10-station-mockup.blend` (Blender 5.3.1, EEVEE, Standard view). Composited onto the approved `DASH-6/mockup/galaxy-v2-workflow.jpg` at 2x: `mockup/compare-workflow-map.png` (today, bike, glow, top to bottom), `mockup/map-*.png`, `mockup/closeup-both-styles.png`. Renders are in `mockup/renders/`. Models are mockup quality only: no triangle budget, no glTF export. Waiting for the developer's pick on D1.
- 2026-12-17: neither style chosen. A `sparring-researcher` run (`research/stage-shapes.md`) recommended the "workshop bench" family, and the developer accepted the research. In the same `.blend` (collection `bench`), each stage is a tool on a shared round base with a chainring-tooth rim and a glowing rim: compass, clipboard with glowing tick, set square plus blueprint roll, hammer, loupe and open book. Outputs: `mockup/closeup-workshop-bench.png` (detail row plus a 40 px row), `mockup/compare-workshop-bench.png` (today on top, bench below), `mockup/map-bench.png`. Not yet done: the unlabelled five-developer recognition test.
- 2026-12-17: D1, D2, D3, D5 and D6 settled one at a time in chat. Scope is now steps 1-4. Next: refine (brief, manifest, ADR), then `/implement-ticket` for step 1.
- 2026-12-17: refined. `brief.md` (R1-R8 GREEN), `manifest.json` (READY_TO_IMPLEMENT), `grill-log.md`, and ADR-006 in `.wiki/decisions/`. Recon corrected two plan facts: bodies are per-node groups, not instanced, and the Galaxy has no lights. Next: `/implement-ticket DASH-10` step 1.

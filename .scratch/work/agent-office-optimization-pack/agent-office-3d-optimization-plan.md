# Agent Office — 3D Visual Quality & Performance Plan

> **Purpose:** Improve the existing isometric Agent Office so it feels like a polished, detailed 3D management-game environment while keeping GPU, CPU, memory, and battery usage under control.
>
> **Important implementation rule:** Optimize the existing implementation incrementally. Do not replace the renderer, rewrite the scene, or add a large collection of dependencies before profiling the current bottlenecks.

## 1. Product direction

The current scene is an isometric, cutaway engineering office with distinct work zones: server racks, desks, glass partitions, meeting areas, displays, plants, a lounge, and animated AI agents. Preserve this basic concept and its recognizable layout.

The target should feel like a **premium isometric simulation game used as a live engineering-workspace dashboard**:

- More intentional architecture and richer environmental detail.
- Better-looking furniture, server racks, monitors, materials, and agent characters.
- Soft, believable lighting without expensive real-time lighting everywhere.
- Clear visual hierarchy: live activity should attract attention; static decoration should not.
- Smooth interactions and agent movement, without continuously rendering an otherwise static office.
- A graceful quality/performance path for less capable devices.

The accompanying `agent-office-visual-direction.png` is a visual direction reference, not a requirement to reproduce every object or color exactly. It keeps the existing room-based isometric concept while showing a more finished material and lighting treatment.

![Agent Office visual direction](agent-office-visual-direction.png)

## 2. Guiding principles

1. **Measure before changing.** Identify whether the current bottleneck is CPU, GPU, draw-call count, texture memory, React work, asset loading, or garbage collection.
2. **Separate static from dynamic content.** Furniture and architecture should not be rebuilt because an agent changes status.
3. **Use visual tricks strategically.** Baked lighting, texture detail, decals, and small emissive accents can create richness without adding many meshes or dynamic lights.
4. **Batch repeated work, but preserve culling.** Instancing is useful, but one enormous batch spanning the whole office can reduce culling effectiveness. Partition batches by room or spatial zone.
5. **Avoid premature complexity.** LOD, post-processing, BVH picking, and custom shaders should be added only where measurements or visual needs justify them.
6. **Keep the dashboard responsive.** The 3D scene is one part of the application; ticket state, search, chat, and normal UI interactions must remain responsive.

## 3. First task: audit the existing project

Before implementing optimizations, inspect the repository and produce a short baseline report. Do not make code changes during this audit unless a temporary profiling hook is explicitly requested.

### 3.1 Identify the current rendering setup

Record:

- Three.js version and whether the application uses vanilla Three.js or React Three Fiber (R3F).
- Framework and bundler versions relevant to the canvas.
- Renderer type and configuration: antialiasing, pixel ratio, tone mapping, output color space, shadow map settings, and render loop.
- Camera type, camera position/zoom range, and whether users can rotate or zoom.
- Scene graph structure and approximate counts of meshes, geometries, materials, lights, textures, skinned meshes, and animated objects.
- Asset loading approach, caching strategy, GLB/GLTF usage, and texture formats.
- Current animation approach and how live application state reaches the 3D scene.
- How pointer picking/raycasting is performed.

Do not assume R3F is needed. If the project is already using vanilla Three.js, keep it unless there is a clear, quantified reason to migrate. If it is already using React, R3F can be a useful integration layer, but migration is not an optimization by itself.

### 3.2 Capture a reproducible baseline

Use the same browser, viewport size, camera position, and test data for before/after comparisons. Record at least these scenarios:

| Scenario | What it reveals |
|---|---|
| Office loaded, no agent movement | Cost of the static scene and whether it renders unnecessarily while idle |
| One agent moving | Cost of a normal animation |
| Several agents active | Animation and dynamic-update scaling |
| Live activity/status updates | React/state propagation and unnecessary scene updates |
| Camera zoom or pan, if supported | Pixel fill, culling, and interaction costs |
| First load and subsequent revisit | Network, parsing, shader compilation, and asset caching |

Record FPS and frame-time behaviour, including visible spikes. A stable 60 FPS corresponds to about 16.7 ms per frame; 30 FPS corresponds to about 33.3 ms. Do not use average FPS alone because occasional long frames can still feel like stutter.

### 3.3 Add profiling tools

Use tools selectively:

- **`renderer.info`** — record `renderer.info.render.calls`, `renderer.info.render.triangles`, `renderer.info.memory.geometries`, and `renderer.info.memory.textures`. These are useful workload indicators, not a complete measure of GPU time or memory in bytes.
- **stats-gl** — monitor frame rate and timing information during interaction.
- **Chrome DevTools Performance panel** — inspect main-thread work, scripting, garbage collection, React work, layout, and long tasks.
- **Spector.js** — capture a WebGL frame when draw calls, state changes, shaders, or GPU commands need inspection.

Store baseline results in the repository (for example, `docs/agent-office-performance-baseline.md`) so improvements can be compared objectively.

## 4. Target scene architecture

Keep the implementation modular. The following is a logical separation, not a demand to create these exact folders or components.

### A. Static environment layer

Contains content that normally does not move:

- Floor, walls, trims, windows, doors, and fixed architectural features.
- Glass partitions and fixed room dividers.
- Desks, shelves, server cabinets, couches, meeting tables, and other furniture.
- Static posters, signs, and non-changing screen decoration.
- Plants and decorative props that do not animate.

This layer should be loaded once, reuse shared resources, and avoid being reconstructed on ordinary application state changes.

### B. Dynamic world layer

Contains content that changes while the application is running:

- AI agents and their skeletal animations.
- Agent movement between known destinations.
- Active task/status indicators.
- Selected or highlighted workstations.
- Small animated monitor indicators or server LEDs where they convey meaningful state.
- Temporary effects such as a scan pulse or task-completion indicator.

Drive this layer from semantic application events such as `agent.started`, `agent.moved`, `task.updated`, and `agent.completed`. Do not make the 3D renderer poll or subscribe to broad application state unnecessarily.

### C. Interaction and UI layer

Keep normal HTML/UI elements outside the 3D scene wherever practical:

- Search, navigation, ticket panels, chat, menus, and settings.
- Detailed tooltips and information panels.
- Accessible controls and keyboard interactions.

Use 3D picking only for meaningful world objects. A simplified invisible hit target can be used instead of raycasting against a highly detailed model.

## 5. Prioritized optimization strategy

### Priority 0 — Eliminate avoidable work

- Reuse geometries, materials, textures, and loaded GLTF assets.
- Avoid frequently mounting/unmounting large groups of meshes.
- Avoid creating new vectors, matrices, arrays, or materials every animation frame.
- Avoid React state updates at animation-frame frequency.
- Keep live application updates separate from static environment components.
- Avoid unnecessary per-frame calculations for objects that are not visible or active.

**R3F guidance:** use `useFrame` for frame-loop mutations and delta-based animation. Do not call React `setState` from `useFrame`. Reuse temporary math objects rather than allocating them continuously.

### Priority 1 — Make rendering activity-aware

If using React Three Fiber:

- Consider `frameloop="demand"` for the idle office.
- Use `invalidate()` when imperative changes need a new frame.
- While continuous animation is active, schedule frames for the duration of the animation; return to demand rendering when all motion/effects finish.
- Ensure camera controls and other imperative updates trigger invalidation.
- Test the transition between idle and active states carefully so animations do not jump or freeze.

If using vanilla Three.js:

- Replace an unconditional perpetual render loop with a dirty/active rendering strategy where appropriate.
- Request a frame when the camera, scene, UI-driven visual state, or assets change.
- Keep the render loop active only while animations are in progress, then stop requesting frames.

Do not use demand rendering blindly if the scene contains continuously animated effects. The implementation must explicitly wake the renderer while those effects are active.

### Priority 2 — Reduce draw calls with instancing and batching

Choose the technique based on the geometry/material relationship:

| Technique | Use it for |
|---|---|
| `THREE.InstancedMesh` | Many copies of the same geometry and material with different transforms and optional per-instance colors |
| `THREE.BatchedMesh` | Many different geometries that share a material, where batching reduces draw calls |
| Merged static geometry | Static, non-interactive pieces that can safely share a material and do not need independent transforms |
| Ordinary `Mesh` | Unique, animated, frequently changing, or individually interactive objects |

Good first candidates for instancing:

- Repeated chair parts and desk legs.
- Repeated books, plant pots, ceiling fixtures, small lamps, and simple wall fixtures.
- Repeated server front-panel details and status-light geometry, if those details share a compatible material.

Important caveats:

- Do not instance unrelated geometry just to reduce object count.
- Keep transparent objects and objects with special render ordering separate unless the result is tested carefully.
- Partition large instances into room/zone batches so frustum culling remains useful.
- Update instance matrices/colors in batches and set the relevant `needsUpdate` flags.
- Preserve a mapping from instance IDs to domain IDs so clicking a chair, desk, or workstation still resolves correctly.
- Measure the result. Fewer draw calls do not guarantee a faster frame if batching increases overdraw, upload work, or complexity elsewhere.

### Priority 3 — Improve lighting at low runtime cost

Recommended default:

- Bake static ambient occlusion and much of the static lighting into textures or vertex data during asset creation.
- Use a restrained environment/ambient contribution and one main directional light if the scene benefits from it.
- Keep real-time shadow casting limited to elements that visibly need it.
- Use simple contact-shadow decals/planes beneath moving agents rather than making every agent cast expensive dynamic shadows.
- Use emissive materials sparingly for meaningful active states: agent activity, server status, selected paths, and live displays.
- Avoid adding many small real-time point lights for desk lamps. Represent most lamps through baked illumination plus a small emissive bulb.

If static shadow maps are frozen, verify exactly which objects and lights are included. A frozen map will not automatically reflect moving agents or changed light/shadow-caster transforms. Dynamic agent shadows should use a separate strategy.

### Priority 4 — Improve asset and texture efficiency

Create and optimize source assets in Blender, then export GLB/GLTF.

Asset authoring guidelines:

- Put geometry detail into silhouettes and close-up focal objects first.
- Use bevels selectively on visible edges.
- Use normal maps, roughness variation, decals, and texture detail instead of modelling tiny screws, keys, vents, or labels as separate meshes when they are not visible at the target camera distance.
- Use texture atlases where several assets can share a material/atlas without creating awkward UV or mipmap artefacts.
- Use a consistent texel-density and texture-size policy.
- Use simple low-poly collision/picking proxies for complex props.
- Keep unique interactive details as separate objects only when they need independent behaviour.

Compression options:

- **Meshopt** or **Draco** for geometry delivery compression. Choose based on the loading/decoding pipeline and benchmark; compressed downloads do not automatically mean less GPU work after decoding.
- **KTX2/Basis Universal** for GPU-compressed textures where supported. Configure Three.js `KTX2Loader` and call `detectSupport(renderer)` before loading KTX2 textures.
- Resize textures to the actual visual requirement. A large 4K texture on a small distant monitor is usually wasteful.

Do not blindly apply every compression option to every asset. Inspect output quality, loading time, decode time, and GPU memory behaviour on target browsers.

### Priority 5 — Use level of detail and visibility intelligently

- Use simpler models for small/far-away objects when camera zoom or scene scale makes that worthwhile.
- Consider Three.js `LOD` or Drei's `<Detailed />` if the project uses R3F.
- For a mostly fixed isometric camera, prioritize screen-space importance over distance alone: an object may be close in world units but still occupy very few pixels.
- Group content by room or zone and hide zones that are definitely outside the active view, if the camera/view design supports it.
- Keep the world bounded and use frustum culling; verify that merged or instanced bounds are correct.
- Avoid introducing a complicated custom occlusion system unless profiling proves it is necessary.

### Priority 6 — Keep interactions inexpensive

- Raycast against dedicated simple hit meshes rather than detailed assets.
- Avoid raycasting every object on every pointer movement when no interaction is possible.
- If the scene contains complex static geometry and profiling shows raycasting is expensive, evaluate `three-mesh-bvh` or Drei's BVH helper.
- Keep clickable agent/workstation objects individually addressable even if nearby decorative geometry is batched.

### Priority 7 — Visual finishing, last

Add visual effects only after core rendering is stable:

- Subtle selective bloom on emissive elements only.
- Gentle color grading/tonemapping consistency.
- Good anti-aliasing appropriate to the renderer and device.
- Very subtle vignette only if it improves focus.

Avoid expensive depth of field, motion blur, screen-space reflections, and multiple full-screen passes as defaults. Compare visual impact against GPU frame time.

## 6. Visual design direction for this office

Preserve the existing office footprint and recognizable zones, then improve detail selectively.

### Architecture and floor

- Introduce subtle floor-tile variation, seams, edge trims, and restrained material roughness variation.
- Improve wall thickness, skirting, window frames, door frames, and partition supports.
- Give glass panels clear but subtle reflections/transparency and visible metal framing.
- Keep the floor readable; avoid excessive high-contrast texture noise.

### Workstations

- Add desk bevels, monitor bezels, keyboard/mouse silhouettes, chair armrests, and small accessories.
- Use a few authored workstation variants rather than a unique high-poly model for every desk.
- Use baked texture details for keyboards, vents, labels, and tiny controls.

### Server zone

- Create a small family of server-cabinet variants.
- Add readable front panels, restrained ventilation detail, rack rails, status LEDs, and limited cable detail.
- Animate only a few status indicators and fans where they communicate activity; do not animate every pixel or light.

### Agent characters

- Improve the robot's silhouette, materials, joints, face/display, and a few distinctive accessories.
- Prefer skeletal animation clips for idle, walk, work, scan, and celebrate states.
- Reuse one rig/animation set across variants where practical.
- Keep path planning and state decisions outside the per-frame rendering component. The renderer should receive destinations and animation states, then interpolate smoothly.

### Information displays

- Use textured planes or lightweight UI surfaces for mostly static screen content.
- Update screen textures/content only when the displayed information changes.
- Keep labels and detailed data in HTML panels where readability and accessibility matter.
- Use emissive accents, not large glowing surfaces everywhere.

### Palette and atmosphere

Use the existing dark charcoal/navy environment as the base. Introduce a limited accent palette: cyan/teal for active systems, warm amber for practical lights and highlights, and muted green for healthy/available states. Use emissive colour with restraint so activity signals remain meaningful.

## 7. Suggested libraries and when to use them

Do not install everything at once. Select only what aligns with the current architecture and measured needs.

| Library/tool | Role | Adoption guidance |
|---|---|---|
| Three.js | Core 3D renderer | Keep if already in use; required foundation |
| React Three Fiber | React renderer for Three.js | Use if the app is React-based and the scene benefits from declarative composition; not required for vanilla Three.js |
| Drei | R3F helpers such as instances, LOD, controls, and BVH utilities | Add only the helpers that solve a real problem |
| Blender | Model, UV, texture, bake lighting/AO, animate, export GLB | Recommended asset-authoring tool |
| glTF Transform | Inspect and optimize GLB/GLTF assets | Recommended build/asset pipeline tool |
| stats-gl | Runtime performance overlay | Recommended during profiling; can be development-only |
| Spector.js | Inspect WebGL frame commands and state | Use for targeted debugging, not as a production dependency |
| @react-three/postprocessing | Post-processing in R3F | Optional; add after baseline optimization |
| three-mesh-bvh | Accelerated raycasting/spatial queries | Optional; only if interaction profiling identifies raycasting as a bottleneck |

## 8. Suggested delivery phases

### Phase 1 — Baseline and bottleneck report

Deliverables:

- Architecture map of the existing scene.
- Reproducible performance test scenarios.
- Baseline FPS/frame-time observations and draw-call/triangle/texture/geometry counts.
- List of the top three measured bottlenecks, ranked by impact and confidence.
- No large refactor or new rendering framework.

Exit condition: the team can explain what is causing the stutter and has a repeatable way to measure improvement.

### Phase 2 — Render-loop and state cleanup

Tasks:

- Remove frame-frequency React state updates.
- Reuse objects in animation code and use delta-time-based movement.
- Separate high-frequency agent animation from low-frequency business state.
- Add activity-aware/on-demand rendering where compatible with the current renderer.
- Avoid unnecessary scene object creation/destruction.

Exit condition: idle office does not continuously consume rendering time unless the product intentionally has a continuous animation; agents still animate smoothly when active.

### Phase 3 — Static scene and batching

Tasks:

- Identify repeated geometries and materials.
- Implement instancing for the best candidates.
- Evaluate BatchedMesh for different geometries sharing compatible materials.
- Merge only suitable static geometry.
- Partition batches by room/zone and validate culling and picking.

Exit condition: fewer draw calls without regressions to object selection, transparency, or visibility.

### Phase 4 — Asset and lighting pipeline

Tasks:

- Create a small representative asset set in Blender.
- Bake static lighting/AO and validate colour and material quality in the browser.
- Add GLB inspection and optimization to the asset workflow.
- Evaluate geometry and texture compression independently.
- Add texture atlases only where they simplify material usage and remain visually sound.

Exit condition: representative assets look better while load time, texture memory, and runtime performance remain within the agreed budget.

### Phase 5 — Agent and world polish

Tasks:

- Improve the robot model and animation clips.
- Add a small set of meaningful activity animations and indicators.
- Improve office details in visible/high-value areas first.
- Add LOD only where projected size/camera movement justifies it.

Exit condition: the scene communicates live activity more clearly without making the idle scene heavier.

### Phase 6 — Visual finishing and adaptive quality

Tasks:

- Add subtle, selective post-processing if profiling allows.
- Establish quality tiers based on tested devices or measured frame performance.
- Adjust pixel ratio/effect quality conservatively; avoid oscillating quality changes.
- Verify scene behaviour on a lower-powered target device as well as the development machine.

Exit condition: quality remains attractive and frame pacing is predictable across the agreed device range.

## 9. Performance and quality acceptance criteria

Set final numeric budgets after Phase 1, because the current hardware target and scene complexity are not yet known. Use these as acceptance principles:

- The office is visually stable and smooth when idle; no unnecessary continuous render loop.
- Common agent movement remains smooth and uses delta-time-based animation.
- No React state update is triggered on every animation frame.
- No avoidable repeated allocations or asset reloads during normal operation.
- Draw calls, triangles, textures, and geometry counts are measured before and after key changes.
- The scene preserves click targets, hover states, agent-to-ticket relationships, and current product workflows.
- Visual comparisons use the same camera, viewport, and scenario.
- No new post-processing or shadow feature is accepted without a before/after frame-time comparison.
- Quality fallback is predictable and does not cause visible flicker or rapid quality oscillation.

Suggested starting product target: aim for a stable 60 FPS on the agreed primary desktop profile, while allowing a tested lower-quality path for weaker devices. Do not treat 60 FPS as a universal guarantee until the supported device/browser matrix is defined.

## 10. Guardrails for coding agents

When implementing this plan:

- Inspect the existing code and conventions first.
- Do not replace Three.js with another engine or migrate to R3F without an explicit architecture decision backed by a clear benefit.
- Do not redesign the whole office footprint unless a specific problem requires it.
- Do not add dependencies before explaining the problem they solve.
- Do not use placeholder geometry to silently replace current production assets.
- Do not remove current interactions, ticket/agent relationships, or accessibility behaviour.
- Keep each optimization isolated enough to benchmark and revert.
- Record before/after measurements and any visual trade-offs.
- Prefer a small proof of concept on one room or asset family before converting the entire world.
- Do not claim performance gains without measured evidence.

## 11. Master prompt for the implementation agent

Copy this prompt into the coding agent working in the repository:

> You are improving an existing isometric 3D Agent Office in this repository. Your goal is to increase visual quality while reducing avoidable rendering cost and stutter. Preserve the current product workflows, scene layout, interactions, and technology choices unless repository evidence demonstrates a concrete reason to change them.
>
> Start by inspecting the current renderer, scene graph, asset pipeline, animation loop, state subscriptions, and interaction/picking implementation. Do not modify files during the initial audit. Produce a concise report describing the existing architecture, likely bottlenecks, what you measured, and the three highest-value improvements. Include exact file paths and relevant code references.
>
> After the audit, propose a small, reversible implementation sequence. Prioritize eliminating unnecessary frame work, separating static and dynamic scene content, reusing assets/materials, and instancing genuinely repeated geometry. Consider baked lighting, optimized GLB/KTX2 assets, LOD, and post-processing only where appropriate. If this is a React application, evaluate React Three Fiber as an integration option, but do not migrate solely for performance.
>
> For every change, state the expected benefit, the measurement that will validate it, the visual/functional risks, and how to revert it. Implement one phase at a time. Run the relevant tests/build, compare against the captured baseline, and report actual results. Do not claim an improvement that was not measured.

## 12. Official references

- [React Three Fiber — Performance pitfalls](https://r3f.docs.pmnd.rs/advanced/pitfalls)
- [React Three Fiber — Scaling performance, demand rendering, and LOD](https://r3f.docs.pmnd.rs/advanced/scaling-performance)
- [Three.js — InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html)
- [Three.js — BatchedMesh](https://threejs.org/docs/pages/BatchedMesh.html)
- [Three.js — LOD](https://threejs.org/docs/pages/LOD.html)
- [Three.js — KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html)
- [Three.js — WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)
- [glTF Transform documentation](https://gltf-transform.dev/)
- [stats-gl](https://github.com/RenaudRohlinger/stats-gl)
- [Spector.js](https://spector.babylonjs.com/)
- [React Three Drei documentation](https://drei.docs.pmnd.rs/)
- [React Three Postprocessing documentation](https://react-postprocessing.docs.pmnd.rs/)

---

**Recommended first move:** give the master prompt to an agent and ask for the Phase 1 audit only. The highest-value next step is finding out whether the current stutter comes from the render loop, React/state updates, draw calls, shadows, textures, or asset loading. The visual upgrade should follow that evidence, not precede it.

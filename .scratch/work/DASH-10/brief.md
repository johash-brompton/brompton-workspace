<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-10`: Galaxy pieces made in Blender (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard-v2/src/galaxy, dashboard-v2/public/galaxy, galaxy-source/)`
> **Status**: `READY_TO_IMPLEMENT` (`8` GREEN / `0` RED Requirements)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` @ `ab6b381cfb4afbe398c395abdcd8d9254628699a` (HEAD = `origin/main`, `2026-12-17`)
> **Plan**: [`plan.md`](plan.md) has the steps. **Source**: the chat on 2026-12-17, [the grill log](grill-log.md) (D1-D6), [the shape research](research/stage-shapes.md) and [the mockups](mockup/). **Decision**: [ADR-006](../../../.wiki/decisions/ADR-006-galaxy-pieces-from-blender-layout-from-data.md).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For

The Galaxy is the 3D map in Dashboard V2. It has two views: System, which shows the code, and Workflow, which shows how a ticket moves through six stages on a road. Today every stage is the same shaded ball, distinguished only by colour and label. This ticket swaps the six stage balls for small tools made in Blender, the free 3D modelling program that already makes Brommie (DASH-9). Blender exports one `.glb` file (a single glTF file holding meshes and materials), and the dashboard draws the pieces from it.

The tools come from research into which pictures well-known icon sets use for each idea. Orient & learn is a compass, Refine & triage an upright clipboard with a glowing tick, Design a set square with a blueprint roll, Build a hammer, Review a magnifying glass, and Compound an open book. Each tool stands on the same round base, whose glowing rim in the stage's colour has small teeth like a chainring, the only bike detail. The soft coloured halo behind each stage stays, so zoomed out the road still reads as a line of lights.

Three smaller pieces follow. The two guardrails on the map (agents only read Jira, and agents never commit to product repos) get a gate model in the Safety layer. Blender bakes soft shadows into a small texture for each model, so they look solid at almost no cost. Finally, Blender paints a sky image in a light and a dark version, which replaces today's code-drawn nebula only if it looks better in both themes. Where things go never comes from Blender: every position still comes from the workflow data, so a layout change never leaves a model pointing at the wrong place. The repo planets for the System view moved to a later ticket (D6).

### 1.2 How the Dashboard Works Today (Codebase Reality)

The Galaxy lives in `dashboard-v2/src/galaxy/`, about 6,350 lines, built with React Three Fiber (the React wrapper around Three.js that V2 uses for 3D). The six stages come from `.wiki/workflow.json`, whose ids are `orient`, `refine`, `design`, `build`, `review` and `compound`. `scripts/workflow-galaxy-build.mjs:230-241` turns them into systems of kind `stage`. `scene-model.ts:471-482` then makes each one a star with radius 30 (stations get 22).

Each node is drawn by its own `Body` component, not an instanced mesh. A `Body` is a group holding a glow sprite, a core sphere and an invisible hit mesh for picking:

```tsx
// dashboard-v2/src/galaxy/Scene.tsx:859-863 @ ab6b381
<group ref={group}>
  <sprite ref={glow} material={glowMat} renderOrder={1} />
  <mesh ref={core} geometry={assets.sphere} material={mat} renderOrder={2} />
  {ringMat && <sprite ref={ring} material={ringMat} renderOrder={2} />}
  <mesh ref={hit} geometry={assets.moon} {...pickProps(n.id, h)}>
```

The Galaxy has **no scene lights**. Every body uses one custom shader that fakes a key light from the upper left, in view space, so a sphere looks the same from any side:

```glsl
// dashboard-v2/src/galaxy/Scene.tsx:492-494 @ ab6b381
vec3 L = normalize(vec3(-0.45, 0.5, 0.75));
float d = max(dot(n, L), 0.0);
vec3 planet = mix(col * 0.38, col, smoothstep(0.0, 0.65, d));
```

Focus and fading run through the same per-frame loop: `mat.uniforms.uOpacity.value = n.vis * n.dim`, and the core is scaled to `n.shown` (`Scene.tsx:829-855`). The guardrails are the two stations in `workflow.json` with a `fence` (`jira`, "Agents read only", and `repos`, "Agents never commit"). In the Safety layer they show as a dashed red DOM ring with a title (`Scene.tsx:1686`, `:1735-1737`). They're not 3D objects. The backdrop is a full-screen shader quad tinted by the theme colours, plus a `Points` starfield that follows the camera (`Scene.tsx:618-776`). Nothing in `src/galaxy` loads a `.glb` yet. Brommie already does: `GlbRobotMesh.tsx:66` uses drei's `useGLTF`, and `brommie-source/export_glb.py` refuses an export with a missing name.

```mermaid
flowchart LR
    Master["Galaxy-Blender master (.blend, outside workspace)"] -->|export script + name check| GLB["dashboard-v2/public/galaxy/*.glb"]
    WF[".wiki/workflow.json (stage ids, colours, fences)"] --> Build["workflow-galaxy-build.mjs"] --> Model["scene-model.ts: node positions"]
    GLB -->|useGLTF, clone per stage id| Body["Body: core swapped for tool"]
    Model -->|position, n.shown, n.vis * n.dim| Body
    Body --> Halo["glow sprite (kept, D2)"]
    Body --> Shade["Galaxy fake-light shader + baked AO texture"]
    Model -->|fence stations, Safety layer| Gate["gate model + existing red ring"]
    Theme["theme tokens"] --> Sky["painted sky, light or dark"]
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: the Galaxy draws each stage as a shaded ball in its own `Body` group. Brommie already proved the Blender → `.glb` → drei pipeline and the name-checked export.
- **Point 2 (What we are changing surgically)**: only the core sphere of the six stage bodies is swapped for a Blender tool. The halo, labels, picking, focus and positions stay exactly as they are. Gates, baked shading and the sky follow as separate steps.
- **Point 3 (What is blocked or needs confirmation)**: nothing. D1-D6 are settled, and the ADR records the pieces-versus-layout split.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: drei `useGLTF` (rung 5, already used by Brommie). The Galaxy's own fake-light shader `BODY_FRAG` for tool shading (rung 3), so no scene lights are added and the tools match the existing look. The `Body` per-frame loop for opacity and scale (rung 3). The pattern of `brommie-source/export_glb.py` for the name check (rung 3).
- **Alternative we rejected & why**: scene lights with standard glTF materials would add a lighting setup the Galaxy has never needed, and the tools would look different from the rest of the map. Laying out the map in Blender would go stale with the next `workflow.json` change. Camera paths from Blender would point at empty space for the same reason (D5).
- **System invariants protected**: positions, focus, picking, tours and labels come from data and code exactly as today. `?galaxyAssets=code` brings back the balls at any time. Dashboard V1 (`dashboard/public/galaxy-view.js`) is not touched. The default render tier must hold 60 fps with no hitch.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"What happens when someone adds a seventh stage to `workflow.json`?"***
   - **Your Answer**: *"It shows as today's ball, because tools are picked by stage id and an unknown id falls back to the sphere. It gets a tool once someone models one in Blender and re-exports."*
2. **Q: *"If someone changes a stage colour in `workflow.json`, does the tool follow?"***
   - **Your Answer**: *"Yes. The base rim and the tool's accent material are recoloured from `n.color` at runtime. Only the steel, paper and wood finishes are fixed in Blender."*
3. **Q: *"Will this slow the dashboard down?"***
   - **Your Answer**: *"Six small models add a handful of draw calls, and the baked shading is one texture each. Step 1 measures triangles, draw calls and frame time on the default tier before anything else is added."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior**: the developer's answers in chat on 2026-12-17 (D1-D6 in `grill-log.md`).
> - **Current Codebase Reality**: verified at `brompton-workspace` @ `ab6b381`.
> - **Working Fallback / Colleague Recommendation**: the settled reading, plus colleague recommendations marked as such.

| # | Requested Behavior | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | The six stages show the workshop-bench tools on a shared base: compass, clipboard, set square plus roll, hammer, loupe, open book (D1). | Each stage is a `Body` whose `core` is a sphere (`Scene.tsx:796-869`). Stage ids are fixed in `.wiki/workflow.json`. | Feasible: drei `useGLTF` is installed and in use. | `Scene.tsx` `Body` only. Stations, domains, moons and comets are unchanged. | Pick the tool by `n.id`. An unknown id keeps the sphere. Confirmed with the developer: the other stations (You, Dashboard, Jira and so on) stay spheres in this ticket. | `GREEN` |
| **R2** | The soft coloured halo stays behind each tool (D2). | The `corona` sprite and its pulse, scale and opacity live at `Scene.tsx:806-815`, `:847-849`. | Feasible | None: the sprite is untouched. | Scale the tool from `n.shown` so it sits inside today's halo. | `GREEN` |
| **R3** | Tools follow focus, fading and the stage colour like today's balls (D1, D2). | `uOpacity = n.vis * n.dim`, colour from `n.color` (`Scene.tsx:805`, `:839`). No scene lights. | Feasible: give tool meshes a `BODY_FRAG`-style shader with per-material colour and opacity. | `Scene.tsx` shader code. | Named materials `accent` (recoloured from `n.color`), `steel`, `paper`, `wood`, `dark` and `glow`. | `GREEN` |
| **R4** | The two guardrail stations get a gate model in the Safety layer. The red dashed ring and title stay (plan step 2). | The fences are DOM `Ring`s on `jira` and `repos`, shown only when `layer === 'safety'` (`Scene.tsx:1686`, `:1735-1737`). | Feasible | `Scene.tsx` station `Body` for fenced nodes. | The gate appears and fades with the Safety layer. Its colour is `SCENE.fence`. | `GREEN` |
| **R5** | Soft shading is baked in Blender into one small texture per model (plan step 3). | No textures are used on bodies today. | Feasible: the baked AO multiplies the fake-light result. | Tool shader only. | One texture per model, size measured. It's dropped if the default tier misses 60 fps. | `GREEN` |
| **R6** | A painted sky from Blender, light and dark, replaces the nebula and `Points` layer only if it beats them in both themes (plan step 4). | The nebula shader uses theme uniforms. The starfield follows the camera (`Scene.tsx:618-776`). | Feasible | `Backdrop`, `Starfield` | Two equirectangular images chosen by theme. If either theme looks worse, step 4 stops and the code sky stays. | `GREEN` |
| **R7** | The master is in `C:\Users\johash.perera\Galaxy-Blender\` with dated copies. Exports go to `dashboard-v2/public/galaxy/`. `galaxy-source/README.md` has the name list, and the export script refuses a `.glb` with a missing name (D3). | `dashboard-v2/public/brommie/` and `brommie-source/` show the pattern. `public/galaxy/` and `galaxy-source/` don't exist. | Feasible | New folders and one script. | Node names `tool_orient` … `tool_compound` and `gate`, plus the material names in R3. | `GREEN` |
| **R8** | Tours stay in code (D5). Planets move to a later ticket (D6). Each step leaves the Galaxy working behind `?galaxyAssets=code`. Done is the developer's call from dark and light screenshots. | The tour director is at `Scene.tsx:248-314`. No tests cover `src/galaxy` rendering. | Feasible | None | `npm run build` in `dashboard-v2` still type-checks. Measure draw calls and frame time per step. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled

- **Stage look**: the workshop-bench tools on a chainring-rim base. Decided by developer, 2026-12-17 (D1).
- **Halo kept**: drawn by the existing glow sprite, not baked. Decided by developer, 2026-12-17 (D2).
- **Master location**: `Galaxy-Blender\`, outside the workspace, with dated copies. Decided by developer, 2026-12-17 (D3).
- **Mockup first**: done before refinement. Decided by developer, 2026-12-17 (D4).
- **Tours stay in code**: decided by developer, 2026-12-17 (D5).
- **Planets later**: a separate ticket. Decided by developer, 2026-12-17 (D6).
- **Shading uses the Galaxy's own fake-light shader, with no scene lights added**: colleague recommendation, confirmed by developer, 2026-12-17 ("Both are fine"). Recorded in ADR-006.
- **Only the six stages get tools, and other stations stay spheres**: colleague recommendation, confirmed by developer, 2026-12-17 ("Both are fine"). It narrows the plan's original "one station model".

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None.

---

## 5. Not Yet Known (measure in step 1)

- Triangles, draw calls and file size for the tool set. The mockup models were not built to a budget. Each tool needs simplifying before export.
- Frame time on the default tier on the developer's Intel integrated GPU, with all six tools on screen.
- Whether the unlabelled recognition test with five developers changes any shape. The research recommends it, and it hasn't been run.

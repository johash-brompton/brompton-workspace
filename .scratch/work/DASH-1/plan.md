# DASH-1 plan: Agent Office view in the dashboard

> **Status**: Phase 1 done (Office tab live, 2026-11-13). Next: Phase 2.
> **Where the work happens**: the workspace repo (`dashboard/`), in IDE chats on a `workflow/dash-1-<phase>` branch cut from an up-to-date `main`, one PR per phase, `npm test` green before merge (AGENTS.md §5, workspace-repo rules). This is not `/implement-ticket` work: that skill is for the product repositories.
> **Reference mockup**: `mockup/agent-office.html` in this folder. `mockup/README.md` says how to run it.
> **Verified Codebase**: `brompton-workspace` `main` @ `c89e383` (2026-11-13)

## How to use this plan across sessions

1. Open a new chat, say "Continue DASH-1", and point it at this file and `brief.md`.
2. The chat reads **Session log** (bottom of this file), takes the first phase whose status is `todo`, and works only on that phase's checklist.
3. Every phase ends shippable: tests green, a screenshot of the Office view in both themes, a PR merged to `main`, then one new line in **Session log** and the phase status flipped to `done`.
4. Open decisions sit in **Decisions**. A phase that needs one stops and asks before it builds around a guess.
5. The developer likes a mockup before visual work. For Phases 3 and 4, update `mockup/agent-office.html` first, get a yes, then port.

## Where it plugs in (Codebase Reality @ `c89e383`)

| What | Where | Why it matters here |
| :--- | :--- | :--- |
| View switcher and panels | `dashboard/public/index.html:35-58` (nav), `:306` (`view-galaxy` panel), `dashboard/public/app.js:4185` (`switchView`) | The Office becomes one more view next to Galaxy. |
| Three.js import map | `dashboard/public/index.html:544-555`, served by `dashboard/server.mjs:2013-2024` from `node_modules/three` r186 | No vendored copies: the view imports `three` and `three/addons/*` like `galaxy-view.js` does. |
| Brommie | `createAgentRobotMesh` export, `dashboard/public/robot-companion.js:717`; API `setState`/`setAction`/`setRole`/`setStatus`/`setFold`/`setTheme`/`wave`/`update` around `:1555-1660` | The real robot, unchanged. The mockup already drives it this way. |
| Render budget | `dashboard/public/robot-render-policy.js` (tiers, DPR caps), `.wiki/architecture/dashboard-robot.md` (draw-call budget 90 per robot, 16.7 ms frame gate) | Every Brommie in the Office must stay inside these numbers. |
| Controls precedent | `dashboard/public/galaxy-view.js:6` and `:397` (`OrbitControls`) | `MapControls` from the same addons folder gives pan, zoom and rotate. |
| Live agents | SSE `GET /api/events` (`dashboard/server.mjs:1650-1664`) sends `agent-state-updated`; `GET /api/agents` (`:1684`); the client listens in `app.js:5128-5150` | One stream drives every Brommie in the Office. |
| Skill → zone map | `SKILL_AGENT_PROFILE` and `ZONE_ROLE`, `dashboard/session-model.mjs:19-41` (zones `refinement-studio`, `spec-forge`, `test-arena`, `wiki-library`, `codebase-vault`, `idle-lounge`) | The rooms are these zones, made visible. Phase 6 extends the map rather than inventing a second one. |
| Workspace data | `GET /api/overview` (`dashboard/server.mjs:1667-1681`: tickets, wiki and Layer 3 health), `GET /api/security` (`:1970`) | Most of what the room boards show is already served; `mockup/build-office-data.mjs` lists the rest. |
| Post-processing | `node_modules/three/examples/jsm/postprocessing/` has `EffectComposer`, `RenderPass`, `GTAOPass`, `SSAOPass`, `UnrealBloomPass`, `SMAAPass`, `OutputPass`, `BokehPass`; `lights/RectAreaLightUniformsLib.js`; `environments/RoomEnvironment.js` | Everything Phase 3 needs is installed already. No new dependency. |

## Phases

### Phase 1: Office tab with the mockup ported (status: `done`)
Goal: the approved mockup runs inside the dashboard as an **Office** view, on the dashboard's own Three.js and Brommie, with the scripted run behind a demo flag.
- [x] Add the nav tab and `view-office` panel (`index.html`). `switchView` needed no change: it already fires `workspace-view`, which `office-view.js` listens to.
- [x] Split the mockup into modules under `dashboard/public/office/`: `office-layout.js` (pure: room rectangles, doors, corridor, spots, routes; no Three.js), `office-scene.js` (renderer, camera, lights, shell), `office-rooms.js` (one builder per room), `office-displays.js` (canvas boards), `office-view.js` (entry, loop, theme, visibility pause).
- [x] Import Brommie from `/robot-companion.js`; delete nothing from the robot module.
- [x] Keep the scripted run, shown only with `?officeDemo=1`, until Phase 6 feeds real sessions. Without the flag Brommie rests folded on the Lounge pad.
- [x] Lazy-start: build the scene the first time the tab opens; stop the loop when the tab is hidden or another view is active (`document.hidden`, view switch).
- [x] Follow `data-theme` from the dashboard instead of the mockup's own toggle.
- [x] Tests: `dashboard/office-layout.test.mjs` checks that every room has a door on the corridor, no two rooms overlap, every route from every room to every other stays on the corridor or inside the two rooms, and every spot sits inside its room. Add it to the `npm test` list.
- [x] Board data for now: `office-data.js` shapes `/api/overview` and `/api/security` in the browser; `server.mjs` adds `status` and `openClaims` to each wiki file so the library can count trust states. `dashboard/office-data.test.mjs` covers it. Phase 5 still owns `GET /api/office` and live repaints.
- **Done when**: the Office tab shows all eight rooms and Brommie in dark and light, the demo run plays end to end, other views are unaffected, and `npm test` passes.

### Phase 2: Camera and navigation controls (status: `todo`)
Goal: move around the office as freely as a strategy-game map, without losing the iso look.
- [ ] **Pan**: drag with the left mouse button or the middle button, arrow keys and WASD, and two-finger drag on a trackpad. Clamp the target to the floor plate plus a small margin.
- [ ] **Zoom**: the wheel zooms toward the cursor, as do pinch, `+`/`-` and a zoom slider. Limits run from about 0.7× (whole office with margin) to about 5× (a single desk). Ease the zoom.
- [ ] **Rotate**: Q/E or buttons snap the view by 90°. When the view turns, fade out the two outer walls that face the camera, so the cutaway keeps working from every side. Optionally, holding Alt and dragging tilts the elevation between about 25° and 50°, then springs back.
- [ ] **Focus**: click a room to frame it. Number keys 1–8 jump to rooms, Esc or Home returns to the overview, and double-clicking Brommie follows it.
- [ ] **Follow mode**: the camera tracks the active Brommie at the current zoom. Any manual pan turns follow off, and a "Following" chip shows it.
- [ ] **Room switcher**: a compact control with the eight room names and a mini floor plan that marks Brommie's room. It replaces the floating labels for navigation, so the view stays clean.
- [ ] **Saved view**: remember the last camera position, zoom and rotation in `localStorage`, wrapped in try/catch.
- [ ] **Help**: `?` opens a small sheet of shortcuts.
- [ ] **Reduced motion**: if the reduced-motion preference is set, every move snaps instead of easing.
- [ ] Tests: the pure camera maths in `office-camera.js` (clamping, zoom-to-cursor, snap angles, room framing) with unit tests.
- **Done when**: every control works by mouse, keyboard and trackpad, the camera can't leave the office, and rotating keeps every room readable.

### Phase 3: Game-engine visual pass: materials, light, post-processing (status: `todo`, mockup first)
Goal: the office reads like a real-time game scene, with surfaces that have texture and light that falls the way it does in a game engine, still in dashboard colours.
- [ ] **Material library** (`office-materials.js`): procedural PBR textures drawn once on canvas and cached, each with albedo, normal and roughness maps.
  - polished concrete floor with micro-variation and soft seams
  - brushed aluminium, with a separate anodised dark version
  - oak veneer for shelves and tables
  - fabric weave for chairs, sofa and rugs
  - frosted and clear glass with edge tint
  - matte painted walls with a faint roller texture
  - rubber and leather trims
  - Both themes reuse the same maps and only change the base colour.
- [ ] **Lighting**:
  - a `RectAreaLight` ceiling panel per room, replacing the point lights
  - a window light with a soft sun angle and long shadows
  - VSM or PCSS soft shadows from a single shadow light
  - contact shadows under furniture
  - emissive screens and LEDs that light their surroundings slightly
- [ ] **Post-processing** (`office-post.js`) with `EffectComposer`:
  - `GTAOPass` for ambient occlusion in corners and under desks
  - `UnrealBloomPass` limited to emissive layers (screens, LEDs, door lights, Brommie's eyes); the dashboard's own robot stage avoids bloom, so keep it selective
  - `SMAAPass`
  - `OutputPass` for tone mapping
  - optional `BokehPass` tilt-shift when zoomed in
  - a soft vignette
- [ ] **Quality tiers** (Low / Medium / High / Auto) in the same style as `robot-render-policy.js`:
  - Auto steps down when the 95th-percentile frame time stays over 16.7 ms for 3 seconds.
  - Low turns post-processing off and caps the device pixel ratio at 1.
- [ ] **Performance harness**: `?officeBench=1` records 95th-percentile frame time, draw calls, triangles and programs, the same way `?robotBench` does.
- [ ] Update `mockup/agent-office.html` with one fully textured room first, then get the developer's yes before porting.
- **Done when**: the developer approves the look, High holds 60 fps on the dev laptop with 3 Brommies at overview zoom, and the bench numbers go in the session log.

### Phase 4: Room detail pass (status: `todo`, mockup first; one or two rooms per session)
Goal: each room looks lived in and specific to its job, and every prop either carries information or quietly adds atmosphere. The checklist per room:
- [ ] **Wiki Library**:
  - a ladder on a rail
  - wall sconces
  - books with title spines; a hover tooltip on a book shows the page path and its status
  - the log book's pages turn when `LOG.md` changes
  - a card catalogue drawer for `INDEX.md`
- [ ] **Refinement Studio**:
  - a second board for the grill-ticket interview
  - a desk lamp, notebooks and pens
  - sticky notes animate when a PO question is answered (the count goes down)
  - a glass jar of question cards that fills and empties with the open-question count
- [ ] **Spec Forge**:
  - a large-format plotter that "prints" when `agent-tech-spec.md` is written
  - a pin board of blueprint sheets
  - a dimension ruler on the drafting table
- [ ] **Workflow Lab**:
  - a server cabinet for the hooks, with lights for `guard-shell`, `guard-scope`, `guard-mcp` and telemetry
  - a rule printer for `AGENTS.md` changes
  - PR cards on a rail for open workspace PRs
- [ ] **Security Lab**:
  - cable trays and blinking patch panels
  - a scan in progress shown on the arch
  - a clipboard of SEC tickets
  - a fire-safe holding `devops-ownership.json`, locked while approval is missing
- [ ] **Workshop**:
  - a pegboard of tools
  - a 3D printer for builds
  - a test rig that streams red and green test bars
  - a parts bin holding one box per file in the current diff
- [ ] **Review Room**:
  - a second screen for the two reviewers' findings
  - a printed checklist on the table
  - a gavel or stamp that "stamps" PASSED, FIXES_APPLIED or BLOCKED from `seniorReview.verdict`
- [ ] **Lounge**:
  - a coffee machine that brews while Brommie rests
  - a stand-up board for today's `/daily-update`
  - a notification bell that rings with the dashboard's bell count
  - a window bench
- **Done when**: each room passes a "glance test" with the developer: they can say what that room's state is without reading any text.

### Phase 5: Live workspace data in the rooms (status: `todo`; can run alongside Phases 3–4, different files)
Goal: the boards show the workspace as it is now, not as a snapshot.
- [ ] Port `mockup/build-office-data.mjs` into `dashboard/office-data.mjs`, reusing `listAllTickets` and the wiki health code already behind `/api/overview` instead of re-reading files. Serve it as `GET /api/office`.
- [ ] Repaint only the boards whose data changed when the SSE stream sends `workspace-updated` (`app.js:5148`).
- [ ] Unit tests with fixtures: stage counts, open PO question totals, rule budgets, security tiers, a drifted page count, an empty workspace.
- [ ] Every number on a board can be clicked through to the existing view that owns it: a ticket card opens the ticket drawer, the plaque opens the Knowledge base, a rack opens Security.
- **Done when**: changing a manifest or a wiki page updates the right board within a few seconds without a reload, and the Office numbers match the other views.

### Phase 6: Live agents drive Brommie (status: `todo`)
Goal: real sessions walk the office: each live chat is a Brommie, and subagents are helper Brommies.
- [ ] Map skills to rooms by extending `SKILL_AGENT_PROFILE` zones in `session-model.mjs`:
  - split `test-arena` into `workshop` and `review-room`
  - add `security-lab` and `workflow-lab`
  - keep the role colours
  - update the zone tests
- [ ] Map files to rooms: `.wiki/` paths send Brommie to the Library; the current skill's room covers everything else.
- [ ] One Brommie per session (up to `MAX_SESSIONS`) and one helper per subagent, using the same pairing the robot pod already uses. Brommies avoid each other with simple separation steering.
- [ ] Approval waiting walks Brommie to the front glass. The status lamp follows `lampForStatus`.
- [ ] Hover a Brommie for its session card. Click it to follow, and use the existing robot menu actions.
- [ ] **Spike first, then build**: can a guard denial be told apart from an ordinary tool failure (`postToolUseFailure`) in the hook payload? Only if yes, add the red Workshop door. See brief Bucket B.
- [ ] Remove `?officeDemo=1` from the default path. Keep the demo for screenshots and tests.
- **Done when**: starting `/refine-story` in a real chat makes a Brommie walk to the Refinement Studio within a second or two, and two chats show two Brommies.

### Phase 7: Hardening, accessibility, docs (status: `todo`)
- [ ] **Accessibility and fallback**:
  - keyboard reachability for every control
  - an `aria-live` caption that reads the current activity
  - a flat 2D floor-plan fallback when WebGL fails, like the robot's flat canvas fallback
- [ ] **Performance**: check the budget again with 8 sessions. Dispose of GPU resources when the view is left for good.
- [ ] **Docs**:
  - a new wiki page `.wiki/architecture/dashboard-agent-office.md` with frontmatter and citations
  - an `INDEX.md` row
  - a `LOG.md` entry
  - the `USAGE_GUIDE.md` dashboard section, with a humanizer pass because it's prose
- [ ] Run `/senior-review`-style self-check of the whole feature against this plan.
- **Done when**: the docs are merged, the bench numbers are recorded, and the developer can use the Office as their default view.

## Decisions

| ID | Question | Recommendation | Status |
| :--- | :--- | :--- | :--- |
| D1 | Does the Office become the default view, or sit as a tab next to Galaxy? | Start as a tab. Make it the default after Phase 6, once it shows real sessions. | open |
| D2 | Implementation and review both use the auditor green on the dashboard. Give review its own colour? | Keep the dashboard's role colours for Brommie. Give the Review Room its own room accent (teal, the teacher colour is taken, so a muted green-teal) only on the door light and floor plate. | open |
| D3 | Textures: procedural (drawn in code) or image assets checked into the repo? | Procedural. No downloads, no licences, theme-friendly, and small. Revisit only if a material can't look right procedurally. | open |
| D4 | Bloom and tilt-shift by default? | Bloom on at Medium and High, limited to emissive objects. Tilt-shift off by default, as a toggle. | open |
| D5 | Rotation: 90° snaps only, or free orbit? | Snaps, plus a temporary Alt-drag tilt. Free orbit breaks the cutaway walls and the "learn the map" goal. | open |
| D6 | Do the floating robot pods on other views stay once the Office shows live sessions? | Keep them. The Office is a view; the pods follow you everywhere. Revisit after Phase 6. | open |

## Risks

- **Frame budget.** Eight full Brommies already cost about 90 draw calls each, before the room geometry and post-processing are added. Mitigations:
  - instancing for repeated props
  - merged static geometry per room
  - quality tiers
  - helper detail for Brommies far from the camera
- **Scope creep.** Each phase ships and gets used before the next starts. Phase 4 is split by room for the same reason.
- **Distraction.** Ambient motion stays subtle; strong motion is reserved for approval waits and errors. Reduced motion is honoured everywhere.
- **Two maps.** Galaxy and the Office both draw the platform. The Office is about the work: tickets, skills and agents. Galaxy is about the code. Cross-link them, but don't merge them.

## Session log

| Date | Phase | What happened | PR | Notes for the next session |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-13 | 0 | Concept reviewed; three mockups (`city.html` rejected as too dense, `agent-room.html` single room, `agent-office.html` approved). Rooms named on the floor, boards fed by real workspace data. Ticket and plan created. | none | Start Phase 1. The approved mockup is in `mockup/`. The developer wants more pan/zoom controls (Phase 2) and a game-engine look with surface textures (Phase 3). |
| 2026-11-13 | 1 | Mockup ported to `dashboard/public/office/` (layout, data, displays, scene, rooms, view, css) as an **Office** tab next to Galaxy. Real Brommie, dashboard theme, lazy start, loop stops on other views and hidden tabs. Demo run checked end to end in the browser (17 steps, approval, two helpers); dark and light screenshots taken. Layout and data tests added to `npm test`; suite green. | PR_PLACEHOLDER | Start Phase 2. Overview renders about 877 draw calls and 176k triangles with one Brommie, far over the budget, because nothing is merged or instanced yet: Phase 3 must merge static geometry per room. The floating robot pod sits over the Office title top-left (D6); Phase 2's room switcher should avoid that corner. The Lounge TV footer shows the latest `LOG.md` entry, since the browser has no git log. |

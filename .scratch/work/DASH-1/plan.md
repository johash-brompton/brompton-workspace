# DASH-1 plan: Agent Office view in the dashboard

> **Status**: Phase 3 built (game-engine visual pass, 2026-11-13); its last check, 60 fps on the dev laptop with the pane visible, is still open. Next: that check, then Phase 4 (mockup first) or Phase 5.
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

### Phase 2: Camera and navigation controls (status: `done`)
Goal: move around the office as freely as a strategy-game map, without losing the iso look.
- [x] **Pan**: drag with the left or middle button, arrow keys and WASD, two-finger swipe on a trackpad, one-finger drag on touch. The target is clamped to the floor plate plus 2 m.
- [x] **Zoom**: wheel, pinch (trackpad `ctrlKey` wheel or two touch points), `+`/`-` and a log-scale slider, all toward the cursor where there is one. Limits 0.7× to 5×, eased.
- [x] **Rotate**: Q/E and two buttons snap by 90°. The scene now has four outer walls; the two whose outward normal faces the camera lower to a curb, and windows plus anything hung high on that wall (the Spec Forge wall screen) hide with it. Alt-drag tilts between 25° and 50° and springs back to 33° on release. Floor name plates turn so they read upright from every quarter.
- [x] **Focus**: click a room (a press that moved under 4 px), number keys 1–8, Esc or Home for the overview, double-click Brommie to follow. `frameRoom` fits the whole room from any quarter.
- [x] **Follow mode**: the camera tracks Brommie; any manual pan or zoom-at-cursor turns it off. A "Following Brommie ×" chip sits in the top bar and the crumb reads "Brommie".
- [x] **Room switcher**: `office-controls.js` adds a mini floor plan (short room names, numbers, door colours, Brommie's dot, the visible-floor outline) with the camera toolbar under it. Bottom-left on wide panels; under the top bar at the right when the panel is 1180 px or narrower, so the caption keeps the bottom and the robot pod keeps the top-left.
- [x] **Saved view**: `localStorage` key `brompton.office.view.v1` (target, zoom, quarter), validated and clamped by `parseSavedView`, every read and write in try/catch.
- [x] **Help**: `?` opens the shortcut sheet. The dashboard's global `?` (Commands drawer) now skips the Office view (`app.js` `handleGlobalShortcuts`).
- [x] **Reduced motion**: camera, turn and wall moves snap.
- [x] Tests: `dashboard/office-camera.test.mjs` (18 tests: quarter angles, orthonormal axes, clamps, pan follows the pointer and zoom keeps the cursor point fixed from all four quarters, room framing fits every room from every quarter, wall drop per quarter, plate poses, number keys, saved-view parsing). Added to `npm test`.
- **Done when**: every control works by mouse, keyboard and trackpad, the camera can't leave the office, and rotating keeps every room readable.

### Phase 3: Game-engine visual pass: materials, light, post-processing (status: `built`; 60 fps check on the dev laptop open)
Goal: the office reads like a real-time game scene, with surfaces that have texture and light that falls the way it does in a game engine, still in dashboard colours.
- [x] **Material library** (`office-materials.js`): procedural PBR textures drawn once on canvas and cached, each with albedo, normal and roughness maps. Port: one texture per recipe (each kind's tiling is baked into its UVs, so no per-kind copies), 4×4 placeholders at start so shaders compile once, and the real maps drawn in `office-maps-worker.js`, a Web Worker, with idle slices as the fallback.
  - polished concrete floor with micro-variation and soft seams
  - brushed aluminium, with a separate anodised dark version
  - oak veneer for shelves and tables
  - fabric weave for chairs, sofa and rugs
  - frosted and clear glass with edge tint
  - matte painted walls with a faint roller texture
  - rubber and leather trims
  - Both themes reuse the same maps and only change the base colour.
- [x] **Lighting** (VSM on High, PCF below it; the sun comes from the back-left, the outer walls cast no shadow, and window light is drawn on the floor):
  - a `RectAreaLight` ceiling panel per room, replacing the point lights
  - a window light with a soft sun angle and long shadows
  - VSM or PCSS soft shadows from a single shadow light
  - contact shadows under furniture
  - emissive screens and LEDs that light their surroundings slightly
- [x] **Post-processing** (`office-post.js`) with `EffectComposer`. One pipeline per tier, disposed on a tier change. Tilt-shift uses three's `HorizontalTiltShiftShader`/`VerticalTiltShiftShader` instead of `BokehPass` (cheaper, made for this view). The bloom pass skips static scenery that doesn't emit; Brommies draw black there so their eyes never glow through the head:
  - `GTAOPass` for ambient occlusion in corners and under desks
  - `UnrealBloomPass` limited to emissive layers (screens, LEDs, door lights, Brommie's eyes); the dashboard's own robot stage avoids bloom, so keep it selective
  - `SMAAPass`
  - `OutputPass` for tone mapping
  - optional `BokehPass` tilt-shift when zoomed in
  - a soft vignette
- [x] **Quality tiers** (Low / Medium / High / Auto) in `office-quality.js`, the same style as `robot-render-policy.js`, with a quality menu saved under `brompton.office.quality.v1`. Smoothness comes before detail (D7). Brommies cast sun shadows on High only; below that their soft blob stands in. three r186 removed `PCFSoftShadowMap`, so Low and Medium use `PCFShadowMap`:
  - Auto starts at Medium, never climbs to High by itself, and steps down one tier when the 95th-percentile frame interval stays over 16.7 ms (+2 ms vsync jitter) for 1 second. It never steps back up.
  - Medium is the default: bloom, SMAA, PCF soft shadows, device pixel ratio capped at 1. High (ambient occlusion, VSM shadows, native pixel ratio) is opt-in from the quality menu.
  - Low turns post-processing off and caps the device pixel ratio at 1.
  - No hitch on a tier change: compile every tier's shaders up front (`renderer.compileAsync`), build the procedural maps in idle chunks after the first frame (the mockup freezes for about 1 s), and free the post-processing, AO and VSM buffers a lower tier doesn't use (the mockup keeps them all allocated).
  - Merge static geometry per room before the port ships. The mockup draws 2,438 calls on Medium and 3,849 on High with 3 Brommies.
- [x] **Static merge** (`office-merge.js`): one mesh per room, material and shadow flags; walls, wall mounts, picked floors, plates and animated parts stay apart.
- [x] **Performance harness**: `?officeBench=1` shows tier, 95th-percentile frame time, draw calls, triangles, programs, boot times, the merge count and the map build; `?bots=3` parks extra Brommies; `__office.measure()` renders each tier GPU-synced and counts its GPU memory.
- [x] Update `mockup/agent-office.html` with one fully textured room first, then get the developer's yes before porting. (Approved 2026-11-13.)
- [x] Tests: `dashboard/office-quality.test.mjs` (tiers, Auto, pixel ratio, bloom gate) and `dashboard/office-merge.test.mjs` (merge keeps bounds, keeps what must stay apart, maps are deterministic and in range). Both in `npm test`.
- **Done when**: the developer approves the look, the default (Auto, starting at Medium) holds 60 fps with no visible hitch on the dev laptop (Intel integrated graphics) with 3 Brommies at overview zoom, and the bench numbers go in the session log. High is measured and recorded but not gated.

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
| D5 | Rotation: 90° snaps only, or free orbit? | Snaps, plus a temporary Alt-drag tilt. Free orbit breaks the cutaway walls and the "learn the map" goal. | built as recommended in Phase 2; developer to confirm |
| D6 | Do the floating robot pods on other views stay once the Office shows live sessions? | Keep them. The Office is a view; the pods follow you everywhere. Revisit after Phase 6. | open |
| D7 | Smoothness or detail when they conflict? | Smoothness. Auto starts at Medium and drops fast; High is opt-in. Mockup cost with 3 Brommies at 1.5× display scaling: Low ~125 MB GPU memory, Medium ~415 MB, High ~530 MB, and High does about 2–3× Phase 1's GPU work per frame. | decided by the developer, 2026-11-13 |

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
| 2026-11-13 | 1 | Mockup ported to `dashboard/public/office/` (layout, data, displays, scene, rooms, view, css) as an **Office** tab next to Galaxy. Real Brommie, dashboard theme, lazy start, loop stops on other views and hidden tabs. Demo run checked end to end in the browser (17 steps, approval, two helpers); dark and light screenshots taken. Layout and data tests added to `npm test`; suite green. | #63 | Start Phase 2. Overview renders about 877 draw calls and 176k triangles with one Brommie, far over the budget, because nothing is merged or instanced yet: Phase 3 must merge static geometry per room. The floating robot pod sits over the Office title top-left (D6); Phase 2's room switcher should avoid that corner. The Lounge TV footer shows the latest `LOG.md` entry, since the browser has no git log. |
| 2026-11-13 | 2 | `office-camera.js` (pure camera maths) and `office-controls.js` (input, room switcher, help, saved view) added; the scene camera now orbits by yaw and pitch, four outer walls lower when they face the camera, plates turn per quarter. Checked in the browser: wheel zoom to cursor, drag pan, Q/E all four quarters, Alt tilt and spring-back, map click focus, double-click follow, saved view restored after reload, `?` sheet, light and dark, demo run with follow from quarter 3. `npm test` green. | see PR | Seen from quarters 1–3, the boards and TVs show their backs, because they face the quarter-0 camera. Phase 4 can decide whether some boards turn or get a second face. The `+` key in the browser tool's key action didn't register, but a dispatched `+` did. The overview now looks at desk height (0.9 m, was 1.8 m), so the office sits slightly lower in frame. Start Phase 3 with the mockup, or Phase 5. |
| 2026-11-13 | 3 | Mockup approved, then ported: `office-materials.js` (+ `office-maps-worker.js`), `office-post.js`, `office-quality.js`, `office-merge.js`; scene and rooms get the textured surfaces, room light panels, sun, contact shadows, window light and screen spill. Bench with 3 Brommies at overview, headless Chrome on the dev laptop's Intel graphics, panel 1578×750: draw calls Low 600 / Medium 901 / High 2,319 (mockup 1,309 / 2,438 / 3,849); GPU memory about 77 / 182 / 245 MB; world meshes 410 → 247 after the merge; boot 1.9 s to first frame (0.8 load, 0.8 build, 0.2 compile); maps built in the worker in about 1 s with the longest main-thread step 6–9 ms. Checked both themes, Medium/High/Low, a turned quarter, no console errors. `npm test` green. | see PR | **Open: real fps.** Headless frame times are not real, and Auto dropped to Low there at about 20 fps. Open the Office tab with the pane visible and `?officeBench=1&bots=3` and confirm Medium holds 60 fps (p95 under 18.7 ms). A full Brommie is about 120 meshes, the biggest remaining cost: Phase 6 should use the robot's `simple` detail for Brommies far from the camera. |

# DASH-1 plan: Agent Office view in the dashboard

> **Moved to DASH-5 (2026-11-24)**: the unbuilt Phases 8, 9, 10, 12 and 13 run as DASH-5 Phase 6, and Phase 7's performance items and decision D6 (robot pods hidden on the Office tab) run as DASH-5 Phase 2. This file stays the detailed checklist for those phases. Phase 11 (Jira and GitHub counters) is deferred until after the DASH-5 exit test. See `.scratch/work/DASH-5/plan.md`.

> **Redesign v2 (agreed 2026-11-13, nothing built yet)**: after using the Phase 6 Office the developer asked for a calmer, more meaningful office: one entrance, no idle Brommie, a General room, neutral colours, Jira and GitHub counters, hands-on room actions and subagent handovers. These are Phases 8 to 13 below. They replace Phase 4, and Phase 7 now runs last. Next: Phase 8 (mockup first). The chat panel overlay is a separate ticket, `DASH-2`.
> **Status**: Phase 6 done (live agents, approved by the developer 2026-11-13; PR #70): each live chat or bot run is a Brommie in its skill's room, subagents are small helpers, a waiting chat stands at the front glass, and hover and click show and follow a session. The guard-denial spike said no (D8), so there is no red Workshop door. Phase 5 done (PR #67, #68). Phase 3 holds 60 fps; 120 fps is still the developer's call (session log, Phase 3b). Next: Phase 4 (mockup first) or Phase 7; D1 and D6 can be decided now.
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

### Phase 3: Game-engine visual pass: materials and light (status: `built`; one look, the former Low tier; 120 fps borderline, see the Phase 3b log row)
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
- [x] ~~**Post-processing** (`office-post.js`: GTAO, selective bloom, tilt-shift, vignette, SMAA)~~ Built, then removed on 2026-11-13 with the Medium and High tiers (D7). The canvas keeps its own 4× MSAA.
- [x] **One look, no quality menu** (`office-quality.js`). The developer kept only the Low tier (D7): no post-processing, device pixel ratio 1, PCF sun shadows at 1024, and no Brommie sun shadows (the soft blob under each robot stands in). Textured surfaces, room light panels, sun, contact shadows, window light and screen spill stay. The quality menu, the Tilt-shift button, Auto and the `brompton.office.quality.v1` key are gone. three r186 removed `PCFSoftShadowMap`, so the sun uses `PCFShadowMap` with radius 4.
  - No hitch: every shader compiles before the first frame (`renderer.compileAsync`), and the procedural maps are drawn in a worker after it.
- [x] **Frame-time work for 120 Hz** (Phase 3b):
  - The sun's shadow map renders only when an outer wall moves or the quarter turns (`shadowMap.autoUpdate = false`), because nothing that casts a sun shadow animates.
  - `createLightTuning` in `office-scene.js` applies `tuneLightsChunk` from `office-quality.js` per material. Each room panel fades out between 8 and 11 m from its centre and is skipped beyond 11 m; the glass partitions skip the panels; desk lamps are skipped past their own range. The largest change from three's stock lighting is 10 of 255 colour levels, on 0.04% of pixels.
- [x] **Static merge** (`office-merge.js`): one mesh per room, material and shadow flags; walls, wall mounts, picked floors, plates and animated parts stay apart.
- [x] **Performance harness**: `?officeBench=1` shows the 95th-percentile and median frame times against the 8.3 ms budget, draw calls, triangles, programs, boot times, the merge count and the map build; `?bots=3` parks extra Brommies; `__office.measure()` times batches of 8 GPU-synced renders and counts GPU memory. Batches avoid the 16.7 ms vsync floor that a readPixels after every frame hits.
- [x] Update `mockup/agent-office.html` with one fully textured room first, then get the developer's yes before porting. (Approved 2026-11-13.)
- [x] Tests: `dashboard/office-quality.test.mjs` (the fixed render settings, the 120 Hz budget, percentile, and the light-culling chunk against three's real `lights_fragment_begin`) and `dashboard/office-merge.test.mjs` (merge keeps bounds, keeps what must stay apart, maps are deterministic and in range). Both in `npm test`.
- **Done when**: the developer approves the look, the one look holds 60 fps with no visible hitch on the dev laptop (Intel integrated graphics) with 3 Brommies at overview zoom (met: rAF p95 16.8–17.1 ms), and the bench numbers go in the session log. 120 fps (8.3 ms) was asked for afterwards and is borderline; see the Phase 3b row.

### Phase 4: Room detail pass (status: `superseded` by Phases 8 to 13 on 2026-11-13; the checklist below is kept for reference only)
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

### Phase 5: Live workspace data in the rooms (status: `done`; approved by the developer 2026-11-13)
Goal: the boards show the workspace as it is now, not as a snapshot.
- [x] **Room names on hover, not on the floor** (added by the developer, 2026-11-13): the floor name plates are gone (and `platePose`, `setQuarter` with them). Hovering a room raises a hologram over its centre (`office-hologram.js`): a beam from a floor emitter, then a glass card with the room's name in its role colour, which opens as a line, grows tall, flickers once and faces the camera. It folds away when the pointer leaves; moving between rooms cross-fades. It stays about the same size on screen at every zoom (`holoScale`), skips the room the camera is focused on (the breadcrumb already names it), and snaps without flicker under reduced motion. Its materials reuse programs the scene already compiles. Tests: `dashboard/office-hologram.test.mjs`.
- [x] `GET /api/office` in `server.mjs` runs `listAllTickets`, `loadWikiAndLayer3Health` and `loadSecurityOverview` (the readers behind `/api/overview` and `/api/security`) and shapes them with `buildOfficeData`. There is no separate `dashboard/office-data.mjs`: the pure builder in `public/office/office-data.js` is shared by the server and the browser, so there is one copy. The route skips the sec-baseline GitHub release check, so it is cheap to refetch.
- [x] `app.js` re-sends each SSE `workspace-updated` as a window event. The Office waits 600 ms for a burst to settle, refetches once, and `changedSlices` (tickets, wiki, evolve, rules, security) picks what to repaint: each canvas board names the slices it reads (`displays.redrawSlices`). The books re-shelve, rule slabs are added or hidden, and rack LEDs recolour. A change while the tab is hidden waits until it is shown; a failed refetch keeps the last boards.
- [x] Tests: `office-data.test.mjs` (stage counts, PO totals, rule budgets, security tiers, a drifted page, an empty workspace, and `changedSlices` naming only what changed), `office-boards.test.mjs` (click regions, `linkAt`, `redrawSlices`), and an `/api/office` smoke check in `npm test`.
- [x] Click-through: each board records clickable regions while it paints. A ticket chip or sticky note opens that ticket (`workspace-open-ticket`); the plaque opens `INDEX.md` and the log book and Recent Upgrades screen open `LOG.md` (`open-wiki`); a security rack opens Security, and any other part of a ticket board opens Tickets (`workspace-open-view`, a new listener in `app.js`). The canvas tooltip names the target. Rule slabs have no owning view, so they stay unlinked. A floor nearer the camera than a board wins, so clicking a room still focuses it.
- [x] **Deletions repaint too** (PR #68): the watcher (`dashboard/workspace-watch.mjs`) now sends `workspace-updated` when a watched file or folder is deleted, for every view. Writes are filtered as before.
- **Done when**: changing a manifest or a wiki page updates the right board within a few seconds without a reload, and the Office numbers match the other views.

### Phase 6: Live agents drive Brommie (status: `done`; approved by the developer 2026-11-13)
Goal: real sessions walk the office: each live chat is a Brommie, and subagents are helper Brommies.
- [x] Map skills to rooms (`session-model.mjs`): `test-arena` split into `workshop` (`/implement-ticket`, `READY_TO_IMPLEMENT`) and `review-room` (`/senior-review`, `IN_REVIEW`, `pr-and-qa-handover.md`); `/evolve-workflow` moved to `workflow-lab`. `SKILL_AGENT_PROFILE` is also the `POST /api/runs` allowlist, so IDE-only skills went into a new `WATCH_ONLY_SKILL_PROFILE` (recognised in a chat prompt, never launchable from the bot): `/grill-ticket` (Refine), `/security-scan` (`security-lab`), `/ship-workspace` (`workflow-lab`), `/capture` (Library), `/daily-update` (Lounge). `skillProfile()` reads both. `server.mjs` `WORLD_ZONES` lists the four new zones; `hydrateState` moves a saved `test-arena` session to the Workshop or Review Room. Role colours unchanged; the Office gained the teacher colour.
- [x] Map files to rooms: each session now carries `filePath` (the repo-relative path of the tool call in flight, already in the structural summary); a `.wiki/` path sends that Brommie to the Library, everything else uses the skill's room. The Codebase Vault has no room, so `/teach-me`, `/extract-architecture` and `/bearings` work in the Library (`office-agents.js` `ZONE_ROOM`).
- [x] One Brommie per session and one small helper per subagent (`castAgents`: leads in server order, helpers after their parent, orphans dropped). Each room hands out side-by-side slots; corridor walkers take alternating lanes; standing Brommies step apart with separation steering that never crosses a wall. The resting Brommie on the pad is handed to the first new session, so it unfolds and walks rather than a second robot appearing. A session that ends walks back to the pad, then leaves; a finished helper walks back to its lead.
- [x] Waiting for the developer walks a lead to the Lounge's front glass (it waves once); the lamp follows `lampForStatus` through `setStatus` (amber waiting, red error, green done). Helpers never wait.
- [x] Hover a Brommie for its session card (name, IDE chat or bot run, slash command, status, message, file; structural fields only). Click it to follow it (the crumb and chip name it) and open the same robot menu its pod opens (`workspace-open-agent` → `robotPod.openAgent`). The mini map shows a dot per Brommie in its role colour.
- [x] **Spike: no.** The hook payload the telemetry hook sees cannot tell a guard denial from an ordinary tool failure, so the red Workshop door is not built. In Claude Code the guards and telemetry are sibling `PreToolUse` hooks that each get the same input and never see each other's decision; a denied call never runs, so no `PostToolUse` follows, and `.claude/settings.json` wires no `PostToolUseFailure`. In Cursor, `guard-shell` and `guard-mcp` run on `beforeShellExecution` and `beforeMCPExecution`, which telemetry does not hook, and `guard-scope` runs beside telemetry on `preToolUse`; whether Cursor then sends `postToolUseFailure` for a hook denial, and with which fields, is not recorded anywhere here. See D8.
- [x] `?officeDemo=1` is off the default path: without it the Office is live. The demo still plays end to end and ignores live agent updates.
- [x] Tests: `dashboard/office-agents.test.mjs` (every zone and role has a room and colour, the plan's skill rooms, `.wiki/` to the Library, glass, rest, errors, slots inside every room for 8 Brommies, lanes, separation, the hover card) in `npm test`; five new `session-model.test.mjs` tests (new zones, IDE-only skills not launchable, `filePath`, manifest stages, the saved `test-arena` migration).
- **Done when**: starting `/refine-story` in a real chat makes a Brommie walk to the Refinement Studio within a second or two, and two chats show two Brommies.

### Phase 7: Hardening, accessibility, docs (status: `todo`; runs after Phases 8 to 13, and covers the new entrance, counters and bubbles too)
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

## Redesign v2 (Phases 8 to 13)

Why: the developer watches the Office most of the day and found the Phase 6 version too playful and not meaningful enough. The rooms were organised by activity with decorative props, every room had its own saturated hue, a stand-in Brommie rested in the Lounge, and a chat with no slash skill always landed in the Library. The agreed direction (decisions D9 to D16 below) is a calm studio where each room shows what it produces. Each phase ships on its own, on a `workflow/dash-1-<phase>` branch, with its own PR. Phases 9 onwards change what a person sees, so each starts from the approved Phase 8 mockup.

### Phase 8: Mockup v2 (status: `done`; mockup approved by the developer 2026-11-24 at DASH-5/mockup/agent-office-v2.html)
Goal: settle the look before any code changes, in one mockup the developer can react to.
- [ ] Copy `mockup/agent-office.html` to `mockup/agent-office-v2.html` and keep the old one as is.
- [ ] **Palette**: neutral architectural base (warm greys, light wood or stone) in both themes, Brompton Blue as the only identity accent, red, amber and green used only for state (D9). Show dark and light.
- [ ] **Entrance hall** at the end of the corridor (D10): the door, the two counters (Jira and GitHub, D12) with a clean "nothing waiting" state and a busy state, and a Brommie walking in and out.
- [ ] **General room** replacing the Lounge, holding the stand-up board (D11).
- [ ] **Security Lab** with one case file per repository: a stacked severity bar, a dimmed file when the scan is stale or missing, red only for P0 (D14).
- [ ] A short sketch of the room-action poses (read, write, run, search; D15) and the handover (D16), enough to judge the tone. Not final animation.
- [ ] Update `mockup/README.md` with the changes and how to run it.
- **Done when**: the developer says "yes, build this", or lists changes. Nothing else starts before that.

### Phase 9: Palette and room restyle (status: `todo`)
Goal: the Office looks calmer and every room's identity comes from its artifact, not its hue.
- [ ] Neutral materials in `office-materials.js` and the room builders; Brompton Blue as the single identity accent; state colours only on state (lamps, P0 marks, counters, waiting bubbles). Keep both themes.
- [ ] Brommie in the Office: Brompton Blue plus a small role mark in place of a per-role hue (D13, to confirm). The dashboard's robot pods keep their role colours; only the Office changes.
- [ ] Remove `ROLES` accents from room geometry and board headers; door signs become small neutral plates (the hover hologram stays).
- [ ] Re-check contrast of every board in both themes (the `robot-contrast.test.mjs` pattern) and the default tier's 60 fps gate (D7).
- **Done when**: no room has its own hue, red, amber and green appear only on state, and the developer approves both themes in the browser.

### Phase 10: One entrance, no idle Brommie, General room (status: `todo`)
Goal: Brommies enter and leave through one door, the office is empty when nothing runs, and a chat with no slash skill has a home that is not the Library.
- [ ] **Layout** (`office-layout.js`): the Lounge rectangle becomes the General room (`general`); one entrance at the end of the corridor (which end: D10). The corridor is the hall that routes start and end in. Update `office-layout.test.mjs`: the entrance reaches every room, no overlaps, every spot sits inside its room.
- [ ] **Lifecycle** (`office-agents.js`, `office-view.js`): a new session spawns at the entrance, walks to its room, and when it ends walks back and leaves through the same door. Remove the resting Brommie on the pad and the handing-over of it to the first session. Zero sessions means an empty office.
- [ ] **Mapping** (`session-model.mjs`, `office-agents.js` `ZONE_ROOM`): a session with no slash skill goes to `general` and stays there while it works (no wandering by tool activity, D15). `/daily-update` also works in `general`, where the stand-up board lives. Add a `general` zone to `WORLD_ZONES` in `server.mjs`; `hydrateState` maps any saved `idle-lounge` session to it.
- [ ] **Waiting**: a lead that waits for the developer stays at its own desk with the amber lamp and a short bubble. The front glass and the Lounge wave go (D11).
- [ ] `?officeDemo=1` follows the same lifecycle.
- [ ] Tests: `office-agents.test.mjs` (spawn and leave routes, no idle robot, general mapping, waiting stays put), `session-model.test.mjs` (zone and saved-session migration).
- **Done when**: starting a plain chat shows a Brommie arrive at the door and settle in the General room, ending it shows the same Brommie leave, and an idle workspace shows an empty office.

### Phase 11: Jira and GitHub counters (status: `todo`)
Goal: the entrance hall shows what needs the developer's action in Jira and GitHub, and nothing else.
- [ ] **Data**: `buildOfficeData` gains `jira` and `github` slices. Jira comes from the manifests already read (`jiraSync.stale`, `siblingSync.stale`, `BLOCKED_ON_PO` with open question counts and waiting time, unsynced comments or edits) and the last sync time. GitHub comes from the dashboard's PR cache (`github-prs.mjs`; PRs waiting on the developer, failing CI, workspace PRs from `/ship-workspace`) and its last read time. The Office never calls Jira or GitHub itself.
- [ ] **Counters**: a counter per system in the entrance hall. A clean "nothing waiting" state when nothing needs action; red, amber or green marks only for state; a visible "last read at" stamp.
- [ ] **Click-through**: a Jira row opens the ticket or Sync now (the same bell actions); a GitHub row opens the PR in the PRs tab. `redrawSlices` names `jira` and `github` so only these boards repaint.
- [ ] **Brommie stops**: `/sync-ticket` and the auto-sync stop at the Jira counter on the way to their room; `/ship-workspace` stops at the GitHub counter, which flags what it touched. `/ship-workspace` moves from the Workflow Lab to the GitHub counter's flow; the Workflow Lab keeps `/evolve-workflow`.
- [ ] Both counters only read: nothing in the Office writes to Jira or GitHub (AGENTS.md §5).
- [ ] Tests: `office-data.test.mjs` (stale, PO wait, quiet state, timestamps), `office-boards.test.mjs` (click regions, slice names), plus the `/api/office` smoke check.
- **Done when**: marking a ticket stale shows it on the Jira counter within a few seconds, a quiet workspace shows two clean counters, and every row opens the right place.

### Phase 12: Security Lab case files and room stations (status: `todo`)
Goal: the Security Lab says something real, and Brommie works with its hands on the room, which changes in response.
- [ ] **Security Lab**: remove the racks, the LEDs and the scanner arch. One case file per repository with a severity bar and the fix-unit count; dimmed when the scan is stale or missing; red only for P0 (D14). The case files click through to the Security view.
- [ ] **Stations**: each room names its working surfaces (a reading shelf, a main surface, a console, a board) in `office-layout.js`.
- [ ] **Poses** (shared `robot-companion.js`, so the robot pods change too; keep it to four or five, D15, D7): read, write, run, search, and a rest pose. Run `robot-companion.test.mjs`, `robot-render-policy.test.mjs` and the draw-call budget before merging.
- [ ] **Tool to action** (`office-agents.js`): Read opens a book or sheet at the room's reading shelf, Edit and Write work at the main surface, Bash uses the console, search scans a board. A Brommie never changes room because of a tool; only the pose and station change.
- [ ] **The room responds**: the matching board or station reacts (D17): a Read highlights the board or shelf being read, a write makes the artifact in the room show a draft state, a security-scan run opens a case file. Which boards react is listed per room before building.
- [ ] Tests: tool-to-action mapping, stations inside rooms, poses present in the robot API.
- **Done when**: watching a `/refine-story` run shows reading, writing and a changing board, with no room hopping and 60 fps at the default tier.

### Phase 13: Subagent handover (status: `todo`)
Goal: a helper's finished work is visibly handed to its lead, who acknowledges it.
- [ ] **Sequence**: when a helper finishes it walks to its lead, holds out a small item, and the lead takes it. The lead shows a short thank-you bubble, reads the item, and carries on. The helper then walks to the entrance and leaves.
- [ ] **The item is typed by the subagent type**, never by its content (telemetry stays structural): for example a brief folder for `ba-refinement-analyst`, a review sheet for `spec-reviewer` or `blast-radius-auditor`, a map for `codebase-navigator`, and a generic folder otherwise. The list sits next to the zone map in `office-agents.js`.
- [ ] **Edge cases**: a helper whose lead ended first leaves by the entrance without a handover; two helpers finishing together queue at the lead; reduced motion skips the walk and shows the bubble.
- [ ] Tests: the handover sequence order, the typed items, the orphan case, queueing, and reduced motion.
- **Done when**: a real `/refine-story` or `/senior-review` run shows each helper finish, hand over, receive thanks and leave.

## Decisions

| ID | Question | Recommendation | Status |
| :--- | :--- | :--- | :--- |
| D9 | Do rooms keep their own role colours? | No. Neutral base, Brompton Blue as the only identity accent, red, amber and green only for state. This closes D2 (the Review Room accent). | decided by the developer, 2026-11-13 |
| D10 | How many entrances, and where? | One, at the end of the corridor. Brommies enter and leave through it. Which end, left or right, is a mockup choice. | decided 2026-11-13; end side open (Phase 8) |
| D11 | What happens to the Lounge and the idle Brommie? | The Lounge becomes the General room. No idle Brommie; an empty office is fine. A waiting Brommie stays at its desk with the amber lamp. | decided by the developer, 2026-11-13 |
| D12 | Jira and GitHub: rooms or counters? | Counters in the entrance hall that show only what needs the developer's action, with a "last read at" stamp. Read-only. | decided by the developer, 2026-11-13 |
| D13 | What does a Brommie look like in the Office once role colours are gone? | Brompton Blue plus a small role mark. The robot pods elsewhere keep their role colours. | decided by the developer, 2026-11-24 (mockup approved) |
| D14 | Security Lab content? | One case file per repository with a severity bar; dimmed when stale or never scanned; red only for P0. No racks, LEDs or scanner arch. | decided by the developer, 2026-11-24 (mockup approved) |
| D15 | How do Brommies use a room? | A few hand poses (read, write, run, search) at fixed stations, driven by the tool in flight. A Brommie stays in its room; tool activity never moves it. | decided by the developer, 2026-11-24: five poses (read, write, run, search, rest) at four stations (mockup approved) |
| D16 | How are subagent results handed over? | The helper hands a small item typed by subagent type to its lead, who thanks it, reads and moves on; the helper leaves by the entrance. Never typed by content. | decided by the developer, 2026-11-13 |
| D17 | Do actions change what the room shows? | Yes: a read highlights what is being read, a write shows the artifact as a draft. Boards to react are listed per room before Phase 12. | decided by the developer, 2026-11-13 |

| D1 | Does the Office become the default view, or sit as a tab next to Galaxy? | Start as a tab. Make it the default after Phase 6, once it shows real sessions. | open |
| D2 | Implementation and review both use the auditor green on the dashboard. Give review its own colour? | Keep the dashboard's role colours for Brommie. Give the Review Room its own room accent (teal, the teacher colour is taken, so a muted green-teal) only on the door light and floor plate. | open |
| D3 | Textures: procedural (drawn in code) or image assets checked into the repo? | Procedural. No downloads, no licences, theme-friendly, and small. Revisit only if a material can't look right procedurally. | open |
| D4 | Bloom and tilt-shift by default? | Superseded by D7: the Office has no post-processing, so neither bloom nor tilt-shift exists. | closed by D7, 2026-11-13 |
| D5 | Rotation: 90° snaps only, or free orbit? | Snaps, plus a temporary Alt-drag tilt. Free orbit breaks the cutaway walls and the "learn the map" goal. | built as recommended in Phase 2; developer to confirm |
| D6 | Do the floating robot pods on other views stay once the Office shows live sessions? | Keep them. The Office is a view; the pods follow you everywhere. Revisit after Phase 6. | open |
| D8 | The Phase 6 spike says the telemetry payload cannot show a guard denial. Build the red Workshop door another way? | Not yet. The only reliable source is the guard itself, for example a one-line structural denial record (guard, tool, time; no path or command) that the dashboard reads. The guards fail closed, so any change to them needs its own tests, and the same record would feed the rule-watch work and the Run Ledger. Decide it there, not in DASH-1. | open |
| D7 | Smoothness or detail when they conflict? | Smoothness. The Office has one look, the former Low tier: no post-processing, 1× pixels, a 1024 PCF sun map, no Brommie sun shadows, and no quality menu. Medium, High, Auto and tilt-shift were removed. Earlier measurement with 3 Brommies at 1.5× display scaling: Low ~125 MB GPU memory, Medium ~415 MB, High ~530 MB. | decided by the developer, 2026-11-13; Low only confirmed 2026-11-13 |

## Risks

- **Frame budget.** Eight full Brommies already cost about 90 draw calls each, before the room geometry and post-processing are added. Mitigations:
  - instancing for repeated props
  - merged static geometry per room
  - one fixed look (D7), a static sun shadow map and per-room light culling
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
| 2026-11-13 | 3b | Low became the only look: `office-post.js` deleted; the quality menu, the Tilt-shift button, Auto and `brompton.office.quality.v1` removed; `office-quality.js` reduced to the fixed settings plus `tuneLightsChunk`. Then frame-time work for 120 Hz, measured in the visible browser pane on the dev laptop (Intel integrated graphics, ANGLE D3D11), 3 Brommies at overview, panel 842×574 at 1× pixels. That display refreshes at 60 Hz, so rAF cannot show 120 fps: the view holds 60 fps (rAF median 16.7 ms, p95 16.8–17.1 ms). Frame cost came from `__office.measure()`, which times batches of 8 GPU-synced renders. A readPixels after every frame hits a 16.7 ms vsync floor. Before and after were measured alternately, back to back, under sustained load. **Before** (Phase 3 Low): median 12.4–14.7 ms, p95 13.8–17.0 ms, 578 draw calls, 224k triangles. **After**: median 8.2–10.4 ms, p95 9.4–12.3 ms, 498 draw calls, 185k triangles. GPU memory was 53 MB in both (canvas 17, sun map 8, textures 28). With a cool GPU, both run about 2.5× faster: before 4.9 ms, after 4.0 ms. Where the time went, by switching parts off: the 8 room panels were about half the frame (12.5 → 5.7 ms without them), the 3 Brommies about 2 ms, the sun's shadow pass about 1.5 ms, the glass about 1.4 ms, and the lamps under 1 ms. The robot's `simple` detail saves almost nothing here, because a Brommie still draws 71–84 meshes either way, so the bench keeps full detail. Changes: the shadow map re-renders only when a wall moves or the quarter turns (a pixel diff against a forced re-render after a turn was 0), and per-room light culling (largest change 10 of 255 levels, on 0.04% of pixels). Boot reached the first frame in 0.4 s with a warm shader cache; the first compile after the change took 3.2 s. Checked dark and light themes, a turned quarter, and the demo run (role changes and helpers are tuned). `npm test` green. | #65 | **120 fps is borderline on this laptop**: the median sits at or just above the 8.3 ms budget under sustained load and the p95 is 9.4–12.3 ms, while a cool GPU is well inside it. More speed now means a visible change, so it is the developer's call. Options: fade the panels from 6–9 m instead of 8–11 m (largest change 18 of 255 levels, about 1 ms), give each room a cheaper light than the `RectAreaLight` panel, or merge Brommie's meshes in `robot-companion.js`, which the dashboard robot shares (about 2 ms for 3 robots). The measurement also needs a 120 Hz display to confirm in rAF. |
| 2026-11-13 | 5 (pre) | At the developer's request, before the data work: floor name plates removed; room names now appear as a hover hologram (`office-hologram.js`). Checked in the browser pane: overview hover in dark and light themes, a focused room hides its own hologram, a neighbouring room's shows smaller when zoomed in, no console errors. `npm test` green. | see PR | When zoomed in, a neighbouring room's hologram sits over that room's centre, which can be off screen or under the robot pod. If that bothers the developer, anchor it to the hovered floor point instead. Next: the `GET /api/office` data work. |
| 2026-11-13 | 5 | `GET /api/office`, live repaints by data slice, and board click-through built. Checked in the browser pane: the Office boots from `/api/office`; adding a temporary ticket folder (`ZZ-OFFICE-LIVE`, REFINING) put a sticky note on the Refinement Studio board within about 3 s with no reload, and only the ticket boards repainted; clicking that note opened the ticket in the Tickets view; the plaque, log book, racks and ticket boards resolve to their targets. The temporary folder was removed afterwards. `npm test` green, including the new `/api/office` check. | see PR | A deleted folder never sends `workspace-updated` (the watcher stats the file), so the board kept the removed ticket until the next change; a fix belongs in `isRealWorkspaceWrite` and affects every view. Only a manifest change was tested live; the wiki slice is covered by unit tests. The robot pod's status bubble covers the security racks at the overview (D6). |
| 2026-11-13 | 5 | Developer approved Phase 5. PR #67 (hologram, live boards, click-through) and PR #68 (deletions send `workspace-updated`) merged to `main`. | #67, #68 | Start Phase 6 with the spike (can a hook payload tell a guard denial from an ordinary tool failure?), or Phase 4 with a mockup. D1 and D6 wait on Phase 6. |
| 2026-11-13 | 6 | Spike answered from the hook wiring: no (D8). Zones split and extended, `WATCH_ONLY_SKILL_PROFILE` added, `filePath` on each session, `office-agents.js` (pure cast, slots, lanes, separation, hover card) and the live cast in `office-view.js`; click a Brommie to follow it and open its robot menu. **Real chat**: this IDE chat, on the developer's running dashboard (port 4321, which still ran the Phase 5 server code but served the new client), showed as one Brommie that left the Lounge pad within about 3 s of opening the tab and walked to the Library (no slash skill, so the Codebase Vault zone), with the caption following each tool call. **Preview (port 4398, new server code), made-up agent lists**: two `/refine-story` chats stood side by side in the Refinement Studio; a waiting chat at the front glass; a reviewer in the Review Room with its helper in the Library while it read a `.wiki/` page; a full lifecycle (wiki read → Library, five tool calls mid-walk kept the route, brief edit → Refine, waiting → glass, done → pad, session gone → the same robot became the standby Brommie, scene object count unchanged); hover card and click-to-follow; light theme; demo end to end, unaffected by live updates; no console errors. `npm test` green (157 checks; the suite needs port 4398 free). | see PR | **Not yet seen live**: a real `/refine-story` prompt walking to the Refinement Studio, two real chats at once, and a real subagent helper, because the 4321 dashboard needs a restart to load the new server code (new zones, `filePath`). After merging, restart it and start `/refine-story` in a second chat. Opening the robot menu from a Brommie click is not checked yet: the made-up agents have no pod, so `openAgent` ignored them; check it with a real session. The floating pods still cover parts of the floor (D6). |
| 2026-11-13 | 6 | The developer checked Phase 6 and approved it. PR #70 merged to `main`. | #70 | Next: Phase 4 (room details, mockup first) or Phase 7 (hardening and docs). D1 (Office as the default view) and D6 (keep the floating pods) can be decided now; D8 belongs with the rule-watch work. |
| 2026-11-13 | plan | Redesign v2 agreed in chat and written into this plan as Phases 8 to 13 (mockup v2, palette, entrance and General room, Jira and GitHub counters, Security Lab and room stations, subagent handover), decisions D9 to D17. Phase 4 superseded; Phase 7 moved to last. Chat panel overlay split off as DASH-2. No code or mockup yet. | none | Start Phase 8: copy `mockup/agent-office-v2.html` from the approved mockup and settle palette, entrance hall, counters, General room and Security Lab case files. D1 (default view) and D6 (floating pods, proposed: hide or shrink them on the Office view) are still open; D8 stays with the rule-watch work. |

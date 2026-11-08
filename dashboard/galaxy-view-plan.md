# Galaxy View: Plan

A 3D map in the dashboard that shows how the Brompton platform fits together. Its main use is learning and navigating the whole system. The reference mockup is `.scratch/galaxy-mockups/galaxy-3d.html`. It is local and not tracked, so serve it with the `galaxy-mockups` preview config.

## Decisions (agreed 6 Nov 2026)

| Question | Decision | Why |
| :--- | :--- | :--- |
| 2D or 3D | 3D | The developer preferred flying between systems after trying both mockups. |
| Where it lives | A fourth dashboard tab, **Galaxy** | Reuses the vendored Three.js and importmap, and sits next to the Wiki tab it links into. |
| Source of the system map | Hand-checked `.wiki/systems.json` | Every connection cites a file, a line range and a commit, like the rest of the wiki. Inferring connections from code was rejected as less trustworthy. |
| What a "domain" is | Hand-curated, with path globs per repo | Graphify's automatic clusters are mostly test and config noise. In vsf the biggest are `countryCode`, `@playwright/test`, `pinia` and the jest globals. |
| How deep the 3D view goes | Systems, then domains, then files. Functions are listed in the side panel. | vsf alone has about 1,000 source files and 4,500 functions in the graph. Only the files of the focused domain are drawn. |
| Extras in v1 | Guided tours, staleness markers, ticket overlay, links to the wiki and code | All four were chosen. |

## Zoom levels

1. **Galaxy.** Our three repositories, the visitor and the external services. Lines are the data flows recorded in `systems.json`.
2. **Solar system.** The hand-curated domains of one repository on an orbit ring. Each connection moves to the domain it comes from.
3. **Planet.** Files in the focused domain, taken from Graphify by glob, with import and call links between them.
4. **Side panel.** A plain-English summary, citations, functions, callers and imports, plus links to open the wiki page or the file.

## Phases

### Phase 1: Data layer (this branch)
- `.wiki/systems.json` holds the systems, the cited connections and the domains with their globs. Each connection is checked against `origin/dev` when it is written.
- `scripts/galaxy-build.mjs` merges `systems.json` with `.scratch/graphify/<repo>/graphify-out/graph.json` and writes `.scratch/galaxy/galaxy.json`. For each domain it records the files, and for each file its functions and import/call links. It also records each graph's `built_at_commit`.
  - Test, spec, e2e, mock, fixture and config files are dropped.
  - A file that no domain claims goes into that repo's **Other** domain, so nothing silently disappears.
  - It validates `systems.json`: unknown ids, missing citations, domains pointing at missing systems, and globs that match no files.
- `scripts/galaxy-build.test.mjs` is added to `npm test`.
- npm script: `npm run galaxy`.

### Phase 2: Galaxy tab
- `dashboard/public/galaxy-view.js` is ported from the mockup and loads the vendored `three` through the existing importmap.
- `GET /api/galaxy` serves `galaxy.json`, and a nav tab and view panel are added in `index.html`.
- Labels are thinned out so they don't overlap. Only the focused level and the hovered node are labelled.
- Rendering stays lazy: file planets are built only for the focused domain.

### Phase 3: Panel and staleness
- Buttons open the wiki page in the Wiki tab or the file in the editor (`vscode://file/...`).
- The panel lists a file's functions, imports and callers.
- **Staleness:** a node or line turns amber when its cited commit is behind `origin/dev` and the cited file changed since then. It also turns amber when the Graphify graph's commit differs from the repo's `origin/dev`. The build step computes this with read-only `git log`.
  - Built: `galaxy.json` carries `edges[].stale` and `edges[].staleness` (status `fresh`, `stale` or `unknown`, plus the commits that touched the cited file), `graphs[].originDev`, `.stale`, `.behind`, `.changedFiles` and `.fetchedAt`, `files[].changedSinceGraph`, and `workspaceRoot` for the `vscode://file` links. The build never fetches. It warns when a repo was last fetched more than 24 hours ago, and a missing checkout leaves its cites `unknown`.
  - In the view, unverified lines stay amber dashed, a stale cite is solid amber (dotted when it is both), and stale systems and domains get a dashed amber ring. Files that changed since the graph turn amber. The panel says what changed and names the next step.

### Phase 4: Guided tours
- Journeys are written by hand in `.wiki/tours/*.json`: Find a store, Book a test ride and Checkout hand-off. Each stop names a node and a plain-English caption, and the camera moves to each stop in turn.
  - Built: each stop has `node` (system, domain or `<system>:<path>` file id), an optional `edge` `{ from, to }` that must already be in `systems.json`, a `title`, a 2–4 sentence `caption` and a `cite` (repo, path, lines, sha). `galaxy-build.mjs` fails on unknown nodes, unknown edges and missing cites, warns when a file stop is not in the graph (the view then shows the domain whose globs claim it), and marks a stop `stale` the same way as an edge.
  - In the view, the **Tours** menu and the home panel start a tour. The card shows the stop counter, the hop, the caption, the cite with Open in editor, and Back, Next (Finish on the last stop) and Exit. Arrow keys step and Esc exits. A stop's edge is the one bright line while the tour is open.

### Phase 5: Ticket overlay
- Pick a ticket and read its `agent-tech-spec.md` section 4 ("Exact Files to Modify & Create" and "Leave these files unchanged") plus `manifest.json` `targetRepositories`.
- Files to modify or create glow. Files that must stay unchanged get an outline. Their domains and systems are lit too.
  - Built: `dashboard/galaxy-ticket.mjs` parses section 4 with `agentSpecFileRecords` from `scripts/spec-projection.mjs`. It also reads the older Action-column table, and the leave-unchanged list with its folders, globs and short names such as `StoreFinderMap.vue`. Only the first paragraph under the leave heading counts, so a "Do not create X" note is not read as a file to keep. The repo comes from a `brompton-*/` prefix or a single `targetRepositories` entry. Otherwise it stays unresolved unless exactly one candidate repo has that exact file in the graph.
  - Matching: an exact path or a unique name suffix maps to a file id, and a folder or glob maps to every file it matches. A path that is not in the graph becomes a ghost in the first curated domain whose globs claim it, or in the repo's Other domain. Tests and config that no curated glob claims are listed as unmatched with a reason, and so are ambiguous names and undecided repos, so nothing is dropped.
  - Routes: `GET /api/galaxy/tickets` lists tickets that have an `agent-tech-spec.md`, and `GET /api/galaxy/ticket/:id` returns the matched overlay. Both are read-only.
  - In the view, the **Ticket overlay** picker opens a ticket card and a panel that groups the files by kind, with Open in editor links and a "Not on the map" list. A modified file glows white and is drawn larger. A new or not-in-graph file is a wireframe ghost. A file to leave unchanged gets a white outline, and a stale modified file gets an amber one. Touched systems and domains get a solid white ring outside the dashed amber stale ring. Opening a ticket exits any tour and starting a tour clears the ticket. Clear overlay, or Esc on the galaxy view, restores the normal map.

### Phase 6: Security walk-through (planned, 8 Nov 2026)
- From the Security view's Fix details dialog, a **Show in Galaxy** button opens this tab with the fix unit's footprint lit, using the Phase 5 overlay shape.
- The footprint is already in the index: `scripts/sec-units.mjs` writes `assessment.facts.affectedFiles` (files that import the package's top-level owner, or the flagged file itself) and `runsIn` per unit, plus `batches[]`.
- A read-only route such as `GET /api/galaxy/security/:repo/:unitKey` feeds those paths to `matchFootprint` and returns a generated tour for the existing tour player: the repo system, then each affected domain, then the files in it, with captions taken from the unit's facts.
- When a unit runs only in the build, tests or CI, the walk stops at the system and says so, because lighting app files for those would mislead.
- Open question: for owners imported in 30 or more files (axios, the BigCommerce API client), group the stops by domain so a tour stays under about ten stops.

## Workflow view (agreed 8 Nov 2026)

A **System | Workflow** switch at the right of the Galaxy top bar swaps the platform map for a map of this workspace's own workflow, so a developer can see how a ticket moves through the skills. Each map has its own container and scene, built the first time it is shown, and the last choice is kept in `localStorage`.

| Question | Decision | Why |
| :--- | :--- | :--- |
| Source of the map | Derived from the Layer 3 files, plus a thin `.wiki/workflow.json` | Layer 3 changes on most `/evolve-workflow` runs, so a hand-drawn map would drift. Only what no single line states is hand-written. |
| Top-level stars | Six lifecycle stages plus stations (You, Jira, Product repos, `.wiki`, Guardrails, Subagents, Ticket artifacts, Always-on rules, Dashboard) | Reads left to right as a ticket's journey. |
| Depth | Stage, then part (skill, subagent, template, hook, rule, wiki folder), then moons (checklist steps, subagent checks, sections or pages) | A skill's checklist is the unit a developer reasons about. |
| Extras | Tours and the guardrail layer now; ticket comets and run trajectories later | All four were chosen; the last two need data this phase does not have. |

### Phase W1 + W2: map, guardrails and tours (this branch)
- `scripts/workflow-galaxy-build.mjs` builds the map in the `galaxy.json` shape with `mode: 'workflow'`. `GET /api/galaxy/workflow` (`dashboard/galaxy-route.mjs`) runs it on every request, so there is no build step and the map is always the working tree. A change to the build script itself needs a dashboard restart.
  - Derived: skills, subagents (plus `extraAgents`), templates, rules with line budgets, wiki folders and pages, hooks with where they are wired. Steps are `- [ ] Step N` lines with the lines indented under them. A subagent named in backticks inside a step is a delegation. A write verb in the same clause as an artifact name or a `.wiki` path is a write, a read verb before "Jira" is a Jira read, and `origin/dev`, `git fetch` or Graphify is a code read. Each derived line cites its own line at the workspace HEAD.
  - Hand-written in `.wiki/workflow.json`: stages and stations with layout and colour, `skillStages`, hooks, repos, dashboard services, and edges for hand-offs, guardrails (`blocked`) and what starts a run. A cite is `{ path, match }`; the build finds the line. Missing text marks the line stale and is a problem.
  - Problems (a skill with no stage, an unknown node, missing text, a rule over 75 lines) come back in `errors`. The map still draws and lists them on Health, and `scripts/workflow-galaxy-build.test.mjs` fails `npm test` on them.
- `.wiki/tours/workflow/*.json` (the system build reads only the top folder): stops name a stage, part or step id such as `skill.refine-story#step-3`, and a stop's edge may name its `kind` when two lines join the same ends.
- The view reads optional per-node `color`, `radius`, `size` and a third `layout` value for height, plus `home` and `homeDistance`, so the renderer is shared. Workflow lines take their kind's colour; a `blocked` line carries no sparks and shows a stop ring near the guarded end. `galaxy-workflow-panel.js` draws the panel from the helpers `galaxy-panel.js` now exports.

### Phase W2.5: a readable overview (built 9 Nov 2026)
The first build drew all 94 lines at once from a steep 3D angle, and no line joined the stages in order, so the overview did not read as a journey. A flat mockup (`.scratch/galaxy-mockups/workflow-overview.html`, git-ignored) settled the fixes below before the build.
- **Camera**: the overview looks down at `homeTilt` (15°) off vertical and does not auto-rotate, so captions and lanes stay level. Going home always returns to that angle; flying into a star tilts back to the usual 3D angle.
- **Lanes** (`lanes` in `.wiki/workflow.json`): who starts it and what governs it (You, Dashboard, rules, Guardrails, Subagents) on top, the stages in the middle, and Jira, ticket artifacts, product repos and `.wiki` underneath.
- **The road** (`road`): one cited stretch per pair of neighbouring stages, drawn as a tube with an arrowhead, two glints and its label. The build fails when a pair has no stretch. A hand-off that runs along a stretch gets `onRoad` and is hidden on the overview, so it is not drawn twice. Other stage-to-stage hand-offs bend off the road (`workflowBend`): back to an earlier stage below it, a forward shortcut above it, labelled with the edge's optional `short` text.
- **Captions**: each stage's `command`, `produces` and `mode` (`scout` or `ship`) sit under the star. The build fails when a caption names a skill that `skillStages` puts in another stage. Build wears a gold dashed ring, and stage labels are numbered.
- **Layers**: a **Journey | Data | Safety** switch (`WORKFLOW_LAYERS`, remembered per browser). Each line kind has a layer, and a hand-written edge may set its own `layer`. A line from another layer still shows when the hovered or selected star is one of its ends. The legend lists only the active layer.
- **Fences**: a station with `fence` (Jira, Product repos) gets a red dashed circle and its title and detail on the Safety layer. A new `you` line kind shows what you do instead of the agent: commit and open the PR, paste into Jira.
- **First visit**: a prompt offers the first workflow tour once.

### Phase W3: live ticket comets (built 9 Nov 2026)
A flat mockup (`.scratch/galaxy-mockups/workflow-comets.html`, git-ignored, drawn from the real manifests) settled the look before the build. Nothing records which checklist steps a run finished, so the plan's "lights the steps already done" became "shows the files the folder proves". Step-level progress waits on W4.
- **Data**: `GET /api/galaxy/workflow/tickets` (`dashboard/workflow-comets.mjs`) reads every `.scratch/work/<ID>/manifest.json` on each request. It returns the stage fields, which artifact files exist, and the next command. The server passes in `getRecommendedAction`, after the same ticket-type and sibling-contract normalising the ticket card does, so the comet and the card never disagree. An unreadable manifest is listed in `problems` and kept off the map. Read-only.
- **Where a comet sits**: `REFINING` and `BLOCKED_ON_PO` go to Refine, `READY_FOR_TECH_SPEC` to Design, `READY_TO_IMPLEMENT` to Build, `IN_REVIEW` to Review and `DONE` to Compound. `CLOSED` (closed in Jira with no change) joins the finished dust, and its card shows who closed it and why. Comets form a grid of up to seven per row under each stage, below the loop labels. Each one is a head in its stage's colour with a short tail pointing back along the road. `DONE` tickets that are stowed or shipped fade to dim dust past Compound.
- **Rings**: amber for waiting on the Product Owner. Dashed violet when the folder is ahead of its stage, meaning it holds the main output of the ticket's own stage or a later one:
  - `agent-tech-spec.md` for Design, `pr-and-qa-handover.md` for Build, a senior review verdict for Review.
  - Allowed cases are not flagged: a Working Fallback spec while blocked, a `BLOCKED` verdict left `IN_REVIEW`, stowing early, and a build or review from an earlier phase while a manifest's `implementationPhases` still has an unbuilt phase. The card lists those phases.
  - On 9 Nov this flagged BS-3892: the spec is written at `READY_FOR_TECH_SPEC`, but the ticket was archived on 2 Nov and no stage means "closed, no change". BS-3813 was flagged in the first build, but it is phased (phase 1 built and reviewed, phase 2 blocked on siblings), so it is not ahead.
- **Who writes what**: each derived `writes` line now carries `artifact`, the file name its cited line names. The card links every present file to the checklist step that writes it. Files no step names with a write verb, such as `implementation-plan.json` (written in technical-analysis Step 8b, "author it"), are shown with the skill and "no cited step".
- **Picking a comet** (click, the home panel's **Tickets** tab, or Jump-to by id or title):
  - The overview stays put. The road past the comet's stage dims, other comets dim, and every part its evidence does not touch fades.
  - The card shows the warnings, the next command with Copy, the evidence list, and **Open in Tickets**.
  - Esc, ← All tickets, a tour, or flying into a star clears the pick.
- **Tickets** toggle in the top bar shows or hides the comets, remembered per browser. Comets hide during tours and inside a star, and their heads never shrink below about 11 screen pixels.

### Phase W4: agent run trajectories (planned, after the Run Ledger)
- Replay a real run as a path across skills, steps and artifacts. Today the telemetry `timeline` only holds coarse labels ("reading X", a command), so a replay could show what a run touched but not which checklist step it was on. The Run Ledger proposal in `.scratch/work/_workflow/agent-trajectory-and-rule-watch-proposal.md` records that, so W4 follows it.

## Guardrails
- Read-only toward product repositories. The build reads Graphify output and runs `git show`, `git log` and `git rev-parse` only.
- `systems.json` is Layer 2 wiki content, so its citations follow the wiki citation standard: repo, path, line range and commit.

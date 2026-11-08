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

## Guardrails
- Read-only toward product repositories. The build reads Graphify output and runs `git show`, `git log` and `git rev-parse` only.
- `systems.json` is Layer 2 wiki content, so its citations follow the wiki citation standard: repo, path, line range and commit.

<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-1`: Agent Office view in the dashboard (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard/, IDE chats on workflow/ branches)`
> **Status**: `READY_TO_IMPLEMENT` (`7` GREEN / `2` RED Requirements; both RED rows are out of scope with a fallback)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` branch `main` @ `c89e383` (`2026-11-13`)
> **Plan**: [`plan.md`](plan.md) holds the phases, the checklists, open decisions and the session log. **Mockup**: [`mockup/`](mockup/README.md).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)
The developer wants a view in the local dashboard that they can keep open most of the day. It shows what the agents are doing, and how the work is going, as a small isometric office. Each major kind of task gets its own room: refining a story, technical analysis, implementation, workflow upgrades, review, security scans, a wiki library and a lounge. The room's name sits inside the room, never floating over the view. Brommie, the dashboard's existing 3D robot companion, walks between the rooms as an agent's work moves from one task to the next. The colours and type match the dashboard, and the finish should feel premium, close to a game engine: textured surfaces, soft light and shadow, depth. The view must also be informative. Each room's boards show the real workspace state, such as tickets by stage, open Product Owner questions, wiki health, rule budgets and security findings. The developer also asked for proper camera controls: pan, zoom, rotate and jump to a room.

### 1.2 How the Website Works Today (Codebase Reality)
This ticket changes the local engineering dashboard, not the Brompton website. The dashboard already has most of the parts.

- **Brommie.** `dashboard/public/robot-companion.js:717` exports `createAgentRobotMesh`, so another view can place the same robot in its own scene. The approved mockup does exactly that and drives it with the robot's own state, action, role, status and fold calls.
- **Live agents.** Live agent activity reaches the browser over one server-sent event stream (`dashboard/server.mjs:1650-1664`), as `agent-state-updated` messages.
- **Skills already map to places.** The session model maps every skill to a zone and a role: `refine-story` goes to `refinement-studio`, `implement-ticket` to `test-arena`, `stow-knowledge` to `wiki-library` (`dashboard/session-model.mjs:19-41`). The Office rooms are those zones made visible, so the plan extends that map instead of creating a second one.
- **Three.js and add-ons.** Three.js r186 is served from `node_modules` through the import map (`dashboard/public/index.html:544-555`, `dashboard/server.mjs:2013-2024`). The add-ons the visual pass needs are installed already: map controls, ambient occlusion, bloom, anti-aliasing and the room environment map.
- **Workspace data.** Most of the data the boards show is already served by `GET /api/overview` (`dashboard/server.mjs:1667-1681`) and `GET /api/security` (`:1970`).

```mermaid
flowchart LR
    H["Agent hooks<br/>agent-telemetry.mjs"] --> S["server.mjs<br/>session model + SSE /api/events"]
    S --> O["Office view<br/>office-view.js"]
    D["Manifests, wiki, rules,<br/>security index"] --> A["GET /api/office<br/>(Phase 5)"]
    A --> O
    O --> B["Brommie per session<br/>createAgentRobotMesh"]
    O --> R["Eight rooms<br/>boards + floor name plates"]
```

#### Key Existing Code Snippets

```javascript
// brompton-workspace dashboard/session-model.mjs:20-27 @ c89e383 (excerpt)
'refine-story': { zone: 'refinement-studio', state: 'refining', role: 'ba-refinement-analyst', needsTicket: true },
'technical-analysis': { zone: 'spec-forge', state: 'coding', role: 'lead-liaison', needsTicket: true },
'implement-ticket': { zone: 'test-arena', state: 'coding', role: 'blast-radius-auditor', needsTicket: true },
'senior-review': { zone: 'test-arena', state: 'reviewing', role: 'blast-radius-auditor', needsTicket: true },
```

```javascript
// brompton-workspace dashboard/server.mjs:1650-1660 @ c89e383 (excerpt)
if (req.method === 'GET' && pathname === '/api/events') {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', /* ... */ });
  res.write(`data: ${JSON.stringify({ type: 'agent-state-updated', agentState: getAgentState(), /* ... */ })}\n\n`);
  sseClients.add(res);
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Brommie, the live agent stream, the skill-to-zone map, Three.js with the add-ons we need, and endpoints for tickets, wiki health and security are all in the dashboard today. The approved mockup already proves they fit together.
- **Point 2 (What we are changing surgically)**: We add one Office view in its own folder, one data endpoint, and a wider zone map. Each of seven phases ships on its own: port the mockup, add camera controls, the game-engine visual pass, room detail, live data, live agents, then hardening.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing blocks Phase 1. Two ideas from the concept can't be built on today's data: a red door for guard denials, and showing context load or confidence. They stay out of scope until the hook payload carries that information.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: `createAgentRobotMesh` for every Brommie. The SSE stream and session model for live state. `SKILL_AGENT_PROFILE` zones for room placement. The `/api/overview` loaders for board data. The Three.js add-ons already in `node_modules`. The render-tier pattern from `robot-render-policy.js`.
- **Alternative we rejected & why**: First, a city with one building per file, which was mocked and rejected as too dense to read at a glance. Second, image texture packs, which bring downloads and licences and don't adapt to the theme; procedural textures drawn in code cover the same ground. Third, a free-orbit camera, which breaks the cutaway walls and the stable map you learn over weeks.
- **System invariants protected**: The robot module stays unchanged, the Office only calls its public API. Every Brommie stays inside the 90 draw-call and 16.7 ms frame budgets in `.wiki/architecture/dashboard-robot.md`. Telemetry still never carries prompt text or file contents. Hidden tabs stop rendering. Reduced motion is honoured.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Won't a 3D office with post-processing slow the dashboard down?"***
   - **Your Answer**: *"It renders only while its tab is visible, and it uses quality tiers like the robot stage does. Auto drops a tier when the 95th-percentile frame time stays over 16.7 ms. Phase 3 adds a bench flag and records the numbers before the look is signed off."*
2. **Q: *"Why not put this inside the Galaxy view?"***
   - **Your Answer**: *"Galaxy maps the code: systems, domains and files. The Office maps the work: tickets, skills and agents. They answer different questions, so they stay separate views that link to each other."*
3. **Q: *"Where does the data on the boards come from? Is any of it made up?"***
   - **Your Answer**: *"All of it comes from files the dashboard already reads: manifests, wiki frontmatter, `.cursor/rules`, the security index and `LOG.md`. The only scripted part left in the mockup is Brommie's demo walk. Phase 6 replaces that with live sessions."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: The developer's own words from the 2026-11-13 chat.
> - **Current Codebase Reality**: Verified at `brompton-workspace` `main` @ `c89e383`.
> - **Working Fallback / Colleague Recommendation**: Provisional until the developer confirms the decisions in `plan.md`.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | "rooms or cubicles for major tasks like refining a story, technical analysis, implementation, workflow upgrade, review, security scans" | Zones exist for most of these (`session-model.mjs:19-41`); `security-scan` and `evolve-workflow` have no room yet, and implement and review share `test-arena`. | Feasible | Zone names are read by the robot pod and the session model tests. | Add `workshop`, `review-room`, `security-lab`, `workflow-lab` zones in Phase 6; mockup already has all eight rooms. | `GREEN` |
| **AC2** | "the robot should match Brommie" | `createAgentRobotMesh` is exported (`robot-companion.js:717`). | Feasible, proven in the mockup | None: the module is only imported. | Use the real mesh for every agent and helper. | `GREEN` |
| **AC3** | "look and feel should match the dashboard but preserve the premium look" | Tokens live in `dashboard/public/styles.css` (dark and light, Brompton Blue as the only brand accent). | Feasible | None outside the new view. | Read the tokens; follow `data-theme`. | `GREEN` |
| **AC4** | "add the room name somewhere inside the room" | Done in the mockup: floor name plates, no floating labels. | Feasible | None | Port as is in Phase 1. | `GREEN` |
| **AC5** | "more panning, zoom and other controls" | `galaxy-view.js:397` already uses `OrbitControls`; `MapControls` is installed. | Feasible | None outside the new view. | Phase 2 checklist: pan, zoom to cursor, 90° snaps, room focus, follow, saved view, help. | `GREEN` |
| **AC6** | "look like it's made from a gaming engine with things such as surface textures" | `GTAOPass`, `UnrealBloomPass`, `SMAAPass`, `OutputPass`, `RectAreaLightUniformsLib` are in `node_modules/three/examples/jsm` (r186). | Feasible within a frame budget | GPU cost shared with robot pods on the same page. | Procedural PBR textures plus selective post-processing behind quality tiers (Phase 3), mockup first. | `GREEN` |
| **AC7** | "informative without losing the elegance" | `/api/overview` and `/api/security` serve tickets, wiki and Layer 3 health, and security tiers. | Feasible | New `GET /api/office` reuses existing loaders. | Phase 5; every number clicks through to the view that owns it. | `GREEN` |
| **AC8** | Concept: show when a guard stops a risky action (the red Workshop door) | A failure reaches the dashboard as `postToolUseFailure`; whether the guard's reason is in the payload is unverified. | Unknown until a spike | `summariseHookPayload` in `session-model.mjs`. | Spike in Phase 6; until then show a plain tool error, never a guessed denial. | `RED` |
| **AC9** | Concept: show confidence and context load in Brommie's posture | Hook payloads carry neither a token count nor a confidence signal (`summariseHookPayload`, `session-model.mjs:207-248`). | Not feasible on today's data | None | Leave out of scope; don't invent a mood from heuristics. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Rooms and naming**: The eight-room layout, floor name plates and the dashboard look were approved in chat on 2026-11-13 against `mockup/agent-office.html`.
- **Brommie**: Every agent is the real robot mesh, and the mockup drives it through its public API with no changes to the robot module.
- **Data honesty**: Board numbers come from the workspace files only, and the demo run is labelled as scripted.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Guard denials (AC8)**: The hook payload may not say that a guard denied a call, so the red door could fire on any tool error. Phase 6 starts with a spike. Until that passes, a failed tool shows as an ordinary error.
- **Confidence and context load (AC9)**: No signal exists for either. They stay out of scope, and the plan does not fake them.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The open choices are design decisions for the developer, listed as D1 to D6 in `plan.md`.

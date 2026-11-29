---
title: Convert the workspace dashboard to React
status: done
created: 2026-11-29
lastTouched: 2026-11-29
sessions: []
openQuestions: 0
---

## Summary

Dashboard V2 is a new React app in `dashboard-v2/`, written from scratch, themed toward the four references in `inspirations/`. It calls the current Node server. The current dashboard stays on `npm run dashboard` until the home screen and the tickets view are ready. `npm run dashboard:v2` runs both during the build.

Settled on 2026-11-29:

- **Q1.** The server and its `/api` routes stay. Rewriting them would not improve the interface.
- **Q2.** The first switch is a home dashboard plus the tickets view. Knowledge base, To do, PRs, Security, Galaxy, the Office, Brommie, and chat come later.
- **Q3.** Layout and styling may follow the references. Every current ticket action stays reachable. The pictures do not add maps, chat, or new boards.
- **Q4.** Galaxy, the Office, and Brommie are rewritten from scratch with React Three Fiber when their slice starts. The current Three.js modules are not embedded.
- **Q5.** The app lives in this workspace, not a separate repository.
- **Q6.** Vite, React, TypeScript, and shadcn/ui (Tailwind, components copied into the folder, themed to the references).
- **Q7.** `npm run dashboard` keeps the current dashboard. `npm run dashboard:v2` is the new app until the switch.
- **Q8.** Existing `dashboard/` and `todos/` tests must still pass. The first slice adds no React test gate.

Nothing left open. No `research/` files. The code facts are under Facts found, at workspace `73637960102aa15728bb9e0628f13cccd5e18a8f`.

Proposals approved by the developer on 2026-11-29 and filed as [DASH-6](../../DASH-6/brief.md). The whole proposal is one ticket so a swarm can build every view together. `npm run dashboard` still switches only when the home screen and the tickets view are ready.

## Idea

Build a dashboard V2 as a new React project, written from scratch, that ports the full behaviour of the current dashboard. The current dashboard stays until V2 can replace it. Starting over is meant to take less time than migrating the existing frontend, keep the same behaviour, and ship a better interface and a better experience.

Confirmed by the developer on 2026-11-29 ("yes"), after this revision. First draft (an in-place conversion of the current pages) was rejected the same day.

Developer's words (2026-11-29): "I think we should start a V2. So we can port the full application behavior into a react project that's written from scratch. I think this way we can reduce the time and we can achieve the same behavior but with better User interface and better user experience."

## Open questions

| Q | Title | Depends on | Settled by |
|---|---|---|---|
| Q1 | Does V2 keep the current Node server and its APIs, and replace only the browser app? | — | Developer (settled) |
| Q2 | Does anyone switch to V2 only when every view matches, or when a named daily-driver set matches? | Q1 | Developer (settled) |
| Q3 | Where does "same behaviour" stop and "better UI" start? | — | Developer (settled) |
| Q4 | Galaxy, Office, and Brommie: rewrite the 3D scenes, or bring the current Three.js scenes into V2? | Q1, Q2 | Developer (settled) |
| Q5 | Where does the React project live? | Q1 | Developer (settled) |
| Q6 | Language, bundler, and component kit | Q1 | Developer (settled) |
| Q7 | How `npm run dashboard` moves from the current page to V2 | Q1, Q2, Q5 | Developer (settled) |
| Q8 | Which of today's tests must still pass on the first V2 slice | Q1 | Developer (settled) |

## Settled

### Q1 — Keep the Node server (2026-11-29)

Question: Does V2 keep the current Node server and its APIs, and replace only the browser app?

Developer's answer: "yes"

Confirmed reading: V2 is a new browser app that calls the current server. `dashboard/server.mjs` and its `/api` routes stay the behaviour contract. The current browser stays in place until V2 replaces it.

ADR draft appended to `proposals.md`.

### Q2 — When someone may switch (2026-11-29)

Question: Does anyone switch to V2 only when every view matches, or when a named daily-driver set matches?

Developer's answer: "Yes. We can work on Brommie, Knowledge base, To Do, PRs, Galaxy and Office later. Initial Build should be a dashboard and the tickets view." Then "yes" to the reading below. Four design references were attached with that answer.

Confirmed reading: The first switch is two screens in a new shell. One is a home dashboard that summarises the ticket workspace. The other is the tickets view: list, filters, and ticket detail. Knowledge base, To do, PRs, Security, Galaxy, the Office, Brommie, and chat stay on the current dashboard until later. The four files in `inspirations/` set the look of those two screens. They are not features to copy. Ticket actions stay the ones the current server already supports.

### Q5 — Where the React project lives (2026-11-29)

Question: Where does the React project live?

Developer's answer: "yes"

Confirmed reading: The React app is a `dashboard-v2/` folder in this workspace, beside the current dashboard server. It is not a separate repository.

ADR draft appended to `proposals.md`.

### Q3 — Same behaviour, new look (2026-11-29)

Question: Where does "same behaviour" stop and "better UI" start?

Developer's answer: "yes"

Confirmed reading: Layout and styling may follow the four references in `inspirations/`. Every action the current tickets screen offers stays reachable, on the same `/api` routes. The references do not add maps, chat, or new boards.

ADR draft appended to `proposals.md`.

### Q6 — Language, bundler, and component kit (2026-11-29)

Question: Vite, React, and TypeScript, with our own CSS and no component library?

Developer's answer: "yes. And let's use ShadCN ui" Then "yes" to the reading below.

Confirmed reading: The stack is Vite, React, and TypeScript, plus shadcn/ui. shadcn brings Tailwind and copies its components into `dashboard-v2/`. There is no separate component library. Those components are themed to the four references in `inspirations/`. The default shadcn look is not the target.

ADR draft and a glossary draft appended to `proposals.md`.

### Q7 — Which command opens which dashboard (2026-11-29)

Question: How does `npm run dashboard` move from the current page to V2?

Developer's answer: "yes"

Confirmed reading: `npm run dashboard` keeps serving the current dashboard. `npm run dashboard:v2` starts that same server and the Vite app, with `/api` proxied to the server. `npm run dashboard` points at V2 only when the developer switches to the home dashboard and the tickets view.

### Q8 — What must pass on the first slice (2026-11-29)

Question: Which of today's tests must still pass on the first V2 slice?

Developer's answer: "yes"

Confirmed reading: The existing `dashboard/` and `todos/` tests must still pass. They stay aimed at the current server and the current pages. The first slice adds no React test suite as a gate.

### Q4 — The 3D views (2026-11-29)

Question: Galaxy, the Office, and Brommie: bring the current Three.js scenes across later, or rewrite them?

Developer's answer: "We need a re-write from scratch for those. Because I'm planning to use React Three Fiber."

Confirmed reading: When Galaxy, the Office, and Brommie move to V2, they are rewritten from scratch with React Three Fiber. The current Three.js modules are not embedded. That work is not part of the first slice.

ADR draft appended to `proposals.md`.

## Facts found

Workspace HEAD `73637960102aa15728bb9e0628f13cccd5e18a8f`.

- The browser has no build step. `dashboard/public/index.html:552-567` loads `app.js` (tickets, wiki, chrome, robots), `pane-resize.js`, `todos/public/todos.js`, `galaxy-view.js`, `prs-view.js`, `security-view.js`, `office/office-view.js`, and `office/chat-panels.js`. The view switcher lists tickets, knowledge base, to do, PRs, security, galaxy, and office (`index.html:38-63`).
- `dashboard/server.mjs:1722-1744` is one Node HTTP server. It checks every request, then serves `GET /api/events` as a server-sent event stream and `GET /api/overview` just below that. Chat uses a second stream under `/api/chats` (`dashboard/chat-routes.mjs`). Todos use `/api/todos` (`todos/routes.mjs`).
- The heavy browser code is `app.js` (5306 lines), `robot-companion.js` (2810), `galaxy-view.js` (1835), `chat-panels.js` (1758), and the Office Three.js modules. Mermaid and `implementation-blueprint.js` are vendored under `dashboard/public/vendor/`.
- Most `dashboard/*.test.mjs` files test the server and pure helpers. A minority assert HTML strings from the browser modules (`manual-checklist.test.mjs`, `chat-panels.test.mjs`, `security-fix-dialog.test.mjs`, `jira-clipboard.test.mjs`, and a few others).
- Wiki pages about this app: `.wiki/architecture/dashboard-robot.md`, `.wiki/architecture/dashboard-chat-panels.md`, and `.wiki/tickets/DASH-1.md` through `DASH-5.md`. `dashboard-robot.md` describes Brommie as a Three.js r186 character (`verifiedOn: 2026-10-29`); the rendering lines were re-read at the top of that page.
- Design references attached by the developer on 2026-11-29, copied into `inspirations/`: `01-haulix-cargo.webp`, `02-neurobank.webp`, `03-driver-board.webp`, `04-haulix-operations.webp`. Dark card layouts with a left rail, a main canvas, and a side detail. Accepted with Q2 as the look of the home dashboard and the tickets view, not as features to copy.

## Next question

None. The discussion is done.

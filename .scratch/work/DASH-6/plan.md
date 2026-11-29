# DASH-6 plan — swarm lanes

The developer will implement this ticket with a swarm of subagents at once. The lanes below split the whole proposal into folders that can be built together. One lane owns the shell. Every other lane owns one view folder and does not edit `package.json`, the router, or another view's folder.

Source: `.scratch/work/_discussions/2026-11-29-dashboard-react/notes.md`. Look: the confirmed mockup, `.scratch/work/DASH-6/mockup/dashboard-v2.html` (see "Confirmed design" below). Server: `dashboard/server.mjs` stays. Do not rewrite it.

`npm run dashboard` keeps serving the current dashboard. `npm run dashboard:v2` starts that server and the Vite app, with `/api` proxied to the server. Point `npm run dashboard` at V2 only when the home screen and the tickets view are ready to replace the current tickets page.

The existing `dashboard/` and `todos/` tests must still pass. This ticket adds no React test suite as a gate.

## Confirmed design (developer, 2026-11-30)

The developer confirmed `mockup/dashboard-v2.html` as the design. Open it in a browser before building. It replaces the four reference images. Every lane builds to it.

- **Look**: a macOS-style application. The colour, radius and type values are the custom properties in the mockup's two `:root` theme blocks and its "Apple look" CSS block. Copy those values. Do not re-derive them from the screenshots.
- **Themes**: dark and light. The app follows the system setting on load, and the toolbar toggle switches it.
- **Shell**: a full-height translucent sidebar with labelled sections (Work, Review, Explore) that collapses to icons, and a toolbar with status items, search, the Agent Bot toggle, the bell, the theme toggle, and New ticket.
- **Home**: Needs you, Pipeline, Ready to build, the epic by wave, Where you left off, Agents, and Elsewhere.
- **Tickets**: the list is grouped by epic, then wave, then ticket. Each group and wave header shows its counts and a progress bar. Each row shows the step number, the stage in words, story points, criteria ready, and open PO questions. The detail pane and the details rail follow the mockup.
- **Liquid Glass**: one appearance setting from 0 to 100, described under Lane A.

The mockup's agent activity, the BS-3804 requirement text, the checklist items and the "Elsewhere" counts are sample data. The slider pill in the corner and the `#tickets`, `#light`, `#dark` and `#glass=` address options are test aids and do not ship.

## Lane A — Shell (one owner)

Create `dashboard-v2/` as Vite, React, and TypeScript. Add shadcn/ui, which brings Tailwind and copies its components into this folder. Theme those components to the confirmed mockup. The default shadcn look is not the target.

Lane A also owns Liquid Glass. It is one setting from 0 to 100, with an Appearance control in the shell that the developer can reach from any view. The value is stored in the browser and applied on load. The default is 0, which is the solid look. Build it the way the mockup's "Liquid Glass option" CSS block does: one root variable, `--glass`, from 0 to 1, drives the translucency and blur of the cards, panes, sidebar and toolbar, the edge highlight, and the colour wash behind the window. Publish the panel backgrounds as shared theme tokens and shell components. This is blur and tint. It does not bend the content behind the panel.

Lanes B to K take every panel background from those tokens or components and never hard-code one, so the setting reaches every view.

Add the root script `dashboard:v2`. Proxy `/api` to the current dashboard server. Provide a shared API client and the router outlets the other lanes fill.

Do not add maps, a general chat product, cargo, vehicles, or kanban columns the server does not already have.

## Lane B — Home

`dashboard-v2/src/home/`. One screen that summarises the ticket workspace from `GET /api/overview` and live `GET /api/events`.

## Lane C — Tickets

`dashboard-v2/src/tickets/`. List, filters, and ticket detail. Every action the current tickets screen offers stays reachable, on the same `/api` routes. Layout follows the confirmed mockup, including the epic, wave and ticket grouping in the list. Read `dashboard/public/app.js` for the actions. Do not drop filters, the artifact editor, or command copy.

## Lane D — Knowledge base

`dashboard-v2/src/wiki/`. Port the current knowledge-base view. Same file APIs.

## Lane E — To do

`dashboard-v2/src/todos/`. Port `todos/public/todos.js` against `/api/todos`.

## Lane F — PRs

`dashboard-v2/src/prs/`. Port `dashboard/public/prs-view.js` against `GET /api/prs`. Links only.

## Lane G — Security

`dashboard-v2/src/security/`. Port `dashboard/public/security-view.js` and the fix dialog against `GET /api/security`. Read-only. The page never starts a scan.

## Lane H — Galaxy

`dashboard-v2/src/galaxy/`. Rewrite from scratch with React Three Fiber. Do not embed `dashboard/public/galaxy-view.js`. Same `/api/galaxy` data. Not a feature copy of the reference images.

## Lane I — Office

`dashboard-v2/src/office/`. Rewrite the Office scene from scratch with React Three Fiber. Do not embed `dashboard/public/office/office-view.js` or the other Office Three.js modules. Same `/api/office` data.

## Lane J — Brommie

`dashboard-v2/src/brommie/`. Rewrite the robot from scratch with React Three Fiber. Do not embed `dashboard/public/robot-companion.js`. The current render contract in `.wiki/architecture/dashboard-robot.md` is the behaviour to match: tiers, materials, poses. Re-read that page before building.

## Lane K — Chat

`dashboard-v2/src/chat/`. Port the Agent Office chat panels onto the current `/api/chats` routes and `/api/chats/stream`. This lane is React, not React Three Fiber.

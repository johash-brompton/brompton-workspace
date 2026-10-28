# Lane: shell

You create the empty React app and the `/v2` route. You do not build tickets, wiki, to-do, search, or the robot.

## Write

- `dashboard/v2/` (package.json, vite.config, index.html, `src/main.tsx`, `src/shell/`, `src/api/`)
- One new branch in `dashboard/server.mjs`, next to the existing `/todos` static handler, that serves `dashboard/v2/dist` at `/v2` and falls back to the v2 `index.html` for unknown `/v2/...` paths. Inject `<meta name="brommie-token" content="...">` into that index, using the same `DASHBOARD_TOKEN` the handler already injects into `dashboard/public/index.html`.

## Read, and stop there

- `.scratch/work/dashboard-v2/CONTRACT.md`
- `dashboard/server.mjs` lines 1780–1816 only (how `/todos` and `index.html` are served)
- `dashboard/public/styles.css` lines 1–64 only (the colour variables)

Do not read `app.js`. Do not create anything under `src/features/`.

## Build

Vite `base` is `/v2/`. The dev command writes a build into `dashboard/v2/dist` that the existing server on port 4321 can serve. Do not add a second port. Do not add `react` to the workspace root `package.json`. The v2 package.json is the only one you add.

Copy the types from CONTRACT.md into `src/api/types.ts`. Implement `api` and `useWorkspace()` with the methods and fields in the contract. On load, call `api.getOverview()` and subscribe to `GET /api/events`. A `workspace-updated` event refetches overview.

Render:

- a top bar with the word Brompton, a theme button, and the `header` slot
- nav items from features that have `navLabel`, grouped so Tickets / Knowledge Base / To do switch `section`
- for section `tickets`: `sidebar` slot beside `detail` slot
- for other sections: the `main` feature whose id matches the section
- `overlay` when `workspace.overlay` is set
- `corner` always

Load features with:

```ts
const modules = import.meta.glob('../features/*/route.tsx', { eager: true })
```

If a feature folder does not exist yet, the page still loads.

`src/shell/tokens.css` defines the variable names listed in the contract, dark and light, and sets `data-theme` on `<html>`.

## Done

`http://127.0.0.1:4321/` is the current dashboard. `http://127.0.0.1:4321/v2` is a React page that shows overview counts once a feature exists, and an empty page before that. `npm test` at the workspace root still passes the dashboard node tests you did not touch.

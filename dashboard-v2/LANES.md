# dashboard-v2: lane contract (DASH-6, lanes B to K)

Lane A built the shell. This file is the contract every other lane follows. Design source: `.scratch/work/DASH-6/mockup/dashboard-v2.html`. Plan: `.scratch/work/DASH-6/plan.md`.

## Run it

- From the workspace root: `npm run dashboard:v2`. It starts `dashboard/server.mjs` (port 4321) and Vite (port 5173, `http://127.0.0.1:5173`). Vite proxies `/api` to the server and injects the server's per-launch token into the page. After a server restart, reload the page.
- Env: `DASH_SERVER_PORT` / `PORT`, `DASH_VITE_PORT`, `DASH_V2_NO_SERVER=1` (Vite only).
- Check your lane: `npm run build` inside `dashboard-v2/` (runs `tsc -b` then `vite build`). It must pass.
- The router is a `HashRouter` (`/#/tickets`).

## Folder ownership

| Lane | Folder (you own it) | Route(s) | Default export |
| --- | --- | --- | --- |
| B Home | `src/home/` | `/` | `src/home/index.tsx` |
| C Tickets | `src/tickets/` | `/tickets`, `/tickets/:id` | `src/tickets/index.tsx` |
| D Knowledge base | `src/wiki/` | `/wiki` | `src/wiki/index.tsx` |
| E To do | `src/todos/` | `/todos` | `src/todos/index.tsx` |
| F PRs | `src/prs/` | `/prs` | `src/prs/index.tsx` |
| G Security | `src/security/` | `/security` | `src/security/index.tsx` |
| H Galaxy | `src/galaxy/` | `/galaxy` | `src/galaxy/index.tsx` |
| I Office | `src/office/` | `/office` | `src/office/index.tsx` |
| J Brommie | `src/brommie/` | none (floating) | `src/brommie/index.tsx` exports `Brommie` (named and default) |
| K Chat | `src/chat/` | `/chat` | `src/chat/index.tsx` |

Replace the stub's contents. Keep the path and the default export, because `src/app/routes.tsx` does `lazy(() => import('@/<folder>'))`. Put everything else in your own folder (components, hooks, types, helpers).

## Rules

1. **No `package.json` or lockfile edits.** Every dependency is installed already (see below). If something is missing, tell the lead; do not run `npm install`.
2. **Edit only your own folder.** Do not touch `src/app/`, `src/components/`, `src/lib/`, `src/index.css`, `tailwind.config.js`, `vite.config.ts`, `dev.mjs`, another lane's folder, `dashboard/`, `todos/`, or the root `package.json`. Need a change in shared code? Ask Lane A / the lead.
3. **No hard-coded panel backgrounds.** Every panel, card, pane, list column, tile and popover surface comes from the shared tokens or the shell components below, so the Liquid Glass slider reaches your view. No `bg-white`, `bg-black`, `bg-[#...]`, `bg-surface`, `background: #...` or `rgba(...)` on a surface.
4. **Colours come from tokens.** Use the Tailwind names (`text-fg`, `text-muted`, `text-faint`, `text-accent-text`, `bg-accent`, `text-green`, `text-amber`, `text-red`, `text-blue`, `text-violet`, `bg-fill`, `border-line`) or `var(--green)` etc. in CSS and in three.js (`getComputedStyle(document.documentElement).getPropertyValue('--accent')`). Both themes must work: look at dark and light.
5. **Use the shared API client** (`@/lib/api`) for every `/api` call and every SSE stream. Do not call `fetch('/api/...')` for mutating calls yourself and do not read the token yourself.
6. **No new routes, nav entries or toolbar items.** The shell owns them. Read query params with `useSearchParams`. Contract with the shell: `/tickets?q=<text>` (toolbar search), `/tickets?seg=READY|BLOCKED` (status pills), `/tickets?new=1` (New ticket button; Lane C opens its dialog and clears the param).
7. **Do not add maps, a general chat product, cargo, vehicles or kanban columns** the server does not already have (plan.md).
8. **Use the server's routes as they are.** `dashboard/server.mjs` is not changed by this ticket.
9. **Three.js lanes (H, I, J):** React Three Fiber only (`@react-three/fiber` v8, `@react-three/drei` v9, `three`). Do not embed the old `dashboard/public/*.js` scenes. Pause or dispose rendering when the tab is hidden and unmount cleanly. The canvas background is transparent so the glass wallpaper shows, unless the design needs an opaque scene (then wrap it in a `<Pane>`).
10. **Do not commit or push.** Do not start the production dashboard on port 4321 if one is running; use `DASH_V2_NO_SERVER=1`.

## Panels and tokens

Import from `@/components/shell`:

```tsx
import { Pane, Card, CardHeader, Panel, Inset, PageHeader } from '@/components/shell';
```

| Component | Use for |
| --- | --- |
| `<Pane>` | A large scrolling region: a view body, the ticket list column, the detail column. `min-h-0 overflow-auto`, 14px radius. |
| `<Card>` | A padded dashboard box. With `<CardHeader title meta right />` for the title row. |
| `<Panel>` | The bare glass surface (`Pane` and `Card` are built from it). |
| `<Inset>` | A tile, stage cell, requirement row or check row sitting inside a Panel/Pane/Card (`bg-panel-2`). |
| `<PageHeader title description actions />` | Optional view title row. |

Plain markup alternatives: Tailwind `bg-panel`, `bg-panel-2`, `bg-pane`, `bg-sidebar`, `bg-toolbar`, or the CSS classes `.glass-panel`, `.glass-inset`, `.glass-popover` (use `.glass-popover` for floating layers; the shadcn `Dialog`, `Sheet`, `Popover`, `DropdownMenu`, `Select`, `Tooltip` already use it).

CSS custom properties (all in `src/index.css`, light and dark): `--bg --surface --surface-2 --surface-3 --line --line-strong --text --muted --faint --accent --accent-ink --accent-text --green --amber --red --blue --violet --grey --fill --fill-strong --seg-on --shadow --sans --mono`, plus the glass tokens `--glass` (0..1), `--panel --panel-2 --pane --sidebar --toolbar --popover --glass-blur --glass-edge`.

Selected-row look (mockup): accent fill with white text (`bg-accent text-accent-ink`). Status dot: `<span className="status-dot" style={{['--c' as string]: 'var(--green)'}} />`. Pill buttons: class `pill`.

Liquid Glass: one setting 0 to 100 in `localStorage` key `dash.glass`, applied as `--glass` on `<html>`. Read it with `useAppearance()` from `@/lib/appearance` (`glass`, `theme`). You never need to; the tokens react on their own. Theme is `<html data-theme="dark|light">`, key `dash.theme`.

## shadcn components (`src/components/ui/`)

`button`, `badge` (variants default, accent, green, amber, red, blue, violet, outline), `input`, `dialog`, `dropdown-menu`, `tabs` (segmented control look), `progress` (4px bar, `barClassName="bg-green"`), `scroll-area`, `tooltip` (a `TooltipProvider` is mounted by the shell), `select`, `checkbox`, `switch`, `slider`, `sheet`, `separator`, `popover`, `command`. They are themed to the mockup tokens; use them as-is. Utility `cn()` is in `@/lib/utils`. Icons: `lucide-react`.

Installed and ready: `react` 18, `react-router-dom` 6, `three`, `@react-three/fiber` 8, `@react-three/drei` 9, `@types/three`, `@tanstack/react-query` (a `QueryClientProvider` is mounted in `main.tsx`), `react-markdown`, `remark-gfm`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `cmdk`, `tailwindcss-animate`, all the used `@radix-ui/*` primitives. Path alias `@/` = `src/`.

## API client (`@/lib/api`)

```ts
import { api, routes, openEvents, openChatStream, openSse, ApiError } from '@/lib/api';

const overview = await api.get<MyOverview>(routes.overview);
await api.post(routes.todos, { title: 'x' });          // adds X-Brommie-Token + JSON content type
await api.put(routes.file, { path, content });
const files = await api.get(routes.file, { query: { path: '.wiki/INDEX.md' } });

const sse = openEvents({ onMessage: (e) => { /* { type: 'connected' | 'agent-state-updated' | ... } */ } });
return () => sse.close();   // always close on unmount
const chat = openChatStream({ events: { /* named events */ }, onMessage: (e) => {} });
```

- Mutating methods (POST, PUT, PATCH, DELETE) are signed automatically with `X-Brommie-Token` from `<meta name="brommie-token">` (Vite injects it from the server's `.scratch/dashboard-token-<port>` file). Errors throw `ApiError` (`status`, `message`, `body`).
- `/api/events` messages are unnamed SSE messages whose JSON has a `type` (`connected`, `agent-state-updated`, workspace change types). `EventSource` reconnects by itself: treat `type: 'connected'` as "refetch to catch up". `/api/chats/stream` is the same pattern for chats (loopback only).
- `routes` lists every server route found in `dashboard/server.mjs`. Response shapes are loose on purpose; define your own interfaces in your folder.
- `POST /api/runs/authorise` needs the ship secret, which exists only in the production server's page (never on disk). It will not work under `npm run dashboard:v2`. Lane C: keep the action, and note this limit in your report.

## Shell facts you can rely on

- Layout: full-height sidebar | (toolbar above `<main className="flex min-h-0 flex-1 flex-col">`). Your view fills `<main>`; give your root element `flex-1 min-h-0` and scroll inside it. The page itself does not scroll.
- The shell mounts `<Brommie/>` from `src/brommie/index.tsx` when the Agent Bot toolbar toggle is on (`dash.bot`).
- Toolbar (Lane A): status pills (ready, blocked, tickets from `/api/overview`), search, Agent Bot, bell (placeholder text; Lane B may ask Lane A for a feed hook), Appearance popover (Liquid Glass slider), theme toggle, New ticket.

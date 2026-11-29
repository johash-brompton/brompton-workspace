# Proposals

Approved by the developer on 2026-11-29. Filed as `.scratch/work/DASH-6/`. Not yet copied into `.wiki/`.

## ADR draft — V2 keeps the current dashboard server

From Q1 (2026-11-29).

The React dashboard V2 calls the current Node server and its `/api` routes. `dashboard/server.mjs` stays the behaviour contract, and V2 replaces only the browser app. The alternative was rewriting the server in the new project. That lost because it does not change the interface and spends the time V2 is meant to save.

## ADR draft — V2 lives in this workspace

From Q5 (2026-11-29).

The React app is a `dashboard-v2/` folder in this workspace, beside the current dashboard server. The alternative was a separate repository. That lost because it would split the new UI from the server it calls.

## ADR draft — Ticket actions stay, the layout may change

From Q3 (2026-11-29).

Layout and styling of the home dashboard and the tickets view may follow the four references in `inspirations/`. Every action the current tickets screen offers stays reachable, on the same `/api` routes. The references do not add maps, chat, or new boards. The alternative was letting the pictures replace ticket actions where the two conflict. That lost because the first build is a port of the current tickets behaviour.

## ADR draft — Vite, React, TypeScript, and shadcn

From Q6 (2026-11-29).

`dashboard-v2/` is a Vite, React, and TypeScript app. It uses shadcn/ui, which brings Tailwind and copies its components into that folder. Those components are themed to the four references. The default shadcn look is not the target. The alternative was our own CSS and no component library. That lost because the developer chose shadcn.

## Glossary draft — Dashboard V2

**Dashboard V2.** The React app in `dashboard-v2/` that replaces the browser portion of the local workspace dashboard. The first switch is a home screen and the tickets view. The current Node server stays the behaviour contract.

_Avoid_: calling the current dashboard V2, or using V2 to mean a rewrite of `dashboard/server.mjs`.

## ADR draft — Galaxy, the Office, and Brommie are React Three Fiber rewrites

From Q4 (2026-11-29).

When Galaxy, the Office, and Brommie move to V2, they are rewritten from scratch with React Three Fiber. The current Three.js modules are not embedded. That work is not part of the first slice. The alternative was embedding `galaxy-view.js`, the Office scene, and `robot-companion.js`. That lost because the developer wants those views rebuilt on React Three Fiber.

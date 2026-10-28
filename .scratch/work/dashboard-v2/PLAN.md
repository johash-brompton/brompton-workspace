# Dashboard v2 — parallel agent plan

Eight agents can build this at the same time. Each one reads two short files and writes one folder. None of them opens `dashboard/public/app.js`.

The current dashboard stays at `http://127.0.0.1:4321/`. v2 is a second page at `http://127.0.0.1:4321/v2` on that same server. Both pages use the API that already exists.

## Why the lanes do not block each other

Features do not import each other. The shell discovers them with `import.meta.glob` of `dashboard/v2/src/features/*/route.tsx`. Adding a lane does not edit a shared registry. The only shared files are the ones the shell lane creates, and the contract below names them.

Start the shell lane and the eight feature lanes in the same breath. The shell creates the empty app. Each feature lane creates only its own folder. A feature import of `@/api/client` compiles once the shell has written that file. Nobody reads another lane's code.

## Dispatch prompt

Paste this to each agent. Change the lane name.

```
Build dashboard v2 lane: <lane>.

Read only these two files, then write code:
- .scratch/work/dashboard-v2/CONTRACT.md
- .scratch/work/dashboard-v2/lanes/<lane>.md

Do not search the repository. Do not open dashboard/public/app.js, dashboard/server.mjs, dashboard/public/styles.css, or any other lane folder, except where your lane file lists a line range.
Write files only in the directory your lane file names.
Leave the current dashboard at / working.
```

Lanes: `shell`, `ticket-list`, `ticket-detail`, `wiki`, `todos`, `chrome`, `blueprint`, `epic-diagram`, `robot`.

One agent per lane. Two agents on `shell` will both edit `server.mjs`.

## What "done" means for a lane

The feature renders on `/v2` from live `/api/overview` (or the endpoint that lane's file names). The current page at `/` still loads. The lane did not add a dependency on `rete`, `lit`, or `three`.

## Switch later

When a morning's ticket work succeeds on `/v2`, a single shell session points `/` at the React build and moves the old page to `/v1`. That session is not part of the parallel build.

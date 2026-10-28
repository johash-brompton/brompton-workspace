# Lane: robot

Write only `dashboard/v2/src/features/robot/`.

```ts
export const feature = { id: 'robot', slot: 'corner', order: 80, Component }
```

Show `overview.agentState.agents` as a short list: name, `activityState`, and `message`. When the list is empty, show "No live agents". Clicking an agent whose message mentions a `BS-<number>` calls `selectTicket` with that id and `showSection('tickets')`.

Do not import `three`, `robot-companion.js`, or `robot-pod.js` in this pass. A later edit in this same folder can mount the existing 3D squad. That edit waits until `/v2` builds without this feature, so a broken canvas does not take the other lanes down.

Do not post to `/api/runs`.

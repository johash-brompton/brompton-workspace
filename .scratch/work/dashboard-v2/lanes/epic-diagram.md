# Lane: epic-diagram

Write only `dashboard/v2/src/features/epic-diagram/`.

```ts
export const feature = { id: 'epic-diagram', slot: 'overlay', order: 70, Component }
```

Open when `overlay.id === 'epic-diagram'`. `overlay.payload` is `{ epicId: string }`. Look up `overview.epicHierarchies[epicId]`.

Two views of the same children:

- Flow: columns are `phases`. Each column lists that phase's stories by id, with the child title under the id.
- Layers: columns are the distinct `umlLayerLabel` values. A child sits in the column for its `umlLayerLabel`.

Clicking a child calls `selectTicket(ticketId)`, `showSection('tickets')`, and `closeOverlay()`. Colour a child with `--red` when `statusColor` is RED, `--green` when GREEN, and `--text-muted` otherwise. An unscaffolded child is still drawn.

Close returns to the list. Do not open `app.js`.

# Lane: blueprint

Write only `dashboard/v2/src/features/blueprint/`.

```ts
export const feature = { id: 'blueprint', slot: 'overlay', order: 60, Component }
```

The ticket-detail lane looks up `panels.blueprint` and renders your `Component` inside the Blueprint tech-spec mode. Also render yourself when `overlay.id === 'blueprint'`.

You may read one file besides the contract: `dashboard/public/blueprint-model.js`. It is pure. Use `layoutBlueprint`, `visiblePlan`, and `allItems` on `selectedTicket.implementationPlan`.

Draw the steps as positioned divs from the layout result. Show the selected step's title and outcome beside the diagram. Role presets come from `ROLE_PRESETS` in that file. A query box uses `matchingItemIds`.

Do not import `rete`, `lit`, or `dashboard/blueprint-rete/entry.js`. Do not open `dashboard/public/vendor/implementation-blueprint.js`. When `implementationPlan` is null, show `implementationPlanError` or "This ticket has no blueprint yet."

# Lane: ticket-detail

Write only `dashboard/v2/src/features/ticket-detail/`.

```ts
export const feature = { id: 'ticket-detail', slot: 'detail', order: 20, Component }
```

No nav label. Read `selectedTicketId` and find that id in `overview.tickets`. If the id is missing, say the story is on the roadmap and has no local folder yet.

## Tabs

Overview, PO questions, Tech spec, PR and QA. Tech spec has three modes: Jira analysis, Agent spec, and Blueprint.

Show the text from `rawArtifacts` for the open tab (`brief`, `poQuestions`, `jiraTechAnalysis`, `agentTechSpec`, `prAndQaHandover`). If that string is empty and `templateArtifacts` has the key, show the template. An Edit control turns the text into a textarea. Save calls `api.putArtifact(ticketId, key, content)`.

The Blueprint mode renders `useWorkspace().panels.blueprint` when that module exists. Pass nothing through imports. When the module is absent, show the sentence "Blueprint is a separate lane." Do not parse `implementationPlan` yourself.

Above the tabs, show `recommendedAction.label`, `recommendedAction.guidance`, and `recommendedAction.slashCommand` as text the person can copy. Show a stage control bound to `manifest.workflowStage`. Changing it calls `api.patchManifest(ticketId, { workflowStage })`.

Do not start agent runs. Do not render the ticket list.

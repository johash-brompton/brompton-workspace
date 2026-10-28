# Lane: ticket-list

Write only `dashboard/v2/src/features/ticket-list/`. Import `@/api/types` and `useWorkspace` from `@/api/workspace`. Do not open `app.js`.

```ts
export const feature = { id: 'ticket-list', slot: 'sidebar', order: 10, navLabel: 'Tickets', Component }
```

`showSection('tickets')` is already how the shell shows you. Clicking a row calls `selectTicket(ticketId)`. An epic row may also call `openOverlay('epic-diagram', { epicId })`.

Data: `overview.tickets` and `overview.epicHierarchies`.

## List behaviour

Search matches ticket id, title, parent epic id, type, or phase.

Filters, each optional:

- Type: empty means all. Otherwise any of STORY, BUG, EPIC, TASK.
- Stage: one of the stage union, or all.
- Repository: `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`, or all. A roadmap child with no manifest still shows when the repository filter is on.
- Epic: all, standalone (no parent and not an epic), or one epic id. Epic ids come from `parentEpicId` and from tickets whose type is EPIC.
- Readiness, multi: Blocked (`statusColor === 'RED'` or stage `BLOCKED_ON_PO`), Open questions (`openPoQuestionsCount > 0`), Ready (green, or stage ready/done, and not blocked). Empty means any.
- Scope: all roadmap children, or scaffolded only.

Group by epic using `epicHierarchies`. Show an epic when the epic itself matches or any child matches. Under an epic, group children by `implementationPhase`. A Flat control lists matching tickets with blocked first, then the rest, done last.

A row shows the id, the title, and one status word. For a story that word is "Blocked" or nothing. For an epic it is "N blocked" or "N ready" from `progress.red` / `progress.green`. Leave stage and story points off the row.

An unscaffolded child (`scaffolded: false`) is still a row. Selecting it calls `selectTicket` with that id; the detail lane is responsible for the empty state.

Reset clears every filter. The header count is how many rows are visible.

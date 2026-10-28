# Lane: chrome

Write only `dashboard/v2/src/features/chrome/`.

```ts
export const feature = { id: 'chrome', slot: 'header', order: 50, Component }
```

This is the search box, the notification bell, and the commands button. It sits in the header the shell already drew.

## Search

Debounce about 150ms, then `api.search(q)`. Each hit has `relPath`, `title`, and up to four `lineHits`. A hit whose path contains `.scratch/work/BS-123/` calls `selectTicket('BS-123')` and `showSection('tickets')`. A hit whose path starts with `.wiki/` calls `showSection('wiki')` and `openOverlay` is not required; store the path with `openOverlay('wiki-file', { relPath })` so the wiki lane can notice it later. Other hits call `openOverlay('chrome-commands')`.

## Bell

A ticket is a notification when `manifest.jiraSync.stale` is true. Show its id and title. Acknowledge calls `api.acknowledgeJira(ticketId)`. "Check now" calls `api.jiraCheck({})`. Status for the button comes from `api.jiraStatus()`: show `nextSlot.name` and `lastCheckedAt`. When `lastError` is set, show that string.

## Commands

List `overview.layer3.skills` with `label`, `mode`, and `description`. The commands panel also lists `overview.layer3.repos`. Clicking a skill copies `promptTemplate` with `{{TICKET_ID}}` replaced by `selectedTicketId` when there is one, and calls `toast`. Do not post to `/api/runs` in this pass.

## New ticket

A button opens a small form: ticket id, title, type, optional parent epic. Submit `api.createTicket`. Then `selectTicket` with the new id.

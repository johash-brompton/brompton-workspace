# DASH-4 plan: Plan limits in the Agent Office tray

> **Scheduled in DASH-5 (2026-11-24)**: this plan runs as DASH-5 Phase 7, after DASH-5 Phase 1. This file stays the checklist and keeps its own session log. See `.scratch/work/DASH-5/plan.md`.

> **Status**: Plan written on 2026-11-16. Next is Phase 1, the spike.

> **Related**: `DASH-2` (chat panels and tray). Independent of `DASH-3`; either can go first.

## How to use this plan across sessions
1. Open `brief.md` for the why, and this file for the work.
2. The chat reads **Session log** (bottom), takes the first phase whose status is `todo`, and works only on that phase's checklist.
3. Every phase ends shippable: tests green, a short demo in the browser, a PR, then one new line in **Session log** and the phase status flipped to `done`.

## What the developer asked for (2026-11-16)
- An option in the bottom tray of the Agent Office chat panels to view the 5-hour limit and the weekly limit.
- It must stay up to date; Claude's own view "does not update it sometimes on time".

## Where it plugs in (Codebase Reality @ `a373874`, SDK 0.3.323)
- `sdk.d.ts:6080-6100` `SDKRateLimitEvent` / `SDKRateLimitInfo` (pushed during a chat, one window per event).
- `sdk.d.ts:3205-3223` and `:4519-4612` the experimental usage read with `skipBehaviors`, returning `five_hour`, `seven_day`, per-model weekly rows and extra usage.
- `dashboard/chat-engine.mjs` (adapter), `dashboard/chat-service.mjs` (message mapping and the Phase 8 context reading), `dashboard/public/office/chat-panels.js` (tray).

## Phases

### Phase 1: Spike (status: `todo`; notes only)
- [ ] In a scratch script, open a query with no prompt sent and call the usage read with `skipBehaviors: true`. Record whether it answers, how long it takes, and whether it shows in the session list or costs anything.
- [ ] Record one real `rate_limit_event` from a short Haiku chat, and how often they arrive.
- [ ] Write `spike-notes.md` with a go or no-go for the idle read.
- **Done when**: `spike-notes.md` says how the meter gets a reading with no chat open, or that it can't.

### Phase 2: Limits store and route (status: `todo`)
- [ ] `limitsFromUsage()` and `limitsFromEvent()` in `chat-model.js` (pure), merging into one record per window with `utilization`, `resetsAt`, `status`, `source` and `asOf`. A newer reading wins; an event never wipes a window it doesn't name.
- [ ] Chat service: map `rate_limit_event`; timed reads (on start, 60 s while a chat is live, 5 min idle, on demand), with one read in flight at most; `limits` SSE event; `GET /api/chats/limits` and `POST /api/chats/limits/refresh` behind the request checks.
- [ ] Tests, and mutants on the merge and timer lines.
- **Done when**: `npm test` is green.

### Phase 3: Tray meter (status: `todo`)
- [ ] Mockup in `mockup/limits.html` and a yes from the developer before building.
- [ ] Tray: two small bars (5h, Week) with percent and reset time; yellow and red at thresholds agreed in the mockup; a "rejected" status shows plainly.
- [ ] Popup: per-model weekly rows, extra usage, "as of" time, Refresh, and a note when only pushed events are available.
- **Done when**: the tray matches a real reading, checked in the browser pane, and the developer approves the PR.

### Phase 4: Docs (status: `todo`)
- [ ] `.wiki/architecture/dashboard-chat-panels.md`, `LOG.md`, `USAGE_GUIDE.md` item 9.

## Decisions

| ID | Question | Recommendation | Status |
| :--- | :--- | :--- | :--- |
| L1 | Refresh rate | On start, every 60 s while a chat is live, every 5 min when idle, on each event, and on Refresh. | proposed |
| L2 | Colour thresholds | Same as the context ring (yellow at 50%, red at 85%), confirmed in the mockup. | proposed |
| L3 | Rely on the experimental usage read? | Yes, at the pinned version, with a fallback to events and a test that fails loudly if the method is missing. | proposed |

## Risks
- **Experimental API.** The usage read may change on an SDK upgrade. Mitigation: pinned version, fallback, test.
- **No idle read.** If a query can't answer without a prompt, the meter only refreshes while a chat runs. Mitigation: show the age of the reading and refresh when the next chat starts.

## Session log

| Date | Phase | What happened | PR | Notes for the next session |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-16 | plan | Developer asked for the 5-hour and weekly limits in the tray. Found both sources in the installed SDK 0.3.323 typings. Plan written. No code. | none | Start Phase 1, the idle usage-read spike. |

---
title: To do redesign and a Today card on Home (dashboard V2)
status: done
created: 2026-11-30
lastTouched: 2026-11-30
sessions: []
openQuestions: 0
---

## Summary

The developer approved this design on 2026-11-30 and will hand the build to another agent. Nothing in `dashboard-v2/`, `dashboard/` or `todos/` has changed yet. The mockup is the design to build to, and the decisions are recorded under "Decisions" below.

Mockup: `mockup/todo-today.html`. Open it in a browser. It has two views (Home and To do, switched from the sidebar), a theme toggle in the toolbar, and a review pill at the bottom with a clock slider and the Liquid Glass slider. The pill and the address options `#home`, `#light`, `#clock=14:20` and `#glass=60` are review aids and do not ship. Task titles come from the real list. The meetings, times, ticket stages and the other Home cards are sample data.

## The problem, in the developer's words

The developer moves between tasks and meetings all day. Keeping track of what to do today has become its own piece of work. The To do page in V2 still has the V1 layout, and Home shows only a count of open items.

## Facts found (workspace `1227acf`)

- V2 To do is a port of V1, as `plan.md` for DASH-6 asked ("Port `todos/public/todos.js` against `/api/todos`"). It has three panes: a 320px list, a large editor, and a 290px rail with linked tickets, details and history (`dashboard-v2/src/todos/index.tsx:12-33`).
- The list groups open tasks by planned date: Overdue, Today, This week, Later, Not planned (`dashboard-v2/src/todos/TaskList.tsx:90-95`).
- The real list (`.scratch/todos/tasks.json`, read 2026-11-30) has 10 tasks: 9 open, 1 done. None has a planned date. Every open task therefore sits in one group, "Not planned", and the grouping carries no information.
- A task stores `id`, `title`, `notes`, `status`, `plannedFor`, `createdAt`, `updatedAt`, `completedAt` and `origin`. The store drops any other field on every write (`todos/store.mjs:64-82`). There is no time of day, no order, and no place to record where the work stopped.
- Several tasks can be `doing` at once (`USAGE_GUIDE.md:124`).
- Home shows To do as one number in the Elsewhere card (`dashboard-v2/src/home/index.tsx:459-466`).
- The workspace has no calendar source. No file under `dashboard/`, `dashboard-v2/` or `todos/` reads Outlook, Google Calendar or any meeting feed.
- Home is one column below 1280px (`dashboard-v2/src/home/index.tsx:149`, the `xl:` grid), so the right-hand cards drop under the left-hand ones on a narrow window.

## What is wrong with the current page

The page is built around editing one task. The editor is the largest pane, and the list is a narrow column beside it. That suits writing notes, and it does not answer the question the developer asks many times a day: what am I doing now, and what comes after it.

Planning a task means opening it and setting a date. The real list shows nobody does that, so the page never knows what today holds.

Meetings are invisible. The developer's day is shaped by them, and the page cannot say how long there is before the next one.

When a meeting interrupts a task, nothing records where the task stopped. The developer has to rebuild that from memory afterwards.

## Design principles

1. **The page answers "now" and "next" without a click.** The task in focus and the time until the next meeting are the largest things on the page.
2. **Deciding "today" costs one keystroke.** A date field is for exceptions. `T` puts the selected task on today, `M` moves it to tomorrow, and a new task typed in the Today list is on today already.
3. **Capture never asks a question.** One field, Enter, done. A task with no day goes to Inbox.
4. **A meeting is a fixed point, and a task is not.** The page shows meetings on a time strip and tasks in an order. It does not pretend to schedule tasks into time slots, because no task has an estimate.
5. **An interruption leaves a note.** Each task has a one-line "Next step". Pausing keeps it, and the paused task shows it in the list.
6. **Nothing turns red for being late.** A task planned for an earlier day and still open appears in Today with a small "from Fri" tag. There is no Overdue group.
7. **No number on the page is ever wrong.** The focus card says "since 11:05". It does not run a stopwatch, because a stopwatch would keep counting through a meeting.

## The To do view

Two columns replace three. Screenshot: `mockup/todo-today-dark.png`.

**Left column, the day.**

- A header with the list name and a four-way switch: Today, Inbox, Upcoming, Done. Each shows a count. The shell owns the sidebar, so these are a switch inside the view and add no navigation entry.
- A capture field. It reads a day and a time out of what is typed: `Refinement 2pm 1h` becomes a one-hour meeting today at 14:00, and `BS-3808 conflict tomorrow` becomes a task for tomorrow linked to BS-3808. Chips beside the field show how the text will be read before Enter is pressed. `N` focuses the field from anywhere in the view.
- The focus card. On the left it shows the one task in focus: its title, its linked tickets with their workspace stage, the editable Next step line, and Done and Pause. On the right it shows the time until the next meeting ("Clear until 14:00, 2h 14m, then Dev Refinement"). During a meeting that side reads "In a meeting, 40 min left" (`mockup/todo-today-light-meeting.png`). With nothing in focus the card offers the first task in the list with a Start button (`mockup/todo-today-paused.png`).
- The day strip, inside the same card. It is a bar from 09:00 to 18:00 with a block for each meeting, a marker for the current time, and a chip per meeting underneath. The next meeting is highlighted, and finished ones are struck through.
- "Up next": today's open tasks in the developer's own order. A row shows the title, ticket chips, the Next step if there is one, and "from Fri" if it was carried over. Hovering or selecting a row shows Start and Tomorrow. `Alt` with the arrow keys reorders. The mockup does not wire drag and drop; the real view should.
- "Done today", collapsed, at the bottom.

**Right column, the inspector (380px).** It shows whatever is selected, task or meeting: title, Start or Pause and Mark done, When (Today, Tomorrow, Next week, Someday), Time, Next step, Notes, linked tickets, and Copy as Markdown and Delete. The old editor pane and the old rail merge into this one column. The History block is dropped; "Saved 11:46" stays.

**Inbox** lists tasks with no day, each with Today and Tomorrow buttons. **Upcoming** groups later days and includes their meetings. **Done** lists finished tasks.

**One task in focus.** Starting a task pauses the one that was in focus. The store still allows several `doing` tasks; the view stops creating that state.

**Keyboard.** `N` new, arrows move, `Space` done, `Enter` start, `T` today, `M` tomorrow, `Alt` with arrows reorder, `Esc` leaves a field.

## The Today card on Home

Screenshot: `mockup/todo-today-home-dark.png`.

- A new "Today" card goes at the top of the right-hand column, above "Where you left off". It shows a progress bar with one segment per task, the task in focus with Done and Pause, the next meeting with the time until it, the next three tasks with checkboxes that work in place, a line such as "1 more today, 2 in Inbox", and an "Add to today" field.
- The greeting line gains the day's state: "Monday 30 November · 5 left today · Dev Refinement at 14:00".
- The To do tile leaves the Elsewhere card, because the Today card replaces it. Elsewhere becomes three tiles in one row.
- Below 1280px Home is one column, so the Today card must be placed directly under the greeting there. Otherwise it would fall below every ticket card.
- The sidebar shows the number of tasks left today beside "To do". V1 had this count (`dashboard/public/index.html:48`) and V2 lost it.

## What has to change to build it

This section is a recommendation. None of it is built.

**Task store (`todos/store.mjs`, `todos/routes.mjs`, `todos/todos.test.mjs`, `todos/README.md`).** Five optional fields, all additive:

| Field | Type | Meaning |
| --- | --- | --- |
| `time` | `HH:MM` or empty | Start time. A task with a time is a meeting or fixed appointment. |
| `durationMin` | whole number, 5 to 480, or null | Length of a timed item. |
| `nextStep` | text, at most 200 characters | Where to pick the task up. |
| `order` | number | Position in the developer's own order. |
| `startedAt` | ISO time or null | Set by the store when status becomes `doing`, cleared otherwise, the same way `completedAt` already works. |

The V1 page keeps working. It sends only `title`, `notes`, `status` and `plannedFor`, and the store copies the current task before applying a patch (`todos/store.mjs:182`), so the new fields survive a V1 save once `present()` lists them. `dashboard/server.mjs` does not change.

**V2 To do (`dashboard-v2/src/todos/`).** The view is rewritten. `useTodos.ts` keeps its save queue. The pure rules (today's list, next meeting, clear time, the quick-add reader, carry-over) go in a new `model.ts` so Home can share them.

**V2 Home (`dashboard-v2/src/home/index.tsx`).** Add the Today card and the greeting line, remove the To do tile. Home and To do must read tasks through one shared query so a tick on Home shows in To do without a reload. Today they fetch separately (`home/index.tsx:110` and `todos/useTodos.ts:218`).

**Shell (`dashboard-v2/src/app/Sidebar.tsx`, `nav.tsx`).** The count beside "To do".

**Not checked yet.** The server's file watcher matches ticket folders and wiki pages (`dashboard/workspace-watch.mjs:6-7`). It looks as though a task write sends no event on `/api/events`, which means two open dashboard tabs would not update each other. The watcher's full pattern list needs reading before the build relies on either answer.

## Out of scope

- Reading a real calendar. See question 1.
- Time estimates on tasks, automatic scheduling, a Pomodoro timer, reminders or notifications.
- Recurring items. The daily stand-up would be typed each day, or copied forward by a later change.
- Agents adding tasks. `todos/README.md` already describes that hatch, and this design leaves it as it is.
- Any change to the V1 page.

## Decisions (developer, 2026-11-30)

1. **Meetings are typed by hand**, as tasks with a time. The fields are shaped so a calendar feed can fill them later. No calendar connection is built now.
2. **The Today card sits at the top of the right-hand column on Home**, above "Where you left off".
3. **The design is approved as shown in the mockup.** The mockup needs the five store fields, so the store change is read as part of the approval. The developer did not answer this point separately; the implementing agent should confirm it before editing `todos/store.mjs`.

Still open for the build, not for the design: the watcher question under "Not checked yet".

## Verification done on the mockup

The mockup was opened in a browser at about 1024px wide and checked in the dark and light themes. A scripted pass exercised the quick-add reader (five inputs, including "Read the 30 page report", which must not be read as a duration), pause and resume, moving an Inbox task to today, the Upcoming and Done lists, the all-done state, and the Home card following the clock into a meeting. It raised no script errors. A real click on Pause was checked as well. The layout was not captured at a full 1440px window, because the browser tab used for the check could not be widened.

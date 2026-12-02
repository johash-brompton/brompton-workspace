---
title: Pull requests redesign (dashboard V2)
status: done
created: 2026-12-01
lastTouched: 2026-12-01
sessions: []
openQuestions: 0
---

## Summary

The developer asked for a mockup of the V2 Pull requests page that matches Home, Tickets and To do, and goes further than a reskin. The developer approved this design on 2026-12-01. Nothing in `dashboard-v2/` or `dashboard/` has changed yet. The mockup is the design to build to, and the decisions are recorded under "Decisions" below.

Mockup: `mockup/prs-v2.html`. Open it in a browser. The review pill at the bottom switches between four states (Normal, All clear, Signed out, Loading) and sets Liquid Glass; the toolbar's sun icon switches the theme. The pill and the address options `#light`, `#glass=60`, `#state=clear|signedout|loading` and `#scope=waiting|shipped` are review aids and do not ship. PR #1835 and the four merged PRs are taken from the real page on 2026-12-01; every other PR, reviewer comment and ticket title is sample data.

Screenshots: `mockup/prs-before.png` (today's page), `mockup/prs-v2-dark.png`, `mockup/prs-v2-light.png`, `mockup/prs-v2-waiting.png`, `mockup/prs-v2-clear-glass.png`.

## Facts found (workspace `7eb6b41`)

- V2 PRs is a port of V1: two cards side by side ("Needs my review", "My PRs" with "Merged or closed in the last 7 days" underneath). Each PR is a box with a coloured left border, a row of chips and three text links (`dashboard-v2/src/prs/index.tsx:50-158`, `246-263`).
- `nextAction()` already sorts every open PR into `you`, `waiting` or `draft` and names the next step (`dashboard-v2/src/prs/model.ts:68-91`). The page never uses that grouping for layout; it only colours the border.
- The server already fetches, per PR, `reviewRequests`, `latestReviews`, `statusCheckRollup` (total, failing, pending), `mergeable`, `mergeStateStatus`, size, and for your own PRs every review, comment and line comment by other people (`dashboard/github-prs.mjs:14-18`, `115-185`).
- Review requests (other people's PRs) get no `verdicts` or `pendingReviewers`, although `latestReviews` and `reviewRequests` are already in the `gh pr view` payload (`dashboard/github-prs.mjs:116-126`).
- `withLocalTickets()` already opens each linked ticket's `manifest.json` to read its stage (`dashboard/server.mjs:627-648`). The same file holds the ticket title and `shippedTo`, which `/stow-knowledge` writes after a merge.
- Every `gh` call is read-only by design (`dashboard/github-prs.mjs:24-39`). Approving, commenting and merging stay on github.com.

## What is wrong with the current page

The page lists PRs; it does not say whose move it is. A review someone is waiting on, your own PR that only needs merging, and your PR that is simply waiting on others all look the same: a card with a border colour. You read every card to find the one thing to do.

Readiness is spread over chips ("1 failing", "Checks pass", "Behind base", reviewer names with ✓ and ⏳). You assemble "can this merge?" yourself.

Nothing links the PR back to the workspace flow. A merged PR whose ticket was never stowed looks finished.

## Design principles

1. **Sort by whose move it is, not by who wrote it.** "Your move" holds review requests and your own PRs that need you. "Waiting" holds PRs that are with other people or with CI. "Shipped" is the last 7 days.
2. **One thing first.** The top card names the single next move, why, and the one button that does it. Someone else blocked on you comes before your own work.
3. **Readiness at a glance.** Three rings per PR, in the order GitHub checks them: checks (outer), reviews (middle), branch (inner). A full green set glows. The inspector repeats them as a "Path to merge" list, so the rings never need a legend.
4. **Every button says what it does and where.** "Open the failing check ↗", "Merge on GitHub ↗". The page stays read-only and says so in the inspector footer.
5. **New activity is mail, not a badge.** A blue dot on the row, "2 new since you last looked" at the top of the conversation, and Mark seen (`E`).
6. **The PR page feeds the rest of the workspace.** Add to Today puts the move on the To do list. A merged PR with an unstowed ticket offers `/stow-knowledge`.

## The design

Two columns, the To do layout: the list on the left, the selected PR on the right (400px).

**Header.** "Pull requests", a three-way switch (Your move, Waiting, Shipped, each with a count; Your move's count is amber when it is not zero), and Refresh. Under it a filter field that matches title, ticket, repo or person, with one-tap repo chips (vsf, cornerstone, integrations, workspace). `/` focuses it.

**"Your next move" card** (Your move only, the To do focus card's shape). Left: the eyebrow names the move ("Review Kamil's pull request"), then the title, one sentence of why, chips for repo, ticket stage and size, and two buttons: the move itself (opens GitHub) and Add to Today. Right: "People waiting on you", the number of review requests and the longest wait. Bottom: **Your week**, seven day tiles from six days ago to today, with a mark for each PR merged (violet), opened (blue ring), reviewed by you (amber) and closed (grey), and "4 merged · open for 1.2 days before merging, typically" (the median). With nothing to do the card says "Nothing on GitHub is waiting on you" and points at Waiting.

**Rows.** Rings (or a merged, closed or draft glyph), the title without the `[BS-1234] -` prefix, and one meta line: the move in its colour ("1 check failing", "Re-review: you asked for changes", "Ready to merge"), repo and number, the ticket chip with its workspace stage, and the size bucket. The right side shows age and "2 new". Hover or selection swaps those for Today and Open buttons. A selected row takes the accent fill, as in To do.

**Waiting** groups PRs into "Waiting on reviewers", "Checks running" and "Drafts". **Shipped** groups by day and marks "Not stowed" on merged PRs whose ticket has no `shippedTo` entry for them.

**Inspector.**
- State tag (Open, Draft, Merged, Closed), repo and number, title, author and ages.
- A **next move callout** in the move's colour with its sentence and button. For PRs waiting on reviewers the button is **Copy a nudge**: a one-line message to paste into chat ("Hi Asitha, when you have a moment could you review brompton-vsf #1840 (BS-1461)? Checks pass. <link>"). For an unstowed merge it is **Copy `/stow-knowledge BS-1400`**.
- **Path to merge**: Checks (failing checks listed with links), Reviews (each reviewer with an initials avatar and their verdict, you shown as "Waiting on you"), Branch, Merge.
- **Conversation**: other people's reviews, comments and line comments, newest first, new ones highlighted, with Mark seen and "Show N earlier".
- **Ticket**: id, workspace stage and title, opening the Tickets view.
- **Size**: an added/removed bar, the counts, and a Files link.
- Footer: "Read only. Approve, comment and merge on GitHub." with Conversation and Files buttons.

**Keyboard.** `↑` `↓` move, `Enter` open on GitHub, `A` add to Today, `E` mark seen, `1` `2` `3` switch lists, `/` filter, `R` refresh. The footer also shows who is signed in and when the data was fetched.

**Signed out.** The list becomes one card: "The GitHub CLI is not signed in", `gh auth login` with Copy, and Refresh. Counts are hidden.

**Sidebar.** The count beside "Pull requests" is the Your move count.

## What has to change to build it

This section is a recommendation. None of it is built.

**Server (`dashboard/github-prs.mjs`, its test).** `buildReviewItem` adds `verdicts` and `pendingReviewers` from the `latestReviews` and `reviewRequests` it already receives, and `conflicts` and `behind` from `mergeable` and `mergeStateStatus`. No new `gh` call is needed. `summariseChecks` already returns `total`.

**Server (`dashboard/server.mjs`).** `withLocalTickets` adds `title` and `shipped` (true when the manifest's `shippedTo` lists this PR's URL or number) beside `stage`. It already reads that manifest.

**V2 PRs (`dashboard-v2/src/prs/`).** `index.tsx` is rewritten as a list, a hero card and an inspector. `model.ts` keeps `nextAction`, `sortCards`, the seen-state helpers and `sizeBucket`, and gains `readiness()` (the three rings) and the move wording. Add to Today posts to `/api/todos` with a title that contains the ticket id, so To do links it the way it already does.

**Shell (`dashboard-v2/src/app/Sidebar.tsx`).** The Your move count beside "Pull requests", the same way To do shows tasks left today.

## Decisions (developer, 2026-12-01)

1. **Order inside Your move:** review requests first (oldest first), then your own PRs, hardest first: changes requested, conflicts, failing checks, behind, ready to merge.
2. **Your week stays** in the top card, with the median days-to-merge.
3. **Copy a nudge stays.** It writes to the clipboard only; nothing is posted to GitHub.

4. **The design is approved as shown in the mockup** (2026-12-01). The approval covers the server additions listed under "What has to change to build it", because the rings, the reviewer list on review requests and the "Not stowed" mark need them.

## Verification done on the mockup

Opened at about 1024px wide (dark and light, Liquid Glass at 0 and 70). A scripted pass rendered every PR in the inspector under every list and state with no script errors. The browser tab used for checking had Cursor's element picker switched on, which swallows clicks, so clicks were exercised by calling the page's own click handler with each target. A real mouse click in a normal browser was not checked.

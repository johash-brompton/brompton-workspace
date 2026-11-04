# Proposal: PR Review Inbox (`/review-pr` + dashboard "Reviews" view)

- **Status**: Scout proposal, 2026-11-04. No workflow, dashboard, or product file was changed. Building it needs `/evolve-workflow`.
- **Verified against**: workspace `main` @ `a162c41`; `brompton-vsf` `origin/dev` @ `724f0182`; live GitHub reads through `gh` as `johash-brompton`.

---

## 1. What exists today (Codebase Reality)

The workflow has a review step, but it only reviews **your own** work. `/senior-review` starts from `git status` and `git diff` in a local product checkout and reads the ticket's `agent-tech-spec.md` (`.cursor/skills/senior-review/SKILL.md`, checklist Step 1). It assumes the code is on your disk, on your branch, with a ticket folder under `.scratch/work/`. A pull request a colleague opened and assigned to you fits none of those assumptions, so today you review it by hand on GitHub.

The dashboard has three views, Tickets, Wiki and Todos (`dashboard/public/index.html:24-35`). It has no view of pull requests. Its only review wiring is the `/senior-review {{TICKET_ID}}` command card (`dashboard/server.mjs:145-152`) and the `review-findings.md` artifact (`dashboard/ticket-artifacts.mjs:4-12`). Both are tied to tickets you implemented.

The safety guard already allows every GitHub read this feature needs. `scripts/hooks/gh-policy.mjs:12-30` allows `gh pr view|list|status|diff|checks`, `gh search`, and `gh api` GET on any repository. `gh pr review` (approve, request changes, or comment) is denied everywhere, and this proposal keeps it that way. **The approval click stays yours.**

The local Graphify graph already ranks open PRs. `mcp__graphify__triage_prs` with `project_path` set to `.scratch/graphify/vsf` returned CI state, review state, age, and blast radius for each open vsf PR. Graphify is the free local code-structure graph. It does not see Vue `<template>` blocks (`AGENTS.md` rule 8), so its blast radius undercounts template-only changes and works as a sort key, never as a verdict.

### Live snapshot: what is waiting on you right now

| PR | Ticket | Author | Base | Size | CI | Review state | Graph blast radius |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| vsf #1815 | BS-3622 (refined in this workspace) | asitha-navaratne | `dev` | 62 files, +174 / −2674 | ❌ `Scan storefront and middleware` failed; 3 × `test` passed | none | 59 nodes / 8 communities |
| vsf #1814 | BS-3679 (no workspace folder) | SindujanK | `stage` | 10 files, +753 / −215 | not read | CHANGES_REQUESTED | not ranked (base is `stage`) |

Your own vsf #1810 (BS-1461) also sits at CHANGES_REQUESTED with failing CI, so it is waiting on you as the author.

---

## 2. Where the load comes from

1. **Finding the work.** Requests are spread across three repositories and GitHub notifications. Nothing tells you which one to open first.
2. **Rebuilding context.** For each PR you work out what the ticket asked for before you can judge the code. For #1815 the workspace already holds the BS-3622 brief and spec, but nothing connects the PR to them.
3. **Reading big diffs.** #1815 is 62 files. Most of the −2674 lines are probably the 63-row hardcoded country array and locale files (`.wiki/domain/country-selector.md`), which need a skim, not a line-by-line read. Today every file looks equally important.
4. **Writing the review.** You type each comment yourself and keep track of what you already said.
5. **Re-reviewing.** When the author pushes again, you re-read the whole PR because nothing records which head commit you last reviewed.

---

## 3. Proposed design (Colleague Recommendation, not yet agreed)

```mermaid
flowchart LR
  GH[GitHub: gh search prs --review-requested=@me<br/>gh pr view / checks] -->|read only, every 15 min while dashboard open| INBOX[dashboard server<br/>GET /api/reviews]
  GRAPH[Graphify triage_prs<br/>per repo] --> INBOX
  WS[.scratch/work/BS-XXXX<br/>brief + agent-tech-spec] -->|ticket id from PR title| INBOX
  INBOX --> VIEW[Reviews view<br/>lanes + priority]
  VIEW -->|Copy or Run here| SKILL[/review-pr repo#N<br/>Scout, read only/]
  SKILL --> OUT[.scratch/work/_reviews/repo-N/review.md<br/>+ review.json]
  OUT --> VIEW
  VIEW -->|you read, edit, then post| HUMAN[You approve or request changes on GitHub]
```

### 3.1 New skill: `/review-pr <repo>#<number>` (Scout Mode)

This is a sibling of `/senior-review`. It reuses its five audit dimensions but reads the PR from GitHub, so you do not have to check the branch out.

1. **Read the PR.** Run `gh pr view` (title, body, base, head SHA, checks, existing review comments) and `gh pr diff`. Fetch the head with `git fetch origin pull/<n>/head` and read whole files with `git show FETCH_HEAD:<path>`. The working tree and current branch are never touched.
2. **Anchor to the ticket.** Parse `BS-XXXX` from the title or branch. If `.scratch/work/BS-XXXX/agent-tech-spec.md` exists, the spec is the oracle, exactly as in `/senior-review`. If it does not, read the Jira story through the read-only Atlassian tools and say loudly that no workspace spec exists.
3. **Sort the files into three groups.** *Read carefully* holds logic, composables, and checkout. *Skim* holds templates, styles, and tests. *Mechanical* holds locale dictionaries, lockfiles, snapshots, and deleted data tables. A line count and a reason sit beside each file, so a 62-file PR becomes "read these 6, skim these 14".
4. **Run the audit.** Use the `/senior-review` dimensions (shared callers, cross-system invariants, 11 storefronts, `NUXT_ENV_*`, PII in GTM, test locks). Then explain each failing check from its log, read with `gh run view --log-failed`, so you know whether the failure is the author's or the pipeline's.
5. **Write `.scratch/work/_reviews/<repo>-<n>/review.md`** with:
   - a recommendation (Approve / Request changes / Comment) that is explicitly labelled as the agent's suggestion,
   - a 60-second summary covering what the PR does, whether it matches the ticket, and the biggest risk,
   - the file map from step 3,
   - copy-ready review comments, one fenced block per comment with `path:line`, so you can paste each one into GitHub,
   - questions for the author,
   - `Reviewed head: <sha>`.
6. **Write `review.json`** (`headSha`, `recommendation`, `blockerCount`, `reviewedAt`) for the dashboard.

`/review-pr` writes only under `.scratch/work/_reviews/`. It never posts, approves, or comments on GitHub, and it never writes inside a product repository.

### 3.2 Dashboard: a "Reviews" view

A fourth nav tab beside Tickets, Wiki and Todos, with a count pill. Cards fall into four lanes:

| Lane | Rule | Why it saves time |
| :--- | :--- | :--- |
| **Ready for you** | Review requested, not a draft, CI green or still running | The only lane that needs your attention now |
| **Blocked on author** | CI failing, or you already requested changes and no commit has landed since | You do not spend review time on code that has to change anyway (#1815 would sit here until the scan passes, with the reason shown) |
| **Re-review** | The head SHA differs from `review.json.headSha` | The card shows "3 new commits since your review", and `/review-pr` only re-reads the delta |
| **My PRs** | You are the author with CHANGES_REQUESTED (#1810) | One click copies the reviewer's comments into `/implement-ticket BS-1461` on the existing branch |

Each card shows the repo and number, title, author, age, size, CI state, graph blast radius, the linked ticket (it opens the workspace ticket when one exists), and the agent review state (`none`, `drafted`, `stale`). The buttons are **Copy `/review-pr`**, **Run here** (a scout bot run, so `guard-scope.mjs` keeps it read-only), and **Open on GitHub**. Opening a card shows `review.md` with a copy button on each comment block, reusing the fenced-block extractor in `dashboard/ticket-artifacts.mjs`.

Inside a lane, cards sort by: linked to one of your workspace tickets first, then blast radius, then age.

**Data source.** A new server module, `dashboard/github-reviews.mjs`, runs `gh search prs --review-requested=@me --state=open --owner Brompton-Bicycle` and then `gh pr view` per result. It refreshes every 15 minutes while the dashboard is open, using the same timer style as `tickJiraSchedule` (`dashboard/server.mjs:1876-1877`), and caches results in `.scratch/work/_reviews/_inbox.json`. Pull requests change faster than Jira, so the three-times-a-day Jira cadence is too slow here.

### 3.3 How the dashboard tells you (notifications)

**Codebase Reality.** Today the bell in the header (`dashboard/public/index.html:66-71`) only lists Jira story changes from the three-times-a-day check (`dashboard/public/app.js:4099-4240`). The server already pushes live events to the page over `/api/events` (`dashboard/server.mjs:1485-1500`), and the page already has toasts (`dashboard/public/app.js:291`). No browser desktop notification exists.

**Proposal.** The `github-reviews.mjs` poller runs every 5 minutes while the dashboard server is up. Each run compares the new snapshot with the previous one in `_inbox.json` and raises one event per change:

| Event | Trigger | Where it goes |
| :--- | :--- | :--- |
| Review requested | A PR appears in `review-requested:@me` | Bell, toast, desktop notification |
| Re-review needed | The author pushed after your last review, or re-requested you | Bell, toast, desktop notification |
| Changes requested on your PR | A `CHANGES_REQUESTED` review lands on one of your PRs | Bell, toast, desktop notification |
| New comment on your PR | A review comment or thread reply from someone else | Bell, toast |
| CI failed on your PR | A check on your head commit turns `FAILURE` | Bell, toast |
| Your PR approved / mergeable | Required approvals met and checks green | Bell |

You'd see it in four places:
1. **Bell.** The panel gets a **Pull requests** section above the Jira one, and the badge counts both. Each card has **Open in Reviews**, **Copy command**, and **Dismiss**, the same actions the Jira cards have.
2. **Toast.** The server pushes a `pr-inbox-updated` event over `/api/events`, so an open dashboard updates without a reload.
3. **Desktop notification.** The page asks for browser notification permission once. After that, a Windows notification appears even when the dashboard tab is in the background. Clicking it focuses the card. Only the "needs you now" events use this, so it does not get noisy.
4. **Tab title.** `(2) Brompton Workspace` shows the count when you are in another tab.

**Fail Loud: the dashboard must be running.** When the dashboard server is stopped, nothing polls and nothing notifies. GitHub's own email is the backstop. A Windows scheduled task could poll with the dashboard closed, but it adds a moving part, so it is listed as optional (rollout step 4).

### 3.4 Your own PRs: resolving review comments

**What GitHub returns (verified live on your vsf #1810).** `gh api .../pulls/1810/comments` returns each line comment with `in_reply_to_id`, so threads can be rebuilt. `gh api .../pulls/1810/reviews` returns each review's state, body, and the commit it was made on. On #1810 today that gives:

| Thread / review | From | State the poller would show |
| :--- | :--- | :--- |
| `CHANGES_REQUESTED` on head `ea69891a`: "The copy has to match `Test ride simple translations.xlsx` … put these back" (table of keys) | kamil-brompton, 29 Oct 14:47 | **Needs you.** The review was made on your current head, after your 29 Oct 05:40 "applied all copy fixes" comment. |
| `tests/unit/lang/findAStoreCopy.spec.ts:1` "This test seems unnecessary…" | SindujanK | **Needs you.** No reply yet. |
| `StoreFinderContactFormField.vue:39`, `lang/fr.js:483`, `lang/ja.js:408` | asitha-navaratne | **Answered.** You replied. Waiting on the reviewer to resolve. |

**Fail Loud: resolved state needs GraphQL.** The REST API does not say whether a thread is resolved. Only GraphQL (`reviewThreads { isResolved }`) does, and the guard denies all GraphQL because a mutation cannot be told from a query (`scripts/hooks/gh-policy.mjs`, `isApiRead`). Without it the poller has to guess: a thread needs you when its last message is not yours. That guess is right for the #1810 rows above, but it would keep showing a thread that the reviewer resolved without replying. See decision 4.

**The resolution flow.**
1. The **My PRs** lane shows each of your open PRs with counts: `2 need you · 3 answered · CI ❌`.
2. **`/address-pr-comments BS-1461`** (Scout, new) reads the threads and reviews and writes `.scratch/work/BS-1461/pr-feedback.md`. It sorts each item into one of four kinds:
   - **Code change**: the comment asks for a change the spec supports. One `### C<n>` section with `path:line`, what to change, and the test that must catch it.
   - **Reply only**: a question the code already answers. A copy-ready reply that cites the line, for you to paste.
   - **Decision**: the reviewer and the spec disagree, for example SindujanK's "test is unnecessary" against the spec's locking test. The agent sets out both sides and you choose.
   - **Already handled**: you answered it, or a later commit changed that line.
3. **`/implement-ticket BS-1461`** reads `pr-feedback.md` in its existing Review Fix Pass, the way it reads `review-findings.md` today. It fixes the `C<n>` items on the same branch with Red-Green tests, stops at every **Decision**, and appends a Fix Pass Log line per item.
4. **You** push, paste the drafted replies, and re-request review. The agent never pushes or posts in a product repo, because `guard-shell.mjs` and `gh-policy.mjs` both block it. After the push, the poller sees the new head and moves the card to "Waiting on reviewer".

---

## 4. Decisions for you

1. **Is "PR approval requests" the PRs other people ask you to review?** This proposal assumes yes, with your own PRs as a secondary lane. If you meant chasing approvals on your own PRs, the priority flips to the "My PRs" lane, plus a nudge draft for each idle reviewer.
2. **Keep `gh pr review` blocked?** Recommended. The agent drafts and you post. The other option, allowing `gh pr review --comment` (never `--approve`) on product repos, would weaken a guard that currently has no exceptions for product repositories.
3. **Should a review hand-off ever touch a product ticket folder?** Recommended no. Reviews of other people's PRs live in `_reviews/` so they never change your ticket manifests or `workflowStage`. A PR linked to your own refined ticket (like BS-3622) only links to that folder. Feedback on **your** PRs is different: `pr-feedback.md` goes in your ticket folder because `/implement-ticket` acts on it.
4. **Allow one fixed read-only GraphQL query?** Recommended yes, narrowly. `gh-policy.mjs` would accept `gh api graphql` only when the query is read from a checked-in file (`scripts/github/review-threads.graphql`), so the guard compares an exact file and never parses free text. That gives true resolved state. If you say no, the "last message isn't mine" guess is used, with its blind spot shown on the card.
5. **Desktop notifications on?** Recommended yes, for the three "needs you now" events only.

---

## 5. Rollout if approved (`/evolve-workflow`)

1. `/review-pr` skill (`.cursor/skills/review-pr/SKILL.md`), a `review-pr.template.md`, a `review.json` schema, a command card in `server.mjs`, and the mirror via `scripts/setup-workspace.ps1`. You can use it from chat straight away.
2. `github-reviews.mjs`, `GET /api/reviews`, and the Reviews view with its four lanes, with unit tests next to the existing `*.test.mjs` files and fixtures in `dashboard/fixtures/`.
3. Notifications: snapshot diffing, the bell's Pull requests section, the SSE event, desktop notifications, and the tab-title count.
4. My PRs: thread rebuilding, the `/address-pr-comments` skill, the `pr-feedback.md` template, and the `/implement-ticket` Review Fix Pass reading it. The GraphQL allowlist entry ships here if decision 4 is yes, with guard tests that a mutation and a free-text query are both denied.
5. Re-review delta (`gh pr diff` limited to the commits after `headSha`). Optional: a Windows scheduled-task poller for when the dashboard is closed.

Each step lands as its own `workflow/<slug>` PR, with `npm test` passing.

## 6. Limits (Fail Loud)

- Graphify blast radius misses Vue templates, Stencil Handlebars, and runtime string keys, so a template-heavy PR can look small. The file map in step 3 reads the actual diff for that reason.
- `triage_prs` filters by base branch. #1814 targets `stage` and did not appear in the `dev` ranking, so the inbox has to come from `gh search`, not from the graph.
- The cornerstone and integrations searches returned no requests today. They were covered only by the org-wide search, not by a per-repo graph triage.

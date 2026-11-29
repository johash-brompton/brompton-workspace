# Harness improvement — handover for the next session (2026-11-29)

Start here. The full review is `harness-review-2026-11-29.md` at the workspace root.

## How the user wants this run
- One phase at a time, and only after the user says go for that phase.
- The work runs in Sonnet subagents. The builder works in an isolated worktree. A second, fresh-context Sonnet reviewer sees only the scope and the diff. The main session verifies the cited lines itself before reporting.
- The user is saving usage until the weekly reset on Wed 2026-12-02. Phase 1 cost +11% of the 5-hour limit and +2% of the weekly.
- Never commit, push or open a PR without the user's go-ahead. Config changes (for example `~/.claude/settings.json`) are shown to the user and confirmed before they are applied.

## Phase status
| Phase | Status |
|---|---|
| 1. AC deviation register + checklist items quoted from the AC | **Merged: PR #111, main @ b61ce3b (2026-11-29).** |
| 2. Guards: user-level shell guard for product-repo sessions; guard-scope asks before IDE product edits outside `feature/BS-*` | **Merged: PR #112, main @ 025313c (2026-11-29).** User still applies the user-level hook and removes worktree `agent-a714520d795aaa882` + local branch. `~/.claude/settings.json` not changed yet. |
| 3. AC-trace step in spec-reviewer, pending-grill stage gate, `tools:` on read-only subagents | **Merged: PR #113, main @ 28193f1 (2026-11-29).** User removes worktree `agent-acc334890b3d0163f` + local branches. |
| 4. Defect log in the manifest + `npm run defects:report` | Not started |
| 5. Replay set baseline (3-5 past tickets, one yes/no check each) | Not started. Expensive; do it after Wednesday |
| 6. Trim AGENTS.md and rules to about 150 lines, drop Model Fit banners and branded framing | Not started (needs Phase 5) |
| 7. `enableAllProjectMcpServers` fix, prune stale worktrees | Not started |

## Phase 1: where it is
- Worktree: `.claude/worktrees/agent-a5fd342425cc94508`, branch `worktree-agent-a5fd342425cc94508`. The changes are uncommitted.
- Contents:
  - `acDeviations` in `manifest.schema.json`
  - `scripts/audit-ac-deviations.mjs` (+ a test with 26 cases, fixtures `scripts/fixtures/ac-deviations/`, npm `ac:audit` and `test:ac-audit`)
  - `decisions-fyi.template.md`
  - the handover QA block "Where this build differs from the acceptance criteria"
  - checklist `source` and `acQuote`
  - spec template: QA items quoted from the AC first, plus an AC deviations section
  - rule 02 "Asking is optional, telling is not" and "No silent improvements"
  - one sentence in AGENTS.md §3
  - refine-story, technical-analysis, implement-ticket and senior-review wired in (mirrored to `.claude/skills`)
- Verified in the main session: 26/26 tests pass. `BS-1461 --stage=IN_REVIEW` exits 1 (MISSING_KEY). `--stage=in_review` exits 2. `--all` exits 0. The FYI template says that silence does not clear the gate.
- Gate behaviour: `/implement-ticket` runs the audit with `--stage=IN_REVIEW` after it writes the handover. `/senior-review` runs it with `--stage=DONE`. A ticket with no `acDeviations` key now blocks at those gates; an empty array is enough to pass.

## Phase 1: decisions taken 2026-11-29
- Shipped as PR #111 (the user said ship). `npm test` was green and the audit tests passed 26/26 in the worktree before the commit.
- `decisions-fyi.md` is added to the Humanizer scope table (`/refine-story` Step 4, `/technical-analysis` Step 7).
- BS-1400 D2 and D3 become rows V3 and V4 in the backfill proposal.
- The audit does NOT join the CI sweep yet.
- The LOG line went into the main checkout's `.wiki/LOG.md` as an uncommitted edit. It was kept out of the PR so the user's own LOG edits do not block `git pull --ff-only`. It ships with the next `/ship-workspace`.

## Phase 1: still to do
- Done: PR #111 squash-merged and main fast-forwarded. The user deletes the local branch `workflow/harness-phase-1` and removes worktree `agent-a5fd342425cc94508`.
- Apply the backfill only after the user's BS-1400 edits on `main` are committed.

## Phase 1: original to-do list (history)
1. Move the worktree changes onto a `workflow/harness-phase-1` branch, cut from an up-to-date workspace `main`. Commit, open a PR, then squash-merge per AGENTS.md §5, or use `/ship-workspace`.
2. Add this LOG line to `.wiki/LOG.md` at commit time. The main checkout has uncommitted LOG edits, so merge it in, don't overwrite:
   `2026-11-29: Harness Phase 1 "tell, don't just ask": manifest acDeviations, scripts/audit-ac-deviations.mjs (+test, ac:audit), decisions-fyi template, QA handover deviation block, rule 02 ask-vs-tell, wired into refine-story, technical-analysis, implement-ticket and senior-review. Backfill for BS-1461 and BS-1400 proposed in _evolve/harness-phase-1-backfill.md, not applied.`
3. Backfill: the proposal is in the worktree at `.scratch/work/_evolve/harness-phase-1-backfill.md`. Apply it to the BS-1461 and BS-1400 manifests only after the user's uncommitted BS-1400 edits on `main` are committed.
4. Open questions for the user:
   - Should `decisions-fyi.md` go through the Humanizer scope table (`brompton-overrides.md`)?
   - Should BS-1400 D2/D3 (address order agreed on Teams) become deviation rows?
   - Should the audit join a CI sweep?

## Phase 2: where it is
- Part A needed no guard code: `guard-shell.mjs:234` already resolves the repo from the payload `cwd`. New test in `scripts/hooks/guard-shell.test.mjs` covers a session rooted in a `brompton-vsf-*` repo. The user-level hook block (fail-closed wrapper added after review) is in the worktree at `.scratch/work/_evolve/harness-phase-2-user-settings.md`; the user applies it by hand after confirming.
- Part B: `assessProductBranch()` at the end of `scripts/hooks/devops-scope.mjs`, called in `guard-scope.mjs` after the DevOps checks. IDE product writes ask unless HEAD matches `feature/BS-<n>`. One AGENTS.md §5 sentence updated.
- Verified in main session: 37/37 guard tests pass; builder's `npm test` passed.
- Decided 2026-11-29: `feature/BS-<n>` only; SEC branches still ask. Reviewer nits not done: case-insensitive product-repo match (`devops-ownership.mjs:19`, pre-existing), tests for detached HEAD / `.git` file / NotebookEdit, extra ask on a DevOps-approved write off a BS branch (accepted).

## Phase 3: where it is
- `scripts/audit-pending-grill.mjs` (+22 tests, fixtures `scripts/fixtures/pending-grill/`, npm `grill:audit`, `test:grill-audit`); npm test runs it over real tickets as warnings only. Wired into refine-story, technical-analysis, sync-ticket and implement-ticket (Blocker Gate).
- Real tickets flagged today (READY_TO_IMPLEMENT with a pending item): BS-3800, BS-3802, BS-3803.
- spec-reviewer AC trace (step 8, A1.. blockers, fix kind `decision`); senior-review passes the AC lines. `tools: Read, Grep, Glob, Bash` on spec-reviewer and blast-radius-auditor; the other agents write files and keep their tools (ba-refinement-analyst already had `disallowedTools`).
- Main session fixed three parser gaps from review: every Pending section is read, "None"-prefixed text is no longer treated as empty, "## Pending decisions resolved" is not a Pending heading.
- Left as is (nits): implement-ticket demotes an IN_REVIEW ticket with a pending item to BLOCKED_ON_PO (consistent with the rule); `--all` only scans `BS-*`; `--stage X` with a space is a usage error; folders without a manifest (BS-4037, BS-4055, BS-4081) error in non-warn mode.

## Traps for builders
- Do NOT run `scripts/setup-workspace.mjs`/`.ps1` in a worktree. It writes a git hook into the shared `.git` and rewrites `.cursor/hooks.json`. Copy `.cursor/skills` and `.cursor/agents` to `.claude/` byte for byte instead. Rules are not mirrored; CLAUDE.md imports them.
- `verify-workspace.mjs` needs `node_modules` and an untracked `.cursor/hooks.json`. Use a junction to the main checkout's `node_modules` and copy `hooks.json` in temporarily, then remove both.
- The main checkout has uncommitted ticket and LOG edits. Builders must not touch real `.scratch/work/BS-*` folders or `.wiki/LOG.md`.

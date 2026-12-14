# Proposal: trim `AGENTS.md` §5 (step 3 of the 2026-12-11 token-budget plan)

Status: awaiting developer approval. Nothing in Layer 3 is written yet.

## What moves

`AGENTS.md` lines 176-196 @ `54d7a4f` (three bullets, 8,241 bytes) move byte for byte into a new page,
`.wiki/invariants/workflow-guardrails.md`, under three headings: `## DevOps Ownership Boundary`,
`## Jira Drift Alerts`, `## Dashboard bot runs`. The page gets frontmatter (`category: invariant`,
`repos: [workspace]`, `verifiedCommit: []`, `status: current`), one `INDEX.md` row, and citations to the
scripts each bullet names. The rest of §5 (Jira read-only, product Git, workspace Git, `gh` policy,
Postman) stays as it is.

## Before (today, abridged; full text is lines 176-196)

- **DevOps Ownership Boundary**: 6 sub-bullets, 2,541 bytes (map file, which skills run the check and what
  they write, implement stop, guard-scope behaviour, AWS policy, dashboard chip).
- **Jira Drift Alerts**: 7 sub-bullets, 3,926 bytes (two read moments, auto-sync internals, stale gate,
  sibling alerts, prototype alerts, DONE, CLOSED).
- **Dashboard bot runs**: 5 sub-bullets, 1,774 bytes (telemetry, bot scout scope, IDE run mode, guard-mcp,
  session hot cache).

## After (the exact replacement text, revised for the 7 KB target)

Line 157 (the hook intro, 491 bytes) becomes:

```markdown
Enforced by instructions and by the project hooks in `.cursor/hooks.json` and `.claude/settings.json` (scripts and fail modes: `.wiki/invariants/workflow-guardrails.md`). The guards fail closed; telemetry fails open:
```

Lines 176-196 become:

```markdown
- **DevOps Ownership Boundary** (ask before, not after): never write a DevOps-owned path until the ticket's manifest records approval for it (`guard-scope.mjs` denies it in every run mode; a shared path asks). `/implement-ticket` stops while `devops.owned` is `true` and `approvedBy` is empty, and only the developer records `askedOn`, `approvedBy`, and `approvedOn`. AWS is read-only: never use a write profile such as `brompton-dev`, and never run `terraform apply|destroy|import|state` or `sam deploy|delete|sync`. Read the page's DevOps section before infra changes or any `aws` call.
- **Jira Drift Alerts (read-only)**: Before `/refine-story`, `/technical-analysis`, or `/implement-ticket` continue on a ticket whose `jiraSync.stale` or `siblingSync.stale` is true, stop and send the user to `/sync-ticket BS-XXXX`. `prototypeSync.stale` is a heads-up, not a stop. A Jira comment never turns a RED blocker GREEN by itself, and `CLOSED` is set only from Jira evidence. Read the page's Jira section before setting `DONE` or `CLOSED` or touching sync code.
- **Dashboard bot runs**: bot Scout runs write only under `.wiki/` (except `.wiki/raw/`) and `.scratch/work/`; bot `/implement-ticket` runs need the developer's authorisation for that ticket. IDE chats still refuse product-repo edits unless `/implement-ticket` was invoked, because the guard only asks. Read the page's bot section before changing hooks or run modes.
```

New text 1,644 bytes against 8,732 moved: AGENTS.md drops by 7,088 bytes (passes 7,000; misses 7 KiB = 7,168). The intro paragraph moves to the page verbatim too.

## What each short rule keeps, and why the rest is safe to drop from the always-on load

| Kept every turn (not enforced by a guard, or a hard stop) | Moved only (a guard enforces it, or a skill already carries it) |
| :--- | :--- |
| No write to an owned path without recorded approval; `/implement-ticket` stop; only the developer fills approval fields; AWS read-only, no write profile; no terraform/sam deploy | Map file and its test (`devops-ownership.json`); the check each planning skill runs and what it writes (all six skills carry it: refine-story, triage-bug, technical-analysis, sync-ticket, security-scan, implement-ticket); the AWS allow/ask list (`aws-policy.mjs`); dashboard chip |
| Stale-ticket stop gate (sentence kept verbatim); prototype heads-up; proposed answer never turns RED GREEN; `CLOSED` only from Jira evidence | Read moments and auto-sync internals (`auto-sync.mjs`, sync-ticket Mode 3); sibling and prototype check mechanics (scripts + sync-ticket); `DONE` until `shippedTo`; reopen handling (sync-ticket carries it) |
| Bot scout write scope; bot `/implement-ticket` authorisation; IDE chats refuse product edits unless `/implement-ticket` | Telemetry payload; `guard-mcp.mjs` denials (enforced); session hot cache (opt-in hook) |

## Pointer updates

- `.cursor/skills/refine-story/SKILL.md:70`, `sync-ticket/SKILL.md:68`, `technical-analysis/SKILL.md:38`,
  `triage-bug/SKILL.md:105`: "`closed` per `AGENTS.md` §5" now points to the wiki page's Jira section
  (the reopen and `closed` field detail moved there).
- Every other "`AGENTS.md` §5" reference found (`00-core` line 21, evolve-workflow, ship-workspace,
  `USAGE_GUIDE.md:368`, `scripts/workspace-batches.mjs`) points at the Git or `gh` rules that stay. No change.
- Historical notes (`.wiki/LOG.md`, `.scratch/work/_evolve/`, `_discussions/`, ticket plans) are records
  of the past and stay as written.
- Mirrors: `scripts/setup-workspace.ps1` after the skill edits. No `.mdc` file changes.

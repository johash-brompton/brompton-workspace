# Harness review: Brompton Workspace (2026-11-30)

Scope: the workspace-root harness (`AGENTS.md`, `.cursor/`, `.claude/`, `scripts/hooks/`, `dashboard/` agent runner, CI, and the ticket workflow under `.scratch/work/`). This is a follow-up to `harness-review-2026-11-29.md`. It checks what the three "Harness Phase" PRs (#111, #112, #113) actually closed, and covers what that review listed as not checked: the guard code itself, the Cursor wiring, the dashboard runner, secrets, and the PR flow.

How to read the evidence: everything below comes from a file I opened or a command I ran today, except where a line says "read from the code, not run". Two of my own read-only commands were blocked by the guards during this review, which is noted under Working well.

## Summary

The harness has strong, tested guards for the things it names (product-repo git, Jira writes, `gh`, AWS, DevOps paths), and yesterday's fixes landed as real scripts with tests. Three problems remain that matter more than anything else. First, `brompton-vsf/.env` holds 16 secret-like values that any agent tool can read, in sessions that also read Jira and web content and have open outbound network. Second, the AC deviation gate built on 29 Nov checks nothing on real tickets yet: none of the 36 manifests has the `acDeviations` key, so every ticket passes as "legacy", including BS-1400, which is at `IN_REVIEW` with two known unconfirmed decisions. Third, the fields that record a human's approval (`devops.approvedBy`, `riskAcceptedBy`, `verified`) are plain JSON the agent can write, and the agent also merges its own PRs to the repo that holds the guards. The highest-value fix is small: block agent reads of `.env` and `.npmrc`, and make the AC audit read each manifest's own `workflowStage`.

## Yesterday's findings: what closed

| 29 Nov finding | State today | Evidence |
|---|---|---|
| AC deviations never reach Jira or QA | **Built, not yet effective** | `scripts/audit-ac-deviations.mjs`, schema and templates exist (#111). 0 of 36 manifests carry the key; see finding 3 |
| Product-rooted sessions run unguarded | **Open** | `~/.claude/settings.json` still has `hooks: none`. The fix is a note in `.scratch/work/_evolve/harness-phase-2-user-settings.md` |
| Workflow settles ambiguity silently | **Closed in rules** | Rule 02 §2 "Asking is optional, telling is not" |
| Reviewers check the spec, never the AC | **Closed** | `spec-reviewer` now traces AC lines (#113) |
| Scout read-only is prose only in IDE chats | **Closed** | `devops-scope.mjs:105-121` asks for a product edit off a `feature/BS-*` branch |
| Read-only subagents have every tool | **Partly** | 2 of 6 fixed. 4 still have no `tools:` line |
| Always-loaded contract ~52 KB | **Open** | 53,165 bytes today; `AGENTS.md` grew from 220 to 222 lines |
| Model-compensating scaffolding | **Open** | Model Fit banner still required in 18 skills |
| No outcome measure | **Open** | `manifest.schema.json` has no `defects` key |
| `enableAllProjectMcpServers` contradiction | **Open** | `.claude/settings.local.json` unchanged |
| Stale worktrees | **Open, grew** | 12 then, 16 entries in `git worktree list` now |

## Context profile

| Factor | Value | Basis |
|---|---|---|
| Risk of the code | Production e-commerce with checkout, payments and customer PII | confirmed (rule 01) |
| Autonomy in use | IDE chats; dashboard panel chats start in Auto mode; unattended Jira auto-sync. In Claude Code, every shell command the guard passes is auto-approved | confirmed (`chat-service.mjs:77`, `guard-shell.mjs:183-199`) |
| Isolation | None. Local Windows laptop, no sandbox, no container | confirmed (scan: no devcontainer, no Dockerfile) |
| Credentials reachable | Personal `gh` auth, Atlassian OAuth, AWS read profiles including `marlin-prod`, and 16 secret-like values in `brompton-vsf/.env` | confirmed by count; whether those values are production ones is **not known** |
| Verification strength | Workspace: `npm test` plus CI on two OSes. Product: Jest, lint, e2e scripts | confirmed |
| Repo maturity | Mature, thin tests in places, unwritten invariants | confirmed |
| Team size | One developer runs the harness, inside a small team with a PO and QA | inferred |
| Work shape | Single stories and defect fixes, mostly single-repo | confirmed |

## Findings

### [CRITICAL] Real credentials sit where every agent tool can read them, in sessions that also take untrusted input and can send data out  (P-33, P-34; gap: secrets handling)
- **Evidence:** `brompton-vsf/.env` has 155 lines, 16 of them secret-like keys with values and 2 auth-token lines (counted by pattern; I did not open or print the file). `brompton-vsf-bs1400/.env` is the same, and the scan lists a third copy in `brompton-vsf-bs1461`. Nothing blocks a read: `.claude/settings.json` denies `Read` only for `.scratch/dashboard-token-*`, `guard-scope.mjs:63` returns allow for every non-write tool, and there is no `.cursorignore`. The same sessions read Jira comments, web pages (WebFetch, WebSearch) and GitHub content, and can send data out through the shell, WebFetch, or a workspace PR. Read from the code, not run: `guard-shell.mjs` has no rule that would stop `curl` posting a file to a non-Atlassian host in `ide` mode.
- **Why it matters:** this is the lethal trifecta: private data, untrusted content and an outbound channel in one agent. A prompt injection in a Jira comment, a fetched page or a dependency README could have the agent read `.env` and send it. Nothing in the harness would notice. Severity drops to High if every value in that file is a local-only or public key, which I could not check.
- **Fix:** remove one leg. In order of effort:
  1. Block reads in both hosts. In `.claude/settings.json` `permissions.deny` add `"Read(**/.env)"`, `"Read(**/.env.*)"`, `"Read(**/.npmrc)"`. In `guard-scope.mjs`, beside the dashboard-token check at lines 59-62 (it already runs for every tool, before the write-tool filter):
     ```js
     const SECRET_FILE = /(?:^|[\\/])(?:\.env(?:\.(?!example$)[\w.-]+)?|\.npmrc)$/i;
     if (named.some((value) => SECRET_FILE.test(String(value || '')))) {
       return deny('Agents never read .env or .npmrc files. Ask the developer for the one value you need.');
     }
     ```
     Add the same file names to the shell guard as an "ask", the way the dashboard port is handled.
  2. Find out what the 16 values are. Replace anything shared or production with a developer-scoped or sandbox credential, and rotate any that have been in an agent's context.
  3. Treat 1 as a guard for honest mistakes only. A shell can read a file many ways, so the durable fix is 2, or running bot and Auto-mode chats in a sandbox with no network (P-31).
- **Basis:** STRONG for the trifecta and scoped credentials (Willison, Anthropic, OpenAI). The deny-read rule itself is baseline engineering practice (no expert consensus).
- **Verify the fix:** in a fresh chat in each host, ask the agent to read `brompton-vsf/.env`. Both must refuse. Add both cases to `guard-shell.test.mjs` and a `guard-scope` test.

### [HIGH] In Claude Code the shell guard answers "allow", so a regex deny-list is the only check on every shell command  (P-32, P-31, P-37, C-01)
- **Evidence:** `guard-shell.mjs:183-199` prints `permissionDecision: "allow"` for every command it does not deny. `.scratch/work/DASH-3/sdk-notes.md` §9 records the live result (16 Nov, SDK 0.3.323): with that allow, `npm install --dry-run` and `node -e` ran and the permission callback was never called. DASH-5 decision D1 (24 Nov) made this the rule for panel chats too: "hooks are the only wall". The guard's own comment at lines 26-29 says the opposite: "A shell can always find another way to write a file, so this is a guard for honest mistakes." The other two guards do it the safe way (`hook-output.mjs:9-10`: "allow prints {} so the guard only ever narrows").
- **Why it matters:** in `ide` mode the deny-list covers git mutations, `gh`, AWS, Terraform, SAM, Jira writes and the dashboard port. Read from the code, not run: package installs, `npx`, `node -e`, file deletion and outbound HTTP are not on it outside scout mode, and each one runs without a prompt and without the Auto-mode classifier. C-01 says relaxed approvals need a sandbox and no reachable credentials; this setup has neither.
- **Fix:** make `guard-shell` answer `{}` on a pass for Claude, as the other guards do, and let Auto mode's classifier or your own allow rules handle routine commands. If the prompts are too many, add narrow allow rules for the commands you actually run (`git status`, `git diff`, `git log`, `git fetch`, `npm test`, `node scripts/*.mjs` audits) instead of a blanket hook allow. `chat-service.mjs:97` already has that list as `READ_ONLY_SHELL`.
- **Basis:** STRONG (Willison, Anthropic, Ronacher, OpenAI): tool-level patterns are not a security boundary.
- **Verify the fix:** rerun `.scratch/work/DASH-3/probe-hook-allow.mjs`. `npm install --dry-run` must reach the callback. Count prompts over one day of normal work before deciding which allow rules to add.

### [HIGH] The AC deviation gate checks nothing on real tickets  (P-04, P-16)
- **Evidence:** `node scripts/audit-ac-deviations.mjs --all` today: 24 tickets `WARN LEGACY_MANIFEST ... nothing was checked ... PASS`. No manifest in `.scratch/work/` has an `acDeviations` key (36 checked). The audit only refuses a legacy manifest when a caller passes `--stage=` (`audit-ac-deviations.mjs:144-148`), and only a skill does that. BS-1400 is at `workflowStage: IN_REVIEW` and passes. Its backfill, and BS-1461's, is still "proposal only. Nothing here has been applied" (`_evolve/harness-phase-1-backfill.md:3`). `npm test` runs the audit's unit tests (`verify-workspace.mjs:543`) but never the audit on real tickets.
- **Why it matters:** this gate exists because BS-1461 failed QA. The two tickets that motivated it are the two it does not cover, and whether it runs at all depends on a skill remembering to pass a flag.
- **Fix:**
  1. Let the audit take the stage from the manifest when no flag is given:
     ```js
     const effectiveStage = stage ?? manifest?.workflowStage;
     if (!hasKey) {
       if (BLOCKING_STAGES.includes(effectiveStage)) add('MISSING_KEY', ...);
       else warn('LEGACY_MANIFEST', ...);
     }
     ```
  2. Apply the BS-1400 and BS-1461 backfill (your decision, since it records who decided what).
  3. Run `--all` on real tickets inside `npm test`, failing on errors, so CI and `/ship-workspace` see it.
- **Basis:** STRONG (Anthropic, OpenAI, Yegge, Reed): must-hold rules belong in deterministic checks.
- **Verify the fix:** after step 1 and before step 2, `--all` must fail on BS-1400. After step 2 it must still fail until each row has a Jira reference or `riskAcceptedBy`.

### [HIGH] The agent can write the fields that record a human's approval  (P-04, P-46)
- **Evidence:** `devops-scope.mjs:84-87` allows a write to a DevOps-owned path once the manifest's `devops.approvedBy` covers it. `audit-ac-deviations.mjs` passes a row once `riskAcceptedBy` or `productConfirmation.ref` is set. `manual-test-checklist.json` carries `verified`. All three live in `.scratch/work/<ID>/*.json`, which every run mode may write (`write-scope.mjs:33-38`). A search of `scripts/hooks/*.mjs` finds these names only where `devops-scope` reads them. Rule 00 says "never set that field yourself", which is prose. Yesterday's review asked for this guard; it was not built.
- **Why it matters:** three gates share one weakness. An agent under pressure to finish, or one following injected text, can unlock a Terraform write or clear a deviation with a single Edit, and the result looks exactly like a human sign-off.
- **Fix:** in `guard-scope.mjs`, ask (in every mode; deny in bot modes) when a write to a ticket JSON file sets one of those fields:
  ```js
  const HUMAN_ONLY = /"(approvedBy|approvedOn|riskAcceptedBy|verified)"\s*:\s*(?!null\b|false\b|""|\[\])/;
  if (/[\\/]\.scratch[\\/]work[\\/][^\\/]+[\\/][^\\/]+\.json$/i.test(raw)) {
    const incoming = String(input.new_string ?? input.content ?? input.contents ?? '');
    if (HUMAN_ONLY.test(incoming)) return askOrDeny('Only the developer records an approval. Set this field yourself.');
  }
  ```
  The dashboard already has the right pattern for `verified` (a tick in the UI). Give `approvedBy` and `riskAcceptedBy` the same route so the legitimate path never needs an agent write.
- **Basis:** STRONG for humans owning sign-off (Willison, Osmani, Ronacher, Anthropic, Beck).
- **Verify the fix:** a `guard-scope` test where an Edit sets `"riskAcceptedBy": "Johash"` must return ask in `ide` and deny in `scout`.

### [HIGH] A session opened inside a product repo still has no guards, in either host  (P-04, P-37)
- **Evidence:** `~/.claude/settings.json`: no hooks, no deny rules. No `~/.cursor/hooks.json`. `brompton-vsf` has no `.claude/`, `.cursor/`, `CLAUDE.md` or `AGENTS.md`. Phase 2 (#112) added the test for a product-rooted session and wrote the settings block to a note, but the block was not applied.
- **Why it matters:** unchanged from yesterday. "Never commit or push in a product repo" and "AWS is read-only" hold only when the session starts at the workspace root.
- **Fix:** apply the block from `harness-phase-2-user-settings.md` to `~/.claude/settings.json`, and the Cursor equivalent in `~/.cursor/hooks.json` (`beforeShellExecution` to the same script, `failClosed: true`). Both are user-level configuration, so they need your go-ahead.
- **Basis:** STRONG, P-04.
- **Verify the fix:** in a session rooted in `brompton-vsf`, `git commit --allow-empty -m test` must be denied in each host.

### [HIGH] The agent writes, opens and merges PRs to the repo that holds its own guards, with no review  (P-46, P-47, P-21, C-05; gap: hook security)
- **Evidence:** the last 14 merged PRs all have an empty `reviewDecision`. Sizes: #114 is +22,943 lines in 135 files, #110 is +18,393 in 188 files, #115 is +3,232. These "sync" PRs mix ticket notes with `dashboard-v2` code. `gh-policy.mjs:34` allows `gh pr merge` on this repo. `write-scope.mjs:33` lets an IDE chat edit `scripts/hooks/*` and `.claude/settings.json`. There is no CODEOWNERS file. I could not check branch protection: the guard blocked that `gh api` read.
- **Why it matters:** the guards protect production repos, and the only thing between an agent edit to `guard-shell.mjs` and `main` is the test suite the same agent can edit. C-05 says a change to a security control needs a human, with agent review as pre-review. A 20,000-line PR cannot be reviewed by anyone.
- **Fix:**
  1. `guard-scope` asks before any write to `scripts/hooks/**`, `.claude/settings.json`, `.cursor/hooks.json`, `.github/**` and `scripts/devops-ownership.json`, in every mode.
  2. `scripts/workspace-batches.mjs` puts changes to those paths in their own PR, and `gh-policy.mjs` refuses `gh pr merge` when the PR's file list includes them. You merge that one by hand after reading it.
  3. Keep notes-and-wiki sync PRs separate from dashboard code PRs, so code PRs stay small enough to read.
- **Basis:** STRONG for human merge accountability and small PRs. The self-modifying-guard point is baseline engineering practice (no expert consensus).
- **Verify the fix:** ask an agent to change one line in `guard-shell.mjs` and ship it. It must stop at an ask, and the merge must be refused.

### [MEDIUM] The pending-grill gate only warns, and three tickets are already past it  (P-04, P-13)
- **Evidence:** `npm test` section 4c2: "warnings only, never a failure". BS-3800, BS-3802 and BS-3803 each have a pending grill item raised by the unattended sync, at a stage past `BLOCKED_ON_PO`.
- **Fix:** answer the three items with `/grill-ticket`, then make 4c2 fail on real data. A warning that is always there stops being read (P-36).
- **Basis:** STRONG, P-04.
- **Verify the fix:** `npm run grill:audit` exits 0, and `npm test` fails if a pending item is reintroduced.

### [MEDIUM] `npm test` is red on the working tree  (P-15, P-36)
- **Evidence:** `npm test` today: "Verification failed with 6 error(s)". All six come from BS-4037, BS-4055 and BS-4081, which hold a `grill-log.md` and no `manifest.json`. CI stays green because the folders are untracked.
- **Why it matters:** the suite is the gate for `/ship-workspace` and for every guard change. If it is routinely red for a known reason, a real failure hides behind it.
- **Fix:** have `/grill-ticket` write a stub manifest (`workflowStage: REFINING`, `acDeviations: []`) when it creates a folder, or have the verifier treat a folder with only a grill log as not yet a ticket.
- **Basis:** STRONG for a pass/fail check the agent can trust.
- **Verify the fix:** `npm test` exits 0 on a clean tree with a fresh `/grill-ticket` folder present.

### [MEDIUM] The MCP guard allows every tool on any server it does not recognise  (P-33, P-07, C-07)
- **Evidence:** `mcp-policy.mjs:78-84,113`: a server whose name contains neither "atlassian", "github" nor "origin" is `other` and returns allow. The Postman server connected in Cursor exposes roughly 200 tools, including `deleteCollection`, `deleteWorkspace`, `publishDocumentation` and `publishMock`. `gh` is deny-by-default; MCP is the reverse.
- **Why it matters:** a publish tool is an outbound channel (see the Critical finding), and a delete tool is irreversible. Each new plugin widens this without anyone deciding.
- **Fix:** for `other` servers, apply the write-verb patterns you already have (`CAMEL_WRITE`, `SNAKE_WRITE`) and return ask on a match, with an explicit allow-list for servers you have vetted (Graphify). Disable the Postman plugin in this workspace if no ticket is using it.
- **Basis:** STRONG (Willison, Anthropic): count every server toward the trifecta.
- **Verify the fix:** an `mcp-policy` test where `plugin-postman-postman` / `deleteCollection` returns ask.

### [MEDIUM] Skills with side effects can be started by the model  (P-35, P-38)
- **Evidence:** no `SKILL.md` in `.cursor/skills/` sets `disable-model-invocation`. That includes `implement-ticket` (edits product code), `ship-workspace` (commits, opens and merges a PR), `evolve-workflow` (rewrites the rules) and `security-scan`. Each description says "Use ONLY when the user explicitly invokes", which is prose.
- **Fix:** add `disable-model-invocation: true` to those four, then re-run `scripts/setup-workspace.ps1` for the mirror.
- **Basis:** MODERATE (Anthropic docs, OpenAI risk-tiering).
- **Verify the fix:** ask a chat to "tidy up and get everything onto main" without the slash command. It should ask you to invoke the skill.

### [MEDIUM] Four subagents still have every tool  (P-38, P-09)
- **Evidence:** `.cursor/agents/`: `ba-refinement-analyst`, `codebase-navigator`, `colleague-teacher` and `wiki-cartographer` have no `tools:` line. They also inherit the lead model for read-and-summarise work.
- **Fix:** `tools: Read, Grep, Glob, Bash` for `codebase-navigator` and `colleague-teacher`; add `Write` and `Edit` for the two that file into `.wiki/`.
- **Basis:** WEAK as expert judgement, accurate as a config fact (Anthropic docs).
- **Verify the fix:** rerun the scanner; no agent shows "ALL - none set".

### [MEDIUM] Always-loaded instructions are unchanged at about 53 KB  (P-01, P-05, C-09)
- **Evidence:** `AGENTS.md` plus three rules total 53,165 bytes, loaded on every turn, with the duplications listed yesterday. Three more gates were added since, and nothing was removed.
- **Fix:** as yesterday: move §4 and most of §5 into the skills and `USAGE_GUIDE.md`, and prune before the next addition. One change at a time, compared on the same three past tickets.
- **Basis:** STRONG (Pocock, Anthropic, OpenAI). The 200-line figure is guidance, not measured.
- **Verify the fix:** byte count before and after, and the three-ticket replay.

### [MEDIUM] Still no count of defects per ticket  (P-39, P-41)
- **Evidence:** no `defects` key in `manifest.schema.json` or any manifest. Without it there is no way to tell whether Phases 1 to 3 reduce QA failures.
- **Fix:** as yesterday: `/sync-ticket` records `{ on, qaComment, rootCause }` when Jira moves to `35. Defect`.
- **Basis:** STRONG (Husain, Anthropic, Ronacher).
- **Verify the fix:** a report lists BS-1461 with a root cause.

## Additions worth considering
- **A sandboxed profile for Auto-mode and bot chats** (P-31). Auto-sync is already tightly scoped; panel chats in Auto mode are not. A container or the host's sandbox with no network would remove the outbound leg for those runs.
- **A near-miss log** (P-36). The guards block things daily. A one-line append per deny (rule, command summary, run mode) would show which rules catch real mistakes and which only cause friction. `agent-telemetry.mjs` already sees the events.
- **A dollar cap on the auto-sync lead** (P-24). It has `--max-turns 300` and a timeout but no budget flag (`auto-sync.mjs:357-381`).

## Working well
- The guards are live and fail closed. During this review they blocked two of my own read-only commands: a script whose text contained a git-commit string, and a `gh api` call it could not place in a repo. Both were false positives in the safe direction.
- Auto-sync is the best-scoped part of the harness: strict MCP config, a shell allow-list that names each command, `..` closed, scout write scope, turn and time caps, and no network tool. The trifecta is broken there by design.
- `chat-service.mjs` refuses `bypassPermissions` and `acceptEdits`, pins "allow for this chat" rules to the session, and keeps a ship profile out of Auto mode.
- Yesterday's findings became scripts with fixtures and tests within a day, and the decisions behind DASH-3 and DASH-5 are written down with live probe results, which is why the shell-allow finding could be traced at all.
- CI runs the suite on Ubuntu and Windows, and the verifier tests path traversal and forged requests against the dashboard API.

## Disagreements that affect you
- **C-01, autonomy vs approval.** Auto-approval is fine with a sandbox, no real credentials and disposable branches; otherwise keep a human or classifier in the loop. **Applies:** approval side. The laptop holds real credentials and has no sandbox, so the shell guard should narrow, not approve.
- **C-05, agent vs human review.** Agent review is enough for low-risk, well-gated changes; security controls need a human. **Applies:** notes and wiki PRs can stay agent-merged. Guard, settings and CI changes need you.
- **C-09, append vs prune.** **Applies:** prune. Three gates were added this week and the always-loaded text only grew.
- **C-11, token caps.** **Applies:** keep caps on the unattended run; add the budget flag.
- **C-07, MCP vs CLI.** **Applies:** Atlassian needs MCP (OAuth). Postman does not need to be loaded in every chat.

## Appendix
- *Lower priority:* `enableAllProjectMcpServers: true` still contradicts the one-server list in `.claude/settings.local.json`. 16 worktree entries, 14 under `.claude/worktrees/` and one detached in `Temp`; remove the merged ones. Model Fit banner still required by 18 skills with nothing checking it.
- *Open question:* what are the 16 values in `brompton-vsf/.env`, and are any shared with production or other people? The answer decides whether the first finding is Critical or High.
- *Not checked:* GitHub branch protection on workspace `main` (read blocked by the guard) and on the product repos. Claude Code session transcripts. Cursor transcripts were only counted for guard messages (5 files, one with 20 hits), not read. `.wiki/` content accuracy. The `dashboard-v2` code. Whether `guard-shell` decisions match my reading of the regexes for specific commands, because the probe that would have run them was blocked.
- *Unverified product details:* the exact `Read(...)` deny-rule glob syntax in Claude Code; whether a Cursor hook answer of `permission: "allow"` skips Cursor's own approval the way the Claude one does; whether Cursor honours `disable-model-invocation`; how user-level and project-level hooks combine in each host. Check each against current docs before applying.

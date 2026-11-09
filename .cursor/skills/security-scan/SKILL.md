---
name: security-scan
description: Runs the company sec-baseline security scan on one Brompton product repository (brompton-vsf, brompton-cornerstone, or brompton-integrations) from this workspace, after a hard gate that the installed sec-baseline matches its latest GitHub release. Drives the company skill unchanged, indexes the result for the dashboard Security view, groups P0/P1 findings into fix units, and opens chosen units as local SEC-<n> tickets for /triage-bug --advisory. Use when the user invokes /security-scan, or asks to security-scan, vulnerability-scan, or CVE-audit a Brompton repository from this workspace.
---

# `/security-scan` — Company Security Baseline, Brompton Workflow Wrapper

Runs the company security scanner, `sec-baseline` (installed per user at `~/.claude/skills/sec-baseline`, source `Brompton-Bicycle/brompton-sec-baseline`), on one product repository and connects the result to this workspace's ticket flow. This skill never copies or restates the company skill: it reads the installed `SKILL.md` at run time and follows it, so company releases reach this workflow as soon as they are installed.

Aliases: `/security-scan <repo>` | `/security-scan <repo> --index-only` (skip the scan; index and group the latest existing run). `<repo>` is `brompton-vsf`, `brompton-cornerstone`, or `brompton-integrations`.

## 1. Model Fit Banner
`🎯 Model Fit: Tier Standard | Operating Mode: Scout (the scanner writes only <repo>/.sec-baseline/)`

## 2. Boundaries
- **Scout Mode.** Product code stays read-only. The only product-repo path that changes is `<repo>/.sec-baseline/`, written by the sec-baseline CLI itself (it ignores itself in git), plus `node_modules` if the developer approves `deps` (section 4). Never Write or Edit inside a product repo yourself; never `git add` or commit `.sec-baseline/`.
- **No admin.** Docker, WSL, and system installs may be unavailable. A scanner that cannot run is a coverage gap: name it and what would close it (`Docker Desktop`, `Java 11+`), and never suggest a workaround the company skill does not offer.
- **Secrets.** Never print a secret value, a log line other than progress, or the NVD key. Refer to a secret by file, line, and type.
- **Jira stays read-only.** SEC tickets are local folders. The developer decides whether a Jira ticket is raised.

## 3. Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0: Freshness gate (installed sec-baseline = latest release)
- [ ] Step 1: Repo gate (location, git fetch, branch/HEAD/origin SHAs, dirty tree)
- [ ] Step 1b: DevOps notice gate (name the DevOps-owned and shared areas the scan covers, ask before scanning)
- [ ] Step 2: Company workflow (read the installed SKILL.md, follow its steps 1-6)
- [ ] Step 3: Write the workspace index `.scratch/work/_security/<repo>.json`
- [ ] Step 3b: Add fix facts (`node scripts/sec-units.mjs <repo> --write`), then the agent fix paragraph and humanized Jira draft for P0 units and every batch
- [ ] Step 4: Group open P0/P1 findings into fix units and ask which to open
- [ ] Step 5: Open each chosen unit as `.scratch/work/SEC-<n>/` and hand off to `/triage-bug SEC-<n> --advisory`
```

### Step 0 — Freshness gate (hard stop)
Run `node scripts/sec-baseline.mjs status --json --refresh` from the workspace root.
- `current`: continue and remember `latestTag` for the index.
- `outdated`, `missing`, or `unknown`: **stop** before any scan. Say loudly which it is, list up to five differing files, and give the `updateCommand` for the developer to run in their own terminal (it runs code fetched from GitHub, so you never run it). After they say it is done, re-run the check. `unknown` (GitHub unreachable) is never treated as current.
- With `--index-only`, still run the gate, but continue on `outdated` with a loud note that the indexed run came from an older scanner.

### Step 1 — Repo gate
- Find the repo at `./<repo>` or `../<repo>`. If it is missing, stop and say where it was looked for.
- Run `git -C <repo> fetch --all --prune` (read-only), then record the current branch, `HEAD`, `origin/dev` (or `origin/development`), and whether `git -C <repo> status --porcelain` is empty.
- If `HEAD` is not `origin/dev`, or the tree is dirty, say plainly that the scan covers the working tree on that branch, not `dev`, and record it in the index. Do not switch branches.

### Step 1b — DevOps notice gate
Run `node scripts/devops-ownership.mjs areas <repo>` and list each owned and shared area the repo holds (for brompton-integrations: Terraform, the SAM and Terraform pipelines, SAM deploy config, SAM templates, and lockfiles on the Alokai npm mirror), saying "provisional map" while it has no `confirmedBy`. The scan reads those files and may open SEC tickets whose fix lives there, and DevOps asked to hear about that before, not after (`.wiki/invariants/devops-ownership.md`). Ask one question: **tell DevOps first** (stop here; the developer re-runs `/security-scan <repo>` once they have) or **scan now**. With `--index-only`, show the list and continue. In a dashboard bot run, show the list and continue, because the developer started the scan from the dashboard.

### Step 2 — Company workflow
Read the whole `~/.claude/skills/sec-baseline/SKILL.md` (and `REFERENCE.md` when it points there), then follow its steps 1 to 6 exactly, including its single approval gate, its question style, background scan, progress updates, and safety rules. Pass `--target <absolute repo path>` on every command. The launcher is `<skill-dir>/bin/sec-baseline.cmd` from PowerShell and `<skill-dir>/bin/sec-baseline` from Bash.

Brompton answers that apply on top of the company gate (the company rules win on anything not listed):
- **Installable scanners**: ask, per the company skill. Per-user installs need no admin.
- **`deps`** (`node_modules` without package scripts): ask the developer in an interactive chat. In a dashboard bot run (`BROMPTON_RUN_MODE=scout`), answer no and record Dependency-Check as partial.
- **NVD key**: only the developer sets it, in their own terminal (`sec-baseline config nvd-key`).
- **Runtime versions**: ask for the production version (`node` for brompton-vsf and brompton-integrations, `php` only if the plan asks). "Don't know" is fine; the finding stays needs-verification.

Present the company step 6 summary, then continue here.

### Step 3 — Workspace index
Write `.scratch/work/_security/<repo>.json` with Node `JSON.stringify(data, null, 2)` or the Write tool (never PowerShell, which adds a BOM). Read `<repo>/.sec-baseline/latest.json` and the `report.json` it names. Shape:
```json
{
  "repo": "brompton-vsf",
  "run": "20261108T101500Z",
  "runDir": "runs/20261108T101500Z",
  "indexedAt": "2026-11-08T10:40:00Z",
  "secBaselineTag": "v0.1.0",
  "scanned": { "branch": "dev", "head": "abc1234", "originDev": "abc1234", "dirty": false },
  "tiers": { "P0": 0, "P1": 0, "P2": 0, "P3": 0 },
  "coverage": [{ "scanner": "dependency-check", "state": "unavailable", "closeWith": "Docker Desktop or Java 11+ on PATH" }],
  "units": [{ "key": "dep:form-data", "title": "Upgrade form-data to 3.0.4", "tier": "P1", "findingIds": ["SB-0302f3c5613f"] }]
}
```
`coverage` lists every scanner whose state is not `ran`. Ticket links are not stored here; they live in each SEC ticket (Step 5). Write `units` with the Step 4 grouping rules before Step 3b, so the index already holds every unit when the facts are added.

### Step 3b — Fix facts for the dashboard dialog
Run `node scripts/sec-units.mjs <repo> --write` from the workspace root. It reads the lockfile, `package.json` and source text in the repo (never a package manager or git) and adds to each unit `assessment.facts` (dependency chain to the `package.json` owner, `runsIn`, fix `mechanism`, affected files), `assessment.baseline` (fix sentence, story-point `effort`, templated `jira` draft), and a top-level `batches[]` for units one lockfile change closes together. The dashboard Security view shows these in a full-screen **Fix details** dialog with a Jira copy button. If the script warns that a lockfile was not read, say so in the reply: that unit's chain and mechanism are guesses.

Then, for every P0 unit and every batch, add your own wording under `agent` in the same index (Node `JSON.stringify(data, null, 2)`), with `run` set to the index `run` so a later scan drops it:
- `agent.fix`: two to four sentences on the change, what to check after it, and anything the facts missed (for example, a major bump whose parent needs upgrading first). Read the owner's range in the lockfile before claiming a refresh is enough.
- `agent.effort`: `{ sp, reason }` in 0.5 SP steps, only when the baseline is wrong for a reason you can name.
- `agent.jira`: `{ summary, description, labels }`, rewritten from `baseline.jira` (or the batch's `jira`) with the humanizer pass in `.cursor/skills/humanizer/brompton-overrides.md`. Keep its headings, advisory IDs, package versions, finding IDs and acceptance commands exactly.

P1 units keep the baseline unless the developer asks. Jira stays read-only: the draft is for the developer to paste.

### Step 4 — Fix units
Take the open P0 and P1 findings from `report.json` (status not `fixed`). Drop findings already listed in any `.scratch/work/SEC-*/sec-baseline-findings.json` for this repo; report them as "already tracked in SEC-<n>". Group the rest into fix units, one change each:
- **Dependency**: one unit per package (all advisories one upgrade closes), titled with the lowest fixed version on the current major line.
- **Code (SAST)**: one unit per rule per file.
- **Secret**: one unit per file. **Misconfiguration**: one unit per file. **Runtime**: one unit per runtime.

Show a table (unit, tier, finding count, effort in SP, batch, DevOps owned/shared/none from the Security view chip, one-line fix), listing each batch once with its member units under it, and ask which units to open. A batch opens as one SEC ticket whose `findingIds` cover all its units. Open none until the developer picks. P2/P3 stay in the report and the dashboard Security view.

### Step 5 — Open SEC tickets
For each chosen unit, the ticket ID is `SEC-<n>`, where `<n>` is one more than the highest purely numeric `SEC-<digits>` folder in `.scratch/work/` (start at `SEC-1`). Create:
1. `.scratch/work/SEC-<n>/sec-baseline-findings.json`: `{ "repo", "run", "runDir", "unitKey", "title", "tier", "findingIds", "advisories", "createdAt" }`.
2. `.scratch/work/SEC-<n>/manifest.json`: `ticketId`, `title`, `ticketType: "SECURITY"`, `workflowStage: "REFINING"`, `recommendedModel: "Tier Standard"`, `frontierEscalationRecommended: false`, `targetRepositories: [<repo>]`, `verifiedCommit: "<repo> <branch> @ <head>"`, `requirementsSummary: {total:0, green:0, red:0}`, `openPoQuestionsCount: 0`, `wikiStowed: false`, `lastUpdated`, `parentEpicId: null`, all `artifacts` null, and `jiraUrl` set to `https://osv.dev/vulnerability/<first advisory id>` (or the release URL from Step 0 when the unit has no advisory id). It must satisfy `.scratch/work/_templates/manifest.schema.json`.
3. The `devops` block: run `node scripts/devops-ownership.mjs check <repo> <path>...` on every file the unit's fix changes (the affected files from `assessment.facts`, the lockfile, and the deploy workflow that ships it). Copy its `devops` result into the manifest with a one-sentence `reason`, and leave `askedOn` and `approvedBy` null. A unit whose every file is owned (`handoff: true`, for example a Terraform misconfiguration) is opened as a DevOps handoff: say so in the reply, and `/triage-bug --advisory` writes `devops-handoff.md` instead of a fix plan.

Then tell the developer the next command for each: `/triage-bug SEC-<n> --advisory`. Advisory mode reads `sec-baseline-findings.json` as its source, traces exposure, and writes the brief and fix plan.

## 4. Fixing a finding (after triage)
Fixes follow the normal path: `/technical-analysis SEC-<n>`, then `/implement-ticket SEC-<n>` in Ship Mode, `/senior-review`, the PR handover, and `/stow-knowledge`. The acceptance check for a SEC ticket that came from this skill is the scanner itself: from the product repo, run `sec-baseline scan --only <scanner> --target <repo>` (after the Step 0 gate) and confirm every ID in `findingIds` is listed as fixed. Then run `/security-scan <repo> --index-only` to refresh the index.

## 5. Chat reply
Status report of at most about 12 lines: freshness verdict and tag, the DevOps areas named at Step 1b, repo SHAs scanned, tier counts, coverage gaps with what closes each, fix units and batches with their total SP, SEC tickets created, and the next command.

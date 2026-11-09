# `/evolve-workflow` proposal: DevOps ownership boundary

Status: **Step 4 checkpoint. Nothing in Layer 3 has been changed.**
Date: 2026-11-09. Mode: `feature`.

Verified codebase (after `git fetch --all --prune` in each repo):

| Repo | Local `HEAD` | `origin/dev` | Read from |
| :--- | :--- | :--- | :--- |
| brompton-vsf | `0a068e28` | `81ca1423` | `git show origin/dev:<path>` |
| brompton-cornerstone | `25dff781` | `8f8f586d` | `git show origin/dev:<path>` |
| brompton-integrations | `edfdf56` | `a09f3b2` | `git show origin/dev:<path>` |

All three local checkouts are behind `origin/dev`, so every entry below was read at `origin/dev`.

---

## 1. Why

A `/security-scan` on brompton-integrations opened SEC-4, a fix that lives entirely in `terraform/dev/cloudfront/cloudfront.tf`, and SEC-1 to SEC-3, whose fixes run through lockfiles resolved from the Alokai npm mirror and are shipped by the GitHub deploy workflows. DevOps owns that layer and asked to be told before, not after. Today nothing in the workflow knows which paths DevOps owns: the scout skills plan fixes there without a word, `/implement-ticket` would edit them, and `guard-scope.mjs` allows every product write in an IDE chat. The change below makes the ownership a single file, has every planning skill check its planned files against it, has Ship Mode and the write guard refuse owned paths until the manifest records DevOps approval, and puts the result on the dashboard.

---

## 2. The ownership map (proposed entries, provisional)

Two files, one source of truth. `scripts/devops-ownership.json` is what code reads (guard, dashboard, skills via a small CLI). `.wiki/invariants/devops-ownership.md` is the human page: it explains each entry with a citation, and the guard's error messages link to it. A test fails if the two disagree on any glob.

Top level: `"confirmedBy": null, "confirmedOn": null`. While either is null the map is **provisional**: it is still enforced (asking DevOps first is the safe default), and every guard message, chip and bell row says "(provisional map, not yet confirmed by DevOps)".

Levels: **owned** means DevOps decides and approves before anyone writes; the guard denies. **shared** means developers may change it, but DevOps must be told; the guard asks instead of denying.

### brompton-integrations

| Glob | Level | Evidence at `origin/dev` `a09f3b2` |
| :--- | :--- | :--- |
| `terraform/**` | owned | `terraform/README.md:1-20` describes `terraform-readonly-role` (CI plan) and `terraform-write-role` (named users apply). dev, uat and prod each have `core` and `platform` stacks; dev adds `cloudfront` and `cloudwatch`. |
| `.github/workflows/*_on_merge.yaml`, `*_on_push.yaml`, `verify_terraform.yaml`, `monitor_webhooks.yaml` | owned | `back_in_stock_on_merge.yaml:66-97` assumes `AWS_SAM_DEPLOY_ROLE_ARN` and runs `sam deploy --capabilities CAPABILITY_IAM`. That is every workflow in the repo. |
| `*/template.yaml` | shared | `backinstock/template.yaml:139-209` holds `Runtime: nodejs22.x`, `MemorySize`, `Timeout`, `Architectures` and IAM `Policies`. Developers add functions here too, so the guard asks rather than denies. Skills flag a change to `Runtime`, `MemorySize`, `Timeout`, `Policies`, `Role`, `ReservedConcurrentExecutions` or any `*Arn` as a DevOps handoff row. |
| `*/samconfig.toml` | owned | Stack names, S3 deploy buckets and regions per environment. |
| `**/package-lock.json` | shared, content rule | 1,522 of 1,534 `resolved` URLs in `backinstock/functions/back-in-stock/package-lock.json` point at `registrynpm.storefrontcloud.io` (the Alokai npm mirror), 12 at `registry.npmjs.org`. A dependency fix is a developer change, but a change that moves a package between registries, or adds a new registry host, is a DevOps handoff row. The guard cannot see npm writing a lockfile, so the skills enforce this rule, not the guard (see section 7). |
| `**/.npmrc` | owned | None in this repo today; a new one would change where packages come from. |

### brompton-vsf

| Glob | Level | Evidence at `origin/dev` `81ca1423` |
| :--- | :--- | :--- |
| `.github/workflows/deploy-vue-storefront-cloud.yml`, `trivy.yml` | owned | Builds and publishes Docker images with `secrets.CLOUD_USERNAME`/`CLOUD_PASSWORD` and the npm mirror login (`:84-177`). |
| `.github/workflows/eslint.yml`, `jest.yml`, `middleware-tests.yml`, `e2e-*.yml`, `lighthouse-schedule.yml` | shared | Test and quality jobs that developers already maintain. **Proposal, needs DevOps' yes.** |
| `.vuestorefrontcloud/**` | owned | `docker/Dockerfile:1-11` is `FROM node:22` with `NPM_USER`/`NPM_PASS`/`NPM_REGISTRY` build args; also `api.Dockerfile` and `vue-storefront.sh`. |
| `.npmrc` | owned | Maps `@vsf-enterprise` to `registrynpm.storefrontcloud.io`. |
| `yarn.lock` | shared, content rule | 1,957 `resolved` URLs on `registry.yarnpkg.com`, 2 on the mirror. Same registry rule as above. |
| `nuxt.config.js` | **not proposed** | `:238-324` reads `NUXT_ENV_STORE_FINDER_ENABLED`, `API_BASE_URL`, `SSR_MIDDLEWARE_URL`, `GOOGLE_TAG_MANAGER_ID`, `LAST_COMMIT`. Feature stories edit this file all the time, so a path rule would fire on ordinary work. Instead, a skill adds a shared handoff row only when a ticket introduces a **new** environment variable, because someone has to set it in Alokai cloud and the Dockerfile `ARG` list. |

### brompton-cornerstone

| Glob | Level | Evidence at `origin/dev` `8f8f586d` |
| :--- | :--- | :--- |
| `.github/workflows/pull_request_push_bigcommerce.yml`, `trivy.yml` | owned | Installs `@bigcommerce/stencil-cli@7.1.0`, then `stencil init` with `secrets.BIGCOMMERCE_STENCIL_ACCESS_TOKEN` and `stencil push -a -d -c 1`, which pushes and activates the theme. |
| `.github/workflows/pull_request_review.yml`, `.github/workflow-examples/**` | shared | Review job and unused examples. **Proposal.** |
| `stencil.conf.js`, `webpack.*.js` | **not proposed** | Local dev watcher and the theme build. Developers own these; nothing deploys from them. |
| `config.json` | **not proposed** | Theme settings and variations (BigCommerce theme manifest). Front-end owned. |
| `package-lock.json` | shared, content rule | All 1,810 `resolved` URLs on `registry.npmjs.org`. A new registry host is a handoff row. |

### Outside the product repos

| Path | Level | Note |
| :--- | :--- | :--- |
| `~/.claude/skills/sec-baseline/**` (the installed company scanner, source `Brompton-Bicycle/brompton-sec-baseline`) | owned | Already never edited by the agent; the entry makes the guard say so. The workspace wrapper `scripts/sec-baseline.mjs` stays workspace-owned. |

I did not put a DevOps engineer's name anywhere. You fill `confirmedBy` once they have read the wiki page.

---

## 3. Manifest: the `devops` block

Added to `manifest.schema.json` as an optional object; a test covers each new rule.

```json
"devops": {
  "owned": true,
  "handoff": true,
  "paths": [
    { "repo": "brompton-integrations", "path": "terraform/dev/cloudfront/cloudfront.tf", "rule": "terraform/**", "level": "owned" }
  ],
  "reason": "The fix changes the dev CloudFront viewer protocol, which DevOps manages through Terraform.",
  "mapConfirmed": false,
  "askedOn": null,
  "approvedBy": null,
  "approvedOn": null
}
```

- `owned` is `true` when any path is owned, or `"shared"` when every match is shared, exactly as you asked.
- **Handoff is a flag, not a new stage.** `handoff: true` means every file the fix changes is owned. I recommend a flag over a `DEVOPS_HANDOFF` stage because a stage would have to be threaded through `STAGE_ORDER`, the Galaxy comets, auto-sync and `/sync-ticket` reopen rules, and the ticket still moves through the normal stages if DevOps hands it back. The dashboard reads the flag first, the way it already reads `jiraSync.stale`, so the recommended action becomes "Ask DevOps" instead of `/technical-analysis` or `/implement-ticket`.
- Schema rules: `handoff: true` requires `owned: true`; `approvedOn` requires `approvedBy`; every path needs `repo`, `path`, `rule`, `level`.
- A handoff ticket gets one extra artifact, `devops-handoff.md`: a copy-ready message to DevOps (finding, file, proposed change, why, how to verify). It replaces `agent-tech-spec.md` and the blueprint for that ticket. Template: `.scratch/work/_templates/devops-handoff.template.md`.
- Approval is a human edit (or a skill write when you tell it "DevOps approved, name X"). The agent never sets `approvedBy` on its own judgement.

---

## 4. Skills (scout side)

A shared helper, `node scripts/devops-ownership.mjs check <repo> <path>...` (and `--ticket SEC-n` to read the planned paths from the spec), returns the matches as JSON. Every skill calls it instead of re-implementing globs.

| Skill | Change |
| :--- | :--- |
| `/refine-story` | After recon, run the check on every file the brief plans to touch. Matches add a **DevOps handoff** row to `brief.md` and the `devops` block. |
| `/triage-bug` (including `--advisory`) | Same check on the Fix Plan files. For a `SECURITY` ticket, the lockfile content rule runs on the advisory's upgrade path (registry host per package). |
| `/technical-analysis` | Same check on the spec's file list. Adds the DevOps handoff row to `jira-tech-analysis.md`. When `handoff` is true, it writes `devops-handoff.md` instead of `agent-tech-spec.md` and `implementation-plan.json`, and says so loudly. |
| `/security-scan` | New **Step 1b, DevOps notice gate**: before the company workflow starts, list the owned and shared areas this repo contains (for brompton-integrations: Terraform, all deploy workflows, SAM templates, lockfiles on the mirror) and ask "Tell DevOps first, or scan now?". Step 5 runs the check on each new SEC unit and writes the `devops` block into its manifest. |
| `/implement-ticket` | New **Gate 1c, DevOps gate**: stop when `devops.owned === true` and `approvedBy` is empty, and print the copy-ready ask (or point to `devops-handoff.md`). `shared` prints a warning and continues. |
| `/sync-ticket` | Re-run the check when a sync changes the planned file list, so a new owned path cannot slip in after refinement. |

Templates: `brief.template.md`, `bug-brief.template.md`, `advisory-brief.template.md` and `jira-tech-analysis.template.md` get a **DevOps handoff** section with its parser-contract comment; `dashboard/server.mjs` parses it; `audit-prose-tells.mjs` scope and `humanizer/brompton-overrides.md` scope table include it.

---

## 5. Guards (ship side)

**`guard-scope.mjs` + new `scripts/hooks/devops-scope.mjs`** (pure function, so tests do not spawn a hook):

1. A write tool targets a path. If a segment matches `brompton-(vsf|cornerstone|integrations)*`, the rest is the repo-relative path; a path under `~/.claude/skills/sec-baseline/` matches the scanner entry.
2. Match against the map. No match: unchanged behaviour.
3. Find the ticket: `BROMPTON_TICKET` if the dashboard runner set it, otherwise the repo's current branch read from `<repo>/.git/HEAD` (no git process) as `feature/<TICKET>-*`.
4. **owned**: allow only if that ticket's manifest has a non-empty `devops.approvedBy` **and** lists this path in `devops.paths`. Otherwise deny, in every run mode including `ide`, with the reason, the ticket it looked for, and the wiki link.
5. **shared**: `ask` in an IDE chat (you see the prompt with the reason); allow with an agent warning in a bot `ship` run, which cannot answer a prompt. Scout and config runs already deny product writes.
6. If the map cannot be read: deny writes to `terraform/`, `.github/workflows/` and `.npmrc` (fail closed on the obvious ones), allow the rest.

**`guard-shell.mjs` (narrowing only)**: deny `terraform apply|destroy|import|state *` and `sam deploy` in any product repo, every mode. A local deploy never belongs to the agent, and this closes the most dangerous path the write guard cannot see. I am **not** proposing to parse arbitrary shell writes (`sed -i`, `Set-Content`) to owned paths: matching command text is unreliable, and the existing rules already forbid product writes through the shell. That gap is stated in the wiki page.

Tests (in `npm test` through `verify-workspace.mjs` and a new `scripts/hooks/devops-scope.test.mjs`), each with a named mutant that must fail:

| Rule | Test | Mutant it kills |
| :--- | :--- | :--- |
| Owned path, no approval, `ide` | deny | drop the `ide` mode from enforcement |
| Owned path, approval for another path | deny | approval checks ticket only, not `paths` |
| Owned path, approved and listed | allow | flip the `approvedBy` check |
| Shared path, `ide` | ask | shared treated as owned (deny) or as unmatched (allow) |
| Shared path, bot `ship` | allow + warning | `ask` in headless runs |
| Branch `feature/SEC-4-x` finds SEC-4 | approval found | ignore branch, env only |
| Map unreadable | deny `terraform/` | fail open |
| Non-matching product file in `ide` | allow | over-broad glob (`**`) |
| `terraform apply` in product repo | deny | regex anchored to start of command |
| JSON map vs wiki page | same globs | page edited without JSON |

---

## 6. Dashboard

| Place | Change |
| :--- | :--- |
| Ticket cards (`app.js`) | **DevOps** chip: red "DevOps: ask" when owned and unapproved, amber "DevOps: shared", green "DevOps: approved". Tooltip lists the paths and "(provisional map)" while unconfirmed. |
| Recommended action (`server.mjs`) | Owned and unapproved comes before the stage switch: label "Needs DevOps sign-off", guidance with the copy-ready ask. |
| Bell | Row **"Needs DevOps sign-off: SEC-n"** while `owned === true` and `approvedBy` is empty. A shared ticket gets a quieter **"Tell DevOps: SEC-n"** row until `askedOn` is set, then it drops off. One more row while the map itself is provisional: "DevOps ownership map not yet confirmed". |
| Security view (`security-view.js`) | Same chip on each fix unit, computed from `sec-units` affected files against the map, so a unit shows it before any SEC ticket exists. |
| Galaxy | `.wiki/workflow.json` `hooks[]` gains `devops-scope` (wired from `guard-scope`), so the guardrail layer draws it; `.wiki/invariants/devops-ownership.md` appears as a wiki star. The `workflow-galaxy-build` cite test covers both. |

---

## 7. What it cannot catch (fail loud)

- npm or yarn rewriting a lockfile is a shell process, so the guard never sees which registry it resolved from. The skills' content rule and `/senior-review` diff check catch a registry change; the guard does not.
- A shell write to an owned path (`sed -i`, `Set-Content`) passes the write guard. The rules already forbid shell edits of product files, and `/senior-review` reads the diff.
- Approval is whatever the manifest says. The workflow cannot confirm DevOps actually said yes; it records who you said approved and when.

---

## 8. Backfill SEC-1 to SEC-4

| Ticket | `owned` | `handoff` | Paths | Reason |
| :--- | :--- | :--- | :--- | :--- |
| SEC-4 | `true` | `true` | `terraform/dev/cloudfront/cloudfront.tf` | Terraform-managed dev CloudFront; DevOps applies it. Stage stays `REFINING`; next action becomes "Ask DevOps". |
| SEC-1 | `"shared"` | `false` | `backinstock/functions/back-in-stock/package-lock.json` (mirror), `.github/workflows/back_in_stock_on_*.yaml` (deploys it) | Lockfile on the Alokai mirror and shipped by a DevOps workflow. SEC-1 is `READY_TO_IMPLEMENT`, so `/implement-ticket` warns but continues. |
| SEC-2 | `"shared"` | `false` | same as SEC-1 | Same package lock and pipeline. |
| SEC-3 | `"shared"` | `false` | `inventory/functions/product-change/package-lock.json`, `.github/workflows/inventory_on_*.yaml` | Same pattern for inventory. |

`askedOn` and `approvedBy` stay `null` on all four. The SEC folders are untracked in git today, so the backfill edits them in place and leaves them out of the workflow PR unless you say otherwise.

---

## 9. Files touched and line budget

| Matrix row | Files |
| :--- | :--- |
| Promoted invariant | `.wiki/invariants/devops-ownership.md` (new), `.wiki/invariants/cross-system-contracts.md` (one pointer), `.cursor/rules/01-brompton-architecture.mdc` (+1 bullet) |
| Core rule | `.cursor/rules/00-core-colleague-and-safety.mdc` (+1 bullet under Hard Safety Guardrails), `AGENTS.md` §5 (one bullet, DevOps ownership) |
| Skills (then `setup-workspace.ps1`) | `security-scan`, `refine-story`, `triage-bug`, `technical-analysis`, `implement-ticket`, `sync-ticket` `SKILL.md`; `humanizer/brompton-overrides.md` |
| Subagents | `ba-refinement-analyst.md`, `blast-radius-auditor.md`: one line each, run the ownership check on any file they recommend changing |
| Templates and schema | `manifest.schema.json`, four brief/analysis templates, new `devops-handoff.template.md` |
| Hooks | `scripts/hooks/devops-scope.mjs` (new), `devops-scope.test.mjs` (new), `guard-scope.mjs`, `guard-shell.mjs` + `guard-shell.test.mjs`, `scripts/verify-workspace.mjs` |
| Scripts | `scripts/devops-ownership.json` (new), `scripts/devops-ownership.mjs` (new CLI + test), `scripts/sec-units.mjs` (unit-level match), `scripts/audit-prose-tells.mjs` (section scope) |
| Dashboard | `server.mjs`, `public/app.js`, `public/security-view.js`, `.wiki/workflow.json`, plus tests next to each |
| Guides | `README.md`, `USAGE_GUIDE.md` (prose, humanizer file-mode pass) |
| Log | `.wiki/LOG.md` evolve entry, `.wiki/INDEX.md` |

Rule budgets: `00-core` 31 → 32/75, `01-arch` 44 → 45/75, `02-triage` 26/75 unchanged. No safety guardrail is weakened; both hook changes only narrow what is allowed.

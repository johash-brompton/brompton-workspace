---
category: invariant
repos:
  - brompton-vsf
  - brompton-cornerstone
  - brompton-integrations
  - workspace
verifiedCommit:
  - brompton-vsf@81ca1423
  - brompton-cornerstone@8f8f586d
  - brompton-integrations@a09f3b2
verifiedOn: 2026-11-11
status: provisional
tickets:
  - "[[BS-3994]]"
  - "[[SEC-1]]"
  - "[[SEC-2]]"
  - "[[SEC-3]]"
  - "[[SEC-4]]"
systems:
  - "[[BigCommerce]]"
---
# DevOps Ownership Boundary (`devops-ownership.md`)

- **Scope**: `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`, and the installed company `sec-baseline` scanner
- **Machine-readable source**: `scripts/devops-ownership.json` (read by the write guard, the dashboard, and `node scripts/devops-ownership.mjs`). `scripts/devops-ownership.test.mjs` fails when a rule there is missing from the table below.
- **Verified Commit**: `brompton-integrations` `origin/dev` @ `a09f3b2`, `brompton-vsf` `origin/dev` @ `81ca1423`, `brompton-cornerstone` `origin/dev` @ `8f8f586d` (read on 2026-11-09 with `git show origin/dev:<path>`; all three local checkouts were behind).
- **Status**: **Provisional.** `confirmedBy` and `confirmedOn` in the JSON are empty until our DevOps engineer has read this page. The workflow enforces the map anyway, because DevOps asked to be told before a change, not after. Every guard message, chip, and bell row says "provisional" until both fields are set.

## Why this exists

On 2026-11-09 a `/security-scan` of brompton-integrations opened four local tickets. SEC-4 fixes `terraform/dev/cloudfront/cloudfront.tf`, the Terraform file that defines the dev CloudFront distribution (the AWS content delivery network in front of the dev site). SEC-1 to SEC-3 upgrade packages whose lockfiles resolve almost entirely from the Alokai npm mirror (`registrynpm.storefrontcloud.io`, the private package registry Alokai, formerly Vue Storefront, runs for its enterprise packages), and the fixes ship through GitHub Actions workflows that deploy with AWS SAM (the Serverless Application Model, which turns `template.yaml` into Lambda functions and IAM roles). DevOps owns that layer and asked to be asked first. Before this page, nothing in the workflow knew which paths DevOps owned, so a scout skill could plan a Terraform change and an IDE chat could write it.

## Two levels

- **owned**: DevOps decides and approves before anyone writes. The write guard denies the write in every run mode, including a normal IDE chat, until the ticket's `manifest.json` names who approved it in `devops.approvedBy` **and** lists the path in `devops.paths`. A ticket whose every planned file is owned is a **handoff**: DevOps does the work, and the workflow writes a copy-ready `devops-handoff.md` instead of a tech spec.
- **shared**: a developer may change it, but DevOps must be told. In an IDE chat the guard asks before the write; in a headless bot ship run (which cannot answer a prompt) the write goes ahead with a warning, because `/implement-ticket` already warned at its DevOps gate. The bell asks you to tell DevOps until `devops.askedOn` is set.

Within a repo the **first matching rule wins**, so narrow rules sit above broad ones. That is how the brompton-vsf test workflows stay shared while every other workflow there is owned.

## The map

| Repo | Glob | Level | Area |
| :--- | :--- | :--- | :--- |
| brompton-integrations | `terraform/**` | owned | Terraform infrastructure (dev, uat, prod) |
| brompton-integrations | `.github/workflows/**` | owned | GitHub Actions SAM and Terraform pipelines |
| brompton-integrations | `*/samconfig.toml` | owned | SAM deploy config (stacks, buckets, regions) |
| brompton-integrations | `**/.npmrc` | owned | npm registry config |
| brompton-integrations | `**/Dockerfile*` | owned | Docker images |
| brompton-integrations | `*/template.yaml` | shared | SAM templates (Runtime, memory, timeout, IAM), content rule `sam-template-fields` |
| brompton-integrations | `**/package-lock.json` | shared | Lockfiles resolved from the Alokai npm mirror, content rule `registry-host` |
| brompton-vsf | `.github/workflows/eslint.yml` | shared | CI lint job |
| brompton-vsf | `.github/workflows/jest.yml` | shared | CI unit-test job |
| brompton-vsf | `.github/workflows/middleware-tests.yml` | shared | CI middleware tests |
| brompton-vsf | `.github/workflows/e2e-*.yml` | shared | CI end-to-end jobs |
| brompton-vsf | `.github/workflows/lighthouse-schedule.yml` | shared | CI Lighthouse schedule |
| brompton-vsf | `.github/workflows/**` | owned | Alokai cloud deploy and Trivy pipelines |
| brompton-vsf | `.github/scripts/**` | shared | CI helper scripts |
| brompton-vsf | `.vuestorefrontcloud/**` | owned | Alokai cloud Docker images |
| brompton-vsf | `**/Dockerfile*` | owned | Docker images |
| brompton-vsf | `.npmrc` | owned | npm registry config (Alokai mirror scope) |
| brompton-vsf | `yarn.lock` | shared | Lockfile, content rule `registry-host` |
| brompton-cornerstone | `.github/workflows/pull_request_review.yml` | shared | CI review job |
| brompton-cornerstone | `.github/workflows/**` | owned | Stencil bundle, push and activate pipeline, Trivy |
| brompton-cornerstone | `.github/workflow-examples/**` | shared | Unused workflow examples |
| brompton-cornerstone | `.github/scripts/**` | shared | CI helper scripts |
| brompton-cornerstone | `**/Dockerfile*` | owned | Docker images |
| brompton-cornerstone | `**/.npmrc` | owned | npm registry config |
| brompton-cornerstone | `package-lock.json` | shared | Lockfile, content rule `registry-host` |

Outside the product repos, the installed scanner at `~/.claude/skills/sec-baseline/**` (source `Brompton-Bicycle/brompton-sec-baseline`) is **owned**. The workspace wrapper `scripts/sec-baseline.mjs` stays workspace-owned.

## Evidence for each area

- **Terraform (integrations)**: `terraform/README.md:1-20` @ `a09f3b2` describes a `terraform-readonly-role` that CI uses for `terraform plan` and a `terraform-write-role` that named users assume to apply. dev, uat, and prod each have `core` and `platform` stacks; dev adds `cloudfront` and `cloudwatch`.
- **Integrations workflows**: `.github/workflows/back_in_stock_on_merge.yaml:79-110` @ `43eb1f18` (was `:66-97` @ `a09f3b2`; every `*_on_merge.yaml` now runs a report-only Trivy job first, BS-3994) assumes `vars.AWS_SAM_DEPLOY_ROLE_ARN`, then runs `sam build` and `sam deploy --capabilities CAPABILITY_IAM` into `br-$ENVIRONMENT-sam-deploy`. Every workflow in the folder follows the `<function>_on_merge|on_push` pattern, plus `verify_terraform.yaml` and `monitor_webhooks.yaml`.
- **SAM templates (shared)**: `backinstock/template.yaml:139-209` @ `a09f3b2` sets `Runtime: nodejs22.x`, `MemorySize: 512`, `Timeout`, `Architectures`, and IAM `Policies`. Developers add function resources here too, which is why the path is shared and the fields are a content rule.
- **Integrations lockfiles (shared)**: in `backinstock/functions/back-in-stock/package-lock.json` @ `a09f3b2`, 1,522 `resolved` URLs point at the Alokai mirror and 12 at `registry.npmjs.org`. There is no `.npmrc` in the repo, so the mirror comes from the lockfile and the CI environment.
- **vsf deploy**: `.github/workflows/deploy-vue-storefront-cloud.yml:84-180` @ `5c262cf7` (Trivy gate report-only since BS-3994) publishes Docker images with `secrets.CLOUD_USERNAME`/`CLOUD_PASSWORD` and passes the npm mirror login; `.vuestorefrontcloud/docker/Dockerfile:1-11` is `FROM node:22` with `NPM_USER`, `NPM_PASS`, `NPM_REGISTRY`, `API_BASE_URL`, and channel `ARG`s. `.npmrc` maps `@vsf-enterprise` to the mirror. `yarn.lock` has 1,957 `registry.yarnpkg.com` URLs and 2 on the mirror.
- **cornerstone deploy**: `.github/workflows/pull_request_push_bigcommerce.yml` @ `8f8f586d` installs `@bigcommerce/stencil-cli@7.1.0`, runs `stencil init` with `secrets.BIGCOMMERCE_STENCIL_ACCESS_TOKEN`, then `stencil push -a -d -c 1`, which uploads and activates the BigCommerce Stencil theme (the Handlebars storefront theme that renders cart and checkout). `package-lock.json` resolves all 1,810 packages from `registry.npmjs.org`.

### Deliberately left out

- `brompton-vsf` `nuxt.config.js`: feature stories edit it constantly. Only a **new** `process.env` variable is flagged (content rule `new-env-var`), because someone must set it in Alokai cloud and add it to the Dockerfile `ARG` list.
- `brompton-cornerstone` `config.json`, `stencil.conf.js`, `webpack.*.js`: theme settings, the local watcher, and the theme build. Front-end owned; nothing deploys from them.

## Content rules (skills apply these, the guard cannot)

- `registry-host`: a change that moves a package to another registry host, or adds a host the lockfile did not use, is a DevOps handoff row. A version bump on the same host is a developer change that DevOps is told about.
- `sam-template-fields`: a change to `Runtime`, `MemorySize`, `Timeout`, `Architectures`, `Policies`, `Role`, `ReservedConcurrentExecutions`, or any `*Arn` is a DevOps handoff row.
- `new-env-var`: see above.

## How the workflow uses it

1. **Scout skills** (`/refine-story`, `/triage-bug` including `--advisory`, `/technical-analysis`, `/sync-ticket`) run `node scripts/devops-ownership.mjs check <repo> <path>...` on every file they plan to change. A match adds a **DevOps handoff** section to `brief.md` and `jira-tech-analysis.md`, and the `devops` block to `manifest.json`.
2. **`/security-scan`** runs `node scripts/devops-ownership.mjs areas <repo>` before scanning (Step 1b) and asks whether to tell DevOps first; Step 5 writes the `devops` block into each new SEC ticket.
3. **`/implement-ticket`** Gate 1c stops when `devops.owned` is `true` and `approvedBy` is empty, and warns on `shared`.
4. **Write guard**: `scripts/hooks/guard-scope.mjs` calls `scripts/hooks/devops-scope.mjs` on every write tool. The ticket is `BROMPTON_TICKET`, or the product repo's `feature/<TICKET>-*` branch read from `.git/HEAD`. If the JSON cannot be read, writes under `terraform/`, `.github/workflows/`, `.npmrc`, and `samconfig.toml` are denied.
5. **Shell guard**: `scripts/hooks/guard-shell.mjs` denies `terraform apply|destroy|import|state|taint|untaint|force-unlock` and `sam deploy|delete|sync` in every mode. `terraform plan`, `validate`, `fmt`, and `sam build|validate` stay allowed.
6. **AWS guard**: `scripts/hooks/aws-policy.mjs` (called by `guard-shell.mjs`) keeps AWS read-only for agents in every mode. An `aws` call passes when its operation starts with `describe-`, `get-`, `list-`, `batch-get-`, `head-`, `lookup-`, `search-`, `filter-`, or `wait`, or when it is `logs tail|start-query|stop-query`, `s3 ls`, `sts get-caller-identity`, `sso login|logout`, or `configure list|list-profiles|get`. A read that hands back a secret or a credential (`secretsmanager get-secret-value`, `ssm get-parameter --with-decryption`, `kms decrypt`, `ecr get-login-password`, `sts assume-role`), downloads data (`s3 cp` to this machine, `s3api get-object`, `dynamodb scan|query|get-item`), presigns a URL, or changes local AWS config asks the developer first. Every other `aws` call is denied, including `lambda invoke` and services the policy does not know, and so are `cdk` and `serverless` commands other than `synth`, `diff`, `ls`, `info`, `print`, and `package` (also through `npx`, `yarn`, and `pnpm`), and `aws` handed to another shell, `xargs`, `env`, or `node -e`. The user's profiles on 2026-11-12 were `marlin-prod` and `marlin-uat`, both on `AWSReadOnlyAccess`, so IAM refuses a write even if the guard misses it. The `brompton-dev` role is an administrator, which is why it is not set up as an agent profile.
7. **Dashboard**: a DevOps chip on ticket cards and Security view units, a bell row "Needs DevOps sign-off: <ticket>" while owned and unapproved, a "Tell DevOps: <ticket>" row while shared and `askedOn` is empty, and the `devops-scope` guard in the Galaxy guardrail layer.

### The manifest block

```json
"devops": {
  "owned": true,
  "handoff": true,
  "paths": [{ "repo": "brompton-integrations", "path": "terraform/dev/cloudfront/cloudfront.tf", "rule": "terraform/**", "level": "owned" }],
  "reason": "One sentence a DevOps engineer can act on.",
  "mapConfirmed": false,
  "askedOn": null,
  "approvedBy": null,
  "approvedOn": null
}
```

`owned` is `true` when any path is owned and `"shared"` when every match is shared. `handoff` is `true` only when every planned path is owned. Only the developer records `askedOn`, `approvedBy`, and `approvedOn`, from what DevOps actually said; an agent never sets them on its own judgement.

## What this cannot catch

- npm or yarn rewriting a lockfile is a shell process, so the write guard never sees which registry it resolved from. The `registry-host` content rule in the skills and the `/senior-review` diff read catch it.
- A shell write to an owned file (`sed -i`, `Set-Content`) passes the write guard. The rules already forbid shell edits of product files, and `/senior-review` reads the diff.
- The AWS guard reads shell commands only. An AWS SDK call inside a script (`node script.mjs` that imports `@aws-sdk/*`, or boto3 in Python) and a package script such as `npm run deploy` never show the `aws` command, so only the IAM role stops them. Prod CloudWatch log reads are allowed, and they can contain customer details; keep raw log lines out of `.wiki/` and ticket artifacts.
- Approval is whatever the manifest says. The workflow records who you said approved and when; it cannot confirm DevOps said yes.
- Cursor may not support an `ask` answer from a `preToolUse` hook. If it ignores it, a shared write goes ahead without the prompt, and the skill gates still warn.

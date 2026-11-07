# `BS-3892` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3892.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **SEO already upgraded**: On `origin/dev`, commit `a09f3b2` (`Moved SEO function to Node 22 (#508)`, Asitha Navaratne, 26 Oct 2026) changes only the SEO stack. Local `dev` @ `edfdf56` is one commit behind and still shows `seo/template.yaml` on `nodejs18.x`. The acceptance criteria do not include SEO. Branch from `origin/dev` and leave that stack alone.
- **Development deploy has no functions**: `IsNotDevEnvironment` at `indexing/template.yaml:71` is `ENVIRONMENT != dev`. `indexing/samconfig.toml:23` sets `ENVIRONMENT="dev"`. UAT at `:35` sets `uat`, and production at `:47` sets `prod`. Acceptance criterion 7 is checked in CloudWatch after the UAT deploy. The condition stays, because removing it would create the queue, the API, and the six functions in the development account.
- **Node patch versus the runtime line**: `nodejs22.x` selects the line. The Brotli fix is Node 22.23.4 (CVE-2026-111497, recorded in `.wiki/invariants/runtime-versions.md`). No template sets `RuntimeManagementConfig`, so AWS Auto updates apply the patch. CloudWatch `INIT_START` does not print the Node patch number. That confirmation is an Engineering check, the same one already open for `inventory`, `verification`, `transactionalemails`, `testride`, `sync`, and `backinstock`.
- **Dependencies**: Pull request 508 changed `engines` only. Inventory on `edfdf56` runs Node 22 with `@types/node` `^18.8.5`. Axios stays locked at 1.6.4 (`indexing/functions/product-update/package-lock.json:4284-4286`). `@tsconfig/node18` is unused by `tsconfig.json` and stays.
- **Storefront still on Node 18**: `.wiki/invariants/runtime-versions.md` records `FROM node:18` for the storefront. The acceptance criteria name the six indexing functions. That leftover is a different piece of work.

### Technical Mapping (Question 1 Closed)
- **Decision (2026-11-07 sync)**: Leave the jobs unchanged. Kamil Stepien replied to Asitha on 2 Nov 2026 16:17 UTC, then labelled and soft-archived the ticket at 16:18 UTC. David Tidy did not reply. Edit no file in `brompton-integrations`. The runtime test is not added.
  - **Only if the ticket is reopened and the criteria confirmed**: Edit `indexing/template.yaml` (six `Runtime` lines, two `CompatibleRuntimes`, two `BuildMethod`s), `indexing/functions/product-update/package.json` engines, and `package-lock.json:44-46`. Add `test/unit/runtimeVersion.test.ts`. No existing spec asserts `nodejs18`.
- **Comment, not a code confirmation**: Asitha Navaratne, comment `470782`, 28 Oct 2026 05:16 UTC. The acceptance criteria and story description were not edited. This sync did not query AWS. On `edfdf56`, `indexing/template.yaml` still declares the six functions.

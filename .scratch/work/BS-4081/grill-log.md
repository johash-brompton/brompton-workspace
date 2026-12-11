# `BS-4081` grill log

- **Ticket**: [BS-4081](https://brompton.atlassian.net/browse/BS-4081) (Task, no parent epic, no prototype). Drafted from local ticket `CLEANUP-1`.
- **Started**: 2026-11-18, by `/refine-story`
- **Verified Codebase**: `brompton-integrations` `origin/dev` @ `43eb1f1`, `origin/stage` @ `004e0e1`, `origin/main` @ `6564d40` (local `HEAD` @ `a09f3b2`, 4 behind). AWS figures from `CLEANUP-1/evidence.md` (read 12 Nov 2026), not re-read.

## Open decisions

| ID | Decision | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D3 | AC6 layer wording: all `IndexingNodeModulesLayer` versions, and only the `CommonLayer` version ARNs this stack uses at deletion | D1 | Developer |
| D5 | The six `/aws/lambda/product-indexing-*` log groups | D1 | Developer |
| D6 | Whether AC6 includes a `sam delete` of the dev `product-indexing` stack (layers only, unverified) | D1 | Developer |
| D11 | The `/product-update` webhooks still in place: UAT confirmed (sandbox store `wmpait84a1`, VSF API account, `store/product/*` → `ohdrsa4wtc`, read 2026-12-09); Production not located (store `y6rxtt0m81`, no API-account access for the developer) | — | Developer |
| D12 | What happens to the `CLEANUP-1` folder now that BS-4081 exists | — | Developer |
| D14 | Algolia reader check. Evidence read 2026-12-09 from the developer's screenshots of the Algolia dashboard (application "Brompton", Usage page 8 Nov to 8 Dec 2026 and Overview of index `brompton_product_prod_en_gb`, files in the developer's Downloads, taken 9 Dec 2026 14:23-14:24): about 3 search requests a day, all on `brompton_product_prod_en_us` (95 in 30 days), none on the UK index or the other top-10 indices; record operations 16k-29k a day (writes still arriving through 8 Dec); no Rules, Synonyms, Recommend or Crawler use. Open: who makes the ~3 searches a day on `prod_en_us` (Search API Logs). Decide whether that residual search blocks removal | D1 | Developer |

## Settled decisions

### D1 — Who changes the AC (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: Agents cannot write to Jira, and the AC do not match the code. AC7 says "its deploy workflow" but `origin/dev` @ `43eb1f1` has two (`product_indexing_on_merge.yaml`, `product_indexing_on_push.yaml`), and `trivy.yaml:65,104` and `README.md:88-92` also point at `indexing/`. AC6 says no Lambda layers remain, yet `CommonLayer` has `RetentionPolicy: Retain` (`indexing/template.yaml:~568-575`). Who changes the AC text?
- **Developer's answer**: "yes" (accepted the recommendation).
- **Confirmed reading**: The developer edits the Jira AC from a revised block that the brief carries. DevOps approves that amended plan under AC1. Until the developer edits Jira, the AC as written stay the requirement, and every difference is an `acDeviations` row.
- **Recorded in**: `brief.md` (revised AC block), `manifest.json` `acDeviations`.

### D2 — When the deploy workflows are switched off (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: `product_indexing_on_merge.yaml:3-11` @ `43eb1f1` runs `sam deploy` on any push to `stage` (UAT) or `main` (Production) that touches `indexing/**`. The ticket disables it only at the delete step, so a merge during the switch-off could undo concurrency 0. When is it disabled?
- **Developer's answer**: "yes" (accepted the recommendation).
- **Confirmed reading**: DevOps disables `product_indexing_on_merge.yaml` in GitHub Actions on day 0, together with the UAT switch-off. It is a GitHub setting, not a file change. `product_indexing_on_push.yaml` only builds and tests and can stay until the code PR deletes both workflow files after the stack is gone.
- **Recorded in**: `brief.md` (DevOps handoff, revised Approach), `manifest.json` `acDeviations` (AC timing).

### D13 — Observation window and UAT soak (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: The ticket asks for a 24-hour UAT check (AC2) and a 30-day Production window (AC5), about 32 days. The developer said weeks are too long. How long do we observe before deleting?
- **Developer's answer**: "yes. We need to update the Jira ticket too." (accepted the recommendation).
- **Confirmed reading**: UAT is switched off for 24 hours. If quiet, Production is switched off and observed for 7 days. UAT is then deleted, and Production a day later (about 9 days in total). AC5 changes from 30 days to 7 and is logged as an `acDeviations` row (direction: shorter than the AC). API Gateway access logging is turned on for the window, and the webhook and periodic-job owners are asked up front. Anything that runs less often than weekly can be missed (accepted risk). DevOps approves this schedule under AC1.
- **Jira**: the developer also wants the Jira ticket updated. Agents cannot write to Jira, so the brief carries a copy-ready revised Description and AC block (D1) for the developer to paste.
- **Recorded in**: `brief.md` (revised AC block), `manifest.json` `acDeviations`.

### D9 (part 1) — Which alarms (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: AC4 asks for an alarm only in Production, on `InventoryUpdateFunction` and `OutOfStockFunction`. Which alarms do we set? Alarms on all six functions would be noisy, because with concurrency 0 the queue-, S3- and schedule-triggered functions throttle by design (expected AWS behaviour, not tested).
- **Developer's answer**: "yes" (accepted the recommendation, after asking whether the alarm catches hidden callers).
- **Confirmed reading**: A `Throttles` alarm (sum above 0 over 5 minutes) on `InventoryUpdateFunction` and `OutOfStockFunction` in both UAT and Production. It catches calls that reach those two functions through the API with a valid key, or direct invokes. It does not catch calls rejected earlier by API Gateway (no or wrong key, counted as 4XX), calls to `/product-update` (writes to the queue and returns success), or who the caller is. API Gateway access logging during the window covers those and identifies callers. AC4 widens from Production only to UAT and Production (acDeviation).
- **Recorded in**: `brief.md`, `manifest.json` `acDeviations`.

### D9 (part 2) — Alarm recipient and where the observation is recorded (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: The only alarm in the repo (`transactionalemails/template.yaml:137-187` @ `43eb1f1`) emails one named person at an external agency. An alarm in the `product-indexing` template would need a deploy (the workflow is being disabled, Q2) and would be deleted with the stack. Who gets the alarm, and where is the observation recorded?
- **Developer's answer**: "yes" (accepted the recommendation).
- **Confirmed reading**: DevOps creates the two alarms directly in AWS (CLI or console), not in the template. They send to a DevOps-owned SNS topic that reaches the DevOps team channel or a shared mailbox, with the developer added for the 9 days, and `TreatMissingData: notBreaching`. The developer posts each check result as a comment on BS-4081: UAT after 24 hours, and Production on days 1, 4 and 8.
- **Recorded in**: `brief.md` (DevOps handoff), revised AC4/AC5 wording.

### D4 — SQS trigger on `ProductUpdateFunction` during the window (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: The ticket only sets reserved concurrency 0. `ProductUpdateFunction` is fed by an SQS queue whose trigger is enabled in both accounts (`CLEANUP-1/evidence.md` §7). The Production queue holds about 292k messages, expires them after 4 days, and moves a message to its dead-letter queue after 5 failed receives (`indexing/template.yaml`, `maxReceiveCount: 5`). With the trigger on and the function stopped, I expect AWS to keep retrying and push messages into the dead-letter queue (expectation, not tested). Do we also pause the trigger?
- **Developer's answer**: "yes" (accepted the recommendation, after a plain-English explanation).
- **Confirmed reading**: DevOps also disables the SQS event source mapping on `ProductUpdateFunction` in UAT and Production for the window. Messages wait and expire after 4 days, with no throttling noise. It is one extra command and reversible by enabling the mapping again. It goes in the DevOps handoff and the revised Approach.
- **Recorded in**: `brief.md` (DevOps handoff), revised Approach and AC2/AC3 wording.

### D8 — What the final code clean-up removes (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: AC7 names "the `indexing/` folder, its deploy workflow and its CloudWatch dashboard widgets". At `origin/dev` @ `43eb1f1` the old stack is also referenced by a second workflow (`product_indexing_on_push.yaml`), two lines in `trivy.yaml` (`:65` path filter, `:104` scan target), `README.md:88-92`, and four dashboard widgets in `terraform/dev/cloudwatch/cloudwatch.tf:82-133` (DevOps-owned). What does the clean-up remove?
- **Developer's answer**: "yes" (accepted the recommendation).
- **Confirmed reading**: One pull request removes the `indexing/` folder, both workflows, the two `trivy.yaml` lines, the README paragraph (rewritten, depends on D7) and the four dashboard charts (DevOps applies the Terraform change). It merges only after the stack is deleted. AC7 is widened accordingly (acDeviation).
- **Recorded in**: `brief.md` (revised AC7, DevOps handoff), `manifest.json` `acDeviations`.

### D7 — The pre-commit hook inside `indexing/` (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: The only git hook in the repo (`indexing/functions/product-update/.husky/pre-commit`, set up by `prepare` in that `package.json`) runs tests and lint for indexing, transactional-emails, verification, redirect and sitemap before each commit. Deleting `indexing/` removes it silently. Move it, or delete it with the folder?
- **Facts checked**: no other hook exists in the repo at `origin/dev` @ `43eb1f1`. Three services (back-in-stock, SEO, order sync) carry a dormant `lint-staged` setting with no hook installed. Every service already runs `npm test` in its own `on_push` and `on_merge` workflow, so tests run in CI regardless. Git history shows the hook was added in the indexing package on 3 Nov 2022 (PRs #46, #49, #50, #51) because it was the first service, and later services appended their lines (#105, #145, #332). It is shared by accident of history, not by design.
- **Developer's answer**: "yes" (accepted the revised recommendation, after asking whether lambda functions have their own hook and why it lives in `product-update`).
- **Confirmed reading**: The hook is deleted with `indexing/`. The README paragraph (`README.md:88-92`) is rewritten so it no longer promises pre-commit hooks. The PR description says local pre-commit checks go away while CI keeps running every service's tests. If the team wants a hook back, that is a separate ticket. Not seen: hooks set up only on developers' machines.
- **Recorded in**: `brief.md` (code clean-up scope, PR note).

### D10 — What "UAT passed" and "in line" mean (asked by `/refine-story`, 2026-12-09)
- **Question as asked**: AC3 says Production is switched off "only after the UAT step has passed" and AC8 says the inventory stack stays "in line with the week before". Neither can be checked as written. From `CLEANUP-1/raw/metrics` (to 12 Nov 2026): Production `RandemRetailProductChangeFunction` ran about 1.0M times a week within about 3% week to week; `BigCommerceProductChangeFunction` ran roughly 1.8k-2.8k a week in Production and 32-76 a week in UAT; all four function/environment series had zero errors in the last 60 days.
- **Developer's answer**: "yes" (accepted the recommendation).
- **Confirmed reading**: "UAT passed" = after 24 hours all six functions show concurrency 0, the SQS trigger on `ProductUpdateFunction` is off, the two alarms have not fired, and the inventory stack shows no new errors. "In line" = the Randem Retail function's weekly runs are within 20% of the previous week, and the BigCommerce function has no new errors and still runs every day. Zero errors is the bar for the small functions. Both are written into the revised AC2, AC3 and AC8. Applies to UAT and Production.
- **Recorded in**: `brief.md` (revised AC block).

## Routed to Product

# `CLEANUP-1`: Retire the `product-indexing` stack in UAT and Prod (DevOps Handoff)

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout
> **Ownership map**: provisional (no `confirmedBy` yet). Checked with `node scripts/devops-ownership.mjs check` on 12 Nov 2026:
> - `indexing/template.yaml`: **shared** (SAM templates)
> - `indexing/samconfig.toml`: **owned** (SAM deploy config)
> - `.github/workflows/product_indexing_on_merge.yaml`: **owned** (pipelines)
> - `terraform/dev/cloudwatch/cloudwatch.tf`: **owned** (Terraform)
>
> The stack deletion and the pipeline change are DevOps work. A developer can raise the code PR only with DevOps approval.
> **Verified Codebase**: `brompton-integrations` `origin/dev` @ `43eb1f1` (local `HEAD` @ `edfdf56`); `brompton-vsf` `origin/dev` @ `5c262cf7`.
> **Preconditions**: met on 12 Nov 2026. Asitha Navaratne, who owns the integrations, confirmed that the stack should already have been disabled in UAT and Prod, said it was missed, and asked for it to be switched off (`po-questions.md` §1b). Asitha also says the BigCommerce webhooks are disconnected, but the API still took about 3k calls an hour up to 12 Nov 12:00 UTC. That caller will fail harmlessly once the API goes, so it no longer blocks. Step 1 is the safety net.
> **`/implement-ticket` gate (12 Nov 2026)**: stopped before any product change. There is no agent spec (`handoff: true`), `devops.approvedBy` is empty for owned paths, and R2–R4 are RED. This message is what we deliver.

## Copy-ready message for DevOps

````markdown
Hi DevOps team, before anything changes: I'd like to retire the product-indexing SAM stack (brompton-integrations/indexing) in UAT and Prod. Its template is a shared path, and the deploy config, workflow and Terraform dashboard are yours, so I'd like you to own the deletion.

What and why: the stack keeps the Algolia product search index up to date. The Prod website stopped reading Algolia on 10 Feb 2026 (brompton-vsf release v25.21.0), and BS-1907 removed the stack from dev and deferred UAT and Prod until that migration, but it still runs in UAT and Prod on nodejs18.x, which is end-of-life. Prod is on a deploy from Jul 2025. In the last 90 days ProductUpdateFunction ran about 24.6M times and 99.85% of those runs failed. Each failed message is retried up to 5 times (maxReceiveCount 5), and ProductUpdateQueue in Prod holds about 292k messages. InventoryUpdate and InventoryDocumentLoader have been idle since 9 Feb 2026. OutOfStock has never run in Prod. Asitha confirmed on 12 Nov 2026 that these Lambdas should already have been disabled in UAT and Prod and were missed, and asked for them to be switched off.

One catch: merging BS-1907 to stage and main would not switch them off. BS-1907 adds Condition: IsNotDevEnvironment to every resource, so it removes them from dev only and keeps them everywhere else.

A read-only check first, please: find the BigCommerce webhook that still calls /product-update. Something on BigCommerce store y6rxtt0m81 sends store/product/variant/metafield/updated events to https://ui6uqm9jmj.execute-api.eu-west-2.amazonaws.com/Prod/product-update. The Prod logs for 12 Nov 00:00–01:00 UTC show 11,912 of them, and the API was still taking 2,400–6,000 calls an hour up to 12 Nov 12:00 UTC. Asitha ran GET /v3/hooks on that store on 12 Nov and saw only the 4 webhooks for the inventory stack's /product-change, so this one is probably owned by a different BigCommerce API account, likely the one product-indexing itself uses. Its token is in SSM Parameter Store at /bigcommerce/api_access_token (indexing/template.yaml:33-36), which is why I'm asking you rather than reading it myself.
  a. With that token, call GET https://api.bigcommerce.com/stores/y6rxtt0m81/v3/hooks and look for a destination containing ui6uqm9jmj. Note its id, scope, is_active, created_at and destination. Please don't paste the token or any API key that appears in the response.
  b. If it isn't there, look in the BigCommerce control panel under Settings → API → Store-level API accounts for any other account that could own it, such as an old product-indexing or Algolia app.
  c. Please don't delete or deactivate anything yet; we'll do that as part of Step 2. Also leave the 4 webhooks pointing at mgw0dld8kl.../product-change alone, because they feed the live inventory stack.
This doesn't block Step 1. It lets us remove the webhook cleanly in Step 2 rather than wait for BigCommerce to disable it after repeated failures. One more thing to know: Step 1 alone won't stop this caller, because /product-update writes straight to SQS and keeps returning 200.

Step 1, a 30-day switch-off, UAT first and then Prod. The quickest way needs no deploy. Run aws lambda put-function-concurrency --reserved-concurrent-executions 0 on each of the six product-indexing-* functions. No pipeline will undo it, because main and stage haven't changed indexing/ since March 2025, so no deploy is pending. If you'd rather keep it in code, set ReservedConcurrentExecutions: 0 on the six functions in indexing/template.yaml (:193, :256, :315, :375, :446, :504). But that has to reach stage and main, which also ships the unreleased indexing/ commits on dev. Add a CloudWatch alarm on Throttles Sum > 0 over 5 minutes for InventoryUpdateFunction and OutOfStockFunction, because a call to either would mean a caller we missed. Expected and harmless: ScheduledProductSync throttles once a day, and ProductUpdateQueue grows until the /product-update webhook is deleted, because messages expire after 4 days. What we watch: no alarms, no complaints about search or product listing pages, and the Algolia dashboard showing no search requests on the index. To undo it, remove the property and deploy.

Step 2, delete the stack after 30 days with no alarms. If the read-only check above found the /product-update webhook, delete it with DELETE /v3/hooks/<id> using the same token before running sam delete. If it wasn't found, that's fine too: once the API is gone its calls fail, and BigCommerce disables a webhook that keeps failing and emails the store owner.
  a. Turn off the indexing deploy workflow (.github/workflows/product_indexing_on_merge.yaml), so a merge can't recreate the stack.
  b. Wait for brompton-product-indexing-<env> to empty. Writers stop in Step 1, and the 7-day lifecycle (template :441-444) clears the rest. Check with aws s3 ls. CloudFormation can't delete a bucket that still has objects in it.
  c. Run sam delete --stack-name product-indexing in UAT, then in Prod after a few days. This removes the six functions, the API (ui6uqm9jmj / ohdrsa4wtc) and its API key and usage plan, ProductUpdateQueue and its DLQ, the bucket, and the layers.
  d. Repo PR: delete indexing/ and the workflow, and remove the four product-indexing widgets in terraform/dev/cloudwatch/cloudwatch.tf:82-133.

Out of scope, but worth a ticket: the Algolia API key in these functions' environment, and the Algolia index or account itself, should be retired with whoever holds the Algolia contract. brompton-vsf still passes NUXT_ENV_ALGOLIA_* into its build without using them.

Not touched: the inventory stack (Product Change API, RandemRetail/BigCommerceProductChange, ScheduledProductUpdate) and every other stack.

How to check it: after Step 1, get-function-concurrency returns 0 for all six, and the Throttles alarms stay quiet for 30 days. After Step 2, describe-stacks no longer lists product-indexing, aws lambda list-functions shows no product-indexing-* function, and get-rest-apis no longer lists product-indexing.

Would you rather make these changes yourselves, or are you happy for me to raise the template and repo PRs for your review?
````

## Evidence

- **Finding**: `evidence.md` §2 (runs and errors), §3 (triggers), §7 (nothing is switched off), and §8 (the Algolia feature was removed, but the stack still runs in Prod and UAT).
- **Codebase reality** @ `43eb1f1`:
  - Functions in `indexing/template.yaml`, all `nodejs18.x`:

    | Function | Template line | Runtime line |
    | :--- | :--- | :--- |
    | `ProductUpdateFunction` | `:193` | `:209` |
    | `InventoryUpdateFunction` | `:256` | `:272` |
    | `ScheduledProductSyncFunction` | `:315` | `:332` |
    | `OutOfStockFunction` | `:375` | `:394` |
    | `ProductDocumentLoader` | `:446` | `:460` |
    | `InventoryDocumentLoader` | `:504` | `:518` |

  - `DocumentBucket` `:424-444`, with `ExpirationInDays: 7`. Layers `:562-581`. Every resource carries `IsNotDevEnvironment` (22 occurrences).
  - The deploy workflow maps `main` to Prod, `stage` to UAT, and `dev` to dev, and runs on any push under `indexing/**` (`.github/workflows/product_indexing_on_merge.yaml:5-38`). `origin/main` and `origin/stage` last changed `indexing/` in `d48309c` (20 Mar 2025).
- **Live state (12 Nov 2026)**:
  - Prod stack last updated 2025-07-23, UAT 2025-09-30. Drift has never been checked in either.
  - Prod `ProductUpdateQueue` has retention `345600` s (4 days), about 292,170 visible messages, and a redrive to `ProductUpdateDLQ` after 5 receives.
  - The usage plan `mp34r6` (100 rps, 150k a day) carries 6.92M calls in 90 days on one API key.
- **The hidden `/product-update` webhook (added 13 Nov 2026)**: the logs show BigCommerce `store/product/variant/metafield/updated` events from `stores/y6rxtt0m81` (`evidence.md` §10). Asitha's `GET /v3/hooks` listed only the 4 `inventory` webhooks (`po-questions.md` §1b). The `inventory` stack writes `Inventory` variant metafields on every Randem stock event (`brompton-integrations` `origin/main` @ `6564d40`, `processInventoryChange.ts:171-190`), which is the likely source of these events. The `product-indexing` stack reads its BigCommerce token from SSM `/bigcommerce/api_access_token` (`indexing/template.yaml:33-36` @ `6564d40`). We assume BigCommerce lists only the webhooks owned by the calling API account; that hasn't been verified.
- **Blast radius**:
  - **What goes**: the `product-indexing` stack only, in UAT and Prod. Dev already has none of it.
  - **Dev Terraform**: the dashboard in `terraform/dev/cloudwatch/cloudwatch.tf:82-133` charts the Prod API by name, so it needs updating.
  - **Storefront and theme**: no reference in `brompton-vsf` or `brompton-cornerstone`.
  - **Stock availability**: the `inventory` stack stays, and it is what handles stock changes today.
- **What reserved concurrency 0 does to each caller**:
  - **API Gateway `AWS_PROXY` routes** (`/inventory-update`, `/out-of-stock`): the caller gets a 5xx error and `Throttles` counts it.
  - **`/product-update`**: an `AWS` integration to SQS, so the caller still gets 200, and messages queue up and expire after 4 days.
  - **S3 triggers**: retried for up to 6 hours, then dropped, because the stack has no failure destination.
  - **The schedule**: one throttle a day.

## Plan B (if a reader of the Algolia index turns up)

Keep the stack. Then:

1. Step 1 applies only to `InventoryUpdateFunction`, `OutOfStockFunction` and `InventoryDocumentLoader`.
2. Step 2 becomes a template PR that removes those three (`:256-314`, `:375-422`, `:504-560`, and the outputs at `:600-615`).
3. Reopen BS-3892 to move `ProductUpdateFunction` (`:209`), `ScheduledProductSyncFunction` (`:332`), `ProductDocumentLoader` (`:460`) and the layers (`:568-581`) to `nodejs22.x`.
4. That PR has to reach `main`, so it also ships the unreleased `indexing/` commits on `dev` (BS-1565 fixes, Sep 2025, and BS-1907, Nov 2025). Test it in UAT through `stage` first, and treat the 99.85% failure rate as its own bug.

## Recording the answer

When DevOps replies, write down the day you sent the message, who approved, and the date of the approval here (there is no `manifest.json` for `CLEANUP-1` yet). If this becomes a Jira ticket, move these fields into that ticket's `manifest.json` `devops` block. The owned paths make it `owned: true` with `handoff: true`, which means DevOps does the work and no agent spec is written. Record `askedOn`, `approvedBy` and `approvedOn` there too.

- Asitha confirmed the stack should be off in UAT and Prod: 2026-11-12 (Teams chat, 5:58 PM)
- `/product-update` webhook found (who, date, API account, hook id, scope, created_at):
- `/product-update` webhook deleted (who, date): Asitha says the webhooks are disconnected (12 Nov), but the API was still being called at 12:00 UTC on 12 Nov. Not confirmed.
- Asked DevOps on:
- Approved by / on:
- Step 1 deployed (UAT / Prod):
- 30-day window ends:
- Step 2 stack deleted (UAT / Prod):
- Repo PR:

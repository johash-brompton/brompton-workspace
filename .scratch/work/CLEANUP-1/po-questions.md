# `CLEANUP-1`: Questions to send before anything is removed

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout
> Evidence behind every question: `evidence.md` (AWS read 12 Nov 2026; `brompton-integrations` `origin/dev` @ `43eb1f1`; `brompton-vsf` `origin/dev` @ `5c262cf7`).
> **Proposal these questions test**: retire the whole `product-indexing` stack in Prod and UAT, not just three of its functions. Its job was to keep the Algolia search index up to date. Algolia is the hosted search service the website used for product listing and search pages, and the Prod storefront stopped reading it on 10 Feb 2026 (release v25.21.0). The stack has kept running anyway.
> **Send order**: Asitha (§1b) went out on 12 Nov 2026. Chris (§1) owns the clean-up that BS-1907 deferred, so he is next. Either one's answer decides the plan. §2–§4 can go out together after that. Record each answer, its date, and who gave it under the block.

## 1. Chris Warren (owner of the deferred clean-up in BS-1907; not sent yet)

````markdown
Hi Chris, on BS-1907 you wrote on 9 Dec 2025 that UAT was being left for now and that you'd clean up UAT and Prod once we were migrated. As far as I can tell, that migration finished in February. The new stock flow (the inventory stack) went live on 9 Feb 2026, and the website's product listing moved from Algolia to BigCommerce in release v25.21.0 on 10 Feb. Nothing in the website or the BigCommerce theme queries Algolia any more.

The product-indexing stack is still running in UAT and Prod, though, on Node 18, which is end-of-life. ProductUpdateFunction ran about 24.6M times in the last 90 days, mostly failing. ProductDocumentLoader still loaded about 1.9M updates into Algolia in that time, which may count against the Algolia allowance BS-1907 was protecting.

1. Is the migration you meant complete, or is something still waiting on it?
2. Does anything else still read the Algolia product index, such as another app, a feed or a report?
3. Are you happy for us to propose the clean-up now? The plan is to switch the stack off for 30 days with alarms on, and then have DevOps delete it in UAT and Prod.
````

**Sent**:
**Answer** (date, who):

## 1b. Asitha Navaratne (sent 12 Nov 2026)

````markdown
Hi Asitha, a follow-up on your BS-3892 comment from 28 Oct. You said the indexing Lambdas belong to the removed Algolia product indexing and have been disabled. You're right about dev, because BS-1907 stopped them being created there. But in Prod (074467221702) and UAT (224426131466) the whole product-indexing stack is still deployed and running on Node 18. On 12 Nov, ProductUpdateFunction had run about 24.6M times in the last 90 days, and nearly all of those runs failed. ProductDocumentLoader and ScheduledProductSync also run every day. Prod is on a deploy from Jul 2025, because main and stage haven't changed indexing/ since March 2025.

Three questions:
1. Can you confirm nothing reads the Algolia product index any more? I mean the storefront, search, any other app, a merchandising tool or a report. I couldn't find a reader in brompton-vsf or brompton-cornerstone.
2. Was the plan always to remove the stack from UAT and Prod too, with only the dev part done so far? Or is there a reason it was kept?
3. Do you know what calls POST /product-update on the product-indexing API? It got about 6.9M calls in the last 90 days, probably a BigCommerce webhook. That caller would have to be switched off when the stack goes.
````

**Sent**: 2026-11-12, by the developer (Johash Perera).
**Answer** (2026-11-12, 4:43–5:15 PM chat, Asitha Navaratne), partial:
- The developer asked whether the six indexing functions (ProductUpdate, ProductDocumentLoader, ScheduledProductSync, InventoryUpdate, InventoryDocumentLoader, OutOfStock) are retired now. Asitha matched them against the repo's `functions/` folder (`productUpdateHandler.ts`, `processProductFile.ts`, `scheduledProductSync.ts`, `inventoryUpdateHandler.ts`, `processInventoryFile.ts`, `outOfStockHandler.ts`) and replied "Those look correct". We read that as: these six are the retired set. Asitha did not say outright that nothing reads the Algolia index (Q1) or why UAT and Prod were kept (Q2).
- Asked whether any BigCommerce webhook connects to these functions, Asitha said no, they have all been removed (Q3).

**Conflict with AWS (Fail Loud)**: the webhook answer does not match what Prod shows. The product-indexing API took 69k–86k calls a day from 5 to 11 Nov 2026 (`raw/apigw/prod-count.json`), and `/product-update` is the only route still in use. `ProductUpdateFunction` ran about 286k times a day up to 10 Nov and 252k on 11 Nov. Its logs for 12 Nov 00:00–01:00 UTC show 11,912 BigCommerce `store/product/variant/metafield/updated` events from store `stores/y6rxtt0m81` (`evidence.md` §10). Either a webhook on that store still points at `https://ui6uqm9jmj.execute-api.eu-west-2.amazonaws.com/Prod/product-update`, or it was removed on 11–12 Nov and the queue (about 292k messages) is draining. Asitha may have checked a different store or a different webhook list.

**Follow-up sent** (2026-11-12, by the developer). The one below was what we drafted.

**Asitha's second answer** (2026-11-12, Postman `GET /v3/hooks` on store `y6rxtt0m81`): the call returned 4 webhooks, all active, all from API client `siy6vko334w32yvexhg9wph4oih3x7w`, all created on 10 Feb 2026 between 03:41 and 03:43 UTC, and all pointing at `https://mgw0dld8kl.execute-api.eu-west-2.amazonaws.com/Prod/product-change`. That is the `inventory` stack's Product Change API, which stays. Their scopes are `store/product/created`, `store/product/updated`, `store/product/metafield/updated` and `store/product/metafield/created`. None points at `ui6uqm9jmj` (product-indexing), and none subscribes to `store/product/variant/metafield/updated`. The response carried the Product Change API key in plain text. We have not copied it here.

**Why this still doesn't settle R2 (provisional, not verified)**: BigCommerce's `GET /v3/hooks` probably returns only the webhooks owned by the API account whose token made the call. If so, a webhook that a different API account (the old indexing app) registered would be hidden from Asitha's call. That fits the logs: a `variant/metafield/updated` webhook from store `y6rxtt0m81` was still reaching `/product-update` on 12 Nov, and API traffic was 69k–86k calls a day up to 11 Nov. Next checks:
1. In the BigCommerce control panel (Settings → API → Store-level API accounts), list the API accounts and find the one made for product indexing. Calling `GET /v3/hooks` with that account's token should show the missing webhook.
2. ~~Re-read the product-indexing API `Count` metric.~~ Done 12 Nov 2026 (read-only, `marlin-prod`, hourly `AWS/ApiGateway` `Count`, `ApiName=product-indexing`). The API took between 2,400 and 6,000 calls every hour from 11 Nov 07:00 UTC to 12 Nov 12:00 UTC, the latest hour available. That is after Asitha said the webhooks had been removed, so a live caller still exists. Draining the queue doesn't explain it, because the queue sits behind the API and doesn't call it.
3. Leave the 4 `mgw0dld8kl` webhooks alone. They feed the live `inventory` stack.

**Asitha's third answer** (2026-11-12, 5:58 PM chat): Asitha found the cause and called it their own mistake. The webhooks were disconnected, but the Lambdas were never disabled in UAT and Prod, because "that change" was never merged to UAT or Prod. The scheduled functions still run and throw errors. Asitha asked us to disable them as part of the fix. **This settles R1**: the owner confirms the stack was meant to go from UAT and Prod as well.

**Correction to Asitha's reading (Fail Loud)**: merging the BS-1907 change to `stage` and `main` would **not** disable anything in UAT or Prod. BS-1907 (`859a12e`, PR #425, plus fixes #427–#429) adds `Condition: IsNotDevEnvironment` (`!Not [!Equals [ENVIRONMENT, dev]]`) to every product-indexing resource except the two layers (`brompton-integrations` `origin/dev` @ `43eb1f1`, `indexing/template.yaml`; `git diff origin/main origin/dev -- indexing/template.yaml`). That condition is true in UAT and Prod, so a deploy of `dev`'s template there keeps every function, the API, the queue and the bucket. The fix needs a new template change, or DevOps running `sam delete` on the stack (`devops-handoff.md`).

**Still open (R2)**: Asitha says the webhooks are disconnected, but the API was taking about 3k calls an hour up to 12 Nov 12:00 UTC. Removing the API makes that caller fail harmlessly, and BigCommerce turns off a webhook that keeps failing and emails the store owner. So this no longer blocks removal, but it is worth naming in the handoff.

**Earlier follow-up draft** (sent):

````markdown
Thanks machan, that helps. One thing doesn't line up though. The product-indexing API in Prod was still getting about 70–80k calls a day up to 11 Nov, all on /product-update. The logs for 12 Nov 00:00 UTC show BigCommerce webhook events with scope store/product/variant/metafield/updated, from store hash y6rxtt0m81, going to https://ui6uqm9jmj.execute-api.eu-west-2.amazonaws.com/Prod/product-update.

1. Could you check that store's webhooks (GET /v3/hooks) for any destination containing ui6uqm9jmj? Is it possible one is still there, or was it removed in the last day or two?
2. Just to be sure I've read you right: does that mean nothing reads the Algolia product index any more, so the whole stack can go from UAT and Prod?
````

## 2. DevOps

````markdown
Hi DevOps team, I'm preparing to retire the product-indexing SAM stack in Prod (074467221702) and UAT (224426131466). It fed the Algolia search index, which the website stopped using when the new product listing went live on 10 Feb 2026. I'd like to rule out callers our metrics can't see first:

1. Does CloudTrail record Lambda data events (Invoke) in either account? If so, which trail, and how long are events kept? I want to check whether anyone has invoked any product-indexing-* function directly in the last few months.
2. Could you confirm the live S3 event notifications on brompton-product-indexing-prod and -uat? Our read-only role can't read them. The template expects prefix "product" to go to ProductDocumentLoader and "inventory" to go to InventoryDocumentLoader.
3. X-Ray tracing is on for the product-indexing API (ui6uqm9jmj, stage Prod). Could you run a trace search over the last 30 days showing which callers hit /product-update, /inventory-update and /out-of-stock, including 403s? The API has no access log. Its 4XX count has gone from 0 a day to about 170 a day since February.
4. No stack has ever had drift detection run (all NOT_CHECKED). Could you run detect-stack-drift on product-indexing in both accounts before we change it?
5. SlackNotifierFunction (SNS topic WellnessCheck, last ran 10 June 2026) and wellness-e2e-pre-process (log subscription on e2e-test-results) are in Prod but in no stack or repo. Do you know who owns them? They're outside this cleanup.
````

**Answer** (date, who):

## 3. Randem Retail and BigCommerce webhook owners

````markdown
Hi, we're retiring the old product-indexing API in AWS. It fed the Algolia search index, which the website no longer uses. Its three POST endpoints, which use an x-api-key header, are at https://ui6uqm9jmj.execute-api.eu-west-2.amazonaws.com/Prod/:

1. /product-update is still busy, with about 6.9M calls in the last 90 days. Which BigCommerce (or other) webhook or job calls it? It will need to be deleted when the API goes. The newer Product Change API (the inventory stack) is separate and stays.
2. /inventory-update took about 5.4M calls up to 9 Feb 2026 and none since then, which is when the Product Change API went live. Is anything still set up to call it, even if it's paused?
3. /out-of-stock has never been called in Prod in 15 months, but our UAT copy took about 2.4M calls up to 17 July 2026. Do you know what was calling it in UAT?

Our plan is to switch the stack off for 30 days first. During that time, calls to /inventory-update or /out-of-stock would fail and raise an alarm. Calls to /product-update would still be accepted, but nothing would process them.
````

**Answer** (date, who):

## 4. Whoever handles stock and product files

````markdown
Hi, quick check on the S3 buckets brompton-product-indexing-prod and brompton-product-indexing-uat. Files named product-*.json and inventory-*.json land there and are loaded into the Algolia search index. That index is the old website search, and the site no longer reads it. The files are written automatically by the Lambdas we're retiring, and the bucket deletes them after 7 days.

Does anyone upload files to these buckets by hand or from another tool? Does anything read files from them, for example an export or a report? Once the stack is removed, the buckets will be emptied and deleted.
````

**Answer** (date, who):

## 5. BS-3892 (for the developer to post in Jira; agents don't write to Jira)

Post this only after §1 is answered. If Asitha confirms nothing reads the index, the ticket is better replaced by a removal ticket than reopened as a Node 22 upgrade.

````markdown
Follow-up on the archive. The indexing jobs were removed from dev only (BS-1907). In Prod and UAT, all six product-indexing functions are still deployed on nodejs18.x, which is end-of-life, and still running. ProductUpdateFunction ran about 24.6M times in the last 90 days with a 99.9% failure rate. Asitha has confirmed the Algolia index is no longer read [edit once confirmed], so instead of a Node 22 upgrade we'd like to remove the whole product-indexing stack from UAT and Prod. That needs DevOps, because it's a SAM stack deletion plus the deploy workflow. Proposal: a new removal ticket, or reopen this one with that scope. Evidence: CLEANUP-1 in the workspace.
````

## Fallback if §1 finds a reader of the Algolia index

Keep the stack. Remove only the three idle functions (InventoryUpdate, InventoryDocumentLoader, OutOfStock), reopen BS-3892 to move the remaining three and the shared layers to Node 22, and fix the ProductUpdate failure rate. `devops-handoff.md` §Plan B has the details.

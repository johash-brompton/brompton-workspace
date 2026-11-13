# `CLEANUP-1`: Unused eCommerce Lambda functions (evidence)

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout (read-only AWS, read-only product code)
> **Verified Codebase**: `brompton-integrations` `origin/dev` @ `43eb1f1` (local `HEAD` @ `edfdf56`, behind; every file below was read with `git show origin/dev:<path>`). `brompton-vsf` `origin/dev` @ `5c262cf7`, `brompton-cornerstone` `origin/dev` @ `273d9693` (grep only).
> **AWS read on**: 12 Nov 2026, profiles `marlin-prod` (074467221702) and `marlin-uat` (224426131466), both AWSReadOnlyAccess, eu-west-2. `brompton-dev` was not used.
> **Source that started this**: the IT head's report `ecom-lambda-queries.html` (as of 11 Nov 2026), which listed four Prod functions with no runs in 90 days.
> **Raw data**: `raw/` (function lists, 92 metric files, trigger dumps, API Gateway, S3 listings, both templates at `43eb1f1`).

## 1. What we found, in one paragraph

The report's 90-day window makes three different situations look the same. **`InventoryUpdateFunction` and `InventoryDocumentLoader` were busy until 9 Feb 2026, then stopped on the same day.** They ran 5.4 million and 9.9 million times in Prod over the window. Their last run falls on the day the new `inventory` stack first ran (`RandemRetailProductChangeFunction`, `BigCommerceProductChangeFunction`, and the one manual run of `ScheduledProductUpdateFunction`). The stack's "Product Change API" was created on 2 Feb 2026. The two are one pipeline: the Lambda behind `POST /inventory-update` writes `inventory-*.json` files into the document bucket, and each file triggers the loader. When callers moved to the new stack, both went quiet together. **`OutOfStockFunction` is different: it has never run in Prod in 15 months**, although UAT ran it 2.4 million times until 17 Jul 2026. `ScheduledProductUpdateFunction` is manual by design. The functions still running are the three the report marks as live, and they fail badly. `ProductUpdateFunction` failed on 99.85% of its 67.5 million Prod runs.

## 2. Layer 1: every function, both accounts (15 months of daily `Invocations` Sum)

The window runs from 14 Aug 2025 to 12 Nov 2026. CloudWatch keeps daily data for 455 days, so a "first" of 2025-08-14 means "already running when the window opened". "90d" is 14 Aug to 12 Nov 2026. A function with no data points at all is counted as zero runs.

### Prod (`marlin-prod`)

| Function (stack) | Runs 15 mo | Runs 90 d | Last run | Errors 15 mo |
| :--- | ---: | ---: | :--- | ---: |
| `product-indexing-ProductUpdateFunction` | 67,540,729 | 24,580,547 | 2026-11-12 | 67,437,570 (99.85%) |
| `product-indexing-ProductDocumentLoader` | 6,274,780 | 2,099,763 | 2026-11-12 | 216,914 |
| `product-indexing-ScheduledProductSyncFunction` | 695 | 139 | 2026-11-11 | 344 |
| **`product-indexing-InventoryUpdateFunction`** | **5,361,738** | **0** | **2026-02-09** | 15,215 |
| **`product-indexing-InventoryDocumentLoader`** | **9,899,285** | **0** | **2026-02-09** | 921,679 |
| **`product-indexing-OutOfStockFunction`** | **0** | **0** | never | 0 |
| `inventory-RandemRetailProductChangeFunction` | 26,467,291 | 11,081,948 | 2026-11-12 (first 2026-02-09) | 6 |
| `inventory-BigCommerceProductChangeFunction` | 65,411 | 25,070 | 2026-11-12 (first 2026-02-09) | 0 |
| **`inventory-ScheduledProductUpdateFunction`** | **6** | **0** | **2026-02-09** (one day) | 5 |
| **`transactional-emails-HealthCheckFunction`** | **0** | **0** | never | 0 |
| **`SlackNotifierFunction`** (no stack) | 4,768 | **0** | **2026-06-10** | 46 |
| `wellness-e2e-pre-process` (no stack) | 9,978 | 5 | 2026-08-18 | 0 |
| `transactional-emails-OrderEmailFunction` | 164,936 | 41,271 | 2026-11-12 | 0 |
| `back-in-stock-*` (3 functions) | 98,135 | 44,685 | 2026-11-12 | 73,376 |
| `data-sync-ScheduledOrderSyncFunction` | 13,001 | 2,587 | 2026-11-12 | 2,900 |
| `seo-*` (4 scheduled generators) | 1,825 | 360 | 2026-11-11 | 5 |
| `test-rides-TestRideEnquiryIdFunction` | 1,532 | 663 | 2026-11-12 | 0 |
| `verification-*` (2 functions) | 15,037 | 3,172 | 2026-11-12 | 0 |

### UAT (`marlin-uat`)

| Function | Runs 15 mo | Runs 90 d | Last run | Note |
| :--- | ---: | ---: | :--- | :--- |
| `product-indexing-InventoryUpdateFunction` | 0 | 0 | never | Never tested in UAT in the window |
| `product-indexing-InventoryDocumentLoader` | 0 | 0 | never | Same |
| `product-indexing-OutOfStockFunction` | 2,378,421 | 0 | 2026-07-17 | **Something in UAT called `/out-of-stock` until July** |
| `product-indexing-ProductUpdateFunction` | 27,368,734 | 8,445,479 | 2026-11-12 | 99.96% errors |
| `product-indexing-ProductDocumentLoader` | 3,761,408 | 1,619,897 | 2026-11-11 | |
| `product-indexing-ScheduledProductSyncFunction` | 633 | 163 | 2026-11-11 | |
| `inventory-ScheduledProductUpdateFunction` | 0 | 0 | never | Manual by design |
| `transactional-emails-HealthCheckFunction` | 0 | 0 | never | |
| All other functions | > 0 | > 0 | Oct–Nov 2026 | Live |

UAT has no `SlackNotifierFunction` or `wellness-e2e-pre-process`.

## 3. Layer 2: triggers and callers for the zero or near-zero functions

| Function | Invoke policy (`get-policy`) | Event source mappings | EventBridge rules | Other trigger evidence | Repo reference @ `origin/dev` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `InventoryUpdateFunction` | API Gateway `ui6uqm9jmj/*/POST/inventory-update` (UAT `ohdrsa4wtc`) | none | none | Integration `AWS_PROXY` straight to this Lambda, so every request that passes the API key invokes it. 0 runs since 2026-02-09. | `indexing/template.yaml:256-314`, outputs `:600-615`; handler `inventoryUpdateHandler.ts:44` writes to the bucket through `writer/bucketWriter.ts:22` (key `inventory-<channel>-<product>-<ts>.json`) |
| `InventoryDocumentLoader` | `s3.amazonaws.com`, source account only | none | none | Template filter: prefix `inventory` on `DocumentBucket` (`:519-529`). No `inventory*` object in either bucket now. The bucket expires objects after 7 days (`:441-444`), so S3 shows only that week. Product files are still arriving (newest Prod `product-…` object 2026-11-12 13:40). | `indexing/template.yaml:504-560`; the only writer of `inventory` keys is `InventoryUpdateFunction` above |
| `OutOfStockFunction` | API Gateway `ui6uqm9jmj/*/POST/out-of-stock` | none | none | `AWS_PROXY` to this Lambda; 0 Prod runs in 15 months | `indexing/template.yaml:375-422`; handler `outOfStockHandler.ts`. No caller in `brompton-vsf` or `brompton-cornerstone` (the `out-of-stock` hits there are CSS classes and Schema.org strings) |
| `inventory-ScheduledProductUpdateFunction` | none | none | none | No trigger by design; README `inventory/README.md:88-104,359` documents `aws lambda invoke` by hand | `inventory/template.yaml:285` |
| `transactional-emails-HealthCheckFunction` | API Gateway `3hux557q2i/*/GET/` | none | none | Inline `return {'statusCode': 200}` | `transactionalemails/template.yaml:118-135`. The comment there says the function exists so the API can deploy, and it does not serve traffic |
| `SlackNotifierFunction` | SNS topic `WellnessCheck` | none | none | No CloudFormation tag, no stack | **Not in any of the three repos** (`git log --all -S SlackNotifier` is empty) |
| `wellness-e2e-pre-process` | CloudWatch Logs subscription on log group `e2e-test-results` | none | none | No CloudFormation tag | **Not in any of the three repos** |

**API Gateway usage (Prod `product-indexing` API)**: one usage plan (`mp34r6`, 100 rps, 150,000/day quota) and one API key cover all three routes (`/product-update`, `/inventory-update`, `/out-of-stock`). Over 90 days the key made 6,922,678 calls on all 91 days. The plan cannot split this per route, and the stage has no access log or per-method metrics. Lambda invocations are therefore the per-route evidence. `/product-update` goes to SQS (`AWS` integration, `SendMessage`), and the other two go straight to their Lambdas. The API's 4XX count rose from 0 a day (Nov 2025–Jan 2026) to 15 a day (Feb–Apr 2026) and 172 a day (last 90 days), while total requests rose from about 32k to 76k a day. These 4XX responses are **not attributed to a route**. They may come from callers that lost a key or hit the daily quota. A caller still trying a retired route without a valid key would also look like this, so ask DevOps (Q1.3).

**Terraform**: `terraform/dev/cloudwatch/cloudwatch.tf:82-133` charts the `product-indexing` API's Count, Latency, and 4XX/5XX for the whole API. No Terraform names a function or route. No reference was found in `brompton-vsf` or `brompton-cornerstone`.

## 4. Verdicts

| Function | Verdict | Why |
| :--- | :--- | :--- |
| `product-indexing-InventoryUpdateFunction` (Prod + UAT) | **Remove after the owner confirms** | Its 5.4M runs stopped on the day the `inventory` stack took over. It has had zero runs for 276 days, and nothing in the repos calls it. Randem Retail could still hold the URL and key, so ask Q2.1. |
| `product-indexing-InventoryDocumentLoader` (Prod + UAT) | **Remove with `InventoryUpdateFunction`** | Its only input is `inventory-*` files, and `InventoryUpdateFunction` is the only writer of those files. Removing one without the other leaves a dead half. Ask Q3 in case a person uploads files by hand. |
| `product-indexing-OutOfStockFunction` (Prod + UAT) | **Remove after the owner confirms** | Prod has never run it in 15 months. Ask Q2.2 who drove the 2.4M UAT calls up to July, because that caller may expect the route to exist. |
| `inventory-ScheduledProductUpdateFunction` | **Keep** | It is manual by design, and its six runs on 9 Feb 2026 match the cutover. It is the backfill tool for the stack that replaced the two functions above. |
| `transactional-emails-HealthCheckFunction` | **Keep** | It is a template placeholder that lets the Transactional Emails API deploy (`transactionalemails/template.yaml:118-119`). Zero runs is expected, and it costs nothing. |
| `SlackNotifierFunction`, `wellness-e2e-pre-process` | **Needs an owner's answer, outside this cleanup** | Both were made in the console with no stack or repo. Slack has been silent since 10 Jun 2026, and the e2e pre-process ran 5 times in 90 days. Neither is in an eCommerce repo, so a SAM PR cannot remove them. Ask DevOps who owns them (Q1.4). |
| `ProductUpdateFunction`, `ProductDocumentLoader`, `ScheduledProductSyncFunction` | **Superseded by §8: remove with the whole stack if Asitha confirms nothing reads the Algolia index. Otherwise keep and fix (Plan B in `devops-handoff.md`).** | They are live and still on `nodejs18.x` (`indexing/template.yaml:209,332,460`). ProductUpdate fails 99.85% of the time, and because its SQS batch size is 1, each failure is retried. That is likely why Lambda runs (24.6M in 90 days) are far above API calls (6.9M). See BS-3892 below. |

## 5. Gaps (Fail Loud)

- **Bucket notifications could not be read.** `s3api get-bucket-notification-configuration` was denied for the AWSReadOnlyAccess role (`s3:GetBucketNotification` is not in it). The S3 link rests on the Lambda invoke policy (`s3.amazonaws.com`) and the template filter at `43eb1f1`. DevOps can confirm the live config in the console.
- **Upload history before 5 Nov 2026 cannot be seen in S3.** The bucket lifecycle deletes objects after 7 days. The loader's invocation count is the long-term record of uploads.
- **Per-route API calls and calls without a key are not recorded.** The stage has no access logging. The workspace guard refused an X-Ray trace search (`aws xray get-trace-summaries` with a filter expression), and I did not try to get around it. X-Ray tracing is on for the stage, so DevOps or the developer can run that search over the last 30 days (Q1.3).
- **CloudTrail Lambda data events are unknown.** Those events are the only record of a direct `lambda:Invoke` by a person or script (Q1.1).
- **ScheduledProductUpdateFunction** has 6 runs and 5 errors, all on 2026-02-09. Nobody has run it since.

## 6. BS-3892 should be reopened

> **Updated by §8**: if the Algolia index has no reader, replace this with a removal of the whole `product-indexing` stack (`devops-handoff.md`). The Node 22 scope below becomes Plan B.

BS-3892 (move the six indexing Lambdas from Node 18 to Node 22) was archived on 2 Nov 2026 after a comment that the jobs were disabled and not in AWS. AWS says otherwise. All six functions exist in Prod and UAT on `nodejs18.x`. Three of them ran today (ProductUpdate, ProductDocumentLoader, ScheduledProductSync), and ProductUpdate runs about 270k times a day with almost every run failing. The other three are the removal candidates above. The ticket should come back with a smaller scope: move the three live functions and the shared layers (`indexing/template.yaml:568-581`) to Node 22, and remove the three dead ones in the same or a sibling PR. Reopening is a Jira change, so the developer does it, not an agent. The copy-ready message is in `po-questions.md` §4.

## 7. Is anything switched off in the console? (checked 12 Nov 2026)

No. Every way a function can be turned off from outside its code is on, in both accounts. Raw output is in `raw/switches/`.

| Off switch | What was checked | Result |
| :--- | :--- | :--- |
| Function state | `lambda get-function` `State`, `LastUpdateStatus` for all 46 functions | All `Active` / `Successful` |
| Reserved concurrency set to 0 (the usual console "pause") | `Concurrency.ReservedConcurrentExecutions` for all 46 | Not set on any function |
| SQS queue mappings | `list-event-source-mappings`, all functions | 5 per account, all `Enabled` (`USER_INITIATED`) |
| Schedules | `events list-rules` | 8 per account, all `ENABLED` with the cron in the templates |
| API keys | `apigateway get-api-keys` | 5 per account, all enabled, including `produc-Produ-*` for the product-indexing API |
| API routes | `get-resources`, `get-integration` | `/inventory-update` and `/out-of-stock` still exist and still proxy to their Lambdas |
| Console-only functions | SNS and log subscriptions | `SlackNotifierFunction` is still subscribed to `WellnessCheck`, and `wellness-e2e-pre-process` to the `e2e-test-results` filter `e2e-wellness-filter` |
| Code-level kill switch | Prod env variable names on the six indexing functions; grep for `process.env.*ENABLE/DISABLE/SKIP` @ `43eb1f1` | No flag exists |
| Template says off | grep of every `*/template.yaml` for `Enabled: false`, `State: DISABLED`, `ReservedConcurrentExecutions` | None. The only switch in the code is `IsNotDevEnvironment` on 22 indexing resources |

**CloudFormation drift has never been checked.** Every stack in both accounts reports `StackDriftStatus: NOT_CHECKED`. `detect-stack-drift` starts a job rather than reading a result, so it is not on the agents' read list. If DevOps wants a full answer for settings beyond the switches above, they can run it.

### Where "disabled and not in AWS" most likely came from

That description is true of the **dev** account and nowhere else. BS-1907 (`859a12e` and three fixes, kanishka-brompton, 26 Nov 2025) added `Condition: IsNotDevEnvironment` so that the indexing functions are not created in dev. The deploy workflow maps branches to environments: `dev` → dev, `stage` → UAT, `main` → Prod (`.github/workflows/product_indexing_on_merge.yaml:5-38` @ `43eb1f1`). Merges to `dev` therefore only ever touch the dev account, where the functions really are gone.

### The code running in Prod and UAT is older than the repo

The deployed indexing code does not match `origin/dev`, and nobody switched it off either:

- The Prod `product-indexing` stack was last updated on 23 Jul 2025, and UAT on 30 Sep 2025.
- `origin/main` last changed `indexing/` on 20 Mar 2025 (`d48309c`), and `origin/stage` on the same commit.
- `origin/dev` has `indexing/` commits that neither environment has received. They include the BS-1565 fixes from 25 Sep 2025 (titled "Algolia index is not syncing in UAT and UK is missing all products from PLP"), plus BS-1907.
- `origin/feature/node-22-upgrade-stage` (26 Oct 2026) changes `seo/` only.

So the 99.85% failure rate of `ProductUpdateFunction` in Prod comes from code from mid-2025 at the latest, not from what is on `dev` today. Any BS-3892 PR has to reach `main` to change Prod, and it would ship these unreleased `dev` commits along with it. A reopened BS-3892 needs to state that.

## 8. Asitha's comment, read against the evidence (12 Nov 2026)

**Jira text** (BS-3892, comment `470782`, Asitha Navaratne, 28 Oct 2026 05:16 UTC, to David Tidy, cc Kamil Stepien): the functions "are related to the removed Algolia product indexing functionality and have been disabled", so "they are not [in] any of the AWS environments and would not need to be updated to Node 22". Kamil replied on 2 Nov 2026 that he would archive the ticket.

**Codebase and AWS reality**: the comment makes three claims.

1. *The Algolia product indexing functionality was removed.* **Supported.** Algolia is the hosted search service the website used for product listing and search pages. `brompton-vsf` replaced it on the listing page in `d278d724` (Asitha Navaratne, 18 Nov 2025, "[BS-1630, BS-1632, BS-1633, BS-1635] - Algolia Replacement for PLP"). On `origin/dev` @ `5c262cf7`, no source file imports `algoliasearch`. Algolia is left only in build config (`NUXT_ENV_ALGOLIA_*` in the Dockerfile and workflows), in `package.json:72`, and in test mocks. `brompton-cornerstone` @ `273d9693` has no reference to Algolia at all.
2. *The functions have been disabled.* **True in dev only.** BS-1907 (26 Nov 2025) stopped the indexing functions being created in the dev account. In Prod and UAT nothing is disabled (§7).
3. *They are not in any AWS environment.* **Contradicted.** All six exist in Prod and UAT. Three of them ran today, and ProductUpdate alone ran about 270k times a day over the last 90 days.

**Probable explanation (a hypothesis until Asitha confirms)**: when the storefront stopped reading Algolia, the dev-account removal (BS-1907) was taken as the whole cleanup. Prod and UAT deploy only from `main` and `stage`, and neither branch has changed `indexing/` since March 2025, so the functions there were never removed. They still feed an Algolia index that no storefront code reads.

**What this changes in the verdicts (provisional until the owner confirms)**: if no consumer of the Algolia index remains, the three "live" functions are not worth moving to Node 22 either. In that case the whole `product-indexing` stack is a removal candidate, and BS-3892 is replaced by a removal. Before that, someone has to rule out other readers of the index that these repos cannot show, such as another app, a merchandising tool, or a report. Asitha should be asked to confirm, and the Algolia dashboard's search-request count for the index would settle it.

## 9. BS-1907 history: the clean-up was deferred until "migrated", and that migration finished in Feb 2026 (read 12 Nov 2026)

**Jira text (BS-1907, "Remove Algolia Lambda functions for DEV and UAT", reporter Chris Warren, parent BS-1532 "Lambda Functions")**:
- **Story**: DevOps wanted the overnight jobs stopped so they would no longer recreate deleted Algolia indexes. That keeps the company "below our contracted allowance".
- **Kanishka Samarasinhe, 24 Nov 2025**: removing the Algolia Lambdas "since we are switching to Bigcommerce indexings".
- **Kanishka, 25–26 Nov 2025**: the PR excluded all six functions from dev only. The functions "continue operating normally" in UAT and Prod, and S3, SQS and API Gateway "will remain".
- **Chris Warren, 9 Dec 2025**: "Leaving UAt for now and will do clean up for UAT and PROD once we are migrated." The ticket closed that day.

**What "migrated" meant, and whether it happened (Codebase Reality)**:

- **Product listing pages: done in Prod on 10 Feb 2026.** BigCommerce data replaced Algolia on the product listing pages. The work started on `dev` in `d278d724` (BS-1630/1632/1633/1635, 18 Nov 2025). It reached `main`, which deploys the Prod storefront (`deploy-vue-storefront-cloud.yml`: `PROD_BRANCH: main`), in `60246bd7` "Release Prep - v25.21.0" on 10 Feb 2026. That commit is where `stores/filters.ts` first appears on `main`. `stage` has it too.
- **Stock updates: done on 9 Feb 2026.** The `inventory` stack went live then (§2). `InventoryUpdateFunction` and `InventoryDocumentLoader` stopped the same day.
- **No Algolia search on Prod `main` @ `5225c12f`.**
  - `plugins/vue-instantsearch.js` only calls `Vue.use(InstantSearch)` and is still listed in `nuxt.config.js:77,312`. No component uses an `<ais-*>` tag, and no code creates a search client.
  - `composables/useFacetsState` keeps the names `AlgoliaFacetsState` and `AlgoliaFacetType`, but these are type names only.
  - `NUXT_ENV_ALGOLIA_*` is passed into the build but never read.
  - All of this is leftover code for a later front-end tidy-up.
- **Correction to §8**: §8 said no storefront source file imports Algolia. That missed `plugins/vue-instantsearch.js`, which is registered but unused. The conclusion stands: the storefront does not query Algolia.

**Colleague reading (provisional)**: Chris's condition for cleaning up UAT and Prod appears to have been met on 9–10 Feb 2026, and nobody came back to do it. Two things follow:
- The clean-up has an owner who already agreed to it. Chris Warren, or DevOps, is the right person to sign off, not only Asitha.
- `ProductUpdateFunction`, `ProductDocumentLoader` and `ScheduledProductSyncFunction` may still be writing to Algolia in Prod. That counts against the "contracted allowance" BS-1907 was raised to protect. Even with the 99.85% failure rate, ProductDocumentLoader still had about 1.9M successful runs in 90 days. Chris or whoever holds the Algolia contract can check usage in the Algolia dashboard.

**Is there any other reader?** Neither the website nor the BigCommerce theme reads Algolia. Something outside these repos, such as another app, a feed or a report, is still possible, and only Chris, Asitha or the Algolia dashboard can rule it out. `po-questions.md` §1 and §1b ask them.

## 10. Why `ProductUpdateFunction` fails 99.85% of the time (Prod logs, 12 Nov 2026 00:00–01:00 UTC)

**What the logs show**: we ran Logs Insights queries over one hour on `/aws/lambda/product-indexing-ProductUpdateFunction-lGbnRux5wDRn`. The raw results are in `raw/logs/productupdate-*.json`.
- **Every event in that hour had the same webhook scope.** All 11,912 messages the function received were BigCommerce `store/product/variant/metafield/updated` events, sent by producer `stores/y6rxtt0m81`.
- **Every one of them ended in an `Invoke Error`.** There were 11,913 in the hour.
- **The product ID was missing.** In this event type the body looks like `{"data":{"metafield_id":32954,"resource_id":"1830","namespace":"Inventory"}}`. The variant is in `resource_id`, and there is no `data.id`.
- **The function asked BigCommerce for product `undefined`.** Each of its BigCommerce calls was rejected: 71,307 errors with `400 Input is invalid` and 11,851 with `422 product_id:in ... "undefined"`. Another 320 calls hit the 10-second timeout.

**Why the code does this**: `brompton-integrations` `origin/main` @ `d48309c`, `indexing/functions/product-update/src/functions/productUpdateHandler.ts:30-34, 96-103`. The handler checks whether an event is a metafield event, and it skips only scopes that start with `store/product/metafield` (MAR-848, `8ba6bac`, Jun 2023). Variant metafield events start with `store/product/variant/metafield`, so they get past that check. The handler then reads `String(productUpdateEvent.data.id)`, which gives `"undefined"`. The function throws, and SQS delivers the message again, up to 5 times (`maxReceiveCount` 5). Neither `dev` nor `main` mentions `variant/metafield` anywhere. The function's deployed code is from 2025-02-04, which is older than `main`, and the logs show it behaves the same way.

**What it means for the cleanup**:
- **The work is almost all noise.** In this hour the function received no real product create, update or delete events. It retried variant metafield events until they went to the DLQ. The event in the sample was created on 10 Nov, two days before it was processed. That fits a queue of about 292k waiting messages.
- **The `/product-update` caller is a BigCommerce store webhook.** It looks subscribed to variant metafield changes, at least, so §3 can be put to whoever manages the BigCommerce webhooks.
- **Fixing the filter would only fill an index nobody reads.** That is one more reason to remove the stack rather than move it to Node 22.

**Provisional (not verified)**:
- The `Inventory` namespace suggests these variant metafields are written by the current stock flow (the `inventory` stack, which went live 9 Feb 2026). That would explain why the load and the API 4XX count rose after February.
- We checked one hour only. The 15-month error rate says real product events are rare compared with this noise.
- To confirm, run the same scope count over earlier hours, or ask the BigCommerce webhook owners.

**Writer side confirmed in code (13 Nov 2026, `brompton-integrations` `origin/main` @ `6564d40`)**: the `inventory` stack writes these exact metafields. `inventory/README.md` "Metafield Structure" gives namespace `Inventory`, key = locale, value `true`/`false`, on **variants**. `processInventoryChange.ts:171-190` calls `updateVariantMetafield` on every Randem stock event that passes `shouldUpdateMetafield` (a newer-timestamp check only). The description carries a fresh `timestamp`, so the write happens even when `inStock` has not changed, and BigCommerce sees it as an update each time. `handleProductCreatedEvent.ts:73` and `handleProductUpdatedEvent.ts:113` write the same namespace.
- **Still unverified**: which BigCommerce webhook subscription points at `/product-update`, and what drove ProductUpdate's errors before 9 Feb 2026 (API calls were already about 32k a day then).

# `CLEANUP-1`: `Retire unused eCommerce Lambdas (product-indexing stack in UAT and Prod)` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (read-only AWS, read-only product code)`
> **Status**: `BLOCKED_ON_PO` (`1` GREEN / `3` RED). On 12 Nov 2026 Asitha Navaratne confirmed that the stack should already have been disabled in UAT and Prod and was missed, and asked for it to be switched off as part of this fix. Merging BS-1907 would not do that, because its condition keeps everything outside dev, so a new change or a DevOps `sam delete` is needed (`po-questions.md` §1b). What remains is DevOps sign-off (R4), the hidden-caller checks (R3), and a webhook that still calls `/product-update` (R2), which no longer blocks removal.
> **Ticket**: local, no Jira issue. Related: [`BS-3892`](https://brompton.atlassian.net/browse/BS-3892) (Node 22 move for the same functions, archived on 2 Nov 2026).
> **Verified Codebase**: `brompton-integrations` `origin/dev` @ `43eb1f1` (local `HEAD` @ `edfdf56`); `brompton-vsf` `origin/dev` @ `5c262cf7`; `brompton-cornerstone` `origin/dev` @ `273d9693`. AWS read on 12 Nov 2026 with read-only roles in Prod (074467221702) and UAT (224426131466).
> **Full evidence**: `evidence.md` has the tables, triggers, switch checks and raw-data pointers. This brief is the summary.

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For (Customer & Business Goal)

The IT head's report of 11 Nov 2026 listed four eCommerce Lambdas with no runs in 90 days in Prod. A Lambda is a small function AWS runs when an event arrives. The goal is to decide, with evidence, which functions can be removed, so the company stops paying for, patching and worrying about code nobody uses. No customer-facing behaviour should change.

### 1.2 How the Website Works Today (Codebase Reality)

The four functions in the report belong to the `product-indexing` stack, plus one manual tool in the `inventory` stack. The `product-indexing` stack keeps the Algolia search index up to date. Algolia is the hosted search service the website used for product listing and search pages. The website stopped reading Algolia when the BigCommerce-based product listing reached Prod on 10 Feb 2026 (`brompton-vsf` `main` `60246bd7`, release v25.21.0; built in `d278d724`). On `main`, no code creates an Algolia search client. An unused InstantSearch plugin and some `Algolia*` type names are left over (`evidence.md` §9).

That stack was removed only from the dev account (BS-1907, Nov 2025). On BS-1907, Chris Warren wrote on 9 Dec 2025 that UAT and Prod would be cleaned up "once we are migrated". The migration finished on 9–10 Feb 2026, when the `inventory` stack and the new product listing went live, but nobody came back to do the clean-up. Prod is deployed only from `main` and UAT only from `stage`, and neither branch has changed `indexing/` since March 2025. So all six indexing functions still run in Prod and UAT on `nodejs18.x`, which is end-of-life. Nothing in AWS is switched off (`evidence.md` §7). `ProductUpdateFunction` ran about 24.6M times in the last 90 days and 99.85% of those runs failed. It is filling an index nobody reads.

Two of the "idle" functions were replaced rather than never used. `InventoryUpdateFunction` (5.4M runs) and `InventoryDocumentLoader` (9.9M runs) both stopped on 9 Feb 2026, the day the newer `inventory` stack first ran. The first writes `inventory-*.json` files to the bucket, and the second loads them, so they went quiet together. `OutOfStockFunction` has never run in Prod in 15 months.

```mermaid
flowchart LR
    BC["Webhook (probably BigCommerce)"] -->|"6.9M calls / 90d"| API["product-indexing API /product-update"]
    API --> Q["ProductUpdateQueue (292k waiting)"]
    Q --> PU["ProductUpdateFunction (99.85% fail)"]
    PU --> B["S3 bucket product-*.json"]
    B --> PDL["ProductDocumentLoader"]
    PDL --> ALG["Algolia index"]
    ALG -.->|"no reader since Nov 2025"| WEB["Website"]
    IU["/inventory-update (idle since 9 Feb)"] -.-> B2["inventory-*.json"] -.-> IDL["InventoryDocumentLoader (idle)"]
    OOS["/out-of-stock (never in Prod)"]
```

#### Key Existing Code Snippets

`indexing/functions/product-update/src/writer/bucketWriter.ts:19-22` @ `43eb1f1` shows how one function feeds the next through S3:

```ts
const bucket = `brompton-product-indexing-${process.env.ENVIRONMENT}`;
const key = `${updateType}-${paddedChannelId}-${paddedProductId}-${Date.now()}.json`;
```

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team

The website stopped using Algolia search in Prod on 10 Feb 2026, and BS-1907 agreed to clean up UAT and Prod "once we are migrated". That clean-up never happened. In Prod and UAT it still runs on an unpatched Node version and fails almost every time, for an index nobody reads. Once Chris Warren or Asitha confirms nothing else reads that index, we switch the whole stack off for 30 days with alarms on. If nothing breaks, DevOps deletes it. That is cheaper and safer than upgrading code we don't need.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **Rung 1 (history)**: BS-1907 already removed the stack from dev and deferred UAT and Prod until the migration (Chris Warren, 9 Dec 2025). BS-1630 replaced Algolia on the website, and that work reached Prod on 10 Feb 2026. This finishes a clean-up that was agreed and then forgotten.
- **Rung 4 (platform)**: reserved concurrency 0 is AWS's own off switch and is undone in one deploy. `sam delete` removes the whole stack cleanly, so no hand-deletion in the console is needed.
- **Rejected**: the Node 22 upgrade (BS-3892), because it patches code with no reader. Deleting in the console, because the next merge to `main` would recreate the stack. Removing only the three idle functions, because the live three serve nobody either. That last option stays as Plan B if a reader turns up.

### 2.3 Likely Questions in Refinement & Your Ready Answers

**Q: Asitha said these were disabled and not in AWS. Weren't they?**
A: Only in dev. In Prod and UAT every function, mapping, schedule and API key is on (`evidence.md` §7–§8).

**Q: What if something we can't see still calls them?**
A: That's why there's a 30-day switch-off first. Calls to the retired routes fail and raise an alarm. We've also asked DevOps for CloudTrail and X-Ray records, and the webhook owners for their setup.

**Q: Will search or stock levels on the website change?**
A: No. The website doesn't read Algolia, and stock changes already go through the `inventory` stack, which isn't touched.

## 3. Requirements Feasibility & Blast-Radius Matrix

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | Confirm nothing reads the Algolia product index | No Algolia search client on Prod `main` since 10 Feb 2026, and none in `brompton-cornerstone`. Readers outside these repos can't be seen. | Needs Chris Warren (owner of the deferred BS-1907 clean-up) or Asitha, or the Algolia dashboard | Another app or tool reading the index would lose its data | Confirmed by Asitha (12 Nov 2026, 5:58 PM): the Lambdas should have been disabled in UAT and Prod and were missed. Note that merging BS-1907 would not do it, because its `IsNotDevEnvironment` condition keeps everything outside dev (`po-questions.md` §1b). | `GREEN` |
| **R2** | Identify and switch off the `/product-update` caller | 6.9M calls in 90 days on one API key, still 69k–86k a day on 5–11 Nov. Logs show BigCommerce store `y6rxtt0m81` variant-metafield webhooks. Asitha said on 12 Nov that all webhooks were removed, which conflicts with this. | Needs Asitha to re-check that store's webhooks | If the caller stays, its messages pile up in the queue and expire after 4 days | Delete the webhook before Step 2 | `RED` |
| **R3** | No hidden callers of `/inventory-update`, `/out-of-stock` or the bucket | Lambda shows 0 runs since Feb or never. 4XX rose to about 170 a day, route unknown. | Needs DevOps (CloudTrail, X-Ray, bucket notifications) | A missed caller gets errors during the switch-off | 30-day switch-off with Throttles alarms | `RED` |
| **R4** | DevOps approves and runs the switch-off and stack deletion | Template is shared, while samconfig, workflow and Terraform are DevOps-owned | Needs DevOps sign-off | `product-indexing` in UAT and Prod only. Dev has none of it. | None: DevOps owns it | `RED` |

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- `ScheduledProductUpdateFunction` stays: it is manual by design and is the backfill tool for the `inventory` stack.
- `transactional-emails-HealthCheckFunction` stays: the template needs it so the API can deploy (`transactionalemails/template.yaml:118-119`).
- `SlackNotifierFunction` and `wellness-e2e-pre-process` are outside this cleanup: they are console-made with no repo, and the owner question is with DevOps.

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- Unseen callers of the API and bucket (R2, R3), which DevOps and the webhook owners are asked about in `po-questions.md` §2–§4.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- The BS-3892 comment says the functions are disabled and not in AWS, but AWS shows them running in Prod and UAT (R1). BS-1907 deferred the UAT and Prod clean-up until the migration, which finished on 9–10 Feb 2026. Chris Warren (`po-questions.md` §1, not sent yet) and Asitha (§1b, sent 12 Nov) are asked to confirm.

## 5. DevOps Handoff

| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-integrations` | `indexing/template.yaml` | shared | `*/template.yaml` | Step 1 sets reserved concurrency 0 on all six functions for 30 days. Step 2 deletes the stack. |
| `brompton-integrations` | `indexing/samconfig.toml` | owned | `*/samconfig.toml` | Deleted with `indexing/` after the stack is gone. |
| `brompton-integrations` | `.github/workflows/product_indexing_on_merge.yaml` | owned | `.github/workflows/**` | Turn it off before `sam delete`, so a merge can't recreate the stack. |
| `brompton-integrations` | `terraform/dev/cloudwatch/cloudwatch.tf` | owned | `terraform/**` | Remove the four `product-indexing` API widgets (`:82-133`). |

The copy-ready message is in `devops-handoff.md`.

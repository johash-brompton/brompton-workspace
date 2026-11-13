# Retire the product-indexing SAM stack in UAT and Prod: DevOps Lead brief

**From**: Johash Perera (eCommerce)
**Date**: 12 Nov 2026
**Ticket**: Jira ticket being created (draft: "Retire the product-indexing Lambda stack in UAT and Prod"). Replaces BS-3892. Follows on from BS-1907.
**What we need from you**: (1) a review of the facts below, (2) a decision on the plan in §6, and (3) the checks in §8, which our read-only access can't run.

This brief stands on its own, but it deliberately contains **no account IDs, ARNs, physical resource names, API IDs, keys or bucket names**. Every resource is named by its **logical ID in `brompton-integrations/indexing/template.yaml`**, which you already have. The stack name and target accounts come from `indexing/samconfig.toml`. §9 shows how to turn each logical ID into the live resource in each account. Nothing has been changed anywhere. Our access was read-only.

---

## 1. Summary

The product-indexing stack is a CloudFormation stack, deployed with AWS SAM (the template format our Lambda stacks use), from `brompton-integrations/indexing/`. It kept the **Algolia** product search index up to date. Algolia is the hosted search service the website used to use for product listing and search pages. The website stopped reading Algolia in Prod on 10 Feb 2026 (`brompton-vsf` release v25.21.0), when product listings moved to BigCommerce.

BS-1907 (Nov 2025) removed the stack from **dev only**. UAT and Prod were left until after the migration, and nobody came back to them. So in UAT and Prod:
- all six functions are still deployed on `nodejs18.x`, which is end-of-life;
- `ProductUpdateFunction` ran about 24.6M times in the last 90 days in Prod, and **99.85% of those runs failed**;
- Prod's `ProductUpdateQueue` holds about 292k messages;
- the stack has had no deploy since Jul 2025 (Prod) and Sep 2025 (UAT).

The integrations owner confirmed on 12 Nov 2026 that these should already have been disabled in UAT and Prod, and asked for them to be switched off.

**The ask**: switch the stack off, watch for 30 days, then delete it with `sam delete` in UAT and Prod. After that, a repo PR removes the code.

---

## 2. Environment

| | Prod | UAT |
| :--- | :--- | :--- |
| Stack, account, region | from the `prod` section of `indexing/samconfig.toml` | from the `uat` section of `indexing/samconfig.toml` |
| Stack last updated | 2025-07-23 | 2025-09-30 |
| Drift status | `NOT_CHECKED` | `NOT_CHECKED` |
| Deployed from branch | `main` | `stage` |

The deploy workflow `.github/workflows/product_indexing_on_merge.yaml` runs on any push under `indexing/**` and maps `main` to Prod, `stage` to UAT and `dev` to dev. `origin/main` and `origin/stage` last changed `indexing/` in `d48309c` (20 Mar 2025), so **no deploy of this stack is pending**.

---

## 3. Resource inventory (verified 12 Nov 2026, the same in both accounts)

### 3.1 Lambda functions (all `nodejs18.x`)

| Logical ID (template) | Trigger | Prod activity |
| :--- | :--- | :--- |
| `ProductUpdateFunction` | SQS event source mapping on `ProductUpdateQueue` (Enabled, batch 1) | about 286k runs a day, 99.85% failing |
| `ProductDocumentLoader` | S3 `ObjectCreated` on `DocumentBucket`, prefix `product` | daily; about 1.9M successful loads into Algolia in 90 days |
| `ScheduledProductSyncFunction` | EventBridge schedule `cron(0 0 * * ? *)` | daily, throwing errors |
| `InventoryUpdateFunction` | API Gateway `POST /inventory-update` (`AWS_PROXY`) | 0 runs since 9 Feb 2026 |
| `InventoryDocumentLoader` | S3 `ObjectCreated` on `DocumentBucket`, prefix `inventory` | 0 runs since 9 Feb 2026 |
| `OutOfStockFunction` | API Gateway `POST /out-of-stock` (`AWS_PROXY`) | never run in Prod in 15 months (UAT ran it until 17 Jul 2026) |

No function has reserved concurrency set, so nothing is switched off today.

### 3.2 Other resources in the stack

| Logical ID (template) | Notes |
| :--- | :--- |
| `ProductUpdateApiEndpoint` (REST API, stage `Prod`) | Routes `/product-update` (`AWS` integration, `SQS SendMessage`), `/inventory-update` and `/out-of-stock` (`AWS_PROXY`). X-Ray tracing on. No access log. |
| The API's usage plan and API key | One key covers all three routes. Prod: about 6.9M calls in 90 days. UAT: about 1.7M. |
| `ProductUpdateQueue` | Retention 4 days, about 292k visible in Prod, redrive after 5 receives |
| `ProductUpdateDLQ` | |
| `DocumentBucket` | Lifecycle: objects expire after 7 days |
| `CommonLayer`, `NodeModulesLayer` | Not under the dev-only condition |
| One IAM role per function, plus `ProductUpdateSQSRole` | |

### 3.3 Not in scope: must not change

| Resource | Why it stays |
| :--- | :--- |
| The `inventory` stack (`brompton-integrations/inventory/`): its Product Change API, `BigCommerceProductChangeFunction`, `RandemRetailProductChangeFunction`, `ScheduledProductUpdateFunction` | It replaced the indexing pipeline on 9 Feb 2026 and handles stock today. |
| The 4 BigCommerce webhooks that point at the inventory stack's `/product-change` route | They are live and feed the inventory stack. |
| Two console-made Prod functions in no stack (a Slack notifier and a wellness end-to-end pre-processor) | A separate owner question (§8.5). |

---

## 4. Why it can go (evidence)

- **No reader of the Algolia index**: on `brompton-vsf` `main`, no code creates an Algolia search client since `60246bd7` (v25.21.0, 10 Feb 2026). `brompton-cornerstone`, the BigCommerce theme, has none either. An unused InstantSearch plugin and `NUXT_ENV_ALGOLIA_*` build variables are left over for a later front-end tidy-up.
- **Owner confirmation**: the integrations owner said on 12 Nov 2026 that the Lambdas should have been disabled in UAT and Prod and were missed.
- **The work it does is noise**: in Prod's `ProductUpdateFunction` logs for 12 Nov 00:00–01:00 UTC, all 11,912 messages were BigCommerce `store/product/variant/metafield/updated` events. The handler reads `data.id`, which that event type doesn't have, so it asks BigCommerce for product `undefined` and throws. That's 71,307 `400` errors, 11,851 `422` errors and 320 timeouts in the hour.

### The BS-1907 catch

BS-1907 (`859a12e`, PR #425, plus fixes #427–#429) added `Condition: IsNotDevEnvironment` (`!Not [!Equals [!Ref ENVIRONMENT, dev]]`) to every resource except the two layers. **That removes the resources from dev only.** Merging it to `stage` or `main` would keep everything in UAT and Prod. Deploying it as it stands does not switch anything off.

---

## 5. Verified vs. assumed

| Verified (read-only, 12 Nov 2026) | Assumed or unknown |
| :--- | :--- |
| Six functions present, `nodejs18.x`, no reserved concurrency, in both accounts | That no consumer outside our repos reads the Algolia index. The owner says so, and we can't see outside our code. |
| The SQS mapping, EventBridge schedule and S3 permissions as listed in §3.1 | The live S3 bucket notifications (our role can't read them) |
| Invocation, error and API `Count` metrics as quoted | Who calls `/product-update`. The store's webhook list shows none pointing at this API, but it still took about 3k calls an hour up to 12 Nov 12:00 UTC. The likely explanation is a webhook owned by a different BigCommerce API account. |
| BS-1907's condition is dev-only (`git diff origin/main origin/dev -- indexing/template.yaml`) | Whether anything invokes the functions directly (no CloudTrail data events checked) |
| No pending deploy of `indexing/` on `main` or `stage` | Stack drift (never checked) |

---

## 6. Proposed plan (DevOps to decide and run)

**Step 0, pre-flight (read-only)**: the checks in §8, and `detect-stack-drift` on the stack in both accounts.

**Step 1, switch off (UAT first, then Prod a day or two later)**. No deploy needed. Resolve the six function names with the first command in §9, then:
```bash
for fn in <the six physical function names from list-stack-resources>; do
  aws lambda put-function-concurrency --profile <write-profile> --region <region> \
    --function-name "$fn" --reserved-concurrent-executions 0
done
```
Optionally also disable the EventBridge rule and the SQS event source mapping, so the logs stay quiet.

Add CloudWatch alarms: `Throttles` Sum > 0 over 5 minutes on `InventoryUpdateFunction` and `OutOfStockFunction`. A throttle there means a caller we missed.

What changes for each caller:
- `/inventory-update` and `/out-of-stock` callers get a 5xx error, and `Throttles` counts it.
- `/product-update` callers still get 200, because the route writes straight to SQS. Messages pile up and expire after 4 days.
- S3 triggers are retried for up to 6 hours, then dropped.
- The schedule throttles once a day.

**Undo**: `aws lambda delete-function-concurrency` on each function.

**Step 2, delete (after 30 days with no unexplained alarms)**:
1. Disable the GitHub workflow `product_indexing_on_merge.yaml`, so a merge can't recreate the stack.
2. Confirm `DocumentBucket` is empty. The 7-day lifecycle clears it once writers stop. Otherwise CloudFormation can't delete it.
3. Run `sam delete` on the stack in UAT, then in Prod a few days later. This removes the functions, API, key, usage plan, queues, bucket, layers and roles.
4. Once the API is gone, the unknown `/product-update` caller gets errors. BigCommerce disables webhooks that keep failing and emails the store owner, which would identify it.

**Step 3, repo PR** (a developer raises it, DevOps approves): delete `indexing/` and `.github/workflows/product_indexing_on_merge.yaml` in one PR, so the merge doesn't start a deploy. Remove the four product-indexing widgets in `terraform/dev/cloudwatch/cloudwatch.tf:82-133`. Merge through `dev`, then `stage`, then `main`.

**Rejected alternatives**:
- Node 22 upgrade (BS-3892): it would patch code nobody uses.
- Deleting in the console: the next merge to `main` would recreate the stack.
- Promoting BS-1907: it is dev-only (§4).
- A template change merged to `stage` and `main`: it would ship unreleased `indexing/` commits from `dev`, skip the switch-off window, and still leave the stack and layers behind.

---

## 7. Ownership

From our workspace's DevOps ownership map (provisional, not yet confirmed by DevOps):

| Path in `brompton-integrations` | Level |
| :--- | :--- |
| `indexing/samconfig.toml` | DevOps-owned |
| `.github/workflows/product_indexing_on_merge.yaml` | DevOps-owned |
| `terraform/dev/cloudwatch/cloudwatch.tf` | DevOps-owned |
| `indexing/template.yaml` | Shared |

Agents on our side have read-only AWS access and can't deploy. All AWS changes are yours.

---

## 8. Questions for DevOps (checks our access can't run)

1. **CloudTrail**: are Lambda data events (Invoke) recorded in either account? If so, has anything invoked one of the six functions directly in the last few months?
2. **S3 notifications**: what are the live event notifications on `DocumentBucket` in Prod and UAT? We expect prefix `product` to go to `ProductDocumentLoader` and `inventory` to `InventoryDocumentLoader`.
3. **X-Ray**: a trace search on the Prod `ProductUpdateApiEndpoint`, stage `Prod`, for the last 30 days. Which callers hit `/product-update`, `/inventory-update` and `/out-of-stock`, including 403s? 4XX has risen from 0 to about 170 a day since February.
4. **Drift**: please run `detect-stack-drift` on the stack in both accounts before any change.
5. **Unowned functions** (outside this work): who owns the two console-made Prod functions in §3.3? We can share their names directly.
6. **Approach**: are you happy with switch-off then `sam delete`, and with the 30-day window? Do you want to raise the repo PR yourselves, or review ours?

---

## 9. Read-only commands to re-verify

Use your own read-only profile for each account. Take the stack name and region from `indexing/samconfig.toml`.

```bash
# Map every logical ID in this brief to its live resource
aws cloudformation list-stack-resources --stack-name <stack> --profile <profile> --region <region> \
  --query "StackResourceSummaries[].[LogicalResourceId,ResourceType,PhysicalResourceId]" --output table

aws cloudformation describe-stacks --stack-name <stack> --profile <profile> --region <region>
aws lambda get-function-concurrency --function-name <ProductUpdateFunction physical name> --profile <profile> --region <region>
aws lambda list-event-source-mappings --function-name <ProductUpdateFunction physical name> --profile <profile> --region <region>
aws sqs get-queue-attributes --queue-url <ProductUpdateQueue URL> --attribute-names All --profile <profile> --region <region>
aws cloudwatch get-metric-statistics --namespace AWS/ApiGateway --metric-name Count \
  --dimensions Name=ApiName,Value=<API name> --start-time <iso> --end-time <iso> --period 3600 --statistics Sum --profile <profile> --region <region>
aws cloudwatch get-metric-statistics --namespace AWS/Lambda --metric-name Invocations \
  --dimensions Name=FunctionName,Value=<function physical name> --start-time <iso> --end-time <iso> --period 86400 --statistics Sum --profile <profile> --region <region>
```

---

## 10. Machine-readable summary

```yaml
change: retire-cloudformation-stack
iac: aws-sam
repo: brompton-integrations
path: indexing/
stack_and_accounts_source: indexing/samconfig.toml  # sections prod and uat
resource_lookup: cloudformation list-stack-resources (logical ID -> physical ID)
deploy_workflow: .github/workflows/product_indexing_on_merge.yaml
branch_env_map: {main: prod, stage: uat, dev: dev}
pending_deploy: false
environments:
  prod: {stack_last_updated: 2025-07-23, drift: NOT_CHECKED}
  uat:  {stack_last_updated: 2025-09-30, drift: NOT_CHECKED}
functions_logical_ids:  # same in both accounts, runtime nodejs18.x (end-of-life)
  - ProductUpdateFunction         # SQS ProductUpdateQueue; ~286k runs/day in prod, 99.85% failing
  - ProductDocumentLoader         # S3 DocumentBucket prefix product
  - ScheduledProductSyncFunction  # EventBridge cron(0 0 * * ? *)
  - InventoryUpdateFunction       # API POST /inventory-update; idle since 2026-02-09
  - InventoryDocumentLoader       # S3 DocumentBucket prefix inventory; idle since 2026-02-09
  - OutOfStockFunction            # API POST /out-of-stock; never run in prod
other_logical_ids: [ProductUpdateApiEndpoint, ProductUpdateQueue, ProductUpdateDLQ, DocumentBucket, CommonLayer, NodeModulesLayer]
dev_environment: already removed by BS-1907 (condition IsNotDevEnvironment, dev-only)
owner_confirmation: {by: integrations owner, date: 2026-11-12}
do_not_touch: [inventory stack, BigCommerce webhooks targeting inventory /product-change]
known_unknowns:
  - caller of POST /product-update (~3k req/h on 2026-11-12, BigCommerce variant metafield events)
  - live S3 bucket notifications
  - CloudTrail Lambda data events
  - stack drift
plan:
  - step: preflight
    actions: [detect-stack-drift, cloudtrail-check, s3-notification-check, xray-trace-search]
  - step: switch-off
    order: [uat, prod]
    action: put-function-concurrency 0 on 6 functions
    alarms: Throttles>0/5m on InventoryUpdateFunction, OutOfStockFunction
    rollback: delete-function-concurrency
    window_days: 30
  - step: delete
    preconditions: [no unexplained alarms, workflow disabled, bucket empty]
    action: sam delete (stack from samconfig.toml)
    order: [uat, prod]
  - step: repo-cleanup
    action: delete indexing/ and workflow in one PR; remove terraform/dev/cloudwatch/cloudwatch.tf:82-133
```

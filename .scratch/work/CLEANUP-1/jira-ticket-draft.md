# `CLEANUP-1`: Jira ticket draft (copy into Jira by hand)

> **To paste into Jira, use `jira-ticket-paste.html`** (open it in a browser and use the Copy buttons). The blocks below are old Jira wiki markup, which the Jira Cloud editor does not convert when pasted.

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout
> Agents never write to Jira. The developer creates this ticket. Supporting evidence: `evidence.md`, `po-questions.md` §1b, `devops-lead-brief.md` (AWS read 12 Nov 2026; `brompton-integrations` `origin/dev` @ `43eb1f1`).
> **After creating it**: rename this folder to the new key (`.scratch/work/BS-XXXX/`), set `ticketId` and `jiraUrl` in `manifest.json`, then run `/refine-story BS-XXXX`.
> **Attach**: `devops-lead-brief.md`, which is already cleaned of account IDs and resource names.
> **Updated 2026-11-18**: DevOps agreed the ticket can be raised. Background now carries Asitha's 12 Nov confirmation that UAT and Prod need the same removal as dev. The five open DevOps questions stay in `po-questions.md` §2 and are sent separately, not put in the ticket. DevOps approval of the plan is still not recorded in `manifest.json` (`approvedBy` empty).

## Fields

| Field | Value |
| :--- | :--- |
| **Project** | BS |
| **Issue type** | Task |
| **Summary** | Decommission the product-indexing Lambda stack in UAT and Production |
| **Priority** | Must |
| **Labels** | `IT_Security_Board` |
| **Links** | *relates to* BS-3892 (Node.js 22 upgrade for the same functions, archived). *relates to* BS-1907 (removal of the same stack from the development environment) |
| **Attachment** | `devops-lead-brief.md` |

## Description

````markdown
h2. Summary
Decommission the product-indexing serverless stack (brompton-integrations/indexing) in UAT and Production. The stack supported the former Algolia product search, which the website no longer uses. It continues to run on an end-of-life Node.js runtime and fails on almost every run.

h2. Background
* The product-indexing stack kept the Algolia product search index up to date.
* The website stopped using Algolia in Production on 10 Feb 2026 (brompton-vsf release v25.21.0), when product listing moved to BigCommerce.
* BS-1907 removed the stack from the development environment in Nov 2025. Removal from UAT and Production was deferred until after the migration and was not done.
* On 12 Nov 2026 Asitha Navaratne, who removed the stack from development, confirmed that the same removal was meant to happen in UAT and Production and was missed. The BigCommerce webhooks were disconnected, but the Lambdas in UAT and Production were never disabled, so the scheduled functions still run and throw errors. Asitha asked for them to be switched off as part of this work.
* Merging the BS-1907 change to stage and main would not switch them off on its own, because that change only removes resources in development (see Problem). UAT and Production need either a new template change or a stack deletion by DevOps.

h2. Problem
* Six Lambda functions remain deployed in UAT and Production on Node.js 18, which is end-of-life. Some of them were flagged in the IT report of 11 Nov 2026 on Lambda functions with no runs in 90 days.
* ProductUpdateFunction ran about 24.6M times in the last 90 days in Production, and 99.85% of those runs failed.
* The stack keeps writing to an Algolia index that nothing reads, which may use up the Algolia allowance.
* Promoting the BS-1907 change to UAT or Production does not remove the stack. Its template condition removes resources from development only.

h2. Functions in scope
||Function||Current state (Production)||
|ProductUpdateFunction|Active, about 99.85% failure rate|
|ProductDocumentLoader|Active, daily|
|ScheduledProductSyncFunction|Active, daily schedule, erroring|
|InventoryUpdateFunction|Inactive since 9 Feb 2026 (replaced by the inventory stack)|
|InventoryDocumentLoader|Inactive since 9 Feb 2026|
|OutOfStockFunction|Never run in Production|

The stack also contains the product-indexing API, its API key and usage plan, an SQS queue with its dead-letter queue, an S3 document bucket, and two Lambda layers. All of these are removed with the stack.

h2. Approach
# *Switch off*: set reserved concurrency to 0 on all six functions in UAT, then in Production. No deployment is required. Add throttle alarms to detect any remaining caller.
# *Observe*: monitor for 30 days.
# *Delete*: disable the deploy workflow, confirm the document bucket is empty, then delete the stack in UAT, then in Production.
# *Clean up the code*: remove indexing/, its deploy workflow, and the related CloudWatch dashboard widgets from brompton-integrations.

h2. Out of scope
* The inventory stack (Product Change API and its functions). It handles stock updates today and must not change.
* The BigCommerce webhooks that target the inventory stack.
* The Algolia account, index and credentials. Raise a separate ticket with the Algolia contract owner.
* Unused Algolia configuration in brompton-vsf. Raise a separate front-end ticket.

h2. Ownership and dependencies
* The deploy configuration, deploy workflow and Terraform dashboard are owned by DevOps, and the SAM template is shared. DevOps approval is required before any change, and DevOps performs the AWS changes.
* Engineering raises the repository pull request after DevOps approval.

h2. Risks
* *An unknown caller*: the product-indexing API still receives about 3,000 requests an hour from a BigCommerce webhook that has not been found. This does not block removal. Once the API is removed, the requests fail, and BigCommerce disables webhooks that fail repeatedly. The 30-day switch-off and its alarms give advance warning of any other caller.
* *Rollback*: during the switch-off period, removing the concurrency setting restores the functions immediately. After deletion, the stack can be redeployed from source control.

````

## Acceptance criteria

````markdown
1. DevOps approval: DevOps has approved this plan, and the approval is recorded on this ticket, before anything changes in UAT or Production.
2. Switched off in UAT: all six functions are switched off in UAT (reserved concurrency set to 0). Check: each function shows a concurrency of 0, and none of them runs in the following 24 hours.
3. Switched off in Production: the same six functions are switched off in Production, only after the UAT step has passed. Check: as for UAT.
4. Alarms during the 30 days: in Production, an alarm fires if anything tries to call InventoryUpdateFunction or OutOfStockFunction while they are switched off. These two should receive no calls, so any call means an unknown caller.
5. 30-day observation passed: for 30 days after the Production switch-off, no alarm has fired without an explanation, and nobody has reported a problem with site search, product listing pages or stock levels.
6. Removed from UAT and Production: after the 30 days, the product-indexing stack is deleted in UAT, then in Production. Check: none of the six functions, the product-indexing API, its queues, its S3 bucket or its Lambda layers remain in either account.
7. Code removed: the indexing/ folder, its deploy workflow and its CloudWatch dashboard widgets are removed from brompton-integrations and merged through dev, stage and main. Check: none of these merges deploys or recreates the stack.
8. Stock updates unaffected: after every step above, the inventory stack still processes BigCommerce and Randem Retail product changes in UAT and Production. Check: its run count and error rate are in line with the week before the step.
````

## Technical Analysis (optional, or leave for `/technical-analysis`)

````markdown
* Switch-off: run aws lambda put-function-concurrency --reserved-concurrent-executions 0 on each of the six functions (DevOps). No pipeline reverts this, because main and stage have not changed indexing/ since March 2025.
* Deletion: disable the indexing workflow, allow the document bucket's 7-day lifecycle to empty it, then run sam delete on the stack. UAT first, Production a few days later.
* Code: delete indexing/ and the workflow in one pull request, so the merge does not start a deployment. Remove the product-indexing widgets from terraform/dev/cloudwatch/cloudwatch.tf.
* Risk: low. No code in brompton-vsf or brompton-cornerstone reads the Algolia index. The only live traffic is a failing webhook.
* Rollback: remove the concurrency setting during the observation period. After deletion, redeploy from source control.
````

# `CLEANUP-1`: Jira ticket draft (copy into Jira by hand)

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout
> Agents never write to Jira. The developer creates this ticket. Supporting evidence: `evidence.md`, `po-questions.md` §1b, `devops-lead-brief.md` (AWS read 12 Nov 2026; `brompton-integrations` `origin/dev` @ `43eb1f1`).
> **After creating it**: rename this folder to the new key (`.scratch/work/BS-XXXX/`), set `ticketId` and `jiraUrl` in `manifest.json`, then run `/refine-story BS-XXXX`.
> **Attach**: `devops-lead-brief.md`, which is already cleaned of account IDs and resource names.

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
* The integrations team has confirmed the stack should already have been disabled in UAT and Production.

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
# DevOps has reviewed and approved the decommission plan before any change is made in UAT or Production.
# All six product-indexing functions have reserved concurrency set to 0 in UAT and then in Production. This is confirmed with get-function-concurrency.
# Throttle alarms (Sum > 0 over 5 minutes) are in place on InventoryUpdateFunction and OutOfStockFunction in Production for the observation period.
# After 30 days with no unexplained alarms and no reported issues with search, product listing or stock levels, the product-indexing stack is deleted in UAT and then in Production. No product-indexing functions, API or queues remain in either account.
# The product-indexing S3 document bucket is emptied and deleted in UAT and Production.
# The indexing/ directory, its deploy workflow and the related CloudWatch dashboard widgets are removed from brompton-integrations. The change is merged through dev, stage and main without recreating the stack.
# The inventory stack continues to process BigCommerce and Randem Retail product changes in UAT and Production after each step, with no change in invocations or error rates compared with the previous week.
````

## Technical Analysis (optional, or leave for `/technical-analysis`)

````markdown
* Switch-off: run aws lambda put-function-concurrency --reserved-concurrent-executions 0 on each of the six functions (DevOps). No pipeline reverts this, because main and stage have not changed indexing/ since March 2025.
* Deletion: disable the indexing workflow, allow the document bucket's 7-day lifecycle to empty it, then run sam delete on the stack. UAT first, Production a few days later.
* Code: delete indexing/ and the workflow in one pull request, so the merge does not start a deployment. Remove the product-indexing widgets from terraform/dev/cloudwatch/cloudwatch.tf.
* Risk: low. No code in brompton-vsf or brompton-cornerstone reads the Algolia index. The only live traffic is a failing webhook.
* Rollback: remove the concurrency setting during the observation period. After deletion, redeploy from source control.
````

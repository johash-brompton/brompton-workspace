---
category: domain
repos:
  - brompton-integrations
verifiedCommit:
  - brompton-integrations@43eb1f1
verifiedOn: 2026-11-18
status: current
tickets:
  - "[[BS-4081]]"
  - "[[CLEANUP-1]]"
systems:
  - "[[Algolia]]"
  - "[[BigCommerce]]"
  - "[[Randem Retail]]"
---

# Product indexing SAM stack (`brompton-integrations/indexing`)

The `product-indexing` CloudFormation stack is an AWS SAM app (SAM is AWS's shorthand for describing Lambda functions, queues and buckets in one `template.yaml`) that once pushed BigCommerce product and Randem Retail stock data into an Algolia search index. BS-4081 plans to decommission it in UAT and Prod. This page records what the template creates and what blocks a clean delete.

Verified on `origin/dev` @ `43eb1f1`, `origin/stage` @ `004e0e1` and `origin/main` @ `6564d40`. `indexing/template.yaml` and `indexing/samconfig.toml` are identical on stage and main (UAT and Prod run that version). Dev differs only by the `IsNotDevEnvironment` condition. Line numbers below are main/stage first, dev second.

## 1. Resources

| Resource | Type | Event source | main/stage line | dev line |
| :--- | :--- | :--- | :--- | :--- |
| `ProductUpdateApiEndpoint` | `AWS::Serverless::Api`, stage `Prod`, API key and usage plan | n/a | `:83-111` | `:84` |
| `ProductUpdateDLQ` / `ProductUpdateQueue` | `AWS::SQS::Queue`, fixed names, redrive after 5 receives | n/a | `:113-128` | `:115-133` |
| `ProductUpdateSQSRole` + `ProductUpdateSQSRolePolicy` | IAM role/policy for API Gateway to call `sqs:SendMessage` | n/a | `:130-155` | `:134-161` |
| `ProductUpdateResource` + `ProductUpdateMethod` | `POST /product-update`, API Gateway AWS integration straight into the queue | n/a | `:157-183` | `:163-191` |
| `ProductUpdateFunction` | Lambda | SQS `ProductUpdateQueue`, batch 1 | `:185-245` (event `:203-212`) | `:193` (event `:214`) |
| `InventoryUpdateFunction` | Lambda | API `POST /inventory-update` | `:247-303` (`:266-271`) | `:256` (`:277-279`) |
| `ScheduledProductSyncFunction` | Lambda, 512 MB, 900 s | Schedule `cron(0 0 * * ? *)` | `:305-362` (`:327-330`) | `:315` (`:339-341`) |
| `OutOfStockFunction` | Lambda | API `POST /out-of-stock` | `:364-410` (`:386-391`) | `:375` (`:399-401`) |
| `DocumentBucket` | `AWS::S3::Bucket` `brompton-product-indexing-${ENVIRONMENT}` | n/a | `:412-431` | `:424-443` |
| `ProductDocumentLoader` | Lambda | S3 `ObjectCreated:*`, prefix `product` | `:433-488` (`:447-457`) | `:446` (`:463-471`) |
| `InventoryDocumentLoader` | Lambda | S3 `ObjectCreated:*`, prefix `inventory` | `:490-545` (`:504-514`) | `:504` (`:521-529`) |
| `CommonLayer` | `AWS::Serverless::LayerVersion`, name `CommonLayer` | n/a | `:547-556` | `:562-571` |
| `NodeModulesLayer` | `AWS::Serverless::LayerVersion`, name `IndexingNodeModulesLayer` | n/a | `:558-566` | `:573-581` |

All six functions run `nodejs18.x`. None sets `ReservedConcurrentExecutions` (no match in the template on any branch). Outputs (`:568-592`) carry no `Export`, and no template in the repo uses `Fn::ImportValue`.

## 2. Decommission facts

1. **Layers are retained.** `CommonLayer` sets `RetentionPolicy: Retain` (main `:554`, dev `:569`). `NodeModulesLayer` sets none, and SAM's default for `AWS::Serverless::LayerVersion` is `Retain`. Deleting the stack therefore leaves every published layer version behind.
2. **`CommonLayer` is a shared layer name.** `backinstock` (`:288`), `inventory` (`:328`), `seo` (`:281`), `sync` (`:121`) and `verification` (`:243`) also publish `LayerName: CommonLayer` (dev line numbers). They reference their own `!Ref CommonLayer` versions, never this stack's, but all versions sit under one layer name, so a manual cleanup of retained versions must pick only the versions this stack published. `IndexingNodeModulesLayer` is unique to this stack.
3. **The bucket is deleted with the stack, but only if empty.** `DocumentBucket` has no `DeletionPolicy` (CloudFormation default for a bucket is Delete), no `VersioningConfiguration`, and a 7-day expiry rule (main `:428-431`, dev `:440-443`). CloudFormation cannot delete a non-empty bucket, so the stack delete fails on it unless the bucket is emptied first.
4. **No other stack depends on it.** Nothing outside `indexing/` names the bucket, the queues, `IndexingNodeModulesLayer` or any output. `inventory/template.yaml:77` defines its own `/inventory-update` path on its own API.
5. **The dev template keeps everything in UAT and Prod.** `IsNotDevEnvironment` is `!Not [!Equals [!Ref ENVIRONMENT, dev]]` (dev `:70-71`). `samconfig.toml` sets `ENVIRONMENT="uat"` (`:35`) and `"prod"` (`:47`), and the merge workflow deploys with `--config-env $ENVIRONMENT`, so the condition is true there and every resource stays.
6. **CI never deletes the stack.** `.github/workflows/product_indexing_on_merge.yaml` runs on push to `dev`, `stage`, `main` with path filter `indexing/**` (`:3-11`) and runs `sam deploy --stack-name product-indexing` (main `:96`, dev `:109`). GitHub reads a workflow from the pushed commit, so a PR that deletes `indexing/` and both `product_indexing_on_*.yaml` files triggers no indexing run. A PR that deletes only `indexing/` still matches `indexing/**`: on stage/main the build step `cd indexing/functions/product-update` (main `:83`) fails before `sam deploy`, and on dev the Trivy job (`:54-64`) scans a missing folder first. Either way the stack is left as it is, and the stack must be deleted outside CI.
7. **Other files that name `indexing/`.** `.github/workflows/trivy.yaml` (dev only) lists `indexing` as a dispatch option (`:51`), a PR path (`:65`) and a scan target (`:104`). `.github/workflows/product_indexing_on_push.yaml` (all branches) builds `indexing/` on feature branches. The repo's only pre-commit hook lives in `indexing/functions/product-update/.husky/pre-commit` and is installed by that package's `prepare` script (`package.json:28`); it also runs tests for `transactionalemails`, `verification`, `redirect` and `utilities/sitemap`, and root `README.md:88-92` points at it. `terraform/dev/cloudwatch/cloudwatch.tf:82`, `:99`, `:116`, `:133` chart API Gateway `ApiName` `product-indexing`; there is no `cloudwatch` folder under `terraform/uat` or `terraform/prod`.

> [!unverified] Trivy's exit status when `scan-ref` points at a folder that no longer exists was not run; the "dev Trivy job fails" reading in item 6 is inferred (2026-11-18)

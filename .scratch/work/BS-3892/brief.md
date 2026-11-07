# `BS-3892` — Upgrade the six indexing AWS Lambdas from Node.js 18 to Node.js 22 (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`10` GREEN / `0` RED Requirements). Kamil Stepien archived the ticket on 2 Nov 2026, so no code change is planned.
> **Jira**: [`BS-3892`](https://brompton.atlassian.net/browse/BS-3892) | **Parent Epic**: none
> **Verified Codebase**: `brompton-integrations` branch `dev` @ `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`, `2026-10-27`). Local `dev` is one commit behind `origin/dev` @ `a09f3b2`.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

BS-3892 is a Task with priority Must and no parent Epic. Johash Perera created it on 26 Oct 2026. David Tidy moved it from the parking lot through Business Analysis into Dev Refinement on 27 Oct 2026, and the status change is timestamped 09:34 UTC. On 28 Oct 2026 at 05:16 UTC, Asitha Navaratne commented, mentioned David Tidy, and copied Kamil Stepien. He wrote that these lambda functions are related to the removed Algolia product indexing functionality and have been disabled, that they are not in any of the AWS environments, and that they would not need to be updated to Node 22. On 2 Nov 2026 at 16:17 UTC, Kamil Stepien replied to Asitha Navaratne, "I will archive the ticket in that case." One minute later he added the label `IT_Security_Board` (16:18:04) and soft-archived the ticket (16:18:08, `softArchived` false to true). The description and the acceptance criteria are still the text from creation, and the changelog shows no edit to them. David Tidy never replied. The ticket therefore ends with the first outcome: the jobs stay unchanged, and the Node.js 22 move the criteria describe is not planned.

The task is to run six indexing jobs on Node.js 22 instead of Node.js 18. An AWS Lambda is a function AWS runs when an event arrives. The story description names `ProductUpdateFunction`, `InventoryUpdateFunction`, `ScheduledProductSyncFunction`, `OutOfStockFunction`, `ProductDocumentLoader`, and `InventoryDocumentLoader`. Those jobs keep product and stock data synchronised between BigCommerce, the commerce platform, and Randem Retail, the system that holds shop stock. Their HTTP client asks for Brotli-compressed responses and passes them to Node's built-in decoder. Brotli is a compression format, like gzip, that a server can use on an HTTP response. A normal website visitor cannot call this path. An attacker would need a compromised upstream service, a broken HTTPS connection, or the ability to redirect the configured URL.

The description also says the SEO Lambdas are already on Node.js 22, and that these indexing Lambdas are the remaining vulnerabilities in the website that still need the upgrade.

The ten acceptance criteria stay on this stack. The six functions, the shared layers, and the package's declared Node version move to Node 22. Existing unit tests and lint pass on Node 22. The AWS SAM application builds. SAM is the template format that describes these functions to AWS. The stack deploys to the development environment. CloudWatch, AWS's log service, shows the six functions starting on Node.js 22. Product updates from BigCommerce, inventory updates from Randem Retail, the scheduled product sync, and out-of-stock processing still complete.

The technical analysis on the ticket limits the edit to `indexing/template.yaml` (runtimes, shared layers, and build methods) and `indexing/functions/product-update/package.json` (the Node engine and Node-specific dependencies). It says application logic and API contracts stay as they are, and it rates the change low risk because other integration stacks already use Node.js 22.

### 1.2 How the Website Works Today (Codebase Reality)

These jobs sit beside the website and write the search index from a background stack. On local `dev` @ `edfdf56`, all six are declared in `indexing/template.yaml` and each `Runtime` is `nodejs18.x` (lines 209, 272, 332, 394, 460, and 518). They share one compiled folder, `functions/product-update/dist`. There is one package, `indexing/functions/product-update/package.json`.

A development deploy of this stack does not create the six functions. The template condition `IsNotDevEnvironment` is true only when the parameter `ENVIRONMENT` is something other than `dev` (`indexing/template.yaml:71`). Every function carries that condition. The dev deploy file sets `ENVIRONMENT` to `dev` (`indexing/samconfig.toml:23`). The UAT file sets `uat` (`indexing/samconfig.toml:35`) and the production file sets `prod` (`indexing/samconfig.toml:47`). The merge workflow maps the git branch `dev` to that development deploy (`.github/workflows/product_indexing_on_merge.yaml:16-19` and `:96`). The two shared layers are not under the condition, so a dev deploy can still publish the layers while the functions stay absent.

```mermaid
flowchart LR
    BC["BigCommerce product event"] --> API["API method posts onto the product queue"]
    API --> Q["ProductUpdateQueue"]
    Q --> P["ProductUpdateFunction"]
    RR["Randem Retail stock call"] --> I["InventoryUpdateFunction POST /inventory-update"]
    Cron["cron 0 0 * * ? *"] --> S["ScheduledProductSyncFunction"]
    OOS["POST /out-of-stock"] --> O["OutOfStockFunction"]
    S3P["S3 object prefix product"] --> PD["ProductDocumentLoader"]
    S3I["S3 object prefix inventory"] --> ID["InventoryDocumentLoader"]
    P --> Code["functions/product-update/dist on nodejs18.x"]
    I --> Code
    S --> Code
    O --> Code
    PD --> Code
    ID --> Code
    Code --> Alg["Algolia product index"]
```

Algolia is the product search index these jobs write. Most functions inherit a 180 second timeout from `Globals` (`indexing/template.yaml:9-12`). `ScheduledProductSyncFunction` sets its own memory of 512 and timeout of 900 (`:333-334`) and runs daily (`:341`). `ProductUpdateFunction` is not the HTTP handler. A separate API method puts the body on the queue, and the function reads that queue (`:171-221`). `ProductDocumentLoader` and `InventoryDocumentLoader` do not set `Architectures`. The other four set `x86_64`.

#### Key Existing Code Snippets

```yaml
# brompton-integrations/indexing/template.yaml:70-71
Conditions:
  IsNotDevEnvironment: !Not [!Equals [!Ref ENVIRONMENT, dev]]
```

```yaml
# brompton-integrations/indexing/template.yaml:207-211
      Handler: src/functions/productUpdateHandler.default
      Runtime: nodejs18.x
      Architectures:
        - x86_64
```

```yaml
# brompton-integrations/indexing/template.yaml:562-581
  CommonLayer:
    Type: AWS::Serverless::LayerVersion
    Properties:
      LayerName: CommonLayer
      ContentUri: functions/product-update/layers/common/
      CompatibleRuntimes:
        - nodejs18.x
      RetentionPolicy: Retain
    Metadata:
      BuildMethod: nodejs18.x

  NodeModulesLayer:
    Type: AWS::Serverless::LayerVersion
    Properties:
      LayerName: IndexingNodeModulesLayer
      ContentUri: functions/product-update/layers/node-modules/
      CompatibleRuntimes:
        - nodejs18.x
    Metadata:
      BuildMethod: nodejs18.x
```

```json
// brompton-integrations/indexing/functions/product-update/package.json:9-15
  "engines": {
    "node": ">=18.10.0"
  },
  "dependencies": {
    "algoliasearch": "^4.18.0",
    "axios": "^1.6.4"
  },
```

The lockfile repeats that engine at `package-lock.json:44-46` and pins axios, the HTTP client, at 1.6.4 (`package-lock.json:4284-4286`). The BigCommerce client and the Randem Retail client each call `axios.create` with a timeout and no compression options (`src/bigcommerce/BigCommerceAPI.ts:42-44`, `src/randemretail/randemRetailAPI.ts:15-17`). Axios 1.x then decodes a Brotli response with the Node runtime that the Lambda is running. `@types/node` is `^18.8.5` (`package.json:40`). `@tsconfig/node18` is listed (`package.json:34`) and `tsconfig.json` does not extend it. The TypeScript target is ES2020.

`npm test` runs Jest and `npm run lint` runs ESLint (`package.json:17` and `:22`). No test file in this repo contains the string `nodejs18`. The indexing GitHub workflows do not set a Node version. The Node 18 pin for the build container is `BuildMethod: nodejs18.x`, because the merge workflow runs `sam build --use-container` (`product_indexing_on_merge.yaml:93`).

The copy-from pattern on this same commit is the inventory stack: `Runtime: nodejs22.x` at `inventory/template.yaml:203`, layer runtimes and build methods `nodejs22.x` at `:331-334` and `:342-344`, and `"node": ">=22.0.0"` at `inventory/functions/product-change/package.json:7-9`. That package still depends on `@types/node` `^18.8.5`.

Local `dev` is one commit behind `origin/dev`. Commit `a09f3b2` (`Moved SEO function to Node 22 (#508)`, Asitha Navaratne, 26 Oct 2026) edits only `seo/template.yaml`, `seo/functions/href-langs/package.json`, and that package's lockfile. It moves four function runtimes, both layer compatible runtimes, both build methods, and the engine from Node 18 to Node 22. It does not change indexing. On this local commit, `seo/template.yaml:62`, `:119`, `:176`, and `:235` are still `nodejs18.x`.

No other stack references `IndexingNodeModulesLayer` or `functions/product-update/dist`. A search for `nodejs18` in the repo hits only the indexing template and the SEO template.

This refinement read those files and that commit. It did not run Jest, ESLint, or `sam build`, and it did not query AWS.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The six jobs already share one template and one package, and the inventory stack on this commit already runs `nodejs22.x` with the same layer and engine shape.
- **Point 2 (What we are changing surgically)**: No file changes. Kamil Stepien archived the ticket on 2 Nov 2026 after Asitha Navaratne said the jobs are disabled and not in any AWS environment. The edit the criteria describe (six runtimes, two layer runtimes, two build methods, and the engine in `package.json` and `package-lock.json`) is kept below only in case the ticket is reopened.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing is open. David Tidy did not reply, and the archive is the decision. If someone reopens BS-3892, run `/sync-ticket BS-3892` and check Asitha's claim in AWS first.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: We copy the inventory template on `edfdf56` and pull request 508: `nodejs22.x` on each function and both layers, `BuildMethod: nodejs22.x`, and `engines.node` of `>=22.0.0` in the package and the lockfile.
- **Alternative we rejected & why**: Stripping Brotli out of axios would leave the jobs on a Node line AWS no longer patches. Removing `IsNotDevEnvironment` would create the queue, the API, and the six functions in the development account. Bumping `@types/node` or refreshing axios goes past pull request 508, and inventory already runs Node 22 against `@types/node` `^18.8.5`.
- **System invariants protected**: The handlers, the queue, the API paths, and the S3 prefixes stay as they are. The indexing layer is private to this stack. Storefront, checkout, and all 11 shops keep their current code. Customer data and analytics events stay out of this change.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"The ticket says the SEO Lambdas are already on Node 22. Are they?"***
   - **Your Answer**: *"On `origin/dev`, yes. Commit `a09f3b2` on 26 Oct 2026 changes only the SEO stack. This working copy is still `edfdf56`, where `seo/template.yaml` is `nodejs18.x`. Branch from `origin/dev` so that commit stays in the history. This task still does not edit SEO."*
2. **Q: *"Acceptance criterion 7 wants CloudWatch to show the six functions after a development deploy. Will they be there?"***
   - **Your Answer**: *"The dev config sets `ENVIRONMENT` to `dev`, and `indexing/template.yaml:71` skips every function in that case. UAT sets `ENVIRONMENT` to `uat`, which is the first config that creates them. Read CloudWatch after the UAT deploy. Leave the condition in place."*
3. **Q: *"Does `nodejs22.x` in the template prove the Brotli fix is running?"***
   - **Your Answer**: *"It proves the function is on the Node 22 line. The October 2026 fix is Node 22.23.4. These templates do not set `RuntimeManagementConfig`, so AWS's automatic runtime updates supply the patch. The CloudWatch `INIT_START` line shows a runtime version id, not the Node patch number. Someone with AWS access still confirms the running build is 22.23.4 or later. That is the same check already needed for the six stacks that run Node 22 today."*
4. **Q: *"The technical analysis says to update Node-specific dependencies. Do we bump `@types/node`?"***
   - **Your Answer**: *"Pull request 508 changed the engine and left the type packages alone. Match that if the upgrade is confirmed. `@tsconfig/node18` is unused by `tsconfig.json`, and deleting it is not required by the acceptance criteria."*
5. **Q: *"Asitha says these functions are disabled and would not need Node 22. Do we still change the template?"***
   - **Your Answer**: *"No. Asitha's comment on 28 Oct 2026 says the jobs are disabled and are not in AWS, and Kamil Stepien archived the ticket on 2 Nov 2026. Leave the files unchanged. If the ticket is reopened, the runtime strings in section 3 are the edit."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `edfdf56`, with `origin/dev` @ `a09f3b2` called out where it differs.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

Asitha Navaratne's comment on 28 Oct 2026 and Kamil Stepien's archive on 2 Nov 2026 close every row below. The acceptance criteria still describe a Node.js 22 move, but the ticket is archived and no file changes. Each row is `GREEN` as "no change, superseded by the archive".

The template on `edfdf56` still declares the six functions. This sync did not query AWS.

The fallback text in each row is the edit only if the ticket is reopened and the criteria are confirmed. The decision is to leave the files unchanged.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | All six indexing functions are configured to use `nodejs22.x`. | `ProductUpdateFunction`, `InventoryUpdateFunction`, `ScheduledProductSyncFunction`, `OutOfStockFunction`, `ProductDocumentLoader`, and `InventoryDocumentLoader` are `Runtime: nodejs18.x` at `indexing/template.yaml:209,272,332,394,460,518`. | The inventory stack and SEO pull request 508 already use the replacement string `nodejs22.x`. | Six properties in one template. No other stack imports this code. | Set those six `Runtime` values to `nodejs22.x`. Leave handlers, events, memory, timeout, and `Architectures` as they are. | `GREEN` |
| **AC2** | The shared indexing layers are compatible with and built using `nodejs22.x`. | `CommonLayer` and `NodeModulesLayer` set `CompatibleRuntimes` and `BuildMethod` to `nodejs18.x` at `indexing/template.yaml:567-571` and `:578-581`. | Inventory uses `nodejs22.x` for the same two fields (`inventory/template.yaml:331-334`, `:342-344`). | Two layers in the same template. They are not exported. | Set both compatible runtimes and both build methods to `nodejs22.x`. | `GREEN` |
| **AC3** | The indexing package declares Node 22 as its supported runtime. | `package.json:9-11` and `package-lock.json:44-46` say `>=18.10.0`. There is no second indexing package. | Pull request 508 changed the SEO engine to `>=22.0.0` in `package.json` and the lockfile, and left the rest of the dependency tree. | One package and its lockfile engine field. | Set both engine fields to `>=22.0.0`. Do not refresh axios, which is locked at 1.6.4. | `GREEN` |
| **AC4** | Existing unit tests and linting pass on Node 22. | `npm test` runs Jest and `npm run lint` runs ESLint (`package.json:17`, `:22`). Jest is declared as `^29.1.2` (`package.json:48`). No spec asserts `nodejs18`. The workflows do not pin a Node version. This refinement did not run the commands. | The test script does not select a Node version. A failure on Node 22 would be a dependency incompatibility, which the ticket already names as the regression to watch. | `indexing/functions/product-update` unit tests only. Integration and end-to-end tests run from the same folder on the dev workflow. | Run `npm test` and `npm run lint` on Node 22 during implementation. Fix only a failure caused by the runtime move. | `GREEN` |
| **AC5** | The AWS SAM application builds successfully for Node 22. | Merge CI runs `sam build --use-container` (`product_indexing_on_merge.yaml:93`). The container Node line comes from `BuildMethod`, which is `nodejs18.x` today. | Stacks that already set `BuildMethod: nodejs22.x` build in this repo. This refinement did not run the build. | The indexing SAM app only. | After AC2, `sam build --use-container` is the build check. | `GREEN` |
| **AC6** | The stack deploys successfully to the development environment. | The `dev` branch workflow deploys with `--config-env dev` (`product_indexing_on_merge.yaml:96`), and that config sets `ENVIRONMENT="dev"` (`samconfig.toml:23`). The six functions are omitted by `IsNotDevEnvironment`. | A dev deploy can succeed while the functions stay absent. That is the template's current behaviour. | The `product-indexing` stack in the development account. Layers may still publish. | Treat a green dev workflow as this criterion. Do not remove the condition to force the functions into dev. | `GREEN` |
| **AC7** | CloudWatch confirms that all six deployed functions start with the Node.js 22 runtime. | The functions the template actually creates are the UAT and production deploys (`ENVIRONMENT` `uat` and `prod`). This refinement did not read CloudWatch. | The runtime string is visible on a function that exists. A dev deploy does not create them, so the dev account is the wrong place to look. | Log groups for the six functions in UAT, then production. | Read CloudWatch after the UAT deploy. Also confirm the running build is Node 22.23.4 or later, because `nodejs22.x` alone does not name the patch. | `GREEN` |
| **AC8** | Product updates continue to synchronize successfully from BigCommerce. | `ProductUpdateFunction` and `ProductDocumentLoader` share `functions/product-update/dist` and call BigCommerce through axios (`BigCommerceAPI.ts:42-44`). The handler and the queue stay as they are under this task. | No contract change. Existing unit tests cover the product handler and the product file handler. A live sync check belongs on an environment that runs the function. | BigCommerce product events into Algolia. The storefront catalogue pages read that index later, and this task does not change them. | Run the existing product unit tests. After UAT deploy, confirm one product update still lands. | `GREEN` |
| **AC9** | Inventory updates continue to synchronize successfully from Randem Retail. | `InventoryUpdateFunction` and `InventoryDocumentLoader` call Randem Retail through axios (`randemRetailAPI.ts:15-17`). Same shared build, same runtime change. | Same as AC8. Existing inventory handler and file tests cover the code path. | Randem stock into the Algolia inventory fields. | Run the existing inventory unit tests. After UAT deploy, confirm one stock update still lands. | `GREEN` |
| **AC10** | Scheduled product synchronization and out-of-stock processing complete successfully. | `ScheduledProductSyncFunction` is the daily schedule at `template.yaml:341`. `OutOfStockFunction` is POST `/out-of-stock`, runtime line 394. Both use the shared build. | Same runtime string as the other four. Their tests already exist and do not assert the Node line. | The daily sync and the out-of-stock API in UAT and production. | Run `scheduledProductSync` and `outOfStockHandler` unit tests. After UAT deploy, confirm one scheduled run and one out-of-stock call in the logs. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **The six names match the template.** The story description lists the same six logical ids that `indexing/template.yaml` declares, with `nodejs18.x` at lines 209, 272, 332, 394, 460, and 518. No seventh indexing function exists.
- **One package is the whole indexing app.** The technical analysis names `indexing/functions/product-update/package.json`. That is the only `package.json` under `indexing/`. The lockfile engine at `package-lock.json:44-46` moves with it, which is what pull request 508 did for SEO.
- **The SEO sentence matches `origin/dev`, and this working copy is one commit behind.** Commit `a09f3b2` on 26 Oct 2026 upgrades the SEO stack only. Local `edfdf56` still has `seo/template.yaml` on `nodejs18.x`. Branch from `origin/dev`. This task does not edit SEO. The description was written on 26 Oct 2026 and the changelog shows no later edit to it.
- **A development deploy omits the functions.** `IsNotDevEnvironment` (`template.yaml:71`) plus `samconfig.toml` dev `ENVIRONMENT="dev"` (`:23`) is existing behaviour. UAT (`:35`) and production (`:47`) create the functions. CloudWatch for AC7 is the UAT deploy. The condition stays.
- **Type packages stay on the Node 18 line.** Inventory runs `nodejs22.x` with `@types/node` `^18.8.5`. Pull request 508 did not bump type packages. `@tsconfig/node18` stays even though `tsconfig.json` does not extend it.
- **Axios stays at the locked 1.6.4.** Both 1.6.4 and the 1.13.2 pin on the inventory lockfile decode Brotli. The runtime move is the change the acceptance criteria ask for.
- **`Architectures` stays as written.** The two document loaders omit it. The other four set `x86_64`. This task does not add the property.
- **No shared caller and no test locks the runtime string.** Indexing outputs do not export the layers. No spec contains `nodejs18`.
- **This task does not close every Node 18 process.** The storefront images are still `FROM node:18` (`.wiki/invariants/runtime-versions.md`). The acceptance criteria name the six indexing functions. The description's line about the remaining website vulnerabilities is background, and the criteria are the contract.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None. Each acceptance criterion can be met by the runtime strings, the existing tests, and the existing dev, UAT, and production deploy configs. The dev stack omitting the functions is current behaviour, and checking CloudWatch on UAT does not change what a customer sees.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None open. The earlier question, upgrade versus leave the jobs unchanged, is settled (see Bucket A).

### Settled by sync on 2026-11-07
- **Decision: leave the six indexing jobs unchanged.** Asitha Navaratne (28 Oct 2026, 05:16 UTC) said the jobs belong to removed Algolia product indexing, are disabled, and are not in any AWS environment. Kamil Stepien (2 Nov 2026, 16:17 UTC) replied "I will archive the ticket in that case", then labelled it `IT_Security_Board` and soft-archived it at 16:18 UTC. David Tidy did not reply. The Jira check also flagged the acceptance criteria and story notes as edited at 16:18:04 UTC, but the changelog lists only the label change and the archive, and the live criteria text matches the ten criteria above. That flag is treated as noise from the label edit. This sync did not query AWS, so Asitha's claim is unverified here.

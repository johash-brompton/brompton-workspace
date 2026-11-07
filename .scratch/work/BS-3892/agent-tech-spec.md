# `BS-3892` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Model Fit**: Tier Standard. Single repository, no checkout state machine.
> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`

---

## 1. Executive Summary
- **Ticket**: `BS-3892` — Upgrade the six indexing AWS Lambdas from Node.js 18 to Node.js 22
- **Target Repository**: `brompton-integrations`
- **Verified Against**: `brompton-integrations dev @ edfdf56 (local; origin/dev @ a09f3b2)`
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `S`
- **Specification Basis**: Confirmed decision, no change (`10` GREEN / `0` RED). Kamil Stepien archived the ticket on 2 Nov 2026 after Asitha Navaratne said the jobs are disabled and not in AWS. The acceptance criteria still describe the Node.js 22 move, but it is not planned.
- **One-sentence outcome**: The six indexing jobs stay unchanged, because the ticket is archived. The rest of this spec is the upgrade path only if the ticket is reopened.

Local `dev` is `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`. `origin/dev` is `a09f3b2b68a6c98f162c801a6f872fac68bedfb9` (`Moved SEO function to Node 22 (#508)`, Asitha Navaratne, 26 Oct 2026). That commit edits only the SEO stack. Create the working branch from `origin/dev`.

```mermaid
flowchart LR
    BC["BigCommerce product event"] --> Q["Product queue"]
    RR["Randem Retail stock call"] --> Jobs["Six indexing jobs"]
    Q --> Jobs
    Cron["Nightly schedule"] --> Jobs
    OOS["Out-of-stock POST"] --> Jobs
    S3["Product and stock files"] --> Jobs
    Jobs --> Build["Shared build on Node.js 22"]
    Build --> Index["Product search index"]
```

Algolia is the product search index these jobs write. Shoppers do not call the jobs.

---

## 2. System Invariants & Cross-System Contracts

1. **One shared indexing build**: The six functions use `CodeUri: functions/product-update/dist`. A runtime change on that build is the change for every job.
   - Evidence: `brompton-integrations` @ `edfdf56` — `indexing/template.yaml:197,260,319,379,451,509`
2. **Development deploys omit the six functions**: `IsNotDevEnvironment` is true only when `ENVIRONMENT` is not `dev`. Every function carries that condition. The layers do not.
   - Evidence: `brompton-integrations` @ `edfdf56` — `indexing/template.yaml:70-71` and function conditions at `:195,258,317,377,448,506`. Layers at `:562-581` have no condition. `indexing/samconfig.toml:23` sets `ENVIRONMENT="dev"`, `:35` sets `uat`, and `:47` sets `prod`.
3. **Partner calls stay on the current HTTP client**: BigCommerce and Randem Retail clients pass a timeout only. Axios 1.6.4 still decodes Brotli with the Node runtime that is actually running. This task does not change those calls.
   - Evidence: `brompton-integrations` @ `edfdf56` — `indexing/functions/product-update/src/bigcommerce/BigCommerceAPI.ts:38-44`, `indexing/functions/product-update/src/bigcommerce/BigCommerceGraphQL.ts:13-19`, `indexing/functions/product-update/src/randemretail/randemRetailAPI.ts:11-17`. Axios is locked at `1.6.4` in `indexing/functions/product-update/package-lock.json:4284-4286`.
4. **`nodejs22.x` selects the line, not the patch**: No template in this repo sets `RuntimeManagementConfig`. AWS automatic runtime updates supply the patch. The October 2026 Brotli fix is Node `22.23.4` (CVE-2026-111497, `.wiki/invariants/runtime-versions.md`). CloudWatch `INIT_START` shows a runtime version id, not that patch number.
   - Evidence: `brompton-integrations` @ `edfdf56` — inventory already uses `Runtime: nodejs22.x` at `inventory/template.yaml:203` with the same unpinned mode.
5. **The indexing layer is private**: `IndexingNodeModulesLayer` and `functions/product-update/dist` appear only in `indexing/template.yaml`. Outputs at `:583-615` have no `Export`. Storefront and checkout do not import this package.
6. **Customer request bodies are not Brotli-decoded here**: The handlers parse JSON. The decoder path is the partner response.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Asitha Navaratne commented on 28 Oct 2026 at 05:16 UTC that these jobs are disabled and would not need Node 22. The description and the ten acceptance criteria are still the creation text. David Tidy did not reply, and Kamil Stepien archived the ticket on 2 Nov 2026 (16:17 to 16:18 UTC), which settles it. `origin/dev` commit `a09f3b2` already moved SEO to Node 22 and did not touch indexing. |
| 2. Wiki → Graph → Code | `.wiki/invariants/runtime-versions.md` and `.wiki/architecture/brompton-integrations.md` cite the six runtimes and the dev-omit condition. Re-read on `edfdf56` matches those lines. The integrations graph was built from this commit. Nothing outside `indexing/` references the layer or the compiled folder. |
| 3. Existing Composable / Service | Copy the inventory shape on this commit: `Runtime: nodejs22.x`, layer `CompatibleRuntimes` and `BuildMethod` of `nodejs22.x`, and `engines.node` of `>=22.0.0`. Inventory keeps `@types/node` at `^18.8.5` (`inventory/functions/product-change/package.json:7-9` and `:26`). Pull request 508 changed engines only. |
| 4. Platform Native | `nodejs22.x` is the SAM runtime identifier. Leave `RuntimeManagementConfig` unset so AWS automatic updates stay in effect, which is how inventory already runs. |
| 5. Installed Package | Axios stays at `^1.6.4`, locked at `1.6.4`. `@types/node` stays `^18.8.5`. `@tsconfig/node18` stays. `tsconfig.json` does not extend it, and its target stays `ES2020`. |
| 6. Minimal Extension | No new parameter. The new file is a test that reads the template and the two engine fields, because no existing test reads them. |
| 7. New Logic (only if needed) | No new handler. Production edits are string replacements. |

**Chosen approach**: Leave the indexing files unchanged, because the ticket is archived. If the ticket is reopened and the acceptance criteria are confirmed, replace the ten `nodejs18.x` values in `indexing/template.yaml` with `nodejs22.x`, and replace the root engine `>=18.10.0` with `>=22.0.0` in `package.json` and in `packages[""].engines` in `package-lock.json`. Handlers, events, `IsNotDevEnvironment`, `Architectures`, axios, and the type packages stay as they are. Branch from `origin/dev` and do not edit the SEO stack.

---

## 4. Exact Files to Modify & Create

The file list below is the upgrade path only if the ticket is reopened and the acceptance criteria are confirmed. The decision today is to edit none of these files.

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `brompton-integrations/indexing/template.yaml` | Set `Runtime` to `nodejs22.x` at lines `209`, `272`, `332`, `394`, `460`, and `518`. Set `CompatibleRuntimes` to `nodejs22.x` at `568` and `579`. Set `BuildMethod` to `nodejs22.x` at `571` and `581`. | `IsNotDevEnvironment` at `70-71` and every `Condition: IsNotDevEnvironment`. Handlers, `CodeUri`, events, memory, timeout, policies, parameters, and `Architectures`. The two document loaders keep omitting `Architectures`. The other four keep `x86_64`. |
| `brompton-integrations/indexing/functions/product-update/package.json` | Set `engines.node` at lines `9-11` from `>=18.10.0` to `>=22.0.0`. | `axios` `^1.6.4`, `algoliasearch` `^4.18.0`, `@types/node` `^18.8.5`, `@tsconfig/node18`, and every script. |
| `brompton-integrations/indexing/functions/product-update/package-lock.json` | Set the root package engine at lines `44-46` from `>=18.10.0` to `>=22.0.0`. Edit that field by hand. | The resolved axios `1.6.4` at `4284-4286` and every other dependency engine. Do not run a lockfile refresh. |

Current function runtime, verified on `edfdf56`:

```yaml
      Handler: src/functions/productUpdateHandler.default
      Runtime: nodejs18.x
      Architectures:
        - x86_64
```

Current layers, verified on `edfdf56`:

```yaml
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

Current engine, verified on `edfdf56`:

```json
  "engines": {
    "node": ">=18.10.0"
  },
```

The same `engines` object sits at `package-lock.json:44-46` under `packages[""]`.

### Create (if any)
| File | Purpose |
| :--- | :--- |
| `brompton-integrations/indexing/functions/product-update/test/unit/runtimeVersion.test.ts` | Reads the template and both engine fields. Fails while any required token is still Node 18. Jest roots include `./test` (`jest.config.js:3`) and there is no `testMatch` override, so this `.test.ts` is discovered. |

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `IsNotDevEnvironment` — `indexing/template.yaml:70-71`. Stays. A dev deploy still does not create the six functions.
- `Runtime: nodejs22.x` — the six function lines and both layer runtime lines named above. This string does not pin patch `22.23.4`.
- `engines.node` `>=22.0.0` — `package.json:9-11` and `package-lock.json:44-46` after the edit.
- Handler names that must stay: `src/functions/productUpdateHandler.default`, `src/functions/inventoryUpdateHandler.default`, `src/functions/scheduledProductSync.default`, `src/functions/outOfStockHandler.default`, `src/functions/processProductFile.default`, `src/functions/processInventoryFile.default`.
- Events that must stay: SQS batch size 1 on the product queue, `POST /inventory-update`, `cron(0 0 * * ? *)`, `POST /out-of-stock`, S3 prefix `product`, S3 prefix `inventory`.
- No `ssrRef` key. No `NUXT_ENV_*` mapping. `ENVIRONMENT` stays in `indexing/samconfig.toml`.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Product questions | Resolved | `openPoQuestionsCount` is 0. Kamil Stepien archived BS-3892 on 2 Nov 2026 after Asitha Navaratne's comment of 28 Oct 2026 said the jobs are disabled and would not need the update. David Tidy did not reply. |
| Local `dev` is one commit behind `origin/dev` | Resolved | Branch from `origin/dev` @ `a09f3b2`. Do not edit `brompton-integrations/seo/template.yaml` or `brompton-integrations/seo/functions/href-langs/package.json`. |
| Acceptance criterion 7 asks for CloudWatch on deployed functions, and a dev deploy does not create them | Resolved | Treat a green dev workflow as criterion 6. Read CloudWatch after the UAT deploy for criterion 7. Leave `IsNotDevEnvironment` in place. |
| `nodejs22.x` does not name patch `22.23.4` | Resolved | Same unpinned mode as inventory. An engineer with AWS access confirms the running build on UAT. That check is not a Product question and it is not a second code change. |
| Node 22 on the machine that runs Jest | Open until the implementer checks `node -v` | If the printed version is not `v22`, stop and say so. A green Jest run on Node 18 does not meet criterion 4. |
| SAM CLI | Open until `sam build` is attempted | If the CLI is missing, say so. Do not claim the container build passed. The merge workflow runs `sam build --use-container` when the branch lands. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: None. `IndexingNodeModulesLayer` and `functions/product-update/dist` occur only in `indexing/template.yaml`. `brompton-vsf` and `brompton-cornerstone` do not import this package. Inventory's layer is a different `ContentUri` (`inventory/template.yaml:336-344`).
- **Locking tests**: These files must stay green, and none of them reads the runtime string, so none of them kills a reverted `nodejs18.x` line. The new `runtimeVersion.test.ts` is the mutant killer.
  - `brompton-integrations/indexing/functions/product-update/test/unit/functions/productUpdateHandler.test.ts`
  - `brompton-integrations/indexing/functions/product-update/test/unit/functions/inventoryUpdateHandler.test.ts`
  - `brompton-integrations/indexing/functions/product-update/test/unit/functions/scheduledProductSync.test.ts`
  - `brompton-integrations/indexing/functions/product-update/test/unit/functions/outOfStockHandler.test.ts`
  - `brompton-integrations/indexing/functions/product-update/test/unit/functions/processProductFile.test.ts`
  - `brompton-integrations/indexing/functions/product-update/test/unit/functions/processInventoryFile.test.ts`
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States. These jobs do not read that enum. Which catalogue is written follows the active BigCommerce channels on that environment, including each channel's search index name. No shop gains a different sync from this task. The dev, UAT, and production parameter sets in `brompton-integrations/indexing/samconfig.toml` stay as they are, including `BCCHANNELID`.
- **Env mapping trap**: There is no Nuxt `env` block on this task. `ENVIRONMENT` is already passed by `brompton-integrations/indexing/samconfig.toml` and by `brompton-integrations/.github/workflows/product_indexing_on_merge.yaml`. That workflow does not pin a Node version. `sam build --use-container` takes its Node line from `BuildMethod`, which becomes `nodejs22.x`. `npm test` on the runner still uses the image Node, so criterion 4 is a local or explicitly selected Node 22 run, not an assumption about `ubuntu-latest`.
- **Copy-from, do not edit**: `brompton-integrations/inventory/template.yaml` and `brompton-integrations/inventory/functions/product-change/package.json`.
- **Call sites that stay**: `brompton-integrations/indexing/functions/product-update/src/bigcommerce/BigCommerceAPI.ts` and `brompton-integrations/indexing/functions/product-update/src/randemretail/randemRetailAPI.ts`.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Node.js 22 for `npm test` and `npm run lint` | The implementer selects Node 22 and records `node -v` | Stop. Do not record criterion 4 as passed on any other major version. |
| SAM CLI `sam build --use-container` from `indexing/` | The implementer runs it after `BuildMethod` is `nodejs22.x`. CI runs the same command on merge. | If the CLI is missing, say so. Criterion 5 stays unproven until that command passes. |
| `ENVIRONMENT` `dev`, `uat`, `prod` | Nobody edits `samconfig.toml` for this task | Dev still omits the functions. UAT is the first config that creates them. |
| AWS automatic runtime updates | Nobody adds `RuntimeManagementConfig` | The template proves the Node 22 line. Patch `22.23.4` or later is an AWS console check after UAT deploy. |
| BigCommerce and Randem Retail credentials | Already parameters on the stack | This task does not rotate or rename them. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. Existing bodies stay product scope and id, plus stock `productId`, `sku`, `quantity`, and `locationId`. No new field is logged.
- **Analytics**: No new analytics event.
- **Cookies / consent**: Not applicable. These jobs have no browser.
- **Secrets**: No new secret and no secret in the client. Existing parameter names stay. Do not print token values in the test or the handover.
- **Why the runtime moves**: Partner responses are decoded by axios 1.6.4 with Node's Brotli decoder. Node 18 is end of life. Moving the line lets AWS automatic updates apply `22.23.4` or later. Narrowing the HTTP client's accepted encodings is not this task.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: From `brompton-integrations/indexing/functions/product-update`, run `npm test`. The six handler tests above must pass before the new file exists. Record the Node version. If it is not `v22`, the baseline only proves the suite runs on the installed Node. Criterion 4 still requires a later run on Node 22.
2. **Red**: Add `runtimeVersion.test.ts` exactly as specified below. Run ReadLints on that file, then `npm test`. The new assertions must fail because the template and both engine fields still say Node 18. Do not edit `template.yaml`, `package.json`, or `package-lock.json` in this step.
3. **Green**: Change only the ten runtime tokens and the two engine strings. `npm test` and `npm run lint` then pass. Claim criterion 4 only when `node -v` prints `v22`.
4. **Regression**: Re-run `npm test`. The handler tests stay green. From `brompton-integrations/indexing`, run `sam build --use-container`. If SAM is missing, stop and say so.
5. **Mutation**: For each line in the table below, revert that one token, confirm the named test fails, restore the token, and confirm it passes. A handler test does not count as the kill. Do not install a mutation package.
6. **Browser**: Skip. These jobs have no storefront page. Record local browser smoke as `SKIPPED` with that reason.
7. **Deploy**: Do not deploy to production from the laptop. Criterion 6 is the dev workflow after merge. Criteria 7 to 10 are the UAT logs.

Working directory for Jest and ESLint is `brompton-integrations/indexing/functions/product-update`. `npm test` is `AWS_MOCKING=true jest --config=jest.config.js`. `npm run lint` is `eslint . --ext .ts`.

The new test uses `process.cwd()` because CI and the local command both start in that package directory. If Jest is launched from another directory, the paths are wrong. Fix the command, not the template.

### Unit test cases to add or update

Each row is one behavior. The oracle is the acceptance criterion. The test must fail if the named token is reverted to its `edfdf56` value.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `brompton-integrations/indexing/functions/product-update/test/unit/runtimeVersion.test.ts` | Read `indexing/template.yaml`. For each of `ProductUpdateFunction`, `InventoryUpdateFunction`, `ScheduledProductSyncFunction`, `OutOfStockFunction`, `ProductDocumentLoader`, and `InventoryDocumentLoader`, the resource block contains `Runtime: nodejs22.x`. | Acceptance criterion 1. All six functions are configured to use `nodejs22.x`. | Reverting any one of lines `209`, `272`, `332`, `394`, `460`, or `518` to `nodejs18.x` |
| `brompton-integrations/indexing/functions/product-update/test/unit/runtimeVersion.test.ts` | For `CommonLayer` and `NodeModulesLayer`, the resource block contains `- nodejs22.x` and `BuildMethod: nodejs22.x`. | Acceptance criterion 2. The shared layers are compatible with and built using `nodejs22.x`. | Reverting line `568`, `571`, `579`, or `581` to `nodejs18.x` |
| `brompton-integrations/indexing/functions/product-update/test/unit/runtimeVersion.test.ts` | The full template text does not contain `nodejs18.x`. | Acceptance criteria 1 and 2 together. The indexing template no longer names Node 18. | Any of the ten tokens left as `nodejs18.x` |
| `brompton-integrations/indexing/functions/product-update/test/unit/runtimeVersion.test.ts` | `package.json` parsed from the package directory has `engines.node` equal to `>=22.0.0`. | Acceptance criterion 3. The indexing package declares Node 22. | `package.json` line `10` reverted to `>=18.10.0` |
| `brompton-integrations/indexing/functions/product-update/test/unit/runtimeVersion.test.ts` | `package-lock.json` `packages[""].engines.node` equals `>=22.0.0`. | Acceptance criterion 3, including the lockfile field pull request 508 updated for SEO. | `package-lock.json` line `45` reverted to `>=18.10.0` |

```ts
'use strict';

import {readFileSync} from 'fs';
import {join} from 'path';
import {describe, expect, it} from '@jest/globals';

const packageRoot = process.cwd();
const indexingRoot = join(packageRoot, '../..');

function resourceBlock(template: string, logicalId: string): string {
  const lines = template.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `  ${logicalId}:`);
  if (start < 0) {
    throw new Error(`Missing resource ${logicalId}`);
  }
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^  [A-Za-z]/.test(lines[index]) || /^[A-Za-z]/.test(lines[index])) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

describe('indexing Node.js 22 runtime', () => {
  const template = readFileSync(join(indexingRoot, 'template.yaml'), 'utf8');

  it('sets Runtime nodejs22.x on all six indexing functions', () => {
    const functionIds = [
      'ProductUpdateFunction',
      'InventoryUpdateFunction',
      'ScheduledProductSyncFunction',
      'OutOfStockFunction',
      'ProductDocumentLoader',
      'InventoryDocumentLoader',
    ];
    for (const logicalId of functionIds) {
      expect(resourceBlock(template, logicalId)).toContain('Runtime: nodejs22.x');
    }
  });

  it('sets CompatibleRuntimes and BuildMethod to nodejs22.x on both layers', () => {
    for (const logicalId of ['CommonLayer', 'NodeModulesLayer']) {
      const block = resourceBlock(template, logicalId);
      expect(block).toContain('- nodejs22.x');
      expect(block).toContain('BuildMethod: nodejs22.x');
    }
  });

  it('contains no nodejs18.x in the indexing template', () => {
    expect(template).not.toContain('nodejs18.x');
  });

  it('declares engines.node >=22.0.0 in package.json', () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
    expect(pkg.engines.node).toBe('>=22.0.0');
  });

  it('declares engines.node >=22.0.0 on the lockfile root package', () => {
    const lock = JSON.parse(readFileSync(join(packageRoot, 'package-lock.json'), 'utf8'));
    expect(lock.packages[''].engines.node).toBe('>=22.0.0');
  });
});
```

### QA smoke (human)
- [ ] Happy path: After the UAT deploy, open each of the six log groups and confirm the startup line is the Node.js 22 runtime. Then confirm one BigCommerce product update, one Randem Retail stock update, one nightly sync, and one out-of-stock call still complete.
- [ ] Negative / edge: In the development account, confirm the six functions are still absent after a successful dev deploy. Confirm the startup line does not print patch `22.23.4`, and confirm that patch or later in the AWS runtime view.
- [ ] Untouched regression: Run the existing handler unit tests. Confirm `POST /inventory-update`, `POST /out-of-stock`, the product queue, the nightly cron, and the `product` and `inventory` file prefixes are unchanged in the template diff.
- [ ] Local browser smoke: `SKIPPED`. These jobs have no page on the shop.

### Postman (if API/payload changes)
- No request or payload changes. Do not add `postman-collection.json`.

---

## How to Defend This in Refinement
- **Why this approach**: Asitha Navaratne's comment on 28 Oct 2026 says these jobs are disabled and would not need the move, and Kamil Stepien archived the ticket on 2 Nov 2026. The files stay unchanged. If the ticket is reopened and the criteria confirmed, copy the inventory shape, which already uses the Node.js 22 layer and engine shape, including the hand-edited lockfile engine from the SEO change on `origin/dev`.
- **Alternatives rejected**: Making the Node.js 22 edit anyway ignores the archive and the comment. Removing Brotli from the HTTP client would leave those jobs on Node.js 18, which AWS no longer patches. Dropping the development skip would create the queue, the API, and the six functions in the development account. Refreshing the HTTP client or the type packages goes past the SEO change, and inventory already runs Node.js 22 with the current type package.
- **Invariants protected**: No indexing file changes. If the ticket is reopened and the upgrade confirmed, handlers, the queue, the API paths, and the file prefixes stay as they are. The indexing layer stays private to this stack. Storefront and checkout code stay untouched, and this change adds no customer field to a log or an analytics event.

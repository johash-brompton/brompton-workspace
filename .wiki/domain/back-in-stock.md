---
category: domain
repos:
  - brompton-integrations
verifiedCommit:
  - brompton-integrations@43eb1f18
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[SEC-1]]"
systems:
  - "[[BigCommerce]]"
  - "[[Bloomreach Engage]]"
  - "[[Randem Retail]]"
---
# Back in Stock (brompton-integrations `backinstock`)

- **Verified Codebase**: `brompton-integrations` `origin/dev` @ `a09f3b2b` (`2026-11-09`, HEAD == origin/dev). Filed back JIT during SEC-1 (form-data advisory).
- **What it is**: a SAM stack of three Node Lambdas that lets a shopper register for an email when an out-of-stock variant returns, checks stock every two hours, and sends a Bloomreach Engage transactional email.

## Flow

| Lambda | Trigger | What it does | Citation |
| --- | --- | --- | --- |
| `BackInStockRegistrationHandler` | API Gateway `POST /back-in-stock` | Parses `{emailAddress, productId, variantId, channelId}` from the JSON body and writes a DynamoDB item keyed by a hash of `email#variant#channel`. 200 on insert, 409 on duplicate, 500 otherwise. | `backinstock/template.yaml:138-148`; `src/functions/backInStockRegistrationHandler.ts:9-35`; `src/service/backInStockRegistrationService.ts:15-47` |
| `ScheduledBackInStockProcessor` | EventBridge `cron(0 */2 * * ? *)` | Reads pending DynamoDB items, fetches the BigCommerce variant and the Randem Retail SKU stock, and puts an SQS message when stock returns. | `backinstock/template.yaml:172-200`; `src/service/backInStockProcessorService.ts:36-236` |
| `BackInStockNotificationSender` | SQS `BackInStockSQSQueue` | Gets a BigCommerce storefront token, product (GraphQL), currency and sites, then calls Bloomreach Engage `/email/v2/projects/{token}/sync`, and deletes the item. | `backinstock/template.yaml:229-255`; `src/service/backInStockNotificationService.ts:40-226` |

Paths under `src/` are relative to `backinstock/functions/back-in-stock/`.

## Outbound HTTP (all axios, all JSON)

- BigCommerce REST `GET`s, `POST /v3/storefront/api-token` (plain object body, axios default JSON) and `POST .../graphql` with `content-type: application/json` (`src/bigcommerce/BigCommerceAPI.ts:73-245`).
- Randem Retail `GET /location/{id}/stocks?skus=` (`src/randemretail/randemRetailAPI.ts:28-49`).
- Bloomreach Engage `POST .../sync` with `Content-Type: application/json` (`src/bloomreach/BloomreachEngagementAPI.ts:29-49`).
- No `FormData`, `form-data` import, `multipart`, `postForm`, or `Math.random` in `src/` or `test/` (grep @ `a09f3b2b`). So the `form-data` package axios loads is never used to build a request body here.

## Runtime and dependencies

- `Runtime: nodejs22.x` on all three functions and both layers (`backinstock/template.yaml:139,191,247,290-304`); `engines.node >=22.0.0` (`package.json`).
- Prod deps only `axios ^1.6.4` and `p-limit ^2.3.0`; AWS SDK v3 is a devDependency (the Lambda runtime supplies it). Lockfile is npm `lockfileVersion: 2`; axios resolves `1.6.4` and `form-data` `4.0.0` (`package-lock.json:4351-4360,5912-5924,13948-13957,14987-14996`). axios is the only package requiring `form-data` in this lockfile.
- Prod node_modules ship as `BackInStockNodeModulesLayer`, built by `npm i --production --ignore-scripts` (`package.json` `buildModulesLayer`; `template.yaml:297-305`).
- CI: `.github/workflows/back_in_stock_on_push.yaml` (`npm install`, `npm test`, integ tests on dev) and `back_in_stock_on_merge.yaml` (`npm run build`, `npm test`, `sam build --use-container`, `sam deploy` to `eu-west-2`). Since BS-3994 the merge workflow first runs the shared Trivy scan in report-only mode (`halt: 'false'`), so a finding posts a Teams card but never stops the deploy, and a "Brompton Pipelines" card follows a successful run (`back_in_stock_on_merge.yaml:52-67` and `:114-116` on `origin/dev` @ `43eb1f18`). Neither workflow runs `actions/setup-node`, so unit tests use the runner's default Node; the deployed code runs on `nodejs22.x`.

## Tests

- Unit (`npm test` = `AWS_MOCKING=true jest --config=jest.config.js`): 17 specs under `test/unit/`. The three API clients are tested with `jest.mock('axios')` and `mockDeep`, so the real axios adapter (and form-data) never runs (`test/unit/bigcommerce/BigCommerceAPI.test.ts:1-35`).
- Integration (`npm run integ-test`): three specs under `test-integration/functions/` using `nock` (`test-integration/mocks/nockUtils.ts`), which exercise the real axios HTTP adapter.

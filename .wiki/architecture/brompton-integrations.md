---
category: architecture
repos:
  - brompton-integrations
verifiedCommit:
  - brompton-integrations@43eb1f18
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-3892]]"
  - "[[BS-3994]]"
systems:
  - "[[Algolia]]"
  - "[[BigCommerce]]"
  - "[[Bloomreach Engage]]"
  - "[[Northbeam]]"
  - "[[Onfido]]"
  - "[[Randem Retail]]"
  - "[[Salesforce Knowledge]]"
---
# Architecture Map — `brompton-integrations` (AWS Lambda, SAM, and Terraform)

- **Repository**: `brompton-integrations`
- **Branch**: `dev`
- **Last Verified Commit**: `edfdf56` (full `edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`)
- **Last Updated**: `2026-10-27`
- **Status**: Live repo-map (replaces the onboarding baseline)
- **Related Pages**: [brompton-vsf.md](brompton-vsf.md), [brompton-cornerstone.md](brompton-cornerstone.md), [cross-system-contracts.md](../invariants/cross-system-contracts.md)

---

## 1. Plain-English Overview

`brompton-integrations` is a set of small background services that run on AWS. Each service is an **AWS Lambda** (a function AWS runs when an event arrives) described by an AWS SAM `template.yaml`, except the redirect helper. Shared AWS accounts, keys, and buckets are described with **Terraform**. There is no root `package.json`. Each function folder has its own `package.json`, and lint hooks are documented from `indexing/functions/product-update` (`README.md:87-92`).

These functions sit beside the website. They do not render Store Finder and they do not read Salesforce knowledge articles. The website's own server middleware in `brompton-vsf` does that.

Region notes in the README use `eu-west-2` (`README.md:13`, `README.md:26`).

---

## 2. Domain folders

Each row is a top-level directory that exists on this commit. Descriptions are taken from that folder's `template.yaml` or source, not from the onboarding summary.

| Folder | What the template or source says | Handler area |
| :--- | :--- | :--- |
| `indexing` | SAM app "indexing". Parameters default to Algolia paths `/algolia/api_key` and `/algolia/application_id`, and index `brompton_product_dev_en_us` (`indexing/template.yaml:3-6`, `indexing/template.yaml:23-29`). | `functions/product-update`, handler `src/functions/productUpdateHandler.default` (`indexing/template.yaml:208`) |
| `transactionalemails` | "SAM Template for handling transactional emails" (`transactionalemails/template.yaml:3-6`). | `functions/transactional-emails` |
| `backinstock` | "Sample SAM Template for back in stock functionality" (`backinstock/template.yaml:3-6`). | `functions/back-in-stock` |
| `sync` | "Sample SAM Template for orders synchronization with Northbeam" (`sync/template.yaml:3-6`). | `functions/order-sync` |
| `seo` | "Sample SAM Template for SEO functionality" (`seo/template.yaml:3-6`). Function code lives under `functions/href-langs` (`seo/template.yaml:51`). | `functions/href-langs` |
| `redirect` | No `template.yaml`. `src/functions/redirectHandler.ts` is a CloudFront Function that 302s when `cloudfront-viewer-country` is `US` (`redirect/src/functions/redirectHandler.ts:1-14`). | `src/functions/redirectHandler.ts` |
| `verification` | "Sample SAM Template for onfido verification functionality" (`verification/template.yaml:3-6`). | `src/functions/verificationHandler.default` and `scheduledVerificationStatusHandler.default` (`verification/template.yaml:151`, `verification/template.yaml:195`) |
| `testride` | "SAM Template for test ride enquiry counter functionality" (`testride/template.yaml:3-6`). | `functions/test-ride` |
| `inventory` | "Sample SAM Template for inventory level handling with BigCommerce" (`inventory/template.yaml:3-6`). | `functions/product-change` |
| `utilities` | Contains `utilities/sitemap` with its own `package.json`. | sitemap package |
| `modules` | Terraform modules: `algolia`, `core-s3`, `dns`, `iam-assume-role`, `sam-s3`. | — |
| `scripts` | Includes the Cloudflare redirect-list download script described in `README.md:94-122`. | — |
| `terraform` | Environment stacks. See below. | — |

`testride` is the enquiry-number counter. `brompton-vsf` `TestRideService.getNextEnquiryId` posts to `test-ride/enquiry` and pads the returned value to six digits (`brompton-vsf` `integrations/src/testRide/testRideService.ts:41-54` on `0a068e28`). The counter service itself does not send the dealer email. That email is the Bloomreach Engage call in the same VSF service.

`verification` is Onfido identity checks for subscriptions. It is not the enquiry counter. The onboarding page had those two jobs reversed.

`sync` is Northbeam order sync. It is not a Randem store-list or Salesforce client. BigCommerce inventory level changes are the separate `inventory` app.

---

## 3. Terraform layout

`terraform/` has three environments: `dev`, `uat`, and `prod`.

- `dev/platform`: `main.tf`, `variables.tf`, `backend.tf`, `algolia.tf`, `dns.tf`. `main.tf` creates the dev KMS key `alias/brompton-dev-key` and the SAM deploy bucket `br-dev-sam-deploy` with a 7-day expiration (`terraform/dev/platform/main.tf:1-35`).
- `dev/core`: `main` is split across `variables.tf`, `backend.tf`, `terraform-backend.tf`, and `terraform-iam.tf`.
- `dev/cloudwatch/cloudwatch.tf` and `dev/cloudfront/cloudfront.tf` exist only under `dev` in this tree.
- `uat/platform`, `uat/core`, `prod/platform`, and `prod/core` mirror the platform and core stacks (platform includes `algolia.tf`). They do not have the extra `dev/cloudwatch` and `dev/cloudfront` directories.

---

## 4. Traps verified on this commit

1. **There is no single install at the repo root.** Dependencies and pre-commit live inside function folders. `README.md:87-92` points at `indexing/functions/product-update`.

2. **The enquiry counter is `testride`, and Onfido is `verification`.** See the template descriptions cited above. Treating `verification` as the test-ride number generator sends the work to the wrong stack.

3. **`sync` talks to Northbeam, not Randem.** `sync/template.yaml:3-6`. Dealer search stays in `brompton-vsf` `useRandem`.

4. **`redirect` is a CloudFront Function sketch with placeholders.** Country is hard-coded to `US` and the location header is the string `` `<redirectUrl>` `` (`redirect/src/functions/redirectHandler.ts:4-12`). It is not a deployed SAM stack next to the others.

5. **Dev-only Terraform folders.** `cloudwatch` and `cloudfront` stacks are under `terraform/dev` only. UAT and prod layouts are `platform` plus `core`.

6. **Indexing functions are omitted when `ENVIRONMENT` is `dev`.** `IsNotDevEnvironment` at `indexing/template.yaml:71` is `!Not [!Equals [!Ref ENVIRONMENT, dev]]`. All six functions carry that condition (`:195`, `:258`, `:317`, `:377`, `:448`, `:506`). `indexing/samconfig.toml` sets `ENVIRONMENT="dev"` for `[dev]` (`:23`), `uat` for `[uat]` (`:35`), and `prod` for `[prod]` (`:47`). A deploy of the dev stack therefore does not create the six functions. `CommonLayer` and `NodeModulesLayer` (`:562`, `:573`) have no condition, so a dev deploy can still publish the layers. The merge workflow maps the git `dev` branch to that dev deploy (`.github/workflows/product_indexing_on_merge.yaml:16-19`, `:35`, and the `sam deploy` step at `:109` @ `43eb1f18`; it was `:96` @ `a09f3b2b` before BS-3994 put a report-only Trivy job ahead of the build). Confirmed during BS-3892 refinement on `2026-10-27`; workflow lines re-read `2026-11-12` (`/wiki-lint`).

---

## 5. Onfido address stored for checkout

Verified on `dev` @ `edfdf56`. The webhook handler, on `approved`, JSON-stringifies `customer.address` into the customer metafield `onfido_verification_address` (`verification/functions/verification/src/functions/verificationHandler.ts:56-62`, constant at `constants.ts:6-7`). `getCustomerAddress` copies Onfido `address.line1` to `line_1`, `address.town` to `city`, and `address.postcode`, `address.state`, and `address.country` through unchanged (`verificationWebhookProcessorService.ts:140-149`). The unit test expects country `GBR` when Onfido returns `CountryCodes.Gbr` (`verificationWebhookProcessorService.test.ts:46-77`). `brompton-vsf` `VerificationService.getVerificationResult` `JSON.parse`s that metafield and returns it as `onfido_verification_address` (`integrations/src/verification/verificationService.ts:36-42`). Checkout then reads `line_1`, `city`, `postcode`, and `country`. It does not read Onfido's `line1` or `town` field names.

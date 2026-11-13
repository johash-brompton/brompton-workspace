---
category: system
kind: repo
repos:
  - brompton-vsf
  - brompton-integrations
verifiedCommit:
  - brompton-vsf@81ca1423
  - brompton-integrations@a09f3b2
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# brompton-integrations (repo)

Small background services on AWS. Each is a Lambda, a function AWS runs when an event arrives, described by a SAM template, with shared infrastructure in Terraform.

Architecture page: [[brompton-integrations]]

## Data flows

- Called by [[brompton-vsf (repo)]] (pull, asks for data): POST test-ride/enquiry for the next enquiry number, padded to six digits. Cited at `brompton-vsf` `integrations/src/testRide/testRideService.ts:28, 43-50` @ `81ca1423`.
- Calls [[Algolia]] (push, sends data): product-update, inventory-update and scheduled sync Lambdas re-index products. Cited at `brompton-integrations` `indexing/template.yaml:23-26, 208-331` @ `a09f3b2`.
- Calls [[Northbeam]] (push, sends data): Hourly order-sync Lambda pushes orders. Cited at `brompton-integrations` `sync/template.yaml:39-47, 87-97` @ `a09f3b2`.
- Calls [[Onfido]] (both, exchanges data): Identity verification plus a scheduled status check. Cited at `brompton-integrations` `verification/template.yaml:145-195` @ `a09f3b2`.
- Called by [[BigCommerce]] (push, sends data): POST /product-change queues a BigCommerce product change (sender assumed to be a BigCommerce webhook). Cited at `brompton-integrations` `inventory/template.yaml:59-63, 202-208` @ `a09f3b2`. Not yet confirmed in code (`verified: false`).
- Called by [[Randem Retail]] (push, sends data): POST /inventory-update queues a Randem stock change (sender assumed to be Randem). Cited at `brompton-integrations` `inventory/template.yaml:77-81, 250-256` @ `a09f3b2`. Not yet confirmed in code (`verified: false`).

## Domains

- **indexing** (`int.indexing`): Algolia product indexing.
- **testride** (`int.testride`): Enquiry-number counter behind POST /test-ride/enquiry.
- **verification** (`int.verification`): Onfido checks plus a scheduled status check.
- **sync** (`int.sync`): Hourly Northbeam order sync.
- **inventory** (`int.inventory`): Queues BigCommerce product changes and Randem stock changes.
- **backinstock** (`int.backinstock`): Back-in-stock notifications.
- **transactionalemails** (`int.emails`): Transactional emails.
- **seo** (`int.seo`): hreflang generation.
- **redirect** (`int.redirect`): CloudFront function that redirects US visitors.
- **Terraform & utilities** (`int.infra`): Shared AWS infrastructure and the sitemap utility.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


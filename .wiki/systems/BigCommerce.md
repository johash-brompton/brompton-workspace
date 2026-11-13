---
category: system
kind: external
repos:
  - brompton-vsf
  - brompton-cornerstone
  - brompton-integrations
verifiedCommit:
  - brompton-vsf@81ca1423
  - brompton-cornerstone@8f8f586d
  - brompton-integrations@a09f3b2
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# BigCommerce

The commerce platform for catalog, cart, customers and checkout. Channel Metafields, custom fields on a sales channel, hold per-market settings.

Glossary: The commerce platform that holds the catalog, cart, and checkout.

## Data flows

- Called by [[brompton-vsf (repo)]] (both, exchanges data): Catalog, cart, login and orders through the BigCommerce GraphQL and hosted-checkout services. Cited at `brompton-vsf` `integrations/src/index.ts:9-29` @ `81ca1423`.
- Called by [[brompton-cornerstone (repo)]] (pull, asks for data): GET /api/storefront/checkout/:cartId. Cited at `brompton-cornerstone` `assets/js/theme/api.js:27, 55` @ `8f8f586d`.
- Calls [[brompton-integrations (repo)]] (push, sends data): POST /product-change queues a BigCommerce product change (sender assumed to be a BigCommerce webhook). Cited at `brompton-integrations` `inventory/template.yaml:59-63, 202-208` @ `a09f3b2`. Not yet confirmed in code (`verified: false`).

## Domains

- **Server middleware** (`vsf.middleware`): integrations/src/ on port 8181. It holds shared services, Salesforce, monitoring and the BigCommerce clients.
- **Checkout page** (`cs.checkout`): checkout.js loads checkout and the VSF config, then wires prices, shipping, CycleScheme, JobRad and address autocomplete.
- **inventory** (`int.inventory`): Queues BigCommerce product changes and Randem stock changes.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


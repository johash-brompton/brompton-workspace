---
category: system
kind: external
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
# Algolia

Product search index. A Lambda keeps it updated.

## Data flows

- Called by [[brompton-vsf (repo)]] (unknown, direction not confirmed): vue-instantsearch is registered and the Algolia keys are deployed, but no code creates a search client; useSearch queries BigCommerce GraphQL instead. Cited at `brompton-vsf` `plugins/vue-instantsearch.js:1-4` @ `81ca1423`. Not yet confirmed in code (`verified: false`).
- Called by [[brompton-integrations (repo)]] (push, sends data): product-update, inventory-update and scheduled sync Lambdas re-index products. Cited at `brompton-integrations` `indexing/template.yaml:23-26, 208-331` @ `a09f3b2`.

## Domains

- **Catalog & search** (`vsf.catalog`): Product and category pages, search, facets and merchandising.
- **indexing** (`int.indexing`): Algolia product indexing.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


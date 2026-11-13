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
aliases:
  - Randem
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# Randem Retail

The dealer and inventory API. Store Finder asks it for shops near a location.

Glossary: The dealer and inventory API that supplies the shop list for Find a Store and the test ride overlay.

Also called: Randem.

## Data flows

- Called by [[brompton-vsf (repo)]] (pull, asks for data): GET /distance/nearby and /location/:id for Store Finder. Cited at `brompton-vsf` `composables/useRandem/index.ts:9-17, 86, 101` @ `81ca1423`.
- Calls [[brompton-integrations (repo)]] (push, sends data): POST /inventory-update queues a Randem stock change (sender assumed to be Randem). Cited at `brompton-integrations` `inventory/template.yaml:77-81, 250-256` @ `a09f3b2`. Not yet confirmed in code (`verified: false`).

## Domains

- **Store Finder** (`vsf.storefinder`): The /find-a-store page. It searches Randem within 300 miles, keeps the results in ssrRef so the server and browser share them, then filters and orders the list. See [[find-a-store]].
- **inventory** (`int.inventory`): Queues BigCommerce product changes and Randem stock changes.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


---
category: system
kind: external
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@81ca1423
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# Salesforce Knowledge

Help articles. The website only logs in and fetches an article.

## Data flows

- Called by [[brompton-vsf (repo)]] (pull, asks for data): Logs in and fetches knowledge articles. Cited at `brompton-vsf` `integrations/src/salesforce/salesforceService.ts:61-81` @ `81ca1423`.

## Domains

- **Server middleware** (`vsf.middleware`): integrations/src/ on port 8181. It holds shared services, Salesforce, monitoring and the BigCommerce clients.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


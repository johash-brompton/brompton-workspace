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
# Bloomreach CMS

The content system. It stores pages and the per-market settings document vue-storefront/config.

Glossary: The content system that stores website pages and the per-market settings document (`vue-storefront/config`).

## Data flows

- Called by [[brompton-vsf (repo)]] (pull, asks for data): Loads the vue-storefront/config document for the current channel. Cited at `brompton-vsf` `composables/useBloomreachVsfConfig/index.ts:23, 35, 46` @ `81ca1423`.

## Domains

- **CMS pages** (`vsf.cms`): The catch-all route pages/_.vue renders Bloomreach CMS content. Per-market settings come from the vue-storefront/config document. See [[page-surfaces]].

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


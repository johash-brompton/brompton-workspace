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
# CycleScheme

UK Cycle to Work scheme. Checkout validates eligibility and redeems certificates through the VSF middleware.

Glossary: The UK Cycle to Work scheme offered at checkout, with its own eligibility popup.

## Data flows

- Called by [[brompton-vsf (repo)]] (both, exchanges data): Validates eligibility and redeems Cycle to Work certificates. Cited at `brompton-vsf` `integrations/src/cycleScheme/cycleSchemeService.ts:43` @ `81ca1423`.

## Domains

- **Cycle to Work & leasing** (`vsf.schemes`): Middleware for CycleScheme certificates and the JobRad order update. Cornerstone checkout calls these.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


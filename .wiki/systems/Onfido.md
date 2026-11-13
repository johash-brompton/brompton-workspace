---
category: system
kind: external
repos:
  - brompton-integrations
verifiedCommit:
  - brompton-integrations@a09f3b2
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# Onfido

Identity checks for bike subscriptions.

## Data flows

- Called by [[brompton-integrations (repo)]] (both, exchanges data): Identity verification plus a scheduled status check. Cited at `brompton-integrations` `verification/template.yaml:145-195` @ `a09f3b2`.

## Domains

- **verification** (`int.verification`): Onfido checks plus a scheduled status check.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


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
# Northbeam

Marketing attribution. Orders are synced to it every hour by a Lambda.

## Data flows

- Called by [[brompton-integrations (repo)]] (push, sends data): Hourly order-sync Lambda pushes orders. Cited at `brompton-integrations` `sync/template.yaml:39-47, 87-97` @ `a09f3b2`.

## Domains

- **sync** (`int.sync`): Hourly Northbeam order sync.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


---
category: system
kind: external
repos:
  - brompton-cornerstone
verifiedCommit:
  - brompton-cornerstone@8f8f586d
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# JobRad

German bike-leasing scheme, offered as a payment option at checkout. No direct JobRad API call has been found; the middleware only updates the BigCommerce order.

Glossary: German bike leasing offered as a payment option at checkout.

## Data flows

- Called by [[brompton-cornerstone (repo)]] (unknown, direction not confirmed): Adds a JobRad leasing payment option (no JobRad API call found). Cited at `brompton-cornerstone` `assets/js/theme/custom/jobrad.js:21-25` @ `8f8f586d`. Not yet confirmed in code (`verified: false`).

## Domains

- **JobRad** (`cs.jobrad`): German leasing payment option.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


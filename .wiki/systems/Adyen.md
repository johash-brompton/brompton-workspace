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
# Adyen

Payment provider, reached through the VSF Adyen middleware integration.

## Data flows

- Called by [[brompton-vsf (repo)]] (both, exchanges data): Reads payment methods and stored cards, tokenises cards and submits payment details. The middleware calls Adyen server-side with @adyen/api-library. Cited at `brompton-vsf` `composables/useAdyen/index.ts:23, 37, 51, 64, 78` @ `81ca1423`.

## Domains

- **Checkout hand-off** (`vsf.checkout`): useHostedCheckout logs the customer into BigCommerce checkout and redirects there. Adyen payment methods are fetched through the middleware.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


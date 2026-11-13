---
category: system
kind: client
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@81ca1423
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# Visitor browser

The customer on one of the eleven storefronts. Every journey starts here.

## Data flows

- Calls [[brompton-vsf (repo)]] (both, exchanges data): Browses pages rendered by Nuxt, which call the middleware at API_BASE_URL or SSR_MIDDLEWARE_URL. Cited at `brompton-vsf` `nuxt.config.js:293-297` @ `81ca1423`.
- Calls [[brompton-cornerstone (repo)]] (navigate, sends the browser): After useHostedCheckout gets a checkoutLogin redirect URL from BigCommerce, the browser goes to the BigCommerce checkout that Cornerstone renders. Cited at `brompton-vsf` `composables/useHostedCheckout/index.ts:26-44` @ `81ca1423`.

## Domains

- **Checkout page** (`cs.checkout`): checkout.js loads checkout and the VSF config, then wires prices, shipping, CycleScheme, JobRad and address autocomplete.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


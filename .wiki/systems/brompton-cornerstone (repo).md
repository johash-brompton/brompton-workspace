---
category: system
kind: repo
repos:
  - brompton-vsf
  - brompton-cornerstone
verifiedCommit:
  - brompton-vsf@81ca1423
  - brompton-cornerstone@8f8f586d
verifiedOn: 2026-11-06
status: current
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# brompton-cornerstone (repo)

The BigCommerce Stencil theme. Stencil is BigCommerce's own theme system of Handlebars templates and jQuery, and it renders checkout, so payment, CycleScheme and JobRad screens live here.

Architecture page: [[brompton-cornerstone]]

## Data flows

- Called by [[Visitor browser]] (navigate, sends the browser): After useHostedCheckout gets a checkoutLogin redirect URL from BigCommerce, the browser goes to the BigCommerce checkout that Cornerstone renders. Cited at `brompton-vsf` `composables/useHostedCheckout/index.ts:26-44` @ `81ca1423`.
- Calls [[brompton-vsf (repo)]] (both, exchanges data): middlewareFetch: /bigcommerce/config, /cycleScheme/*, /jobRad/updateOrderForJobRad, /subscription/*, /verification/*. Cited at `brompton-cornerstone` `assets/js/theme/api.js:10-158` @ `8f8f586d`.
- Calls [[BigCommerce]] (pull, asks for data): GET /api/storefront/checkout/:cartId. Cited at `brompton-cornerstone` `assets/js/theme/api.js:27, 55` @ `8f8f586d`.
- Calls [[JobRad]] (unknown, direction not confirmed): Adds a JobRad leasing payment option (no JobRad API call found). Cited at `brompton-cornerstone` `assets/js/theme/custom/jobrad.js:21-25` @ `8f8f586d`. Not yet confirmed in code (`verified: false`).

## Domains

- **Checkout page** (`cs.checkout`): checkout.js loads checkout and the VSF config, then wires prices, shipping, CycleScheme, JobRad and address autocomplete.
- **CycleScheme** (`cs.cyclescheme`): UK Cycle to Work eligibility popup and certificate fields.
- **JobRad** (`cs.jobrad`): German leasing payment option.
- **Randem pickup copy** (`cs.randem`): Language strings for store pickup.
- **Address autocomplete** (`cs.address`): Google Places address lookup at checkout.
- **Checkout analytics** (`cs.analytics`): Pushes checkout events to the GTM dataLayer.
- **Classic storefront pages** (`cs.storefront`): Product, category, cart, search and account pages that BigCommerce still renders.
- **Theme shared code** (`cs.shared`): PageManager, the global scripts every page loads, and common helpers. Listed last so feature domains claim their own files first.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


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
# brompton-vsf (repo)

The customer-facing website, built on Alokai (formerly Vue Storefront), a headless storefront framework, with Nuxt 2 and Vue 2. Nuxt renders the first HTML on the server and the browser takes over. A server middleware on port 8181 talks to most external services.

Architecture page: [[brompton-vsf]]

## Data flows

- Called by [[Visitor browser]] (both, exchanges data): Browses pages rendered by Nuxt, which call the middleware at API_BASE_URL or SSR_MIDDLEWARE_URL. Cited at `brompton-vsf` `nuxt.config.js:293-297` @ `81ca1423`.
- Calls [[Randem Retail]] (pull, asks for data): GET /distance/nearby and /location/:id for Store Finder. Cited at `brompton-vsf` `composables/useRandem/index.ts:9-17, 86, 101` @ `81ca1423`.
- Calls [[Bloomreach CMS]] (pull, asks for data): Loads the vue-storefront/config document for the current channel. Cited at `brompton-vsf` `composables/useBloomreachVsfConfig/index.ts:23, 35, 46` @ `81ca1423`.
- Calls [[Bloomreach Engage]] (push, sends data): Sends the test-ride dealer email campaign. Cited at `brompton-vsf` `integrations/src/testRide/testRideService.ts:72-73` @ `81ca1423`.
- Calls [[Salesforce Knowledge]] (pull, asks for data): Logs in and fetches knowledge articles. Cited at `brompton-vsf` `integrations/src/salesforce/salesforceService.ts:61-81` @ `81ca1423`.
- Calls [[BigCommerce]] (both, exchanges data): Catalog, cart, login and orders through the BigCommerce GraphQL and hosted-checkout services. Cited at `brompton-vsf` `integrations/src/index.ts:9-29` @ `81ca1423`.
- Calls [[Adyen]] (both, exchanges data): Reads payment methods and stored cards, tokenises cards and submits payment details. The middleware calls Adyen server-side with @adyen/api-library. Cited at `brompton-vsf` `composables/useAdyen/index.ts:23, 37, 51, 64, 78` @ `81ca1423`.
- Calls [[Algolia]] (unknown, direction not confirmed): vue-instantsearch is registered and the Algolia keys are deployed, but no code creates a search client; useSearch queries BigCommerce GraphQL instead. Cited at `brompton-vsf` `plugins/vue-instantsearch.js:1-4` @ `81ca1423`. Not yet confirmed in code (`verified: false`).
- Calls [[brompton-integrations (repo)]] (pull, asks for data): POST test-ride/enquiry for the next enquiry number, padded to six digits. Cited at `brompton-vsf` `integrations/src/testRide/testRideService.ts:28, 43-50` @ `81ca1423`.
- Calls [[CycleScheme]] (both, exchanges data): Validates eligibility and redeems Cycle to Work certificates. Cited at `brompton-vsf` `integrations/src/cycleScheme/cycleSchemeService.ts:43` @ `81ca1423`.
- Called by [[brompton-cornerstone (repo)]] (both, exchanges data): middlewareFetch: /bigcommerce/config, /cycleScheme/*, /jobRad/updateOrderForJobRad, /subscription/*, /verification/*. Cited at `brompton-cornerstone` `assets/js/theme/api.js:10-158` @ `8f8f586d`.

## Domains

- **Store Finder** (`vsf.storefinder`): The /find-a-store page. It searches Randem within 300 miles, keeps the results in ssrRef so the server and browser share them, then filters and orders the list. See [[find-a-store]].
- **Book a Test Ride** (`vsf.testride`): The test-ride and store contact forms. The middleware gets an enquiry number from a Lambda, then emails the dealer through Bloomreach Engage. See [[book-a-test-ride]].
- **CMS pages** (`vsf.cms`): The catch-all route pages/_.vue renders Bloomreach CMS content. Per-market settings come from the vue-storefront/config document. See [[page-surfaces]].
- **11 storefronts** (`vsf.storefronts`): storefronts.config.ts maps each host to one of eleven markets. Global reuses en-GB and turns shop features off. See [[country-selector]].
- **Cart & account** (`vsf.account`): Cart, login, registration, My Brompton and order confirmation, backed by BigCommerce.
- **Catalog & search** (`vsf.catalog`): Product and category pages, search, facets and merchandising.
- **Checkout hand-off** (`vsf.checkout`): useHostedCheckout logs the customer into BigCommerce checkout and redirects there. Adyen payment methods are fetched through the middleware.
- **Cycle to Work & leasing** (`vsf.schemes`): Middleware for CycleScheme certificates and the JobRad order update. Cornerstone checkout calls these.
- **Subscriptions & verification** (`vsf.subscriptions`): Bike subscriptions and the identity check that gates them.
- **Bike registration & alerts** (`vsf.registration`): Bike registration and back-in-stock sign-ups.
- **Marketing & analytics** (`vsf.marketing`): Bloomreach Engage tracking, GTM and the Northbeam pixel.
- **Server middleware** (`vsf.middleware`): integrations/src/ on port 8181. It holds shared services, Salesforce, monitoring and the BigCommerce clients.
- **App shell & config** (`vsf.shell`): nuxt.config.js, layouts, Nuxt route middleware, translations and general helpers that hold the site together.
- **Shared UI & helpers** (`vsf.shared`): Building-block components, shared types and small composables that every feature uses. Listed last so feature domains claim their own files first.

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes


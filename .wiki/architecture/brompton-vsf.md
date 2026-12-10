---
category: architecture
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@9d3af1fe
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-1461]]"
  - "[[BS-3800]]"
  - "[[BS-3801]]"
  - "[[BS-4038]]"
systems:
  - "[[Adyen]]"
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[CycleScheme]]"
  - "[[JobRad]]"
  - "[[Northbeam]]"
  - "[[Randem Retail]]"
  - "[[Salesforce Knowledge]]"
decisions:
  - "[[ADR-001-nearest-store-order]]"
  - "[[ADR-002-find-a-store-sheet-phrases]]"
aliases:
  - VSF
---
# Architecture Map — `brompton-vsf` (Alokai / Vue Storefront 2)

- **Repository**: `brompton-vsf`
- **Branch**: `origin/dev`
- **Last Verified Commit**: `9d3af1fe` (`Merge pull request #1835` BS-4037, 2026-12-10). Every citation below was re-read on `origin/dev` @ `9d3af1fe` on `2026-12-10`; the previous baseline was `0a068e28`.
- **Last Updated**: `2026-12-10` (`/wiki-lint` re-extraction: Node 22, test ride request page, elliptic 6.6.1, BS-1461 merged)
- **Status**: Live repo-map (replaces the onboarding baseline)
- **Related Pages**: [brompton-cornerstone.md](brompton-cornerstone.md), [brompton-integrations.md](brompton-integrations.md), [cross-system-contracts.md](../invariants/cross-system-contracts.md)

---

## 1. Plain-English Overview

`brompton-vsf` is the customer-facing Brompton website. Engineers call it **VSF** or **Alokai**. Alokai is the current brand name for Vue Storefront, the headless storefront framework this repo is built on. The package name is `@vsf-enterprise/bigcommerce-theme` at version `2.0.0`, and it requires Node `>=22` (`package.json:2-7`; it was `>=16` on `0a068e28`, and `36a39ac5` moved the engines, both Dockerfiles and every CI workflow to Node 22).

The UI is **Nuxt 2** (`nuxt` `^2.17.3`) on **Vue 2.6.14** (`package.json:80` and the `vue` resolution at `package.json:96`). Nuxt renders the first HTML on the Node server, then the browser takes over. Shared server-to-browser state uses two helpers from `@nuxtjs/composition-api` (`^0.31.0`). **`useAsync`** runs a function during that first server render and reuses the result in the browser so the page does not fetch twice. **`ssrRef`** is a reactive value whose contents are serialised into the HTML and restored on the client, so a search result computed on the server is the same object the visitor then filters.

When the customer is ready to pay, checkout is handed to `brompton-cornerstone` (the BigCommerce Stencil theme). This repo still owns cart, login, order confirmation, and the server middleware that checkout calls back into.

Key libraries on `9d3af1fe`: `@vue-storefront/nuxt` `~2.8.0`, `@vsf-enterprise/bigcommerce-api` `^6.1.1`, `@bloomreach/spa-sdk` and `@bloomreach/vue-sdk` `^17.1.1`, `@pinia/nuxt` `^0.1.9`, `algoliasearch` `^4.22.1`, `@adyen/adyen-web` `^5.70.0`, `@nuxtjs/gtm` `^2.4.0`, and `axios` `0.28.0` (`package.json:56-92`, all unchanged since `0a068e28`). The package also depends on `@googlemaps/js-api-loader` `^1.16.6` (`package.json:60`), which the test ride page loads.

**Bloomreach CMS** is the content system that stores pages and the per-market settings document. **Bloomreach Engage** (the code still says Exponea in many places) is the customer-profile and campaign-email system. **Randem Retail** is the dealer and inventory API. **BigCommerce** is the commerce platform for catalog, cart, and checkout. **Channel Metafields** are BigCommerce custom fields stored on a sales channel, which this site uses for market-specific settings such as the junction-store priority radius.

---

## 2. Request Shape

```mermaid
flowchart LR
    Visitor["Visitor browser"]
    Nuxt["Nuxt 2 SSR plus composables"]
    MW["VSF middleware on port 8181"]
    CMS["Bloomreach CMS"]
    Engage["Bloomreach Engage"]
    Randem["Randem Retail"]
    SF["Salesforce Knowledge"]
    BC["BigCommerce"]

    Visitor <--> Nuxt
    Nuxt <--> MW
    Nuxt -->|"axios GET /distance/nearby"| Randem
    MW --> CMS
    MW --> Engage
    MW --> SF
    MW --> BC
```

Local development runs Nuxt and `node middleware.js` together (`package.json:15`). In production, `publicRuntimeConfig` points the browser at `API_BASE_URL` and server rendering at `SSR_MIDDLEWARE_URL`. Outside production both fall back to `http://localhost:8181/` (`nuxt.config.js:296-303`).

### 2.1 Middleware server runtime (Express) — verified at `brompton-vsf` @ `9d3af1fe` (BS-4038)

The middleware is a production Express server, not build tooling. The API image `.vuestorefrontcloud/docker/api.Dockerfile` starts from `node:22` (line 1; this and `Dockerfile:1` for the Nuxt image both read `FROM node:22`, and the CI workflows use `node-version` 22, so there is no Dockerfile-versus-CI Node mismatch on `9d3af1fe`), runs `yarn install --update-checksums` and `yarn build` (line 134, no `--frozen-lockfile`), and its entrypoint is `node middleware.js` (line 138). `middleware.js:1-28` calls `createServer({ integrations })` from `@vue-storefront/middleware` (a direct dependency, `package.json:70`, locked at 4.2.0, `yarn.lock:3663-3664`), swaps the built-in CORS handler by reaching into `app._router.stack` (lines 13-20, an Express 4 internal that Express 5 removed), starts the `httpMonitor` from `integrations/dist/monitor` (lines 3 and 22), and listens on port 8181 (lines 7 and 24). Inside the installed package, `createServer` mounts `express.json()` (which is body-parser), `cookie-parser`, `cors`, and the routes `/:integrationName/:extensionName?/:functionName` for GET and POST plus `/healthz`; it never sets `trust proxy` (`node_modules/@vue-storefront/middleware/lib/index.cjs.js`, 4.2.0, read from the local install).

Express comes only transitively: one lock entry `express@^4.17.1, express@^4.18.1` resolves to 4.18.2 (`yarn.lock:7016-7051`), requested by `@vue-storefront/middleware` (runtime), `@vue-storefront/core` via `@vue-storefront/cache` (types only, the core runtime bundle does not import Express), and `@lhci/cli` (devDependency, `package.json:120`). `package.json:111` pins `body-parser` to 1.20.3 in `resolutions`, so Express's own `body-parser "1.20.1"` request is overridden. Two files use Express outside the package: `integrations/src/adyen/adyenService.ts:2` and `integrations/src/verification/verificationService.ts:17` import the `Request` type only, and `plugins/body-parser.js:1-5` requires `body-parser` and `express` directly but nothing registers it (it is not in `nuxt.config.js` `plugins` or `serverMiddleware`). Nuxt's own `serverMiddleware` is only `server-middleware/bot-blocker.js` (`nuxt.config.js:61-63`), which runs on Nuxt's connect stack, not Express.

The middleware routes are exercised only by the `integrations/test/*` suites, which call `createServer` and drive it with `supertest`; they run in `.github/workflows/middleware-tests.yml:26-38` (`yarn coverage` in `integrations/`). The root `yarn test` (`jest.config.js:21-24`, `.github/workflows/jest.yml`) covers components, pages, and `tests/unit` only.

---

## 3. Directory Map

### 3.1 Eleven storefronts

`StorefrontName` lists eleven markets: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). Locales are `en-BE`, `de-DE`, `es-ES`, `fr-FR`, `en-GB`, `it-IT`, `ja-JP`, `nl-NL`, `en-SG`, and `en-US` (`types/storefront/index.ts:15-26`). There is no separate Global locale. The Global channel reuses `en-GB` and sets `eCommDisabled: true`, which turns off shop features such as search and basket on that channel (`storefronts.config.ts:178-185`). Japan is explicitly `eCommDisabled: false` (`storefronts.config.ts:194-202`).

`storefronts.config.ts` is imported by `nuxt.config.js` and published on `publicRuntimeConfig.storefronts` (`nuxt.config.js:3`, `nuxt.config.js:291-293`). Host lookup keys are environment variables such as `UK_PUBLIC_CHANNEL_HOST`. The `default` entry and the hard-coded `localhost:3000` entry both resolve to the United States channel unless `LOCALHOST_ISO_CODE` overrides the locale (`storefronts.config.ts:7-15`, `storefronts.config.ts:214-223`).

### 3.2 Routes and plugins

`nuxt.config.js` `extendRoutes` registers product (`/p/:id/:slug/`), category (`/c/...`), account (`/my-brompton`), login, checkout login, order confirmation, blog, bike registration, register, and forgot-password, then a catch-all `/*` that renders `pages/_.vue` (`nuxt.config.js:150-236`). Store Finder routes are pushed only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`: `/find-a-store` and child `/find-a-store/stores/:id`, both pointing at `pages/StoreFinder/StoreFinder.vue` (`nuxt.config.js:238-250`), and since the test-ride stories the same flag also registers `/find-a-store/test-ride`, which renders `pages/TestRide/TestRide.vue` (`nuxt.config.js:251-255`). `sortRoutes` runs after that push (`nuxt.config.js:258`).

Nuxt plugins, in order, include BigCommerce, credentials, Bloomreach Vue SDK, and the built middleware plugins for Salesforce, bike registration, CycleScheme, back-in-stock, store contact, subscription, verification, Adyen, Exponea, and test ride (`nuxt.config.js:69-90`). There is no `env: {}` block in this file (grep on `9d3af1fe` finds none), so `NUXT_ENV_*` names reach the code only through Nuxt 2's own build-time inlining of that prefix, and any other name must be read as `process.env.<name>` on the server. The only webpack `DefinePlugin` entry is `process.VERSION` (`nuxt.config.js:324-331`). `modules/monitor` is also loaded as a Nuxt module (`nuxt.config.js:118`).

Top-level page files are `Blog.vue`, `BlogArticle.vue`, `ForcePasswordChange.vue`, `KlarnaFAQs.vue`, `MyAccount.vue`, `Rakuten.vue`, `robots.txt.vue`, and `_.vue`. Page directories are `BikeRegistration`, `Category`, `Checkout`, `ForgotPassword`, `Login`, `MyAccount`, `OrderConfirmation`, `Product`, `Register`, `StoreFinder`, `TestRide` (new since `0a068e28`: the test ride request page, `pages/TestRide/TestRide.vue`), and `UpdatePassword` (`git ls-tree origin/dev pages/` @ `9d3af1fe`).

### 3.3 Composables

Directories under `composables/` on `9d3af1fe` (one new since `0a068e28`: `useTestRideLocation`, which keeps its own refs so Find a Store's shared `sf_*` state is never written, `composables/useTestRideLocation/index.ts:11-31`):

`useAdyen`, `useArticles`, `useAuthRedirect`, `useBackInStock`, `useBikeRegistration`, `useBloomreach`, `useBloomreachVsfConfig`, `useBrand`, `useCart`, `useCategory`, `useChannel`, `useConfiguration`, `useCurrency`, `useCustomSSRRef`, `useExponea`, `useExponeaStartup`, `useFacetsState`, `useFilters`, `useFromText`, `useGTM`, `useGuestWishlist`, `useHostedCheckout`, `useHreflang`, `useInventoryCheck`, `useLogger`, `useMedia`, `useNorthbeamPixel`, `useOrder`, `useOrderProducts`, `usePlpMerchandising`, `useProduct`, `useRandem`, `useResetPassword`, `useReview`, `useSearch`, `useStoreFinder`, `useSubscription`, `useTestRideLocation`, `useUiHelpers`, `useUiState`, `useUser`, `useUserShipping`, `useVerification`, `useWishlist`.

`useBloomreachVsfConfig` loads the Bloomreach document whose identifier is `vue-storefront/config`, using the current channel's `brChannel` (`composables/useBloomreachVsfConfig/index.ts:23-36`; the request is `GET /delivery/site/v1/channels/<brChannel>/documents/vue-storefront/config` against `NUXT_ENV_BLOOMREACH_URL`, lines 45-48).

Each settings group in that document is wired in the same PR as the feature that shows it: an interface in `types/bloomreach/VueStorefrontConfigBR.ts`, a field on the `bloomreachVsfConfig` Pinia store, a `storeToRefs` entry and a `load()` assignment, a mock in `tests/__mocks__/bloomreachVsfConfig.mock.ts`, and an inline fallback in the component that reads it, with no shared reader and no log (BS-498, BS-1134, BS-1367, BS-1519). BS-3801's PR #1830 (merged into `dev` before `9d3af1fe`) added the tenth group, `testRideFormConfig`, this way: the interface at `types/bloomreach/VueStorefrontConfigBR.ts:126-146` with the optional field on `VueStorefrontConfigBR` at `:158`, and the sanitised `load()` assignment at `composables/useBloomreachVsfConfig/index.ts:72-83`; see [book-a-test-ride.md](../domain/book-a-test-ride.md).

`useRandem` calls Randem with `baseURL` `NUXT_ENV_RANDEM_RETAIL_API_URL` and header `x-randem-application-id` from `NUXT_ENV_RANDEM_RETAIL_API_KEY` (`composables/useRandem/index.ts:9-13`), with a timeout of `NUXT_ENV_RANDEM_RETAIL_API_TIMEOUT` or 10000 ms (`:14-16`). `findNearestStores` is `GET /distance/nearby` (`composables/useRandem/index.ts:82-87`). `findStoreByLocationId` is `GET /location/:id` (`composables/useRandem/index.ts:97-102`).

`useStoreFinder` keeps the raw nearby response in `ssrRef` key `sf_findNearestStoresResponse` and the filtered list in `sf_results` (`composables/useStoreFinder/index.ts:17-18`). The search sends `measure: 'mi'` and `radius: 300` (`composables/useStoreFinder/index.ts:37-42`). The first search runs inside `useAsync` (key `sf_useAsync`), seeded from `storeFinderDefaultLocations` for the current storefront name (`composables/useStoreFinder/index.ts:56-69`).

Accreditation labels come from the Randem attribute `Level__c` (`composables/useStoreFinder/types/index.ts:6`, read in `getStoreAccreditationLevel` at `composables/useStoreFinder/helpers/index.ts:24-26`).

`useLogger` maps `NODE_ENV` `production` and `prod` to verbosity `error`, which replaces `info`, `warn`, and `debug` with empty functions (`composables/useLogger/index.ts:22-23`, `composables/useLogger/index.ts:56-63`, `composables/useLogger/index.ts:81-84`).

### 3.4 Server middleware (`integrations/src/`)

Integration folders: `adyen`, `auth`, `backInStock`, `bikeRegistration`, `cycleScheme`, `exponea`, `helpers`, `jobRad`, `monitor`, `orders`, `salesforce`, `service`, `storeContact`, `subscription`, `testRide`, `utils`, `verification`.

`integrations/src/index.ts` exports the core middleware services (registration, login, hosted checkout, inventory check, orders, BigCommerce GraphQL, Northbeam, categories, Trustpilot). It does not export Salesforce or test ride. Those are separate middleware entries in `middleware.config.js`, each with a Nuxt plugin listed in section 3.2, except JobRad.

`SalesforceAPI.login` and `SalesforceAPI.getArticle` are the only methods on the Salesforce client (`integrations/src/salesforce/salesforceService.ts:61` and `:81`). The Nuxt integration surface exposes `getArticle` (`integrations/src/salesforce/index.ts:6-8`).

`TestRideService` asks the test-ride API for the next enquiry number with `POST test-ride/enquiry`, then sends the dealer email through Bloomreach Engage with campaign name `Try Brompton Test Ride Dealer Email` (`integrations/src/testRide/testRideService.ts:41-43`, `:61-73`; the email goes through `triggerTransactionalEmail` in `integrations/src/service/bloomreachEngagementService.ts:25`, and the service also sends Engage events such as `test_ride_enquiry`, `testRideService.ts:134-152`). The HTTP client base URL is `testRideApiUrl` from middleware configuration, not a Randem store-list call (`integrations/src/testRide/testRideService.ts:27-34`).

JobRad is registered as a middleware integration at `middleware.config.js:220-226`, and `integrations/src/jobRad/nuxt/plugin.ts` exists, but `nuxt.config.js` never loads `integrations/dist/jobRad/nuxt/plugin`. CycleScheme is loaded both ways (`nuxt.config.js:83` and `middleware.config.js:197-198`).

---

## 4. Traps verified on `9d3af1fe`

1. **Junction radius env name did not match the code (removed in `5c262cf7`).** On `0a068e28` deploy injected `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS` while the helper read `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS`, so All Stores used the `40233` fallback. PR #1821 deleted the radius, the metafield read, and both build arguments, and `getFilteredStores` now sorts every filter by distance (`composables/useStoreFinder/helpers/index.ts:91` @ `9d3af1fe`; the test ride composable also orders shops with `compareStoresByDistanceThenName` from `composables/useStoreFinder/helpers/nearestStoreOrder`, `composables/useTestRideLocation/index.ts:8`). The lesson still applies to any new `process.env` read, because `nuxt.config.js` has no `env` map. See [ADR-001](../decisions/ADR-001-nearest-store-order.md).

2. **Store Finder routes are flag-gated.** If `NUXT_ENV_STORE_FINDER_ENABLED` is not the string `true`, `/find-a-store` is not registered and the catch-all `/*` renders `pages/_.vue` (`nuxt.config.js:232-256`). The same flag also hides `/find-a-store/test-ride`.

3. **Nearby search is a 300 mile circle, and the unit string is `mi`.** `useStoreFinder` passes `measure: 'mi'` and `radius: 300` (`composables/useStoreFinder/index.ts:37-42`). This is not a country-wide store query.

4. **Salesforce in this repo reads knowledge articles.** `getArticle` is the read method (`integrations/src/salesforce/salesforceService.ts:81`). There is no store-list or store write-back method on that class.

5. **Global is a real storefront with commerce switched off.** `eCommDisabled: true` and locale `en-GB` (`storefronts.config.ts:178-185`). Localhost defaults to the United States (`storefronts.config.ts:214-216`).

6. **Production logs drop info and warn.** `useLogger` (`composables/useLogger/index.ts:22-23`, `:56-63`).

7. **Find a Store sheet phrases (merged into `dev` since this page's previous baseline).** [ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md) updated six language files and two display lookups, and BS-1461 (`8381a9f8`, PR #1843) is now on `origin/dev`. The store-type value and the booking bike value stay English while only the label is translated: `StoreFinderForm.vue:54-58` binds `:value="storeType.name"` and shows `$t(storeType.name)`, `:66-71` binds `:value="bikeType.value"` and shows `$t(bikeType.name)`, and `StoreFinderContactFormField.vue:39` binds `:value="option"` and shows `$t(option)`. Cite `brompton-vsf` @ `9d3af1fe` (`components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue`, `components/brompton/molecules/StoreFinderCF/StoreFinderContactFormField.vue`). The language file text itself was not re-read for this page.

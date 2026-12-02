---
category: architecture
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@0a068e28
verifiedOn: 2026-12-01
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
- **Branch**: `dev`
- **Last Verified Commit**: `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`)
- **Last Updated**: `2026-10-26` (BS-1461 working-tree copy trap; commit citations still `0a068e28`)
- **Status**: Live repo-map (replaces the onboarding baseline)
- **Related Pages**: [brompton-cornerstone.md](brompton-cornerstone.md), [brompton-integrations.md](brompton-integrations.md), [cross-system-contracts.md](../invariants/cross-system-contracts.md)

---

## 1. Plain-English Overview

`brompton-vsf` is the customer-facing Brompton website. Engineers call it **VSF** or **Alokai**. Alokai is the current brand name for Vue Storefront, the headless storefront framework this repo is built on. The package name is `@vsf-enterprise/bigcommerce-theme` at version `2.0.0`, and it requires Node `>=16` (`package.json:2-6`).

The UI is **Nuxt 2** (`nuxt` `^2.17.3`) on **Vue 2.6.14** (`package.json:80` and the `vue` resolution at `package.json:96`). Nuxt renders the first HTML on the Node server, then the browser takes over. Shared server-to-browser state uses two helpers from `@nuxtjs/composition-api` (`^0.31.0`). **`useAsync`** runs a function during that first server render and reuses the result in the browser so the page does not fetch twice. **`ssrRef`** is a reactive value whose contents are serialised into the HTML and restored on the client, so a search result computed on the server is the same object the visitor then filters.

When the customer is ready to pay, checkout is handed to `brompton-cornerstone` (the BigCommerce Stencil theme). This repo still owns cart, login, order confirmation, and the server middleware that checkout calls back into.

Key libraries on this commit: `@vue-storefront/nuxt` `~2.8.0`, `@vsf-enterprise/bigcommerce-api` `^6.1.1`, `@bloomreach/spa-sdk` and `@bloomreach/vue-sdk` `^17.1.1`, `@pinia/nuxt` `^0.1.9`, `algoliasearch` `^4.22.1`, `@adyen/adyen-web` `^5.70.0`, `@nuxtjs/gtm` `^2.4.0`, and `axios` `0.28.0` (`package.json:56-93`).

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

Local development runs Nuxt and `node middleware.js` together (`package.json:15`). In production, `publicRuntimeConfig` points the browser at `API_BASE_URL` and server rendering at `SSR_MIDDLEWARE_URL`. Outside production both fall back to `http://localhost:8181/` (`nuxt.config.js:291-298`).

### 2.1 Middleware server runtime (Express) — verified at `brompton-vsf` @ `0a1b0d17` (BS-4038)

The middleware is a production Express server, not build tooling. The API image `.vuestorefrontcloud/docker/api.Dockerfile` starts from `node:22` (line 1), runs `yarn install --update-checksums` and `yarn build` (line 134, no `--frozen-lockfile`), and its entrypoint is `node middleware.js` (line 138). `middleware.js:1-28` calls `createServer({ integrations })` from `@vue-storefront/middleware` (a direct dependency, `package.json:70`, locked at 4.2.0), swaps the built-in CORS handler by reaching into `app._router.stack` (lines 13-20, an Express 4 internal that Express 5 removed), and listens on port 8181. Inside the installed package, `createServer` mounts `express.json()` (which is body-parser), `cookie-parser`, `cors`, and the routes `/:integrationName/:extensionName?/:functionName` for GET and POST plus `/healthz`; it never sets `trust proxy` (`node_modules/@vue-storefront/middleware/lib/index.cjs.js`, 4.2.0, read from the local install).

Express comes only transitively: one lock entry `express@^4.17.1, express@^4.18.1` resolves to 4.18.2 (`yarn.lock:6968-7003`), requested by `@vue-storefront/middleware` (runtime), `@vue-storefront/core` via `@vue-storefront/cache` (types only, the core runtime bundle does not import Express), and `@lhci/cli` (devDependency). `package.json:111` pins `body-parser` to 1.20.3 in `resolutions`, so Express's own `body-parser "1.20.1"` request is overridden. Two files use Express outside the package: `integrations/src/adyen/adyenService.ts:2` and `integrations/src/verification/verificationService.ts:17` import the `Request` type only, and `plugins/body-parser.js:1-5` requires `body-parser` and `express` directly but nothing registers it (it is not in `nuxt.config.js` `plugins` or `serverMiddleware`). Nuxt's own `serverMiddleware` is only `server-middleware/bot-blocker.js` (`nuxt.config.js:61-63`), which runs on Nuxt's connect stack, not Express.

The middleware routes are exercised only by the `integrations/test/*` suites, which call `createServer` and drive it with `supertest`; they run in `.github/workflows/middleware-tests.yml:26-38` (`yarn coverage` in `integrations/`). The root `yarn test` (`jest.config.js:21-25`, `.github/workflows/jest.yml`) covers components, pages, and `tests/unit` only.

---

## 3. Directory Map

### 3.1 Eleven storefronts

`StorefrontName` lists eleven markets: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). Locales are `en-BE`, `de-DE`, `es-ES`, `fr-FR`, `en-GB`, `it-IT`, `ja-JP`, `nl-NL`, `en-SG`, and `en-US` (`types/storefront/index.ts:15-26`). There is no separate Global locale. The Global channel reuses `en-GB` and sets `eCommDisabled: true`, which turns off shop features such as search and basket on that channel (`storefronts.config.ts:178-185`). Japan is explicitly `eCommDisabled: false` (`storefronts.config.ts:194-202`).

`storefronts.config.ts` is imported by `nuxt.config.js` and published on `publicRuntimeConfig.storefronts` (`nuxt.config.js:3`, `nuxt.config.js:291-293`). Host lookup keys are environment variables such as `UK_PUBLIC_CHANNEL_HOST`. The `default` entry and the hard-coded `localhost:3000` entry both resolve to the United States channel unless `LOCALHOST_ISO_CODE` overrides the locale (`storefronts.config.ts:7-15`, `storefronts.config.ts:214-223`).

### 3.2 Routes and plugins

`nuxt.config.js` `extendRoutes` registers product (`/p/:id/:slug/`), category (`/c/...`), account (`/my-brompton`), login, checkout login, order confirmation, blog, bike registration, register, and forgot-password, then a catch-all `/*` that renders `pages/_.vue` (`nuxt.config.js:150-236`). Store Finder routes are pushed only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`: `/find-a-store` and child `/find-a-store/stores/:id`, both pointing at `pages/StoreFinder/StoreFinder.vue` (`nuxt.config.js:238-250`). `sortRoutes` runs after that push (`nuxt.config.js:253`).

Nuxt plugins, in order, include BigCommerce, Bloomreach Vue SDK, and the built middleware plugins for Salesforce, bike registration, CycleScheme, back-in-stock, store contact, subscription, verification, Adyen, Exponea, and test ride (`nuxt.config.js:69-90`). There is no `env: {}` block in this file. The only webpack `DefinePlugin` entry is `process.VERSION` (`nuxt.config.js:319-326`).

Top-level page files are `Blog.vue`, `BlogArticle.vue`, `ForcePasswordChange.vue`, `KlarnaFAQs.vue`, `MyAccount.vue`, `Rakuten.vue`, `robots.txt.vue`, and `_.vue`. Page directories are `BikeRegistration`, `Category`, `Checkout`, `ForgotPassword`, `Login`, `MyAccount`, `OrderConfirmation`, `Product`, `Register`, `StoreFinder`, and `UpdatePassword`.

### 3.3 Composables

Directories under `composables/` on this commit:

`useAdyen`, `useArticles`, `useAuthRedirect`, `useBackInStock`, `useBikeRegistration`, `useBloomreach`, `useBloomreachVsfConfig`, `useBrand`, `useCart`, `useCategory`, `useChannel`, `useConfiguration`, `useCurrency`, `useCustomSSRRef`, `useExponea`, `useExponeaStartup`, `useFacetsState`, `useFilters`, `useFromText`, `useGTM`, `useGuestWishlist`, `useHostedCheckout`, `useHreflang`, `useInventoryCheck`, `useLogger`, `useMedia`, `useNorthbeamPixel`, `useOrder`, `useOrderProducts`, `usePlpMerchandising`, `useProduct`, `useRandem`, `useResetPassword`, `useReview`, `useSearch`, `useStoreFinder`, `useSubscription`, `useUiHelpers`, `useUiState`, `useUser`, `useUserShipping`, `useVerification`, `useWishlist`.

`useBloomreachVsfConfig` loads the Bloomreach document whose identifier is `vue-storefront/config`, using the current channel's `brChannel` (`composables/useBloomreachVsfConfig/index.ts:23-35`).

Each settings group in that document is wired in the same PR as the feature that shows it: an interface in `types/bloomreach/VueStorefrontConfigBR.ts`, a field on the `bloomreachVsfConfig` Pinia store, a `storeToRefs` entry and a `load()` assignment, a mock in `tests/__mocks__/bloomreachVsfConfig.mock.ts`, and an inline fallback in the component that reads it, with no shared reader and no log (BS-498, BS-1134, BS-1367, BS-1519). BS-3801's PR #1830 (open on 2026-11-25) adds the tenth group, `testRideFormConfig`, this way (`composables/useBloomreachVsfConfig/index.ts:71-82` @ `7bb3969e`); see [book-a-test-ride.md](../domain/book-a-test-ride.md).

`useRandem` calls Randem with `baseURL` `NUXT_ENV_RANDEM_RETAIL_API_URL` and header `x-randem-application-id` from `NUXT_ENV_RANDEM_RETAIL_API_KEY` (`composables/useRandem/index.ts:9-17`). `findNearestStores` is `GET /distance/nearby` (`composables/useRandem/index.ts:81-87`). `findStoreByLocationId` is `GET /location/:id` (`composables/useRandem/index.ts:96-101`).

`useStoreFinder` keeps the raw nearby response in `ssrRef` key `sf_findNearestStoresResponse` and the filtered list in `sf_results` (`composables/useStoreFinder/index.ts:24-25`). The search sends `measure: 'mi'` and `radius: 300` (`composables/useStoreFinder/index.ts:44-48`). The first search runs inside `useAsync`, seeded from `storeFinderDefaultLocations` for the current storefront name (`composables/useStoreFinder/index.ts:63-68`).

Accreditation labels come from the Randem attribute `Level__c` (`composables/useStoreFinder/types/index.ts:6`, read in `getStoreAccreditationLevel` at `composables/useStoreFinder/helpers/index.ts:20-26`).

`useLogger` maps `NODE_ENV` `production` and `prod` to verbosity `error`, which replaces `info`, `warn`, and `debug` with empty functions (`composables/useLogger/index.ts:21-23`, `composables/useLogger/index.ts:56-63`, `composables/useLogger/index.ts:81-84`).

### 3.4 Server middleware (`integrations/src/`)

Integration folders: `adyen`, `auth`, `backInStock`, `bikeRegistration`, `cycleScheme`, `exponea`, `helpers`, `jobRad`, `monitor`, `orders`, `salesforce`, `service`, `storeContact`, `subscription`, `testRide`, `utils`, `verification`.

`integrations/src/index.ts` exports the core middleware services (registration, login, hosted checkout, inventory check, orders, BigCommerce GraphQL, Northbeam, categories, Trustpilot). It does not export Salesforce or test ride. Those are separate middleware entries in `middleware.config.js`, each with a Nuxt plugin listed in section 3.2, except JobRad.

`SalesforceAPI.login` and `SalesforceAPI.getArticle` are the only methods on the Salesforce client (`integrations/src/salesforce/salesforceService.ts:61-81`). The Nuxt integration surface exposes `getArticle` (`integrations/src/salesforce/index.ts:6-8`).

`TestRideService` asks the test-ride API for the next enquiry number with `POST test-ride/enquiry`, then sends the dealer email through Bloomreach Engage with campaign name `Try Brompton Test Ride Dealer Email` (`integrations/src/testRide/testRideService.ts:41-74`). The HTTP client base URL is `testRideApiUrl` from middleware configuration, not a Randem store-list call (`integrations/src/testRide/testRideService.ts:27-34`).

JobRad is registered as a middleware integration at `middleware.config.js:220-226`, and `integrations/src/jobRad/nuxt/plugin.ts` exists, but `nuxt.config.js` never loads `integrations/dist/jobRad/nuxt/plugin`. CycleScheme is loaded both ways (`nuxt.config.js:83` and `middleware.config.js:197-198`).

---

## 4. Traps verified on this commit

1. **Junction radius env name did not match the code (removed in `5c262cf7`).** On `0a068e28` deploy injected `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS` while the helper read `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS`, so All Stores used the `40233` fallback. PR #1821 deleted the radius, the metafield read, and both build arguments, and `getFilteredStores` now sorts every filter by distance (`composables/useStoreFinder/helpers/index.ts:87` @ `5c262cf7`). The lesson still applies to any new `process.env` read, because `nuxt.config.js` has no `env` map. See [ADR-001](../decisions/ADR-001-nearest-store-order.md).

2. **Store Finder routes are flag-gated.** If `NUXT_ENV_STORE_FINDER_ENABLED` is not the string `true`, `/find-a-store` is not registered and the catch-all `/*` renders `pages/_.vue` (`nuxt.config.js:232-250`).

3. **Nearby search is a 300 mile circle, and the unit string is `mi`.** `useStoreFinder` passes `measure: 'mi'` and `radius: 300` (`composables/useStoreFinder/index.ts:44-48`). This is not a country-wide store query.

4. **Salesforce in this repo reads knowledge articles.** `getArticle` is the read method (`integrations/src/salesforce/salesforceService.ts:81`). There is no store-list or store write-back method on that class.

5. **Global is a real storefront with commerce switched off.** `eCommDisabled: true` and locale `en-GB` (`storefronts.config.ts:178-185`). Localhost defaults to the United States (`storefronts.config.ts:214-216`).

6. **Production logs drop info and warn.** `useLogger` (`composables/useLogger/index.ts:21-23`, `:56-63`).

7. **Find a Store sheet phrases (working tree, not on this commit).** [ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md) updates six language files and two display lookups. The store-type value and the booking bike value stay English. Cite `brompton-vsf` @ `0a068e28` + working tree (BS-1461) — `StoreFinderForm.vue:66-71` and `StoreFinderContactFormField.vue:39`. Do not attribute those lines to `0a068e28`.

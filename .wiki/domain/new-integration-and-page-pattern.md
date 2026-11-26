---
category: domain
repos:
  - brompton-vsf
  - brompton-integrations
verifiedCommit:
  - brompton-vsf@5ab9b7b6
  - brompton-integrations@43eb1f18
verifiedOn: 2026-11-26
status: provisional
tickets:
  - "[[BS-4055]]"
systems:
  - "[[Algolia]]"
---
# How a new page and backend lookup are added today (recon for BS-4055)

> **Verified**: `brompton-vsf` @ `5ab9b7b6` (origin/dev), `brompton-integrations` @ `43eb1f18` (origin/dev). Read 2026-11-26.

- **Page route**: explicit routes are pushed in `nuxt.config.js` (`router.extendRoutes`, e.g. `/bike-registration` at `:207-209`, `/find-a-store` behind `NUXT_ENV_STORE_FINDER_ENABLED` at `:238-249`); anything else falls to `/*` -> `pages/_.vue` (Bloomreach `dynamic-page-container`, `pages/_.vue:1-2`). Bloomreach components map from `components/cms/page` auto-import (`nuxt.config.js:64-67`) and `layouts/default.vue:197-203`.
- **Page copy config**: `composables/useBloomreachVsfConfig/index.ts:21-85` loads one document `vue-storefront/config` per channel (`brChannel`) and copies named groups (`bikeRegistrationPageConfig`, `formConfig`, ...) into a Pinia store; a new page needs a new group added in the composable, the store and `types/bloomreach`.
- **Backend call**: composable -> `$vsf['$bikeRegistration'].api.*` (`composables/useBikeRegistration/index.ts`) -> Alokai middleware integration registered in `middleware.config.js:182-191` and `nuxt.config.js:82` plugin -> `integrations/src/bikeRegistration/*` (axios, env `BIKE_REGISTRATION_*`, env vars also listed in `.github/workflows/deploy-vue-storefront-cloud.yml`).
- **Lambda fronting**: `integrations/src/testRide/testRideService.ts:41-56` POSTs to an API Gateway Lambda defined in `brompton-integrations` `testride/template.yaml` (nodejs22.x, API key).
- **Retry precedent**: only `fetchCustomerWithRetry` (`integrations/src/auth/loginService.ts:112`, 6 attempts, 250 ms) and Salesforce `getArticle` re-login retry (`salesforceService.ts:81-118`); no generic retry helper or `axios-retry`.
- **Not present**: no battery passport, QR, PDF, or OIDC code in any repo (only `SPEC_Battery` Algolia facet).

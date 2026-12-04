---
category: invariant
repos:
  - brompton-vsf
  - external
verifiedCommit:
  - brompton-vsf@0a068e28
verifiedOn: 2026-11-11
status: current
tickets:
  - "[[BS-1461]]"
  - "[[BS-3799]]"
  - "[[BS-3801]]"
  - "[[BS-3803]]"
  - "[[BS-3813]]"
  - "[[BS-4037]]"
systems:
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[Randem Retail]]"
decisions:
  - "[[ADR-001-nearest-store-order]]"
  - "[[ADR-002-find-a-store-sheet-phrases]]"
---
# System Invariants & Cross-System Contracts (`cross-system-contracts.md`)

- **Scope**: `brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`, Salesforce, Randem Retail, Bloomreach CMS/Engage, BigCommerce
- **Last Verified**: `2026-10-26` for the BS-1461 copy-vs-value addendum (working tree on `brompton-vsf` `dev` @ `0a068e28`, full `0a068e281f008dd6860dc5165d2b8417fcaded02`). Invariants 1–8 were last re-read on `2026-10-23`. The GTM hygiene line was extended on `2026-11-10` on `brompton-vsf` `origin/dev` @ `dfd7c6d8` (BS-3813 test ride events carry no PII), and the Junction radius trap and list order were re-read on `origin/dev` @ `5c262cf7` in the `2026-11-11` lint.

> **DevOps ownership** is its own page: [devops-ownership.md](devops-ownership.md) lists which paths DevOps owns or shares in each repo, and how the skills, guards, and dashboard enforce it.

> **Karpathy Rule 3 & Spec Invariant Mandate**: Every Technical Analysis (`/tech-spec`) and code change (`/implement`) must preserve these cross-system contracts. If a Jira ticket assumes a behavior that violates one of these invariants, flag it immediately as a **Bucket B Feasibility Mismatch**.

Invariants 1–4 were re-read against Find a Store on this commit. Randem, Salesforce, and Bloomreach were not called live. The older citation `c95612fb` is retired. Two claims from that citation were wrong on this tree: the nearby measure string is `'mi'`, not `'miles'`, and the filtered list is the `ssrRef` key `sf_results` (returned as `results`), not a separate ref named only `results`.

---

## Invariant 1: Store Data Source & Write-Back Ceiling (Salesforce vs. Randem Retail)
- **Contract**:
  - `brompton-vsf` has **no** Salesforce store-list read endpoint and **no** Salesforce store write-back endpoint. The class in `integrations/src/salesforce/salesforceService.ts` is `SalesforceAPI`. `login` (`salesforceService.ts:61-79`) and `getArticle` (`salesforceService.ts:81-128`) are its only remote methods. `integrations/src/salesforce/index.ts:5-8` exposes only `getArticle`, for Knowledge Articles.
  - All store lists in `brompton-vsf` come from **Randem Retail** via `useRandem.findNearestStores` (`composables/useRandem/index.ts:81-94`), which calls `axios.get('/distance/nearby', { params })` using `baseURL: process.env.NUXT_ENV_RANDEM_RETAIL_API_URL` and header `x-randem-application-id` set from `NUXT_ENV_RANDEM_RETAIL_API_KEY` (`useRandem/index.ts:9-17`). The store finder passes `params` as query fields, not a JSON body.
  - Salesforce store fields are synced upstream into Randem and arrive inside each Randem store object's `attributes: Array<{ name: string, value: string }>` (`composables/useRandem/types/index.ts:46-68`).
- **Implication for Tickets**:
  - When a Jira story says *"consume participating stores from the Salesforce store API"*, it means reading the Salesforce attributes already present on the Randem `/distance/nearby` response.
  - When a story says *"log the exclusion so the data can be fixed in Salesforce"*, the website can only log the store ID and reason to the console (`console.error` / `Logger.error`); it cannot write anything back to Salesforce automatically.

---

## Invariant 2: Store Attribute Semantics & Case Sensitivity
- **Contract**:
  - **`Test_Ride__c`**: Indicates a store participates in test rides. Must be compared **case-insensitively** (`value.toLowerCase() === 'true'`, `composables/useStoreFinder/helpers/index.ts:49-51`), because the details spec uses `'TRUE'` (`StoreFinderDetails.spec.ts:115-130`).
  - **`Show_Email_on_COM__c`**: Controls whether the website is permitted to expose/use the store's email on `brompton.com`. The Book a Test Ride button requires this attribute and `Test_Ride__c` both to lowercase to `'true'` (`helpers/index.ts:96-99` @ `5c262cf7`). The Contact Store button is hidden when the value lowercases to `'false'` (`StoreFinderDetails.vue:126` @ `5c262cf7`). A store can have a populated `emailAddress` while `Show_Email_on_COM__c` is `'false'` or missing, and conversely can have `Show_Email_on_COM__c === 'true'` while `emailAddress` is blank. The test-ride and contact overlays also require `emailAddress` before they render.
  - **`Show_on_Dealer_Locater__c`**: When the value lowercases to `'false'`, `getFilteredStores` (`helpers/index.ts:71-73`) hides the store from `/find-a-store`. A missing attribute does not hide the store. The helper spec locks `'FALSE'` as hidden and `'TRUE'` as kept.
  - **Bike-Line Flags (`C_Line_Dealer__c`, etc.)**: `getFilteredStores` treats a non-wildcard bike type as “this attribute lowercases to `'true'`” (`helpers/index.ts:89-91` @ `5c262cf7`; was `:109-111` @ `0a068e28`). The finder does not call a stock or demo-bike endpoint, so these flags are not live demo-bike availability.
  - **Store Type (`Level__c` vs. numeric `storeType`)**: Each Randem store record has both a numeric `storeType` (`useRandem/types/index.ts:51`) and a `Level__c` attribute. Customer-facing store type labels (`Brompton Junction Store`, `Gold Retailer`, `Retailer`, etc.) **always** come from `Level__c` via `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) and `storeAccreditations` (`assets/index.ts:183-220`), never from numeric `storeType`. The finder does not read `storeType`.

---

## Invariant 3: Geographic Query Ceiling (300-Mile Circle vs. Country Market)
- **Contract**:
  - `useRandem.findNearestStores` only accepts `{ latitude, longitude, radius, measure }` where `measure` is `'km' | 'mi'` (`composables/useRandem/types/index.ts:70-75`).
  - `useStoreFinder` always queries a **300-mile circle** (`radius: 300`, `measure: 'mi'`) around either the searched point or the storefront's single default city in `storeFinderDefaultLocations` (`composables/useStoreFinder/index.ts:44-48`, `composables/useStoreFinder/assets/index.ts:4-181`). Examples: New York for `United States`, London for `United Kingdom` and `Global`, Valencia for `Spain`. The string `'miles'` is not sent.
  - No country parameter is sent to Randem, and `getFilteredStores` does not filter by the store's `country` field. The country dropdown only restricts Google Places autocomplete.
- **Implication for Tickets**:
  - An empty result from `findNearestStores` proves **"no flagged store within 300 miles of the searched point"**, **not** *"this country/market has zero flagged stores"* (critical in large geographies like the United States).
  - This radius and measure were read from source. Randem was not called live, so this page does not claim a captured HTTP response.

---

## Invariant 4: Nuxt 2 SSR Hydration State & Shared Caller Isolation
- **Contract**:
  - `useStoreFinder` (`composables/useStoreFinder/index.ts:20-26`) stores the unfiltered Randem nearby response in `ssrRef` under key `sf_findNearestStoresResponse`. **`ssrRef`** is the Nuxt 2 reactive value serialised from the Node render into the browser so the client does not re-fetch on first load. The filtered and sorted array is a second `ssrRef`, key `sf_results`, returned to callers as `results` (`index.ts:25` and `52`).
  - `pages/StoreFinder/StoreFinder.vue` reads the composable's `results` (the `sf_results` ref). `StoreFinderResults.vue` does not call the composable; it renders a `results` prop passed from the page (`StoreFinderResults.vue:34-42`). `StoreFinderMap.vue` renders a `storeFinderResults` prop (`StoreFinderMap.vue:24-27`).
  - The initial search runs inside `useAsync` under key `sf_useAsync` (`index.ts:63-76`). **`useAsync`** runs during the server render and reuses that result in the browser. Later searches from the form run in the browser. If the address is unchanged, `findNearestStores` is not called again.
- **Implication for Tickets**:
  - Never mutate `sf_findNearestStoresResponse` in place. Write the filtered array to `sf_results`.
  - Never alter `getFilteredStores` or `checkTestRidesAvailableAtStore` for a test-ride-form-only requirement unless `/find-a-store` or `StoreFinderDetails.vue` is explicitly meant to change too. Both pages share those helpers.
  - A second page that needs a store search builds its own refs and calls `useRandem().findNearestStores` itself, never `useStoreFinder()`: a search there would rewrite `sf_results` and change the Find a Store list. The test ride request page is the worked example (`brompton-vsf` `origin/dev` @ `243cf204` — `composables/useTestRideLocation/index.ts:13-15`, `:40-46`; BS-3803, PR #1838).
  - Check `error.value.findNearestStores` before passing a response to `getParticipatingTestRideStores` or any filter that turns `undefined` into `[]`, or a failed Randem request reads as "no shops near you" (`useTestRideLocation/index.ts:52-53` @ `243cf204`, `BS-3799#C2`).

---

## Invariant 5: Production Logger Filtering & SSR vs. Browser Console
- **Contract**:
  - `useLogger` (`composables/useLogger/index.ts:21-23`, `56-63`, `81-84`) sets the active log level to `'error'` when `NODE_ENV` is `production` or `prod`, and discards `'info'` and `'warn'`.
  - `useStoreFinder` does not log itself. `useRandem.findNearestStores` logs failures with `Logger.error` (`useRandem/index.ts:89`). Because the initial search runs inside `useAsync` on the server (`composables/useStoreFinder/index.ts:63-76`) and later visitor searches call Axios in the browser, those error logs go to **Node server stdout** on the first load and to the **visitor's browser console** on a later search.
  - `NODE_ENV=test` maps to level `none` (`composables/useLogger/index.ts:15-16`, `:65-71`), which replaces even `Logger.error` with a no-op. A Jest test that asserts a log line must mock `~/composables/useLogger`, or the assertion sees nothing. Module-level `reactive` state (`useUiState`) and `ssrRef` state (`useStoreFinder`) also persist between `it()` blocks in one file, so tests reset them. Verified against `BS-3799` and `BS-3801` specs (`brompton-vsf` @ `0a068e28`).

---

## Invariant 6: Environment Variable Mapping Trap (`NUXT_ENV_*` vs. `process.env.*`)
- **Contract**:
  - In `brompton-vsf`, `Dockerfile` and CI workflows set `NUXT_ENV_*` variables (for example, `NUXT_ENV_STORE_FINDER_ENABLED` in `.github/workflows/deploy-vue-storefront-cloud.yml`).
  - If application code reads `process.env.FOO` (without `NUXT_ENV_`), Nuxt will **only** inline it for client and server bundles if `nuxt.config.js` explicitly maps `FOO: process.env.NUXT_ENV_FOO` inside an `env` block. This `nuxt.config.js` has no `env` block.
  - **Former trap, removed**: on `0a068e28` the Junction radius read `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS`, which no `env` block mapped from the deployed `NUXT_ENV_` name, so the `40233` fallback applied. PR #1821 (`5c262cf7`) deleted the constant, the metafield read, and the deploy and Dockerfile arguments. The general rule above still holds for any new `process.env` read.

---

## Invariant 7: Multi-Market (11 Storefronts), Bloomreach Config & GDPR/GTM Hygiene
- **11 Storefronts**: All storefront logic must support `Belgium`, `France`, `Germany`, `Global`, `Italy`, `Japan`, `Netherlands`, `Singapore`, `Spain`, `United Kingdom`, and `United States` (`types/storefront/index.ts:1-13`). Find a Store picks one default city per name from `storeFinderDefaultLocations`.
- **Bloomreach Config**: Customer-facing strings in the Bloomreach document `vue-storefront/config` are loaded per channel by `useBloomreachVsfConfig` (`composables/useBloomreachVsfConfig/index.ts:35-48`). On this commit that loader does **not** fall back to a UK English document when a key is missing. A 502 or 503 logs a warning and leaves the in-memory defaults; other errors call `Logger.error` (`index.ts:70-77`). Find a Store’s own headings and empty state use Vue i18n `$t`, not this document. The test-ride and contact overlays do read `marketingSignUpCheckboxLabel` from it.
  - **Exception, the test ride request page (BS-3801, PR #1830 open, `brompton-vsf` @ `7bb3969e`)**: `pages/TestRide/TestRide.vue:48-55` reads six `testRideFormConfig` fields, each with a hardcoded English fallback, and writes **no log** when a field or the whole group is missing. The developer chose that on 22 Nov 2026 (BS-3812 discussion Q9) to follow the house pattern every earlier config group uses: an inline fallback in the component and no log, as in BS-1134's `CheckoutLogin.vue` (`checkoutLoginPageConfig.bannerDesktopText || $t("Brompton secure checkout")`). The earlier spec's shared reader with a logged UK fallback was dropped. The group was present only on the US test channel on 22 Nov, so every other market shows the code sentences today. The `load()` line copies `heroImage` without `sanitizeHtmlValue`, which would encode `&` in the image address, and sanitizes `whatToExpectItems` with `ul` and `li` added (`composables/useBloomreachVsfConfig/index.ts:71-82` @ `7bb3969e`). Every consuming ticket wires its own fields this way; there is no shared reader composable and no separate config-code ticket. Details: [book-a-test-ride.md](../domain/book-a-test-ride.md) (2026-11-25 stow note).
- **Customer-service chat lives in GTM, not in the repo (BS-3803, 2026-12-02)**: `brompton-vsf` @ `d685695f` contains no chat code. On `www.brompton.com` and `/find-a-store` (read in a browser on 2 Dec 2026), a custom HTML tag in GTM container `GTM-K3LGPKX` loads Salesforce Messaging for In-App and Web (`bromptonbikesdealers.my.site.com/ESWWebsiteMessaging1751180584033/assets/js/bootstrap.min.js`), calls `embeddedservice_bootstrap.init("00D8d000001EcDQ", "Website_Messaging", …)`, and sends `SiteURL` and `BrowserLanguage` as hidden pre-chat fields. A page opens the chat with `window.embeddedservice_bootstrap.utilAPI.launchChat()`, but it must check that the function exists first, because GTM can fail to load it.
  > [!unverified] Whether the tag fires on `/find-a-store/test-ride` and on the storefronts other than the UK, and whether consent gates it, was not checked (2026-12-02)
- **Test ride store-search copy is `$t`, not Bloomreach (BS-3803, 2026-12-02)**: translation sheet v1.9 on BS-3812 marks the store selector rows "Language file/hardcode". The area sentence, the postcode hint, the not-found error and Load more are `lang/*.js` keys, and the existing `Search` key is reused. Sentences with links use the `<i18n path>` slot pattern (`components/brompton/organisms/ProductBackInStockForm/ProductBackInStockForm.vue:45-48` @ `d685695f`).
- **GDPR / GTM Analytics Hygiene**: Locator events `store_search`, `filter_click`, and `cta_click` (`composables/useGTM/events/index.ts:304-309`, `345-370`) do not include customer name, email, or phone. The test-ride overlay’s existing `book_a_test_ride_form` event does push `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:242-253`). New locator events must not copy that payload. The four BS-3813 test ride builders follow that rule: on `brompton-vsf` `origin/dev` @ `dfd7c6d8` (`composables/useGTM/events/index.ts:312-340`), `test_ride_cta_click`, `test_ride_bar_impression`, `test_ride_bar_action` and `test_ride_request_submitted` carry only `source`, `page_type`, `action`, `store_id`, `models` and `storefront`, with no name, email or phone, hashed or raw. Only `test_ride_cta_click` is pushed today, from `StoreFinderDetails.vue:147`.

---

## Invariant 8: Book a Test Ride Enquiry Ceiling

Restored from the parallel Tier B extract in [book-a-test-ride.md](../domain/book-a-test-ride.md). This is the booking boundary, not the locator search.

- **Contract**:
  - There is no `/find-a-store/test-ride` route on `origin/dev` @ `d2a7a8fb`. BS-3801's PR #1830 (open, `7bb3969e`) adds it as a request page whose Send Request button does not submit yet; until BS-3804 wires a submit, this ceiling is unchanged. The shop product page links to `/find-a-store`. The form is the `StoreFinderBTRF` overlay on `/find-a-store/stores/:id`.
  - `TestRideService.sendBookTestRideEmail` calls `getNextEnquiryId` before Joi validation (`integrations/src/testRide/testRideService.ts:61-70`). `getNextEnquiryId` posts to `test-ride/enquiry` and reads `response.data.value`, then pads it to six digits. Production ids are that number. Other environments prefix the upper-case env name (`testRideService.ts:41-54`). A rejected body has already consumed a counter value.
  - The dealer email is the Bloomreach Engage campaign `Try Brompton Test Ride Dealer Email` (`testRideService.ts:72-74`). Engage customer and dealer events run only when that method returns `is_valid` (`StoreFinderBTRF.vue:212-228`). The overlay still closes and pushes `book_a_test_ride_form` when `error.sendBookTestRideEmail` is null, including when the middleware returns `{ is_valid: false }` without throwing (`StoreFinderBTRF.vue:231-255`).
  - This path does not write the enquiry to Salesforce.
- **Implication for Tickets**:
  - A story that wants the product page itself to book a ride, or the website to write the enquiry back to Salesforce, is a new contract. The full call list is in the book-a-test-ride domain page.

---

## Invariant 9: BigCommerce SDK Value Imports Ship the Server Client to the Browser (BS-4037)

Re-read on `brompton-vsf` `origin/dev` @ `0a1b0d17` on `2026-12-01`.

- **Contract**:
  - `@vsf-enterprise/bigcommerce-api` (the private Alokai package for BigCommerce) is a server-side API client, but client code imports runtime values from it: `COOKIE_KEY_CART_ID` in `composables/useCart/index.ts:2-6` and `CartIncludeEnum` in `composables/useCart/helpers/index.ts:2-8`. A type-only import is erased at build time, but a value import makes webpack 4 bundle the whole package for the browser.
  - The package's `lib/index.es.js:1` imports `jsonwebtoken` for customer-cookie signing. `jsonwebtoken` → `jws` → `jwa` requires Node `crypto`, so webpack 4 bundles `crypto-browserify` (with `elliptic`, `pbkdf2`, `sha.js` and `cipher-base`) into the shared client vendor chunk of every page. BS-4037 gate 4 found it in both the legacy and modern builds of untouched `0a1b0d17`.
- **Implication for Tickets**:
  - A CVE in any package under `jsonwebtoken` or `crypto-browserify` reaches customers' browsers on all 11 storefronts, so rate its severity as client-side code, not build-time tooling. Details and versions: [runtime-versions.md](runtime-versions.md) invariant 4.
  - New client code should import only types from `@vsf-enterprise/bigcommerce-api`, or copy the constant it needs. Moving the two existing values out would drop the crypto stack from the browser bundle; that is a separate, unticketed change.

---

## Find a Store domain addendum

Facts below are specific to the locator on `dev` @ `0a068e28`. The full flow is [find-a-store.md](../domain/find-a-store.md). They sit beside invariant 8 and are not extra numbered contracts.

- **Routes that exist**: `/find-a-store` (`name: 'store-finder'`) and `/find-a-store/stores/:id` (`name: 'store-finder-details'`), both rendering `pages/StoreFinder/StoreFinder.vue`, and only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` (`nuxt.config.js:238-250`).
- **Route that does not exist**: `/find-a-store/test-ride`. There is no page file for it on `dev` (BS-3801's PR #1830, open on 2026-11-25, adds `pages/TestRide/TestRide.vue` as a sibling route; see invariant 8). Test ride and contact are overlays (`StoreFinderBTRF`, `StoreFinderCF`) mounted in the map column of the same page. Booking starts at `sendBookTestRideEmail` / `sendTestRideEvent`, not at `GET /distance/nearby`.
- **Direct store links**: `findSelectedStoreHook` uses the current `sf_results` when the id is already there, otherwise `GET /location/{id}`. A miss sets HTTP 404 (`pages/StoreFinder/StoreFinderUtils.ts:18-53`). `useCustomSSRRef` keys that hook as `finder-ssr-ref` or `details-ssr-ref`.
- **Channel metafields** used by the finder, after `ConfigurationService` flattens `camelCase(namespace) + pascalCase(key)` onto the config store: `storeJunctionPriorityRadius`, `storeTestRideStoreTypeEnabled`, `storeBikeHireDockStoreTypeEnabled`. The raw BigCommerce namespace and key strings are not hardcoded in the finder.
- **Filter sentinels**: the Test Rides dropdown filters on `Test_Ride__c`, not on `Level__c === 'Test Rides'`. Electric Bike Retailers filters on `Electric_Bike_Dealer__c`. `Electric Only` has a map marker and no dropdown row.
- **Distance text vs request measure**: the UI prints Randem’s `distanceText` as received. The UK Playwright scenario expects kilometre strings such as `9.28 km` while the request code sends `measure: 'mi'`. That disagreement is in the repo. It was not resolved with a live call.
- **List order vs the agreed order**: on `5c262cf7` every filter sorts by numeric `distance` alone (`helpers/index.ts:87`), and shops at equal distance keep Randem's order. [ADR-001](../decisions/ADR-001-nearest-store-order.md) agrees on `distance`, then `storeName` in the storefront locale. The name tie-break is not in `5c262cf7`. The shared list is still `ssrRef` key `sf_results`. Map pins stay on latitude and longitude.
- **Visible finder copy vs stored identity** ([ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md), working tree on top of `0a068e28`, not committed): Vue i18n falls back to `en-GB` (`i18n.config.ts:63`). Belgium `en-BE` loads `en.js` (`i18n.config.ts:41-45`). The bike-type option may show a translated name, and search still receives `bikeType.value`. The booking option may show a translated label, and `:value="option"` keeps the English string in the dealer email and in `bike_type`. The store-type option value stays the English `name`. Japanese `As soon as possible` is copied by `i18n.t` into the enquiry's preferred date and time (`StoreFinderBTRF.vue:190-192`), so a dictionary edit of that key changes the stored string. The Bloomreach article `find-a-store-page-container` and `marketingSignUpCheckboxLabel` do not read these language files.

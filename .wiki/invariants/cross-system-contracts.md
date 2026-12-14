---
category: invariant
repos:
  - brompton-vsf
  - external
verifiedCommit:
  - brompton-vsf@9d3af1fe
verifiedOn: 2026-12-10
status: current
tickets:
  - "[[BS-1461]]"
  - "[[BS-3799]]"
  - "[[BS-3801]]"
  - "[[BS-3803]]"
  - "[[BS-3813]]"
  - "[[BS-4037]]"
  - "[[BS-4040]]"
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
- **Last Verified**: `2026-12-10`, every `brompton-vsf` citation on this page re-read on `origin/dev` @ `9d3af1fe` (`9d3af1fe98d315e59bf79e08601e1139adcc557f`), which includes the Book a Test Ride request page (BS-3801, BS-3802, BS-3803, BS-3804) and the Junction pinning removal (PR #1821). Where a line was re-read earlier on another commit, the citation names that commit. Randem, Salesforce, Bloomreach and Engage were not called live.

> **DevOps ownership** is its own page: [devops-ownership.md](devops-ownership.md) lists which paths DevOps owns or shares in each repo, and how the skills, guards, and dashboard enforce it.

> **Karpathy Rule 3 & Spec Invariant Mandate**: Every Technical Analysis (`/tech-spec`) and code change (`/implement`) must preserve these cross-system contracts. If a Jira ticket assumes a behavior that violates one of these invariants, flag it immediately as a **Bucket B Feasibility Mismatch**.

Invariants 1–4 were re-read against Find a Store and the test ride request page on `9d3af1fe`. The older citation `c95612fb` is retired. Two claims from that citation were wrong on this tree: the nearby measure string is `'mi'`, not `'miles'`, and the filtered list is the `ssrRef` key `sf_results` (returned as `results`), not a separate ref named only `results`.

---

## Invariant 1: Store Data Source & Write-Back Ceiling (Salesforce vs. Randem Retail)
- **Contract**:
  - `brompton-vsf` has **no** Salesforce store-list read endpoint and **no** Salesforce store write-back endpoint. The class in `integrations/src/salesforce/salesforceService.ts` is `SalesforceAPI`. `login` (`salesforceService.ts:61-79`) and `getArticle` (`salesforceService.ts:81-128`) are its only remote methods. `integrations/src/salesforce/index.ts:5-8` exposes only `getArticle`, for Knowledge Articles.
  - All store lists in `brompton-vsf` come from **Randem Retail** via `useRandem.findNearestStores` (`composables/useRandem/index.ts:82-95`), which calls `axios.get('/distance/nearby', { params })` using `baseURL: process.env.NUXT_ENV_RANDEM_RETAIL_API_URL`, header `x-randem-application-id` set from `NUXT_ENV_RANDEM_RETAIL_API_KEY`, and a timeout from `NUXT_ENV_RANDEM_RETAIL_API_TIMEOUT` that defaults to 10000 ms (`useRandem/index.ts:9-17`). Both the store finder and the test ride request page pass `params` as query fields, not a JSON body.
  - Salesforce store fields are synced upstream into Randem and arrive inside each Randem store object's `attributes: Array<{ name: string, value: string }>` (`composables/useRandem/types/index.ts:50-72`).
- **Implication for Tickets**:
  - When a Jira story says *"consume participating stores from the Salesforce store API"*, it means reading the Salesforce attributes already present on the Randem `/distance/nearby` response.
  - When a story says *"log the exclusion so the data can be fixed in Salesforce"*, the website can only log the store ID and reason to the console (`console.error` / `Logger.error`); it cannot write anything back to Salesforce automatically.

---

## Invariant 2: Store Attribute Semantics & Case Sensitivity
- **Contract**:
  - **`Test_Ride__c`**: Indicates a store participates in test rides. Must be compared **case-insensitively**: `hasAttribute` lowercases the stored value before comparing it with `'true'` (`composables/useStoreFinder/helpers/index.ts:53-55`), because the details spec uses `'TRUE'` (`StoreFinderDetails.spec.ts:246-262`, `:264-283`).
  - **`Show_Email_on_COM__c`**: Controls whether the website is permitted to expose/use the store's email on `brompton.com`. `checkTestRidesAvailableAtStore` requires this attribute and `Test_Ride__c` both to lowercase to `'true'` (`helpers/index.ts:100-103`). The Book a Test Ride button on `/find-a-store` uses it (`StoreFinderDetails.vue:135`), and so does the test ride request page, through `getParticipatingTestRideStores` (`helpers/index.ts:105-108`). The Contact Store button is hidden when the value lowercases to `'false'` (`StoreFinderDetails.vue:133`, `:82`). A store can have a populated `emailAddress` while `Show_Email_on_COM__c` is `'false'` or missing, and conversely can have `Show_Email_on_COM__c === 'true'` while `emailAddress` is blank. The Find a Store overlay renders only when `emailAddress` is set (`StoreFinderBTRF.vue:178`). The request page does not check it when listing shops: a participating shop with a blank `emailAddress` still appears in the list, and Send Request then shows the "no store" error instead of sending (`TestRide.vue:542-545`).
  - **`Show_on_Dealer_Locater__c`**: When the value lowercases to `'false'`, `getFilteredStores` (`helpers/index.ts:72`) hides the store from `/find-a-store`. A missing attribute does not hide the store. The helper spec locks `'FALSE'` as hidden and `'TRUE'` as kept (`tests/unit/composables/useStoreFinder/helpers.spec.ts:200-215`). The test ride request page does not call `getFilteredStores` (`useTestRideLocation/index.ts:81`), so this flag and the `Level__c` check do not hide a shop there. The two pages can disagree about the same shop.
  - **Bike-Line Flags (`C_Line_Dealer__c`, etc.)**: `getFilteredStores` treats a non-wildcard bike type as “this attribute lowercases to `'true'`” (`helpers/index.ts:93-95`; `:89-91` @ `5c262cf7`; `:109-111` @ `0a068e28`). The request page applies the same rule to the models the customer ticks: `filterStoresBySelectedModels` maps each Bloomreach option label to a bike-type attribute by the Find a Store bike type names, and a label with no match excludes nothing (`helpers/index.ts:110-136`). Neither page calls a stock or demo-bike endpoint, so these flags are not live demo-bike availability.
  - **Store Type (`Level__c` vs. numeric `storeType`)**: Each Randem store record has both a numeric `storeType` (`useRandem/types/index.ts:55`) and a `Level__c` attribute. Customer-facing store type labels (`Brompton Junction Store`, `Gold Retailer`, `Retailer`, etc.) **always** come from `Level__c` via `getStoreAccreditationLevel` (`helpers/index.ts:24-31`) and `storeAccreditations` (`assets/index.ts:183-220`), never from numeric `storeType`. The finder does not read `storeType`.

---

## Invariant 3: Geographic Query Ceiling (300-Mile Circle vs. Country Market)
- **Contract**:
  - `useRandem.findNearestStores` only accepts `{ latitude, longitude, radius, measure }` where `measure` is `'km' | 'mi'` (`composables/useRandem/types/index.ts:74-79`).
  - `useStoreFinder` always queries a **300-mile circle** (`radius: 300`, `measure: 'mi'`) around either the searched point or the storefront's single default city in `storeFinderDefaultLocations` (`composables/useStoreFinder/index.ts:36-42`, `:56-67`, `composables/useStoreFinder/assets/index.ts:4-181`). The test ride request page asks the same question with its own copy of the numbers (`composables/useTestRideLocation/index.ts:65-70`) and starts from the same default city (`:21`, `:95-99`). Examples: New York for `United States`, London for `United Kingdom` and `Global`, Valencia for `Spain`. The string `'miles'` is not sent.
  - No country parameter is sent to Randem, and `getFilteredStores` does not filter by the store's `country` field. The country dropdown only restricts Google Places autocomplete (`StoreFinderForm.vue:171`). The request page has no country dropdown. Its device-location search runs only when the geocoded country is one of `storeFinderCountries` (`useTestRideLocation/index.ts:122-127`), and a failure leaves the storefront city in place.
- **Implication for Tickets**:
  - An empty result from `findNearestStores` proves **"no flagged store within 300 miles of the searched point"**, **not** *"this country/market has zero flagged stores"* (critical in large geographies like the United States).
  - This radius and measure were read from source. Randem was not called live, so this page does not claim a captured HTTP response.

---

## Invariant 4: Nuxt 2 SSR Hydration State & Shared Caller Isolation
- **Contract**:
  - `useStoreFinder` (`composables/useStoreFinder/index.ts:17-18`) stores the unfiltered Randem nearby response in `ssrRef` under key `sf_findNearestStoresResponse`. **`ssrRef`** is the Nuxt 2 reactive value serialised from the Node render into the browser so the client does not re-fetch on first load. The filtered and sorted array is a second `ssrRef`, key `sf_results`, returned to callers as `results` (`index.ts:18`, written at `:45`, returned at `:75`).
  - `pages/StoreFinder/StoreFinder.vue` reads the composable's `results` (the `sf_results` ref) as `storeFinderResults` (`StoreFinder.vue:130-134`). `StoreFinderResults.vue` does not call the composable; it renders a `results` prop passed from the page (`StoreFinderResults.vue:34-42`, passed at `StoreFinder.vue:33`, `:59`). `StoreFinderMap.vue` renders a `storeFinderResults` prop (`StoreFinderMap.vue:24-27`).
  - The initial search runs inside `useAsync` under key `sf_useAsync` (`index.ts:56-69`). **`useAsync`** runs during the server render and reuses that result in the browser. Later searches from the form run in the browser. If the address, store type and bike type are all unchanged, `findNearestStores` is not called again (`index.ts:27-34`).
- **Implication for Tickets**:
  - Never mutate `sf_findNearestStoresResponse` in place. Write the filtered array to `sf_results`.
  - Never alter `getFilteredStores` or `checkTestRidesAvailableAtStore` for a test-ride-form-only requirement unless `/find-a-store` or `StoreFinderDetails.vue` is explicitly meant to change too. Both pages share those helpers.
  - A second page that needs a store search builds its own refs and calls `useRandem().findNearestStores` itself, never `useStoreFinder()`: a search there would rewrite `sf_results` and change the Find a Store list. The test ride request page is the worked example, now on `brompton-vsf` `origin/dev` @ `9d3af1fe` (`composables/useTestRideLocation/index.ts:11-14`, `:20`, `:23-28`; BS-3803, PR #1838). A spec reads `TestRide.vue` as text and fails if it names `useStoreFinder`, `StoreFinderMap`, `StoreFinderBTRF`, `StoreFinder.vue` or `useLogger` (`pages/TestRide/TestRide.spec.ts:592-601`).
  - Check `error.value.findNearestStores` before passing a response to `getParticipatingTestRideStores` or any filter that turns `undefined` into `[]`, or a failed Randem request reads as "no shops near you". The request page does: a failed search sets the message `requestFailed`, keeps the previous area and shops, and returns before filtering (`useTestRideLocation/index.ts:74-78`, `BS-3799#C2`).
  - Sort order is not shared. Find a Store still sorts by `distance` alone (`helpers/index.ts:91`). The request page sorts its shops with `compareStoresByDistanceThenName`, nearer first and then A to Z by `storeName` in the storefront locale (`useTestRideLocation/index.ts:81-82`, `composables/useStoreFinder/helpers/nearestStoreOrder.ts:7-20`), which is the order [ADR-001](../decisions/ADR-001-nearest-store-order.md) agrees. That comparator has no caller outside the request page.

---

## Invariant 5: Production Logger Filtering & SSR vs. Browser Console
- **Contract**:
  - `useLogger` (`composables/useLogger/index.ts:13-27`, `:56-64`, `:81-84`) sets the active log level to `'error'` when `NODE_ENV` is `production` or `prod`, and discards `'info'`, `'warn'` and `'debug'`.
  - `useStoreFinder` does not log itself. `useRandem.findNearestStores` logs failures with `Logger.error` (`useRandem/index.ts:90`). Because the initial search runs inside `useAsync` on the server (`composables/useStoreFinder/index.ts:56-69`) and later visitor searches call Axios in the browser, those error logs go to **Node server stdout** on the first load and to the **visitor's browser console** on a later search. The test ride request page runs its search in the browser only (`useTestRideLocation/index.ts:65-70`) and logs through the same `useRandem` call.
  - `NODE_ENV=test` maps to level `none` (`composables/useLogger/index.ts:14-15`, `:65-72`), which replaces even `Logger.error` with a no-op. A Jest test that asserts a log line must mock `~/composables/useLogger`, or the assertion sees nothing. Module-level `reactive` state (`useUiState`) is shared by every test in one file, so its spec closes the five flags it touches in `beforeEach` (`tests/unit/composables/useUiState/useUiState.spec.ts:4-23`).

---

## Invariant 6: Environment Variable Mapping Trap (`NUXT_ENV_*` vs. `process.env.*`)
- **Contract**:
  - In `brompton-vsf`, `Dockerfile` and CI workflows set `NUXT_ENV_*` variables (for example, `NUXT_ENV_STORE_FINDER_ENABLED` in `.github/workflows/deploy-vue-storefront-cloud.yml:169` and `:251`, and as `ARG` and `ENV` in `.vuestorefrontcloud/docker/Dockerfile:77`). `NUXT_ENV_RANDEM_RETAIL_API_URL`, `_KEY` and `_TIMEOUT` follow the same path (workflow `:162-164` and `:243-245`, `Dockerfile:70-72` and `:147-149`).
  - If application code reads `process.env.FOO` (without `NUXT_ENV_`), Nuxt will **only** inline it for client and server bundles if `nuxt.config.js` explicitly maps `FOO: process.env.NUXT_ENV_FOO` inside an `env` block. This `nuxt.config.js` has no `env` block, and every `process.env` read in `composables/`, `pages/`, `components/` and `stores/` on `9d3af1fe` is either a `NUXT_ENV_*` name or `NODE_ENV`.
  - **The middleware is a second env path.** The Alokai middleware (the Node API server that runs `integrations/`) reads plain names from `middleware.config.js` at run time, so they need no `NUXT_ENV_` prefix but do need an `ARG` and `ENV` in `.vuestorefrontcloud/docker/api.Dockerfile` and a line in the deploy workflow. The test ride service gets `TEST_RIDE_EMAIL_TEMPLATE_ID`, `TEST_RIDE_API_URL` and `TEST_RIDE_API_KEY` that way (`middleware.config.js:276-281`, `api.Dockerfile:59-61` and `:119-121`, workflow `:338-340` and `:406-408`). `TestRideCoonfiguration` also has an optional `testRideApiTimeout` that `TestRideService` honours (`integrations/src/testRide/types.ts:38-43`, `testRideService.ts:23-25`), but `middleware.config.js` never passes it and no `TEST_RIDE_API_TIMEOUT` appears in the workflow or either Dockerfile, so the enquiry-number call always uses the 10000 ms default.
  - **Former trap, removed**: on `0a068e28` the Junction radius read `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS`, which no `env` block mapped from the deployed `NUXT_ENV_` name, so the `40233` fallback applied. PR #1821 (`5c262cf7`) deleted the constant, the metafield read, and the deploy and Dockerfile arguments, and none of those names is in `9d3af1fe`. The general rule above still holds for any new `process.env` read.

---

## Invariant 7: Multi-Market (11 Storefronts), Bloomreach Config & GDPR/GTM Hygiene
- **11 Storefronts**: All storefront logic must support `Belgium`, `France`, `Germany`, `Global`, `Italy`, `Japan`, `Netherlands`, `Singapore`, `Spain`, `United Kingdom`, and `United States` (`types/storefront/index.ts:1-13`). Find a Store picks one default city per name from `storeFinderDefaultLocations`.
- **Bloomreach Config**: Customer-facing strings in the Bloomreach document `vue-storefront/config` are loaded per channel by `useBloomreachVsfConfig` (`composables/useBloomreachVsfConfig/index.ts:23`, `:36`, `:46-49`). On this commit that loader does **not** fall back to a UK English document when a key is missing. A 502 or 503 logs a warning and leaves the in-memory defaults; other errors call `Logger.error` (`index.ts:83-89`). Find a Store’s own headings and empty state use Vue i18n `$t`, not this document. The Find a Store test-ride overlay reads `marketingSignUpCheckboxLabel` and `testRideDetailsConsentLabel` from the `formConfig` group (`StoreFinderBTRF.vue:173`, getters in `stores/bloomreachVsfConfig.ts:42-44`, written by `index.ts:64-68`).
  - **Exception, the test ride request page (BS-3801, merged, `brompton-vsf` `origin/dev` @ `9d3af1fe`)**: the page reads the `testRideFormConfig` group, and six of its fields have a hardcoded English fallback (`inlineCardHeading`, `inlineCardBody`, `heading`, `storeHeading`, `contactHeading`, `sendRequestLabel`, `pages/TestRide/TestRide.vue:447-455`). `intro`, `crmSignup` and the three model boxes have no fallback and render empty or not at all (`:451`, `:456`, `:473-490`). The page writes **no log** when a field or the whole group is missing, and a spec fails if `TestRide.vue` imports `useLogger` (`TestRide.spec.ts:592-601`). The developer chose that on 22 Nov 2026 (BS-3812 discussion Q9) to follow the house pattern every earlier config group uses: an inline fallback in the component and no log, as in BS-1134's `CheckoutLogin.vue` (`checkoutLoginPageConfig.bannerDesktopText || $t("Brompton secure checkout")`). The model selector exists only when the group exists: `hasModelSelector` is `!!testRideFormConfig.value`, so a market without the group shows no way to choose a model and sends the bike type `Not Sure` (`TestRide.vue:299`, `:473`, `:548`). The earlier spec's shared reader with a logged UK fallback was dropped. The group was present only on the US test channel on 22 Nov, so every other market shows the code sentences today. In `load()` the group is spread as received, so `heroImage` is not sanitised, while `whatToExpectItems` and the optional `termsAndConditionsModalContent` pass through `sanitizeHtml` with its default options (`composables/useBloomreachVsfConfig/index.ts:72-82`). **Trap**: line 76 reads `whatToExpectItems.value` without a guard, so a group that exists but lacks `whatToExpectItems` throws a `TypeError` inside `load()`. The catch then calls `Logger.error` and `testRideFormConfig` keeps its previous value (`:83-90`), even though the type marks the field required (`types/bloomreach/VueStorefrontConfigBR.ts:139`). Every consuming ticket wires its own fields this way; there is no shared reader composable and no separate config-code ticket. Details: [book-a-test-ride.md](../domain/book-a-test-ride.md) (2026-11-25 stow note).
- **Customer-service chat lives in GTM, not in the repo (BS-3803, 2026-12-02)**: `brompton-vsf` `origin/dev` @ `9d3af1fe` contains no chat code: no non-spec `.vue`, `.ts`, `.js` or `.html` file mentions `embeddedservice` or `launchChat`, and the only trace is the type declaration `embedded_svc` (`types/index.ts:112`). On `www.brompton.com` and `/find-a-store` (read in a browser on 2 Dec 2026), a custom HTML tag in GTM container `GTM-K3LGPKX` loads Salesforce Messaging for In-App and Web (`bromptonbikesdealers.my.site.com/ESWWebsiteMessaging1751180584033/assets/js/bootstrap.min.js`), calls `embeddedservice_bootstrap.init("00D8d000001EcDQ", "Website_Messaging", …)`, and sends `SiteURL` and `BrowserLanguage` as hidden pre-chat fields. The plan on 2 Dec was that a page opens the chat with `window.embeddedservice_bootstrap.utilAPI.launchChat()` after checking the function exists. As built, the request page does not call it: the no-shop sentence has no link and no button, and the spec only stubs `launchChat` to prove that (`TestRide.spec.ts:107`, `:119-127`).
  > [!unverified] Whether the tag fires on `/find-a-store/test-ride` and on the storefronts other than the UK, and whether consent gates it, was not checked (2026-12-02)
- **Test ride store-search copy is `$t`, not Bloomreach (BS-3803, 2026-12-02)**: translation sheet v1.9 on BS-3812 marks the store selector rows "Language file/hardcode". On `9d3af1fe` the postcode field and Search button use `$t` (`TestRide.vue:63-64`, `:74`), the not-found and error lines use `$t(messageKey)` (`:83`), and "Load more stores" is asserted in the store list spec (`TestRideStoreList.spec.ts:42`). The existing `Search` key is reused. Sentences with links use the `<i18n path>` slot pattern (`TestRide.vue:31`, `:193-203`; `components/brompton/organisms/ProductBackInStockForm/ProductBackInStockForm.vue:45-49`).
- **GDPR / GTM Analytics Hygiene**: Locator events `store_search`, `filter_click`, and `cta_click` (`composables/useGTM/events/index.ts:304-310`, `:375-380`, `:390-401`) do not include customer name, email, or phone. The test-ride overlay’s existing `book_a_test_ride_form` event does push `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:290-301`). New locator events must not copy that payload. The four BS-3813 test ride builders follow that rule (`composables/useGTM/events/index.ts:312-340`): `test_ride_cta_click`, `test_ride_bar_impression`, `test_ride_bar_action` and `test_ride_request_submitted` carry only `source`, `page_type`, `action`, `store_id`, `models` and `storefront`, with no name, email or phone, hashed or raw. On `9d3af1fe` only `test_ride_cta_click` is pushed through a builder, from `StoreFinderDetails.vue:171`. The product page pushes a raw `test_ride_click` event (`Product.vue:1026`), and the request page's submit pushes no GTM event at all (`TestRide.vue:529-587` has no `dataLayerPush`), so `test_ride_request_submitted` has no caller yet.

---

## Invariant 8: Book a Test Ride Enquiry Ceiling

Restored from the parallel Tier B extract in [book-a-test-ride.md](../domain/book-a-test-ride.md). This is the booking boundary, not the locator search.

- **Contract**:
  - Two surfaces send a test ride request, both on `brompton-vsf` `origin/dev` @ `9d3af1fe`. The `StoreFinderBTRF` overlay on `/find-a-store/stores/:id` is one. The other is the request page `/find-a-store/test-ride` (route `test-ride-request`, `nuxt.config.js:251-255`, registered only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`, `:238`), whose submit shipped with BS-3804 (PRs #1837 and #1846): `pages/TestRide/TestRide.vue:529-587` validates the form, refuses to send when the chosen shop has no `emailAddress` (`:542-545`), calls `sendBookTestRideEmail` with `As soon as possible` as date and time (`:547-560`), and calls `sendTestRideEvent` only when the response has `is_valid` (`:563-584`). The product page links to `/find-a-store`, and for bikes also to the request page (`Product.vue:353-368`). Before BS-3801 this route did not exist (`origin/dev` @ `d2a7a8fb`).
  - `TestRideService.sendBookTestRideEmail` calls `getNextEnquiryId` before Joi validation (`integrations/src/testRide/testRideService.ts:61-70`). `getNextEnquiryId` posts to `test-ride/enquiry` and reads `response.data.value`, then pads it to six digits. Production ids are that number. Other environments prefix the upper-case env name (`testRideService.ts:41-59`). A rejected body has already consumed a counter value, and that is still true on `9d3af1fe` (`:64-66`); BS-3805 is meant to reorder it.
  - The dealer email is the Bloomreach Engage campaign `Try Brompton Test Ride Dealer Email` (`testRideService.ts:72-74`). Engage customer and dealer events (`sendTestRideEvent`: customer and dealer property updates, the `test_ride_enquiry` and `test_ride_dealer_request` events, and consent events, `testRideService.ts:103-239`) run only when that method returns `is_valid` (`StoreFinderBTRF.vue:260-277`, `TestRide.vue:563-584`). The overlay still closes and pushes `book_a_test_ride_form` when `error.sendBookTestRideEmail` is null, including when the middleware returns `{ is_valid: false }` without throwing (`StoreFinderBTRF.vue:279-304`). The request page shows its error line instead, and nothing on success (`TestRide.vue:562-566`, `:586`).
  - A failed or invalid `sendTestRideEvent` is invisible to the customer on both surfaces: `useRandem.sendTestRideEvent` catches the error, logs it and stores it in `error.value.sendTestRideEvent` (`composables/useRandem/index.ts:172-189`), and neither page reads it, so the dealer email has gone out but Engage has no record. One cause is the country: the customer's country is taken from the shop (`country: store.country`, `TestRide.vue:575`; `StoreFinderBTRF.vue:267`), and `getValidCountryName` throws unless the channel metafield `storeCountryName` is set or the country is in `countryList` (`useRandem/index.ts:145-156`).
  - The overlay also records a **declined** consent: when the customer submits without ticking the details consent, `sendTestRideConsentDeclinedEvent` writes a `reject` consent event to Engage once per email, and the form does not send (`StoreFinderBTRF.vue:216-233`, `useRandem/index.ts:158-170`, `testRideService.ts:251-310`). The request page has no equivalent call (`TestRide.vue` does not reference it).
    > [!unverified] The consent category `test_ride_details` is marked TODO in code and has not been confirmed with the Engage owners (`testRideService.ts:289-290`) (2026-12-10)
  - This path does not write the enquiry to Salesforce: `TestRideService` calls only the Engage service and the enquiry-number API, and has no Salesforce import (`testRideService.ts:1-9`, `:43`, `:72`, `:239`).
- **Implication for Tickets**:
  - A story that wants the product page itself to book a ride, or the website to write the enquiry back to Salesforce, is a new contract. A story that changes the order of enquiry number and validation, or what the customer sees when the Engage call fails, must change `TestRideService` and both callers together. The full call list is in the book-a-test-ride domain page.

---

## Invariant 9: BigCommerce SDK Value Imports Ship the Server Client to the Browser (BS-4037)

Found on `brompton-vsf` `origin/dev` @ `0a1b0d17` on `2026-12-01`; the two value imports and the package entry line were re-read on `9d3af1fe` (local `node_modules`) on `2026-12-10`.

- **Contract**:
  - `@vsf-enterprise/bigcommerce-api` (the private Alokai package for BigCommerce) is a server-side API client, but client code imports runtime values from it: `COOKIE_KEY_CART_ID` in `composables/useCart/index.ts:2-6` and `CartIncludeEnum` in `composables/useCart/helpers/index.ts:2-8`. A type-only import is erased at build time, but a value import makes webpack 4 bundle the whole package for the browser.
  - The package's `lib/index.es.js:1` imports `jsonwebtoken` for customer-cookie signing. `jsonwebtoken` → `jws` → `jwa` requires Node `crypto`, so webpack 4 bundles `crypto-browserify` (with `elliptic`, `pbkdf2`, `sha.js` and `cipher-base`) into the shared client vendor chunk of every page. BS-4037 gate 4 found it in both the legacy and modern builds of untouched `0a1b0d17`.
- **Implication for Tickets**:
  - A CVE in any package under `jsonwebtoken` or `crypto-browserify` reaches customers' browsers on all 11 storefronts, so rate its severity as client-side code, not build-time tooling. Details and versions: [runtime-versions.md](runtime-versions.md) invariant 4.
  - New client code should import only types from `@vsf-enterprise/bigcommerce-api`, or copy the constant it needs. Moving the two existing values out would drop the crypto stack from the browser bundle; that is a separate, unticketed change.

---

## Invariant 10: The Header Flag Depends on a Native Image Binary in the Alokai Linux Image (BS-4040)

Found on `brompton-vsf` `origin/dev` @ `d685695f` on `2026-12-02` and re-read on `f3c56780` on `2026-12-14`; the sharp 0.35.6 lines come from commit `47578e7d` (draft PR brompton-vsf #1852, not merged).

- **Contract**:
  - `@nuxt/image` sits in `modules` (`nuxt.config.js:116`), so the live storefront server mounts the IPX image proxy at `/_ipx`, and the proxy loads sharp, a native library, on the first image request. The header flag `<nuxt-img :src="/icons/flags/<storefront>.webp" width="24" height="24">` (`CountrySelector.vue:11-16` on `f3c56780`) goes through it on every page of all 11 storefronts, as do the 404 images and the registered-bike photo. BigCommerce and Bloomreach images use full URLs and bypass it, because the module's `domains` list is empty.
  - From sharp 0.33 on (0.35.6 after BS-4040), the native binary is not downloaded by an install script. It arrives as optional packages chosen by `os`, `cpu` and `libc`, so `yarn.lock` must hold `@img/sharp-linux-x64` and `@img/sharp-libvips-linux-x64` even when the lock was written on Windows or macOS. The Alokai image's plain `yarn install` (`.vuestorefrontcloud/docker/Dockerfile:168`) keeps optional packages.
- **Implication for Tickets**:
  - If the Linux binary is missing or fails to load, every `/_ipx` image returns 500 while pages still render, so the header flag disappears on all markets at once. No unit test sees it (Jest stubs `NuxtImg`) and a local Windows or macOS smoke cannot prove the Linux binary. A UAT check of the header flag is the release gate for any change to sharp, ipx, `@nuxt/image` or the Docker base image.
  - A lockfile conflict settled by taking one side can drop those `@img/sharp-*` entries; BS-4040 contract C1 asks whoever merges second to check them. Versions and history: [runtime-versions.md](runtime-versions.md) invariant 4.

> [!unverified] The sharp 0.35.6 Linux binary has not yet run in the Alokai image (2026-12-14)

---

## Find a Store domain addendum

Facts below are specific to the locator on `origin/dev` @ `9d3af1fe`. The full flow is [find-a-store.md](../domain/find-a-store.md). They sit beside invariant 8 and are not extra numbered contracts.

- **Routes that exist**: `/find-a-store` (`name: 'store-finder'`) and `/find-a-store/stores/:id` (`name: 'store-finder-details'`), both rendering `pages/StoreFinder/StoreFinder.vue`, and `/find-a-store/test-ride` (`name: 'test-ride-request'`) rendering `pages/TestRide/TestRide.vue`, only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` (`nuxt.config.js:238-256`).
- **Overlays versus the request page**: the finder still books through overlays (`StoreFinderBTRF`, `StoreFinderCF`) mounted in the map column of `/find-a-store`. The request page is a separate route that shares only the store helpers and the Randem client with the finder (see invariants 4 and 8). Booking starts at `sendBookTestRideEmail` / `sendTestRideEvent`, not at `GET /distance/nearby`.
- **Direct store links**: `findSelectedStoreHook` uses the current `sf_results` when the id is already there, otherwise `GET /location/{id}`. A miss sets HTTP 404 (`pages/StoreFinder/StoreFinderUtils.ts:18-53`). `useCustomSSRRef` keys that hook as `finder-ssr-ref` or `details-ssr-ref` (`StoreFinder.vue:147`, `composables/useCustomSSRRef/index.ts:19`).
- **Channel metafields** used by the finder, after `ConfigurationService` flattens `camelCase(namespace) + pascalCase(key)` onto the config store: `storeTestRideStoreTypeEnabled` and `storeBikeHireDockStoreTypeEnabled` (`StoreFinderForm.vue:118-119`). `storeJunctionPriorityRadius` was removed with the Junction pinning (PR #1821) and is no longer read anywhere on `9d3af1fe`. The raw BigCommerce namespace and key strings are not hardcoded in the finder.
- **Filter sentinels**: the Test Rides dropdown filters on `Test_Ride__c`, not on `Level__c === 'Test Rides'` (`composables/useStoreFinder/helpers/index.ts:76-78`). Electric Bike Retailers filters on `Electric_Bike_Dealer__c` (`:80-82`). `Electric Only` has a map marker (`assets/index.ts:200-202`) and no dropdown row.
- **Distance text vs request measure**: the UI prints Randem’s `distanceText` as received. The UK Playwright scenario expects kilometre strings such as `9.28 km` (`e2e/spec/storeFinder/storeFinder.spec.ts:13-16`) while the request code sends `measure: 'mi'` (`useStoreFinder/index.ts:38`). That disagreement is in the repo. It was not resolved with a live call.
- **List order vs the agreed order**: every Find a Store filter sorts by numeric `distance` alone (`helpers/index.ts:91`), and shops at equal distance keep Randem's order. [ADR-001](../decisions/ADR-001-nearest-store-order.md) agrees on `distance`, then `storeName` in the storefront locale. The name tie-break exists as `compareStoresByDistanceThenName` (`helpers/nearestStoreOrder.ts:7-20`) and only the test ride request page calls it (`useTestRideLocation/index.ts:81-82`), so `/find-a-store` does not yet follow the ADR. The shared list is still `ssrRef` key `sf_results`. Map pins stay on latitude and longitude.
- **Visible finder copy vs stored identity** ([ADR-002](../decisions/ADR-002-find-a-store-sheet-phrases.md), now on `origin/dev` @ `9d3af1fe`): Vue i18n falls back to `en-GB` (`i18n.config.ts:63`). Belgium `en-BE` loads `en.js` (`i18n.config.ts:41-45`). The bike-type option shows a translated name, and search still receives `bikeType.value` (`StoreFinderForm.vue:64-72`). The booking option shows a translated label, and `:value="option"` keeps the English string in the dealer email and in `bike_type` (`StoreFinderContactFormField.vue:39`). The store-type option value stays the English `name` (`StoreFinderForm.vue:52-58`). Japanese `As soon as possible` is copied by `i18n.t` into the enquiry's preferred date and time on both surfaces (`StoreFinderBTRF.vue:238-240`, `TestRide.vue:547-559`; the Japanese string is `lang/ja.js:521`), so a dictionary edit of that key changes the stored string. The Bloomreach article `find-a-store-page-container` (`StoreFinder.vue:85`) and `marketingSignUpCheckboxLabel` do not read these language files.

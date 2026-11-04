# BS-3803 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, and Red-Green steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier L).
> **Specification Basis**: Final agreed requirements (7 GREEN / 0 RED). The 15 Oct 2026 product confirmation replaces the acceptance-criterion line that forbids a permission prompt.

Verified against `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 2026-10-14) and re-checked on 4 Nov 2026 at `origin/dev` @ `724f0182`, where local `HEAD` matches. Randem, Google, and Bloomreach were not called live. `pages/TestRide/TestRide.vue` is **not** on either commit. BS-3801's spec is the contract for that file. This story fills it after that story lands. The BS-3799 helper `getParticipatingTestRideStores` exists on the local, unpushed branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (`composables/useStoreFinder/helpers/index.ts:121-124`) and is not on `origin/dev`.

---

## 1. Executive Summary

- **Ticket**: `BS-3803` — Request form: location, map and store selection
- **Target Repository**: `brompton-vsf` (Alokai / Vue Storefront 2 on Nuxt 2, the storefront that renders the first HTML on the server and then continues in the browser)
- **Verified Against**: branch `dev` @ `0a068e28`
- **Dev Total SPs**: `5.0` · **Complexity Tier**: `L`
- **Specification Basis**: Final agreed requirements. No open product question on this story.
- **One-sentence outcome**: The Closest store section of `/find-a-store/test-ride` (the heading customers see is "Closest store") asks for location permission, lists four participating shops at a time on a map that selects a shop in place, and leaves Find a Store's shared list and map alone.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This section does not send the request, email a dealer, or take an enquiry number. The page shell is BS-3801. Which shops participate is BS-3799. The Junction label, and removing the Junction pinning on `/find-a-store` itself (decided 4 Nov 2026), stay on BS-3800. Model choice is BS-3802. Sending the form is BS-3804.

---

## 2. System Invariants & Cross-System Contracts

1. **Store list comes from Randem, not Salesforce**: The page calls `useRandem().findNearestStores`, which is `GET /distance/nearby` (`composables/useRandem/index.ts:81-94`). Params are `{ latitude, longitude, measure: 'km' | 'mi', radius }` (`composables/useRandem/types/index.ts:70-75`). This page sends `measure: 'mi'` and `radius: 300`, the same pair `useStoreFinder` sends (`composables/useStoreFinder/index.ts:44-48`). Salesforce in this repo only logs in and reads knowledge articles (`integrations/src/salesforce/index.ts:5-8`). Salesforce flags arrive already copied onto each shop's `attributes` array.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useRandem/index.ts:81-94`, `composables/useStoreFinder/index.ts:44-48`
2. **Do not reuse the Find a Store filter**: `getFilteredStores` (`composables/useStoreFinder/helpers/index.ts:59-114`) also applies the dealer-locator gate, drops an unknown accreditation, and on All Stores pins Junction shops inside `DEFAULT_JUNCTION_PRIORITY_RADIUS`. `checkTestRidesAvailableAtStore` (`helpers/index.ts:116-119`) requires `Test_Ride__c` and `Show_Email_on_COM__c` and does **not** require a non-empty `emailAddress`. Participating shops are BS-3799's helper `getParticipatingTestRideStores`: Test ride flag true and show-email flag true, compared case-insensitively. BS-3799 withdrew the missing-email exclusion, so a shop with a blank `emailAddress` stays on the list. This page never renders that email. Customer-facing accreditation stays `Level__c` via `getStoreAccreditationLevel` (`helpers/index.ts:20-27`). These cards do not show that label. Numeric `storeType` stays unused.
3. **Do not write the shared finder refs**: `useStoreFinder` (`composables/useStoreFinder/index.ts:9`) stores `sf_selectedLocation`, `sf_selectedStoreType`, `sf_selectedBikeType`, `sf_findNearestStoresResponse`, `sf_results`, and `sf_showNoResultsFoundError` (`index.ts:20-26`). The first search runs in `useAsync` under key `sf_useAsync` (`index.ts:63-76`). `ssrRef` is the Nuxt 2 value carried from the server render into the browser. `useAsync` runs once on the server and is reused in the browser. A missing geometry still assigns both shared lists to `null`, then writes the selected location and sets `sf_showNoResultsFoundError`, and can push a store-search event (`index.ts:28-32` and `:55-60`). It does not return early. The only production caller is `pages/StoreFinder/StoreFinder.vue:134`. This page must not call `useStoreFinder()`.
4. **A second `useRandem()` call does not share the finder loader**: `loading` is created once per `useRandem()` call (`useRandem/index.ts:22`). Destructure only `findNearestStores`. Do not call `sendBookTestRideEmail` or `sendTestRideEvent` from that same return. A failure logs `Logger.error('useRandem/findNearestStores', err)` and returns `undefined` (`index.ts:88-90`).
5. **Empty circle is not an empty country**: The nearby call does not send a country. When the customer declines the prompt, or the browser cannot provide a place, the page searches `storeFinderDefaultLocations` for that storefront, which is one city. The United States starts at New York and Japan at Tokyo (`composables/useStoreFinder/assets/index.ts:4-181`), so a shop far from that city stays hidden until the customer types a place. Belgium, the Netherlands, and Singapore fit inside 300 miles, and the circle can include a shop across a border.
6. **No new GTM payload**: Locator events do not carry customer name, email, or phone. `book_a_test_ride_form` does push `hashed_em`, `hashed_phone_no`, and `dealer_email` (`components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:242-253`). This section pushes no event.
7. **Bloomreach loader does not fall back to UK English**: `useBloomreachVsfConfig` loads `vue-storefront/config` for the current channel and does not substitute a UK document (`composables/useBloomreachVsfConfig/index.ts:35-48` and `:70-77`). UK English for the three new sentences lives in this page.

`navigator.geolocation` exists only in the browser. The first search runs in `onMounted`, not inside `useAsync`. The list is held in ordinary refs. The server render of the Closest store section has no shops. That avoids painting the usual city and then swapping it after the prompt.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Product confirmed the permission prompt on 15 Oct 2026. Four cards and Load more are the 14:20 acceptance criteria. Distance rules for the public finder belong to BS-3800. David Tidy decided on 4 Nov 2026 that the Junction pinning is removed. That does not block this page. The page shell is BS-3801. The participating rule is BS-3799. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` and `.wiki/invariants/cross-system-contracts.md` cite the finder. Graphify on `.scratch/graphify/vsf` shows `useStoreFinder()` only from `StoreFinder.vue`. Live read on `0a068e28` confirmed there is no `pages/TestRide/TestRide.vue` and no `testRidePageConfig`. On 4 Nov 2026 `origin/dev` @ `724f0182` still has neither, and `getParticipatingTestRideStores` exists only on BS-3799's local branch @ `0d0c3677`. |
| 3. Existing Composable / Service | Reuse `findNearestStores`, `getStoreAddress` (`helpers/index.ts:5-13`), `distanceText`, `storeFinderDefaultLocations`, `storeFinderCountries`, and the Google `Loader` options in `StoreFinder.vue:163-168`. Do not call `useStoreFinder.search`. |
| 4. Platform Native | `onMounted` plus ordinary `ref`s. Geolocation is a browser API. No `ssrRef` key beginning `sf_`. |
| 5. Installed Package | `@googlemaps/js-api-loader` is already imported by `StoreFinder.vue:103`. Places, Geocoder, and Advanced Markers are already used by the finder form and map. |
| 6. Minimal Extension | None on shared files. Optional props on `StoreFinderMap` were rejected: its spec uses `objectContaining`, so a new key would stay green and would still change `/find-a-store`. |
| 7. New Logic | `useTestRideLocation`, `TestRideStoreList`, and `TestRideStoreMap`, each with its own spec. |

**Chosen approach**: BS-3801 creates an empty Closest store section and an empty map region `#test-ride-map`. This story fills that section with its own location state, its own four-card list, and its own map. Find a Store keeps today's constructor, camera, card links, and popup navigation. The refinement brief suggested `gestureHandling: 'cooperative'`. The acceptance criterion also says drag pans the map. Cooperative handling turns a one-finger drag into a page scroll, so this map sets `scrollwheel: false` and `gestureHandling: 'greedy'` and leaves `disableDoubleClickZoom` unset. The wheel scrolls the page. Drag, pinch, double-tap, and the zoom buttons still move the map.

---

## 4. Exact Files to Modify & Create

### Modify

| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | **Only after BS-3801 has created this file.** Inside section `test-ride-closest-store`, mount the area sentence, the place field, the error, `TestRideStoreList`, and `TestRideStoreMap`. Keep `id="test-ride-map"`. Create the Google `Loader` with the same options as `StoreFinder.vue:163-168` (`id: google-maps-script__${language}`, `NUXT_ENV_STORE_FINDER_API_KEY`, `version: 'weekly'`) and pass it in. Do not import `useStoreFinder`, `StoreFinderMap`, `StoreFinderResults`, `StoreFinderForm`, or `StoreFinderBTRF`. | Hero, heading, intro, model section, contact section, and `dynamic-page-container` stay as BS-3801 left them. |

On this commit that page file does not exist. Do not create `pages/find-a-store/test-ride.vue`. Nuxt builds file routes before `extendRoutes` (`nuxt.config.js:150`), so a file at that path would publish the URL even when `NUXT_ENV_STORE_FINDER_ENABLED` is not `'true'`. Do not register a second route. BS-3801 registers `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` as a sibling of `store-finder`, inside the existing flag (`nuxt.config.js:238-250`). `StoreFinder.vue` has no `<router-view>`. A child of `store-finder` would not show this section.

### Create

| File | Purpose |
| :--- | :--- |
| `composables/useTestRideLocation/index.ts` | `useTestRideLocation`. Ordinary refs. `onMounted` geolocation, then Places or Geocoder, then `findNearestStores({ measure: 'mi', radius: 300, latitude, longitude })`, then the BS-3799 participating helper, then sort by numeric `distance` ascending and `storeName` A to Z. Pre-select index 0. No `ssrRef`, no `useAsync`, no `getFilteredStores`, no `dataLayer` push. |
| `tests/unit/composables/useTestRideLocation/useTestRideLocation.spec.ts` | Red cases in §9. Composable specs in this repo live under `tests/unit/composables/`, matching `useStoreFinder.spec.ts`. |
| `components/brompton/molecules/TestRideStoreList/TestRideStoreList.vue` | Four cards at a time. `storeName`, `getStoreAddress(locationInformation)`, `distanceText`. Load more adds four and hides when nothing remains. In-place selection. No link to `/find-a-store/stores/:id`. No `emailAddress` or `phone`. |
| `components/brompton/molecules/TestRideStoreList/TestRideStoreList.spec.ts` | Slice, Load more, selection, absent email. Colocated, matching `StoreFinderResults.spec.ts`. |
| `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.vue` | Own map on `#test-ride-map`. Constructor copies `disableDefaultUI: true`, `zoomControl: true` at `LEFT_BOTTOM`, `minZoom: 4`, `maxZoom: 16`, `backgroundColor: '#F2F1F0'`, and `mapId: process.env.NUXT_ENV_STORE_FINDER_MAP_ID` from `StoreFinderMap.vue:59-67`, and adds `scrollwheel: false` and `gestureHandling: 'greedy'`. `importLibrary` of `maps`, `marker`, and `core` (same as `StoreFinderMap.vue:207-209`). Marker click emits the shop id. |
| `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.spec.ts` | Constructor options, pin fit, no navigation. |

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `StoreFinderMap.vue`, `StoreFinderResults.vue`, `StoreFinderForm.vue`, `StoreFinderDetails.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/index.ts`, `getFilteredStores` and `DEFAULT_JUNCTION_PRIORITY_RADIUS` inside `helpers/index.ts`, `composables/useRandem/index.ts`, `nuxt.config.js`, `composables/useBloomreachVsfConfig/index.ts`, and `composables/useGTM/`.

`getParticipatingTestRideStores` is the helper BS-3799 adds. It exists on the local branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (`helpers/index.ts:121-124`), takes the nearby array (or `null`/`undefined`), and returns the items for which `checkTestRidesAvailableAtStore` passes. It is not on `origin/dev` @ `724f0182`. Call it. Do not copy the flag rules into `useTestRideLocation`. Start this story's implementation from a base that contains that branch once it reaches `dev`. Do not re-implement the helper here.

### Behaviour the new composable must implement

1. **Permission, then a point.** On mount, call `navigator.geolocation.getCurrentPosition` with `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000` (`StoreFinderForm.vue:233-237`). Reverse-geocode with `google.maps.Geocoder` and `{ location: { lat, lng } }` (`StoreFinderForm.vue:241-244`). Import `geocoding` and `places` the way the form does (`StoreFinderForm.vue:320-322`). If the first result has a country whose `iso2` is in `storeFinderCountries` (`assets/index.ts:258`, check at `StoreFinderForm.vue:257-264`), label `[area]` with `formatted_address`, remember that `iso2` for the next typed search, and search Randem from those coordinates. A visitor on the UK site who allows a location in the United States is searched around those coordinates, because `US` is in the service-country list. They are not forced back to London.
2. **Refusal and the other failures.** If the browser has no geolocation, the customer denies permission (`GEO_ERROR_CODES.PERMISSION_DENIED` is `1`, `StoreFinderForm.vue:91-93`), the call times out, the country component is missing, or the country is not in `storeFinderCountries`, show the matching `$t` sentence Find a Store already uses, then search `storeFinderDefaultLocations[storefrontConfig.name]`. The active name is the same `storefrontConfig.name` the finder reads from `$bigcommerce.config` (`useStoreFinder/index.ts:10`). The eleven cities stay Brussels, Paris, Berlin, London for Global and the United Kingdom, Milan (`Milano MI, Italia`), Tokyo (`日本、東京都`), Amsterdam, Singapore, Valencia, and New York. The lookup country after a refusal is that city's `iso2`. Timeout and every non-deny geolocation failure use `$t('Something went wrong.')`, which is what the form does today. Do not log coordinates.
3. **Typed place.** Tapping the area name reveals an input and a Search button. The button label is the existing `$t('Search')` key. Autocomplete uses the form's options (`StoreFinderForm.vue:167-173`): fields `address_components`, `formatted_address`, and `geometry`, `types: ['geocode']`, and `componentRestrictions.country` set to the current lookup country. Search uses the chosen suggestion's geometry when there is one. Otherwise it forward-geocodes the typed string, restricted to that same country. Success replaces `[area]`, runs the nearby search, resets the visible window to four, and pre-selects the first shop. Zero results show the unresolved-place sentence and keep the previous area, shops, selection, and camera. This path must not call `useStoreFinder.search()`.
4. **Two different empties.** `findNearestStores` returning `undefined` keeps the previous shops and does not show the unresolved-place sentence. A resolved place whose participating list is empty replaces the previous shops, clears the selection, clears the pins, centres the searched point at zoom 12, and shows the not-available message (BS-3812 copy) and the Find a Store link.
5. **Visible slice and selection.** `visibleCount` starts at 4. Load more adds 4. Each card shows `storeName`, `getStoreAddress`, and `distanceText`. Plot Advanced Markers for the shops in the current slice only. When that slice changes, `fitBounds` those pins. A single pin, or several pins on the same coordinate, uses `setCenter` on that point and `setZoom` to 16, which `maxZoom` already caps. A failed lookup does not call `fitBounds`. Pan and zoom listeners do not call `findNearestStores`. Card click and marker click set one selected id, highlight that card and that pin, and `scrollIntoView` the card. Because pins exist only for the visible slice, every pin has a card in the list. A new successful search resets the slice to the first four and selects the first shop.
6. **Order.** Sort the participating array by numeric `distance`, then `storeName` A to Z, and pre-select index 0. Do not run the All Stores Junction pin. BS-3800 may later add the "Brompton Junction Store" label to this card from `Level__c`. This story does not add that label and does not filter by model. Keep the participating array in one ref so BS-3802 can narrow it without a second Randem call.

### Key contracts

- `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedLocation`, `sf_useAsync` — `composables/useStoreFinder/index.ts:20-26` and `:63-76`. This page must not write them.
- `findNearestStores({ measure: 'mi', radius: 300, latitude, longitude })` — `useRandem/index.ts:81-86`.
- `NUXT_ENV_STORE_FINDER_API_KEY` — `StoreFinder.vue:165`. `NUXT_ENV_STORE_FINDER_MAP_ID` — `StoreFinderMap.vue:60`. `NUXT_ENV_STORE_FINDER_ENABLED` — `nuxt.config.js:238`. `nuxt.config.js` has no `env` block. These `NUXT_ENV_*` names are inlined by Nuxt. Do not add a new one.

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Permission prompt | Resolved 15 Oct 2026. On 4 Nov 2026 David Tidy removed the no-prompt wording from AC1 | Build the prompt. AC1 no longer forbids it. It still says the location comes from "the current GeoIP function", and no such function exists in the three repositories, so the prompt stays the location source. |
| `pages/TestRide/TestRide.vue`, route `test-ride-request`, `testRidePageConfig` | Not on `origin/dev` @ `724f0182`. Owned by BS-3801 | Hard blocker. Do not scaffold a second page while waiting. |
| `getParticipatingTestRideStores` | Written, not merged. It is on the local branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (`helpers/index.ts:121-124`) and not on `origin/dev` @ `724f0182`. Owned by BS-3799 | Hard blocker until that branch reaches `dev`. Do not re-implement it here and do not edit `getFilteredStores`. The helper returns only the list. This story does not hide the test-ride bar, the article card, or the bike-page links. |
| Not-available copy | Owned by BS-3812 | BS-3799 supplies no message. The BS-3812 config line (currently `notAvailableMessage`) supplies the sentence that this page renders when a resolved search has no participating shop. BS-3799's spec says that sentence becomes "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". |
| BS-3799 600-mile expanded search | Superseded | The 22 Oct engineering note is not built. David Tidy edited the BS-3799 criteria that day and Kamil Stepien removed scenario 4 on 3 Nov. This page keeps the 300-mile point search. |
| BS-3800 Junction pin on `/find-a-store` | Decided 4 Nov 2026 (David Tidy, BS-3798 comment): the pinning is to be removed. BS-3800 implements it | Does not block this page. This page never calls the pin. The Junction label on this card waits for BS-3800. |
| BS-3802 model filter | David Tidy, 4 Nov 2026 (BS-3798 comment): choosing a model should narrow the shops through the existing calls. BS-3802 owns it | Do not filter or grey out shops here. Keep the participating array in one ref so BS-3802 can narrow it. If BS-3802 needs a model-aware Randem call, that story changes the call in `useTestRideLocation`. |
| BS-3812 copy catalogue | Later story | The three keys in §7 belong on the same `testRidePageConfig` object. Do not create a second config section. |
| BS-3804 send | Later story | Do not submit the form or call the enquiry counter. |
| No IP-to-neighbourhood lookup | Ceiling | The prompt is the location function that exists. |
| 300-mile point search | Ceiling | Cannot answer "this country is empty". |
| Geolocation timeout copy | Ceiling | No dedicated sentence. Reuse `$t('Something went wrong.')`. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: Production `useStoreFinder()` is only `StoreFinder.vue:134`. `StoreFinderMap`, `StoreFinderResults`, and `StoreFinderForm` are imported only there (`StoreFinder.vue:95-99`, mounted at `:14`, `:33`, `:59`, `:66`). `getFilteredStores` is called only from `useStoreFinder/index.ts:52`. `findNearestStores` is called from `useStoreFinder/index.ts:44` today. A second call from this page is safe if it comes from a fresh `useRandem()` and does not write `sf_*`. Calling `useStoreFinder()` from this page would replace the list `/find-a-store` reads, including after a client-side navigation, because those `ssrRef` keys survive.
- **What shared edits would break**: `StoreFinderMap` hardcodes `#store-finder-map`, frames the searched place viewport or zoom 12 (`StoreFinderMap.vue:44-49`), and a popup click navigates to `/find-a-store/stores/:id` unless the route is `store-finder-details` (`:52-55`, `:117-120`, marker click `:191-193`). `StoreFinderResults.vue:4-16` renders every shop as a link to that URL. Mounting either component here would navigate away. Adding `scrollwheel` or `gestureHandling` on the shared constructor would change `/find-a-store` and `/find-a-store/stores/:id` (both render `StoreFinder.vue`). The map spec uses `objectContaining`, so that edit can stay green and still change the finder.
- **Locking tests** (must stay green, and must not be edited to make this story pass):
  - `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` — default search sends `measure: 'mi'` and `radius: 300`. A null geometry does not call Randem, sets `results` to `null`, and sets `showNoResultsFoundError`.
  - `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` — constructor keys `disableDefaultUI`, `zoomControl`, `LEFT_BOTTOM`, `minZoom: 4`, `maxZoom: 16`, background colour. Camera `fitBounds` the city viewport, or zoom 12 when the viewport is missing.
  - `components/brompton/molecules/StoreFinderResults/StoreFinderResults.spec.ts` — one row per result that has `locationInformation`.
  - `components/brompton/molecules/StoreFinderForm/StoreFinderForm.spec.ts` — geolocation is click-driven: unsupported, denied, country outside the service list, generic failure.
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts` — `getStoreAddress`, dealer-locator gate, Test Rides dropdown, Junction pin.
  - `tests/unit/composables/useRandem/useRandem.spec.ts` — nearby success and failure. Its mock uses `measure: 'km'` and `radius: 100`. Do not retune it to 300 miles.
  - `pages/StoreFinder/StoreFinderUtils.spec.ts` — details still resolve from `sf_results`, then `GET /location/{id}`.
  - `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` — Book a Test Ride still requires both flags.
- **11 storefronts**: The inventory is Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). The Closest store journey is the same on every one of those shops. When the prompt does not yield a place, the page uses that shop's entry in `storeFinderDefaultLocations`, including London for the United Kingdom and Global and New York for the United States. Geolocation error sentences already exist in `lang/en.js`, `en-US.js`, `en-SG.js`, `de.js`, `fr.js`, `nl.js`, `es.js`, `it.js`, and `ja.js`. The three new sentences show UK English until that channel's `testRidePageConfig` is filled. Global still has commerce switched off. This section does not depend on that flag. It uses the London default when the prompt does not yield a place.
- **Env mapping trap**: Do not read `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS` (`helpers/index.ts:57`). Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`, which is a different name, so the code falls back to `40233`. That trap belongs to Find a Store sorting and BS-3800. Do not add this path to the HTTP cache `matchRoute` table.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `testRidePageConfig.showingLocationsNear` | Editor adds `Showing locations near {area}` on the group BS-3801 introduces. The page substitutes the formatted address for `{area}`. | Page renders `Showing locations near {area}` and `Logger.error` with the key name. No coordinates, no shop email. |
| `testRidePageConfig.unresolvedLocationMessage` | `We could not find that place. Check the postcode and try again.` | Same UK English sentence, plus `Logger.error` for the key. Do not reuse the Find a Store i18n pair "Sorry!" / "There are no Brompton brand or retail stores in this location yet." (`StoreFinder.vue` empty state). That pair describes an empty shop list. This error must keep the previous shops. |
| `testRidePageConfig.loadMoreStores` | `Load more stores` | Same UK English sentence, plus `Logger.error` for the key. |
| Not-available copy | BS-3812 key on the same object (currently `notAvailableMessage`) | Render that sentence and the link to `/find-a-store` when the participating list is empty after a resolved search. If the key is missing, show the UK English sentence from BS-3799's spec and call `Logger.error` with the key name. |
| `NUXT_ENV_STORE_FINDER_API_KEY`, `NUXT_ENV_STORE_FINDER_MAP_ID`, Randem base URL and application id | Already deployed for Find a Store | No new variable. If the map id is missing, the map fails the same way Find a Store's map fails. Do not invent a second key. |
| `lang/*.json` | No new keys | Geolocation failures use the existing `$t` keys listed in §4. |

The shared loader still does not substitute a UK document. Do not add a UK fallback inside `useBloomreachVsfConfig`.

---

## 8. Security / PII / GDPR

- **PII touched?** The section collects no name, email, or phone. Device coordinates are location data. They go to Google's Geocoder and then to `GET /distance/nearby` as `latitude` and `longitude`, which is the path Find a Store already uses after its location button. They are not written to a log line and not written to `dataLayer`. `emailAddress` and `phone` are on the Randem record (`composables/useRandem/types/index.ts:61-62`) and must not be rendered. `Show_Email_on_COM__c` decides whether the shop can be on the list, inside BS-3799's helper. It is not a reason to print the email. The helper logs nothing, and BS-3799 allows a blank `emailAddress` on a listed shop.
- **GTM / analytics**: This section pushes no event. It must not call `buildStoreFinderStoreSearchEvent`, `buildCtaClickEvent`, or copy `book_a_test_ride_form` (`StoreFinderBTRF.vue:242-253`). The layout's existing `customer` event and the automatic `page_view` stay as they are.
- **Cookies / consent**: The browser's own permission prompt is the consent step for device location. Find a Store still presents that prompt only after "Use my current location". This page presents it when the Closest store section mounts.
- **Secrets**: No new credential. The map reads the existing `NUXT_ENV_STORE_FINDER_API_KEY`. No enquiry email is sent, so no new bot-protection or rate-limit work belongs here. Booking mail stays on BS-3804.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run the locking specs in §6. They must pass before any new file is added.
2. **Red**: Add the three new specs below and confirm they fail.
3. **Green**: Implement `useTestRideLocation`, `TestRideStoreList`, and `TestRideStoreMap`, then fill the Closest store section. Tests and linters pass.
4. **Regression**: Re-run the §6 specs. They must still pass without edits.

### Unit test cases to add or update

| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `tests/unit/composables/useTestRideLocation/useTestRideLocation.spec.ts` | Mount | Calls `getCurrentPosition` with `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000`, reverse-geocodes, then `findNearestStores` with `measure: 'mi'`, `radius: 300`, and those coordinates. Area label is `formatted_address`. First participating shop is selected. Module source does not import `useStoreFinder`. |
| same | Deny, unsupported, timeout, missing country, country absent from `storeFinderCountries` | Each shows the matching `$t` sentence, then searches that storefront's `storeFinderDefaultLocations` entry. United States falls back to New York. United Kingdom falls back to London. None of these paths write `sf_results`, `sf_selectedLocation`, or `sf_findNearestStoresResponse`. |
| same | Typed string with no suggestion | Forward-geocoded inside the current lookup country. A chosen suggestion uses that suggestion's geometry. Zero geocode results keep the previous shops, selection, and camera, set the unresolved-place message, and do not call `useStoreFinder.search`. |
| same | Randem `undefined` | Previous shops stay. Unresolved-place message is not shown. |
| same | Resolved search, participating list empty | Shops cleared. Not-available state exposed. |
| same | `testRidePageConfig` null | The three sentences render the UK English fallbacks. `Logger.error` is called with each key name. Mock `useLogger`. Jest sets the real logger to `none` (`composables/useLogger/index.ts:15`). |
| `TestRideStoreList.spec.ts` | Four, then Load more | Renders four cards, then the next four, hides the button when none remain. Shows name, street and city, and `distanceText`. Rendered text does not contain `emailAddress`. Card click selects in place and does not route to `/find-a-store/stores/:id`. |
| `TestRideStoreMap.spec.ts` | Constructor and camera | `scrollwheel: false`, `gestureHandling: 'greedy'`, element id `test-ride-map`, `fitBounds` of the visible pins. Marker click emits the shop id and does not call `router.push`. Pan or zoom does not call `findNearestStores`. A failed lookup does not call `fitBounds`. |

### QA smoke (human)

- [ ] Happy path: On the UK host, with the store-finder flag on, open `/find-a-store/test-ride`. The browser prompt appears. Allow it. Confirm the area sentence, four cards, a selected nearest shop, and a map framed on those pins.
- [ ] Negative / edge: Deny the prompt and confirm the permission sentence, then shops around London. Repeat the deny path on the US host and confirm the fallback city is New York. Type a postcode and press Search. Confirm the list and the map move and the nearest shop is selected. Search a string Google cannot resolve and confirm the previous shops and the previous area stay, with the config error visible. Search a real place that has no participating shop and confirm the not-available message replaces the cards. Drag, pinch or double-tap, and use + and −. Confirm the map moves and no new shop request is sent. Confirm the mouse wheel scrolls the page. Load more reveals the next shops and the map zooms out to include them.
- [ ] Untouched regression: Open `/find-a-store` in the same visit after a failed postcode on the test-ride page. The finder list must still be its own search, not emptied. The finder location button still asks only after it is tapped. The store-page Book a Test Ride button still opens the overlay. Card text on the test-ride page contains no dealer email. A channel whose `testRidePageConfig` lacks the three keys shows the UK English sentences. Header and search stay as BS-3801 left them.

### Postman

No collection change. No new request body. The nearby call stays `GET /distance/nearby` with `latitude`, `longitude`, `radius: 300`, and `measure: 'mi'`. Do not fire a live request against production while implementing.

If a 404 for `/find-a-store/test-ride` was cached at the edge before BS-3801 publishes the route, purge that URL after the first deploy that publishes it. The HTTP cache table does not gain this path.

---

## How to Defend This in Refinement

- **Why this approach**: Find a Store already searches Randem around a point and draws Google pins. The request page needs a different camera, a page size of four, a selection that stays on the page, and a failed lookup that keeps the previous shops. Those rules live in new files so the shared finder and its locking tests stay as they are.
- **Alternatives rejected**: Calling `useStoreFinder()` would write `sf_results` and clear Find a Store when a place fails. Editing `StoreFinderMap`'s constructor would change zoom and scroll on `/find-a-store` even if its spec stayed green. `gestureHandling: 'cooperative'` would make a one-finger drag scroll the page, which fights the criterion that drag pans the map. A file at `pages/find-a-store/test-ride.vue` would publish the URL even when the store-finder flag is off.
- **Invariants protected**: Randem stays a 300-mile point search with `measure: 'mi'`. Salesforce is not written. This page does not mutate `sf_results`. `getFilteredStores` and the Junction radius trap stay on the finder. New events do not copy the hashed email, hashed phone, or dealer email on the existing booking overlay.

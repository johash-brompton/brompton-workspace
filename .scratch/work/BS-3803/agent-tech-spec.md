# BS-3803 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, and Red-Green steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier L).
> **Specification Basis**: Final agreed requirements (7 GREEN / 0 RED). The 15 Oct 2026 product confirmation replaces the acceptance-criterion line that forbids a permission prompt.

Verified Codebase: `brompton-vsf` `origin/dev` @ `81ca1423` (fetched 5 Nov 2026). Local `HEAD` is `81ca1423` on the unrelated branch `feature/BS-3813-test-ride-analytics-builders`, so every read used `git show origin/dev:<path>`. First verified on `dev` @ `0a068e28` (14 Oct 2026), then on `724f0182` (4 Nov 2026). The eight commits from `724f0182` to `81ca1423` are the BS-1461 Find a Store translations and the country-selector dropdown. They wrap one `<option>` label in `$t` in `StoreFinderForm.vue` and change translation values in `lang/*.js`. No line this spec cites moved. Randem, Google, and Bloomreach were not called live. `pages/TestRide/TestRide.vue` is **not** on `origin/dev`. BS-3801's spec is the contract for that file. The BS-3799 helper `getParticipatingTestRideStores` is now pushed as `origin/feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (`composables/useStoreFinder/helpers/index.ts:121-124`), and that commit is not on `origin/dev`.

The 26 Nov 2026 sync changed three things, all from sibling contract rows (Jira was unchanged). BS-3800 withdrew `getJunctionStoreLabel` (`BS-3800#C2`, 19 Nov), so the cards show no Junction line and this story stops citing that row. BS-3812 now provides no `testRideFormConfig` property and no `useTestRideCopy` for the four sentences (`BS-3812#C1`), so they stay English code text in this story's files until Asitha adds a field. BS-3801's page shell row (`BS-3801#C1`) and BS-3901's row (`BS-3901#C1`) changed in places this story does not use: the closest-store section, `#test-ride-map`, `.test-ride__store-row` and `#test-ride-store-cards` are as this spec already assumes. The 5 Nov 2026 re-run, kept below for history, changed four things. Jira was unchanged (story updated 4 Nov 09:44 UTC, three comments; epic BS-3798 updated 4 Nov 08:48 UTC). The changes come from sibling specs that land earlier in the build order. The empty and failed searches now follow `BS-3799#C2`. The copy is read through BS-3812's `useTestRideCopy`. The order and the Junction label come from BS-3800. The cards mount in BS-3901's `#test-ride-store-cards` column. This spec also gains a Cross-story contracts table for BS-3802, BS-3804, and BS-3805.

---

## 1. Executive Summary

- **Ticket**: `BS-3803` — Request form: location, map and store selection
- **Target Repository**: `brompton-vsf` (Alokai / Vue Storefront 2 on Nuxt 2, the storefront that renders the first HTML on the server and then continues in the browser)
- **Verified Against**: `origin/dev` @ `81ca1423`
- **Dev Total SPs**: `5.0` · **Complexity Tier**: `L`
- **Specification Basis**: Final agreed requirements. No open product question on this story. One **Assumption** (the request-failure sentence) is recorded in §5.
- **One-sentence outcome**: The Closest store section of `/find-a-store/test-ride` (the heading customers see is "Closest store") asks for location permission, lists four participating shops at a time on a map that selects a shop in place, and leaves Find a Store's shared list and map alone.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This section does not send the request, email a dealer, or take an enquiry number. The page shell is BS-3801, and the two-column row is BS-3901. Which shops participate is BS-3799. The shared distance order is BS-3800, and this story calls it. BS-3800 withdrew the Junction label, so this story builds none. BS-3812 provides no copy reader for these sentences. Model choice is BS-3802. Sending the form is BS-3804.

At `5.0` SP the rubric asks for a split check. A split would move **TestRideStoreMap** and its spec into their own story. The acceptance criteria for selection and zoom need the list and the map together, so this analysis keeps one story. Delivery can still split it at planning.

---

## 2. System Invariants & Cross-System Contracts

1. **Store list comes from Randem, not Salesforce**: The page calls `useRandem().findNearestStores`, which is `GET /distance/nearby` (`composables/useRandem/index.ts:81-94`). Params are `{ latitude, longitude, measure: 'km' | 'mi', radius }` (`composables/useRandem/types/index.ts:70-75`). This page sends `measure: 'mi'` and `radius: 300`, the same pair `useStoreFinder` sends (`composables/useStoreFinder/index.ts:44-48`). Salesforce in this repo only logs in and reads knowledge articles (`integrations/src/salesforce/index.ts:5-8`). Salesforce flags arrive already copied onto each shop's `attributes` array.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useRandem/index.ts:81-94`, `composables/useStoreFinder/index.ts:44-48`
2. **Do not reuse the Find a Store filter**: `getFilteredStores` (`composables/useStoreFinder/helpers/index.ts:59-114`) also applies the dealer-locator gate, drops an unknown accreditation, and on All Stores pins Junction shops inside `DEFAULT_JUNCTION_PRIORITY_RADIUS`. `checkTestRidesAvailableAtStore` (`helpers/index.ts:116-119`) requires `Test_Ride__c` and `Show_Email_on_COM__c` and does **not** require a non-empty `emailAddress`. Participating shops are BS-3799's helper `getParticipatingTestRideStores`: Test ride flag true and show-email flag true, compared case-insensitively. BS-3799 withdrew the missing-email exclusion, so a shop with a blank `emailAddress` stays on the list. This page never renders that email. Customer-facing accreditation stays `Level__c` via `getStoreAccreditationLevel` (`helpers/index.ts:20-27`). The only accreditation text on these cards is BS-3800's `getJunctionStoreLabel`, which reads the same attribute. Numeric `storeType` stays unused.
3. **Do not write the shared finder refs**: `useStoreFinder` (`composables/useStoreFinder/index.ts:9`) stores `sf_selectedLocation`, `sf_selectedStoreType`, `sf_selectedBikeType`, `sf_findNearestStoresResponse`, `sf_results`, and `sf_showNoResultsFoundError` (`index.ts:20-26`). The first search runs in `useAsync` under key `sf_useAsync` (`index.ts:63-76`). `ssrRef` is the Nuxt 2 value carried from the server render into the browser. `useAsync` runs once on the server and is reused in the browser. A missing geometry still assigns both shared lists to `null`, then writes the selected location and sets `sf_showNoResultsFoundError`, and can push a store-search event (`index.ts:28-32` and `:55-60`). It does not return early. The only production caller is `pages/StoreFinder/StoreFinder.vue:134`. This page must not call `useStoreFinder()`.
4. **A second `useRandem()` call does not share the finder loader**: `loading` and `error` are created once per `useRandem()` call (`useRandem/index.ts:22-31`). Destructure only `findNearestStores` and `error`. Do not call `sendBookTestRideEmail` or `sendTestRideEvent` from that same return. Each call first clears `error.value.findNearestStores` (`index.ts:84`). A failure logs `Logger.error('useRandem/findNearestStores', err)`, sets `error.value.findNearestStores`, and returns `undefined` (`index.ts:88-90`). That flag is how this page tells a failed request from an empty list (`BS-3799#C2`).
5. **Empty circle is not an empty country**: The nearby call does not send a country. When the customer declines the prompt, or the browser cannot provide a place, the page searches `storeFinderDefaultLocations` for that storefront, which is one city. The United States starts at New York and Japan at Tokyo (`composables/useStoreFinder/assets/index.ts:4-181`), so a shop far from that city stays hidden until the customer types a place. Belgium, the Netherlands, and Singapore fit inside 300 miles, and the circle can include a shop across a border.
6. **No new GTM payload**: Locator events do not carry customer name, email, or phone. `book_a_test_ride_form` does push `hashed_em`, `hashed_phone_no`, and `dealer_email` (`components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:242-253`). This section pushes no event.
7. **Bloomreach loader does not fall back to UK English**: `useBloomreachVsfConfig` loads `vue-storefront/config` for the current channel and does not substitute a UK document (`composables/useBloomreachVsfConfig/index.ts:35-48` and `:70-77`). BS-3812 (`BS-3812#C1`) provides no `useTestRideCopy` and no Bloomreach field for this section's four sentences, so this story reads no Bloomreach document for them and adds no fallback or log.

`navigator.geolocation` exists only in the browser. The first search runs in `onMounted`, not inside `useAsync`. The list is held in ordinary refs. The server render of the Closest store section has no shops. That avoids painting the usual city and then swapping it after the prompt.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Product confirmed the permission prompt on 15 Oct 2026. Four cards and Load more are the 14:20 acceptance criteria. David Tidy decided on 4 Nov 2026 that the Junction pinning is removed. BS-3800 (build order 3) supplies `compareStoresByDistanceThenName` so the form and the finder sort the same way (`BS-3800#C1`). It withdrew `getJunctionStoreLabel` on 19 Nov 2026, so the cards carry no Junction line. BS-3812 states that the four sentences have no Bloomreach field and stay code text in this story (`BS-3812#C1`). BS-3801 and BS-3901 (order 4) supply the page shell, the route, and the card column (`BS-3801#C1`, `BS-3801#C2`, `BS-3901#C1`). BS-3799 (done, not merged) supplies the participating rule and the empty-list contract (`BS-3799#C1`, `#C2`). |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` and `.wiki/invariants/cross-system-contracts.md` cite the finder. Graphify on `.scratch/graphify/vsf` shows `useStoreFinder()` only from `StoreFinder.vue`. On 5 Nov 2026 `origin/dev` @ `81ca1423` still has no `pages/TestRide/TestRide.vue`, no `testRideConfig`, and no `nearestStoreOrder.ts`. `getParticipatingTestRideStores` exists only on `origin/feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`. |
| 3. Existing Composable / Service | Reuse `findNearestStores` and its `error` flag, `getStoreAddress` (`helpers/index.ts:5-13`), `distanceText`, `storeFinderDefaultLocations`, `storeFinderCountries`, and the Google `Loader` options in `StoreFinder.vue:163-168`. Reuse the sibling helpers in rung 1 instead of writing a sort, a label, or a copy fallback. Do not call `useStoreFinder.search`. |
| 4. Platform Native | `onMounted` plus ordinary `ref`s. Geolocation is a browser API. No `ssrRef` key beginning `sf_`. |
| 5. Installed Package | `@googlemaps/js-api-loader` is already imported by `StoreFinder.vue:103`. Places, Geocoder, and Advanced Markers are already used by the finder form and map. |
| 6. Minimal Extension | None on shared files. Optional props on `StoreFinderMap` were rejected: its spec uses `objectContaining`, so a new key would stay green and would still change `/find-a-store`. |
| 7. New Logic | `useTestRideLocation`, `TestRideStoreList`, and `TestRideStoreMap`, each with its own spec. |

**Chosen approach**: BS-3801 creates an empty Closest store section and an empty map region `#test-ride-map` (`BS-3801#C1`), and BS-3901 adds the empty card column `#test-ride-store-cards` beside it. This story fills that section with its own location state, its own four-card list, and its own map. Find a Store keeps today's constructor, camera, card links, and popup navigation. The refinement brief suggested `gestureHandling: 'cooperative'`. The acceptance criterion also says drag pans the map. Cooperative handling turns a one-finger drag into a page scroll, so this map sets `scrollwheel: false` and `gestureHandling: 'greedy'` and leaves `disableDoubleClickZoom` unset. The wheel scrolls the page. Drag, pinch, double-tap, and the zoom buttons still move the map.

---

## 4. Exact Files to Modify & Create

### Modify

| File | Change | Preserve |
| :--- | :--- | :--- |
| `pages/TestRide/TestRide.vue` | **Created by BS-3801 (`BS-3801#C1`) and given its card column by BS-3901 (`BS-3901#C1`).** Call `useTestRideLocation()` once. Inside section `test-ride-closest-store`, below its section heading and above `.test-ride__store-row`, mount the area sentence, the place field, and the message line. Mount `TestRideStoreMap` on `#test-ride-map` and `TestRideStoreList` inside `#test-ride-store-cards`. Pass both components the same `stores` array (`participatingShops`, or BS-3802's narrowed array once that story wires it) and `selectedStoreId`, and send their `select` event to `selectStore`. Create the Google `Loader` with the same options as `StoreFinder.vue:163-168` (`id: google-maps-script__${language}`, `NUXT_ENV_STORE_FINDER_API_KEY`, `version: 'weekly'`) and pass it to the map and the composable. Show the four sentences from English constants kept in `TestRide.vue` and `TestRideStoreList.vue` (`BS-3812#C1`: no Bloomreach field exists yet). Do not import `useStoreFinder`, `StoreFinderMap`, `StoreFinderResults`, `StoreFinderForm`, or `StoreFinderBTRF`. | Hero, heading, intro, model section, contact section, `#test-ride-submit`, `.test-ride__band` classes, `.test-ride__store-row`, and `dynamic-page-container` stay as BS-3801 and BS-3901 left them. |

On this commit that page file does not exist. Do not create `pages/find-a-store/test-ride.vue`. Nuxt builds file routes before `extendRoutes` (`nuxt.config.js:150`), so a file at that path would publish the URL even when `NUXT_ENV_STORE_FINDER_ENABLED` is not `'true'`. Do not register a second route. BS-3801 registers `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` (`BS-3801#C2`) as a sibling of `store-finder`, inside the existing flag (`nuxt.config.js:238-250`). `StoreFinder.vue` has no `<router-view>`. A child of `store-finder` would not show this section.

### Create

| File | Purpose | Follows |
| :--- | :--- | :--- |
| `composables/useTestRideLocation/index.ts` | `useTestRideLocation(googleMapsLoader: Loader): UseTestRideLocation`. Ordinary refs. `onMounted` geolocation, then Places or Geocoder, then `findNearestStores({ measure: 'mi', radius: 300, latitude, longitude })`, then `getParticipatingTestRideStores` (`BS-3799#C1`), then sort with `compareStoresByDistanceThenName(a, b, locale)` (`BS-3800#C1`). Pre-select index 0. No `ssrRef`, no `useAsync`, no `getFilteredStores`, no `dataLayer` push. | `composables/useStoreFinder/index.ts` |
| `composables/useTestRideLocation/types/index.ts` | `UseTestRideLocation` and `TestRideLocationMessage`, shown below. | `composables/useStoreFinder/types/index.ts` |
| `tests/unit/composables/useTestRideLocation/useTestRideLocation.spec.ts` | Red cases in §9. | `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` |
| `components/brompton/molecules/TestRideStoreList/TestRideStoreList.vue` | Props `stores` and `selectedStoreId`, emits `select`. Four cards at a time. `locationInformation.storeName`, `getStoreAddress(locationInformation)`, and `distanceText`. No Junction label line (`BS-3800#C2` withdrawn 19 Nov 2026). The Load more label is the code constant `Load more stores` (`BS-3812#C1`). Load more adds four and hides when nothing remains. In-place selection. No link to `/find-a-store/stores/:id`. No `emailAddress` or `phone`. | `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue` |
| `components/brompton/molecules/TestRideStoreList/TestRideStoreList.scss` | Card, selected card, and Load more button. | `components/brompton/molecules/StoreFinderResults/StoreFinderResults.scss` |
| `components/brompton/molecules/TestRideStoreList/index.ts` | Default re-export. | `components/brompton/molecules/StoreFinderResults/index.ts` |
| `components/brompton/molecules/TestRideStoreList/TestRideStoreList.spec.ts` | Slice, Load more, selection, absent email and no Junction line. | `components/brompton/molecules/StoreFinderResults/StoreFinderResults.spec.ts` |
| `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.vue` | Props `stores`, `selectedStoreId`, `visibleCount`, `searchedPoint`, and `googleMapsLoader`, emits `select`. Own map on `#test-ride-map`. Constructor copies `disableDefaultUI: true`, `zoomControl: true` at `LEFT_BOTTOM`, `minZoom: 4`, `maxZoom: 16`, `backgroundColor: '#F2F1F0'`, and `mapId: process.env.NUXT_ENV_STORE_FINDER_MAP_ID` from `StoreFinderMap.vue:59-67`, and adds `scrollwheel: false` and `gestureHandling: 'greedy'`. `importLibrary` of `maps`, `marker`, and `core` (same as `StoreFinderMap.vue:207-209`). Marker click emits the shop id. | `components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue` |
| `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.scss` | Map box `height: 300px`, the prototype's four-card height that BS-3901 leaves to this story, and the selected-pin style. Do not copy Find a Store's `25rem` or `30rem`. | `components/brompton/molecules/StoreFinderMap/StoreFinderMap.scss` |
| `components/brompton/molecules/TestRideStoreMap/index.ts` | Default re-export. | `components/brompton/molecules/StoreFinderMap/index.ts` |
| `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.spec.ts` | Constructor options, pin fit, no navigation. | `components/brompton/molecules/StoreFinderMap/StoreFinderMap.spec.ts` |

The list component owns `visibleCount` and emits `update:visibleCount`, so the page can pass the same count to the map. A new `stores` array resets the count to 4.

`TestRideStoreMap` binds Google Maps to the existing `#test-ride-map` element that BS-3801 creates (`BS-3801#C1`) and BS-3901 places in `.test-ride__store-row`. It does not render a second element with that id. The area sentence, the place field, and the message line sit above `.test-ride__store-row`, so BS-3901's row holds only the map and the cards. Import the sibling helpers from `~/composables/useStoreFinder/helpers`, never from the `~/composables` barrel. That helpers module imports only types, enums, and the static `storeAccreditations` object (`helpers/index.ts:1-3`), so it creates no `sf_*` state.

```ts
export type TestRideLocationMessage = 'locationNotFound' | 'requestFailed' | 'notAvailable' | null;

export interface UseTestRideLocation {
  areaLabel: Ref<string>;
  geolocationMessage: Ref<string | null>;
  message: Ref<TestRideLocationMessage>;
  searchedPoint: Ref<{ lat: number; lng: number } | null>;
  participatingShops: Ref<FindNearestStoresResponseItem[]>;
  selectedStoreId: Ref<string | null>;
  selectedStore: ComputedRef<FindNearestStoresResponseItem | null>;
  selectStore: (locationId: string | null) => void;
  searchPlace: (text: string, suggestion?: google.maps.places.PlaceResult) => Promise<void>;
}
```

Leave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `StoreFinderMap.vue`, `StoreFinderResults.vue`, `StoreFinderForm.vue`, `StoreFinderDetails.vue`, `StoreFinderBTRF.vue`, `composables/useStoreFinder/index.ts`, `getFilteredStores` and `DEFAULT_JUNCTION_PRIORITY_RADIUS` inside `helpers/index.ts`, `composables/useRandem/index.ts`, `nuxt.config.js`, `composables/useBloomreachVsfConfig/index.ts`, and `composables/useGTM/`.

This story calls two sibling helpers and copies none of them. `getParticipatingTestRideStores` is `BS-3799#C1`, on `origin/feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (`helpers/index.ts:121-124`) and not on `origin/dev` @ `81ca1423`. `compareStoresByDistanceThenName` is `BS-3800#C1`, re-exported from `composables/useStoreFinder/helpers/index.ts`. `BS-3800#C2` is withdrawn, so no Junction helper exists to call. `BS-3812#C1` says no `useTestRideCopy` will exist for these sentences. Start this story's branch from a `dev` that contains BS-3799, BS-3800, BS-3801, BS-3812, and BS-3901.

### Behaviour the new composable must implement

1. **Permission, then a point.** On mount, call `navigator.geolocation.getCurrentPosition` with `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000` (`StoreFinderForm.vue:233-237`). Reverse-geocode with `google.maps.Geocoder` and `{ location: { lat, lng } }` (`StoreFinderForm.vue:241-244`). Import `geocoding` and `places` the way the form does (`StoreFinderForm.vue:320-322`). If the first result has a country whose `iso2` is in `storeFinderCountries` (`assets/index.ts:258`, check at `StoreFinderForm.vue:257-264`), label `[area]` with `formatted_address`, remember that `iso2` for the next typed search, and search Randem from those coordinates. A visitor on the UK site who allows a location in the United States is searched around those coordinates, because `US` is in the service-country list. They are not forced back to London.
2. **Refusal and the other failures.** If the browser has no geolocation, the customer denies permission (`GEO_ERROR_CODES.PERMISSION_DENIED` is `1`, `StoreFinderForm.vue:91-93`), the call times out, the country component is missing, or the country is not in `storeFinderCountries`, show the matching `$t` sentence Find a Store already uses, then search `storeFinderDefaultLocations[storefrontConfig.name]`. The active name is the same `storefrontConfig.name` the finder reads from `$bigcommerce.config` (`useStoreFinder/index.ts:10`). The eleven cities stay Brussels, Paris, Berlin, London for Global and the United Kingdom, Milan (`Milano MI, Italia`), Tokyo (`日本、東京都`), Amsterdam, Singapore, Valencia, and New York. The lookup country after a refusal is that city's `iso2`. Timeout and every non-deny geolocation failure use `$t('Something went wrong.')`, which is what the form does today. Do not log coordinates.
3. **Typed place.** Tapping the area name reveals an input and a Search button. The button label is the existing `$t('Search')` key. Autocomplete uses the form's options (`StoreFinderForm.vue:167-173`): fields `address_components`, `formatted_address`, and `geometry`, `types: ['geocode']`, and `componentRestrictions.country` set to the current lookup country. Search uses the chosen suggestion's geometry when there is one. Otherwise it forward-geocodes the typed string, restricted to that same country. Success replaces `[area]`, runs the nearby search, resets the visible window to four, and pre-selects the first shop. Zero geocode results set `message` to `'locationNotFound'` and keep the previous area, shops, selection, and camera. This path must not call `useStoreFinder.search()`.
4. **A failed request and an empty list are different** (`BS-3799#C2`). Check `error.value.findNearestStores` before calling `getParticipatingTestRideStores`, because that helper turns `undefined` into `[]` and a failure would otherwise read as an empty list. When `findNearestStores` returns `undefined` and `error.value.findNearestStores` is set, `message` becomes `'requestFailed'` and the previous area, shops, selection, and camera stay. On the first search there are no previous shops, so the section shows the message alone. When Randem answers and `getParticipatingTestRideStores` returns `[]`, `message` becomes `'notAvailable'`, the shops and the selection are cleared, the pins are cleared, and the map centres the searched point at zoom 12. That state has no Find a Store link. Any successful search with shops sets `message` to `null`.
5. **Copy.** The four sentences are English code constants in the page and the list, because Bloomreach has no field for them (`BS-3812#C1`). `showingLocationsNear` is the template `Showing locations near [area]`, and the page replaces `[area]` with `areaLabel`. `message` maps to `locationNotFoundMessage`, `$t('Something went wrong.')`, or `notAvailableMessage`. The Load more label is `loadMoreStoresLabel`. Whether the constants live inline or in `lang/*.js` is the developer's pending decision P1 in `grill-log.md`. **Assumption**: no story owns a request-failure sentence, so `'requestFailed'` uses the existing `$t('Something went wrong.')` key that Find a Store already uses for a geolocation failure. If Asitha adds a field and BS-3812's row names it, only that mapping changes.
6. **Visible slice and selection.** `visibleCount` starts at 4. Load more adds 4. Each card shows `locationInformation.storeName`, `getStoreAddress`, and `distanceText`. There is no Junction label line. Plot Advanced Markers for the shops in the current slice only. When that slice changes, `fitBounds` those pins. A single pin, or several pins on the same coordinate, uses `setCenter` on that point and `setZoom` to 16, which `maxZoom` already caps. A failed lookup does not call `fitBounds`. Pan and zoom listeners do not call `findNearestStores`. Card click and marker click set one selected id, highlight that card and that pin, and `scrollIntoView` the card. Because pins exist only for the visible slice, every pin has a card in the list. A new successful search resets the slice to the first four and selects the first shop.
7. **Order.** Sort a copy of the participating array with `compareStoresByDistanceThenName(a, b, locale)`, where `locale` is the storefront `i18n.locale` from `useContext()`, and pre-select index 0. Do not sort the Randem response in place, and do not run the All Stores Junction pin. This story does not filter by model. Keep the sorted participating array in one ref so BS-3802 can narrow it without a second Randem call (`C1` below).

### Key contracts

- `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedLocation`, `sf_useAsync` — `composables/useStoreFinder/index.ts:20-26` and `:63-76`. This page must not write them.
- `findNearestStores({ measure: 'mi', radius: 300, latitude, longitude })` — `useRandem/index.ts:81-86`.
- `error.value.findNearestStores` — `useRandem/index.ts:23-31` and `:84-90`. Read from this page's own `useRandem()` return.
- `NUXT_ENV_STORE_FINDER_API_KEY` — `StoreFinder.vue:165`. `NUXT_ENV_STORE_FINDER_MAP_ID` — `StoreFinderMap.vue:60`. `NUXT_ENV_STORE_FINDER_ENABLED` — `nuxt.config.js:238`. `nuxt.config.js` has no `env` block. These `NUXT_ENV_*` names are inlined by Nuxt. Do not add a new one.
- Consumed: `BS-3799#C1`, `BS-3799#C2`, `BS-3800#C1`, `BS-3801#C1`, `BS-3801#C2`, `BS-3812#C1`, `BS-3901#C1`.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `participatingShops` from `useTestRideLocation()` in `composables/useTestRideLocation/index.ts` | BS-3802 | A `Ref<FindNearestStoresResponseItem[]>` holding the `BS-3799#C1` result of the latest successful nearby search, sorted with `compareStoresByDistanceThenName`. It is `[]` before the first search and after a successful search with no participating shop. A failed request or an unresolved place leaves it unchanged. It is never `null`. One Randem call fills it, and a consumer narrows a copy without calling Randem again. |
| C2 | `stores` and `selectedStoreId` props, and the `select` event, on `TestRideStoreList` and `TestRideStoreMap` | BS-3802 | The page passes the same array to both components. They render and plot only that array, in its order, four at a time. A new array resets the visible count to 4. When a narrowed array no longer contains `selectedStoreId`, the page calls `selectStore(stores[0]?.locationId ?? null)`, so the selected shop is always on a visible card. |
| C3 | `selectedStore` from `useTestRideLocation()` | BS-3804, BS-3805 | A `ComputedRef<FindNearestStoresResponseItem \| null>` over `participatingShops` by `locationId`. It is `null` when no shop is selected or the list is empty. The record includes `locationInformation.storeName` and `locationInformation.emailAddress`. This section renders neither the email nor the phone. `emailAddress` may be blank (BS-3799). A consumer that sends mail reads the email from this record and never renders it, logs it, or pushes it to `dataLayer`. `null` means there is no shop to send to. |

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Permission prompt | Resolved 15 Oct 2026. On 4 Nov 2026 David Tidy removed the no-prompt wording from AC1 | Build the prompt. AC1 no longer forbids it. It still says the location comes from "the current GeoIP function", and no such function exists in the three repositories, so the prompt stays the location source. |
| `pages/TestRide/TestRide.vue` (`BS-3801#C1`), route `test-ride-request` (`BS-3801#C2`) | Neither is on `origin/dev` @ `81ca1423`. BS-3801 owns both and listed this story as a consumer of both rows on 11 Nov 2026 | Hard blocker. Do not scaffold a second page or register a second route while waiting. |
| `#test-ride-store-cards` column | `BS-3901#C1`. Not on `dev` | Hard blocker for the card placement. BS-3901 lands at the same build step as BS-3801. |
| `getParticipatingTestRideStores` | `BS-3799#C1`. Pushed as `origin/feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`, not on `origin/dev` @ `81ca1423`. BS-3799 is `DONE` locally | Hard blocker until that branch reaches `dev`. Do not re-implement it here and do not edit `getFilteredStores`. The helper returns only the list. This story does not hide the test-ride bar, the article card, or the bike-page links. |
| Empty list and failed request | `BS-3799#C2`, acked 4 Nov 2026 | `notAvailableMessage` with no Find a Store link after a successful empty search. A request-failure message after a failed call. The 4 Nov spec showed the link and treated a failure silently. This revision follows the contract. |
| `compareStoresByDistanceThenName` | `BS-3800#C1`. BS-3800 is build order 3. `BS-3800#C2` (Junction label) is withdrawn | Hard blocker for the compare only. BS-3800's spec planned to wire the form "when BS-3803 files exist", which never happens in build order 3, so this story does that wiring. |
| The four sentences | `BS-3812#C1`: no `testRideFormConfig` property and no `useTestRideCopy`. They stay code text until Asitha adds a field | Not a blocker. The constants are `showingLocationsNear`, `locationNotFoundMessage`, `loadMoreStoresLabel`, `notAvailableMessage`. When a field appears, BS-3812's row names it and this story wires it. |
| Config group name | Resolved 11 Nov 2026. BS-3801 dropped `testRidePageConfig` and now reads BS-3812's single `testRideConfig` group (`BS-3812#C3`) | Not relevant to this section now, because it reads no `testRideConfig` field. |
| BS-3799 600-mile expanded search | Superseded | The 22 Oct engineering note is not built. David Tidy edited the BS-3799 criteria that day and Kamil Stepien removed scenario 4 on 3 Nov. This page keeps the 300-mile point search. |
| BS-3800 Junction pin on `/find-a-store` | Decided 4 Nov 2026 (David Tidy, BS-3798 comment): the pinning is to be removed. BS-3800 implements it | Does not block this page. This page never calls the pin. |
| BS-3802 model filter | David Tidy, 4 Nov 2026 (BS-3798 comment): choosing a model should narrow the shops through the existing calls. BS-3802 owns it | Do not filter or grey out shops here. BS-3802 narrows `C1` and passes the result through `C2`. If BS-3802 needs a model-aware Randem call, that story changes the call in `useTestRideLocation`. |
| BS-3804 and BS-3805 send | Later stories | Do not submit the form or call the enquiry counter. They read `C3`. |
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
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts` — `getStoreAddress`, dealer-locator gate, Test Rides dropdown, and the order case at line 216. BS-3800 rewrites that case to distance order, so the baseline is the post-BS-3800 version, not `81ca1423`.
  - `tests/unit/composables/useRandem/useRandem.spec.ts` — nearby success and failure. Its mock uses `measure: 'km'` and `radius: 100`. Do not retune it to 300 miles.
  - `pages/StoreFinder/StoreFinderUtils.spec.ts` — details still resolve from `sf_results`, then `GET /location/{id}`.
  - `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` — Book a Test Ride still requires both flags.
- **11 storefronts**: The inventory is Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). The Closest store journey is the same on every one of those shops. When the prompt does not yield a place, the page uses that shop's entry in `storeFinderDefaultLocations`, including London for the United Kingdom and Global and New York for the United States. Geolocation error sentences already exist in `lang/en.js`, `en-US.js`, `en-SG.js`, `de.js`, `fr.js`, `nl.js`, `es.js`, `it.js`, and `ja.js`. BS-1461 (`81ca1423`) changed other translation values in those files and left these keys in place. The four Bloomreach sentences show UK English until that channel fills the BS-3812 keys. The Junction line is `marker_image_alt` (`assets/index.ts:186`), which is English on every storefront, the same as `/find-a-store` today. Global still has commerce switched off. This section does not depend on that flag. It uses the London default when the prompt does not yield a place.
- **Env mapping trap**: Do not read `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS` (`helpers/index.ts:57`). Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`, which is a different name, so the code falls back to `40233`. That trap belongs to Find a Store sorting and BS-3800. Do not add this path to the HTTP cache `matchRoute` table.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `showingLocationsNear` (`BS-3812#C1`) | No Bloomreach field exists. The code constant is `Showing locations near [area]`. The page replaces `[area]` with the formatted address. | None needed. No coordinates and no shop email are logged. |
| `locationNotFoundMessage` (`BS-3812#C1`) | Code constant `We could not find that location. Check it and try again.` | Code constant. Do not reuse the Find a Store pair "Sorry!" / "There are no Brompton brand or retail stores in this location yet." (`StoreFinder.vue` empty state). That pair describes an empty shop list, and this message keeps the previous shops. |
| `loadMoreStoresLabel` (`BS-3812#C1`) | Code constant `Load more stores` | None needed. |
| `notAvailableMessage` (`BS-3812#C1`, `BS-3799#C2`) | Code constant "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance" | None needed. Shown after a successful search with no participating shop, with no Find a Store link. This section does not read `findAStoreLinkLabel`. |
| Request-failure sentence | **Assumption**: existing `$t('Something went wrong.')` | Vue i18n falls back to `en-GB` for that key. No Bloomreach key. |
| `NUXT_ENV_STORE_FINDER_API_KEY`, `NUXT_ENV_STORE_FINDER_MAP_ID`, Randem base URL and application id | Already deployed for Find a Store | No new variable. If the map id is missing, the map fails the same way Find a Store's map fails. Do not invent a second key. |
| `lang/*.js` | No new keys | Geolocation failures and the request failure use the existing `$t` keys listed in §4. |

The shared loader still does not substitute a UK document. Do not add a UK fallback inside `useBloomreachVsfConfig`, and do not add a fallback or log for these four sentences. They are code text until Asitha adds a field.

---

## 8. Security / PII / GDPR

- **PII touched?** The section collects no name, email, or phone. Device coordinates are location data. They go to Google's Geocoder and then to `GET /distance/nearby` as `latitude` and `longitude`, which is the path Find a Store already uses after its location button. They are not written to a log line and not written to `dataLayer`. `emailAddress` and `phone` are on the Randem record (`composables/useRandem/types/index.ts:61-62`) and must not be rendered. `Show_Email_on_COM__c` decides whether the shop can be on the list, inside BS-3799's helper. It is not a reason to print the email. The helper logs nothing, and BS-3799 allows a blank `emailAddress` on a listed shop. `selectedStore` (`C3`) hands the whole record, email included, to BS-3804 and BS-3805 in memory. This section does not render, log, or push it.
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

| Spec file | Input | Expected (oracle) | Kills |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useTestRideLocation/useTestRideLocation.spec.ts` | Mount with geolocation granted at a UK point, a Geocoder result with country `GB`, and a nearby response of three participating shops | `getCurrentPosition` gets `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000`. `findNearestStores` gets `measure: 'mi'`, `radius: 300`, and those coordinates. `areaLabel` is `formatted_address`. `selectedStoreId` is the nearest shop's `locationId` (AC "nearest store is pre-selected"). | The `onMounted` search call, and the index 0 pre-select |
| same | Nearby items at 5, 2, and 2 miles named "Zed" and "Alpha", with the real `compareStoresByDistanceThenName` | `participatingShops` order is Alpha 2, Zed 2, then 5 (`BS-3800#C1`). The mocked Randem array keeps its original order. | The sort call, and sorting a copy rather than the response |
| same | Each of: no `navigator.geolocation`, deny (code `1`), timeout, missing country component, country `BR` | Each sets the matching existing `$t` sentence, then searches `storeFinderDefaultLocations[storefrontConfig.name]`. United States searches New York and United Kingdom searches London. No `sf_*` key is written. | The fallback branch for each failure |
| same | Typed string with no suggestion, then Geocoder returns `[]` | Forward geocode is restricted to the lookup country. `message` is `'locationNotFound'`. Previous `areaLabel`, `participatingShops`, `selectedStoreId`, and `searchedPoint` are unchanged (AC "previous location and store list are kept"). `useStoreFinder` is not imported by the module. | The early return before the shop list is replaced |
| same | Successful first search, then a second search where `findNearestStores` returns `undefined` and sets `error.value.findNearestStores` | `message` is `'requestFailed'`. Previous shops and selection are unchanged (`BS-3799#C2`). | The `error.findNearestStores` check |
| same | First search on mount, `findNearestStores` returns `undefined` and sets `error.value.findNearestStores` | `message` is `'requestFailed'`, not `'notAvailable'`. `participatingShops` stays `[]` and `selectedStoreId` stays `null` (`BS-3799#C2`). | Checking the error before the participating helper |
| same | Resolved place, nearby returns two shops that both fail `BS-3799#C1` | `participatingShops` is `[]`, `selectedStoreId` is `null`, `message` is `'notAvailable'` (`BS-3799#C2`). | The clear-and-flag branch for an empty participating list |
| same | `selectStore('B')`, then `participatingShops` holds A and B | `selectedStore.value.locationId` is `'B'` (`C3`). With an empty list, `selectedStore.value` is `null`. | The `selectedStore` computed lookup |
| `components/brompton/molecules/TestRideStoreList/TestRideStoreList.spec.ts` | `stores` of nine shops | Four cards render. Load more shows eight, then nine, then the button is gone (AC "Load more stores shows the next four"). The button label is the constant `Load more stores`. | The `slice(0, visibleCount)`, and the button `v-if` |
| same | `stores` replaced with a new array after Load more | Four cards render again (`C2`). | The watch that resets the count |
| same | Card click on the second card | Emits `select` with that `locationId` and does not call `router.push`. The selected card has the selected class. | The click handler, and the selected class binding |
| same | A Junction shop and a Retailer shop | Neither card shows a Junction line (`BS-3800#C2` withdrawn). No card text contains `emailAddress` or `phone`. | The absent-field guard |
| `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.spec.ts` | Mount with four shops | The `Map` constructor gets element `#test-ride-map`, `scrollwheel: false`, and `gestureHandling: 'greedy'` (AC "scroll-wheel zoom is disabled"). `fitBounds` gets the four pins (AC "zooms to show those stores"). | Each new constructor key, and the `fitBounds` call |
| same | `visibleCount` changes from 4 to 8 | `fitBounds` is called again with eight pins (AC "zooms out to accommodate"). | The `visibleCount` watch |
| same | Marker click, then a map `idle` event | Emits `select` with that id. No `router.push`. `findNearestStores` is not called. | The marker click handler |
| same | `stores` becomes `[]` with `searchedPoint` set | Pins are cleared. `setCenter` gets the point and `setZoom` gets `12`. | The empty-list camera branch |

### QA smoke (human)

- [ ] Happy path: On the UK host, with the store-finder flag on, open `/find-a-store/test-ride`. The browser prompt appears. Allow it. Confirm the area sentence, four cards, a selected nearest shop, and a map framed on those pins.
- [ ] Negative / edge: Deny the prompt and confirm the permission sentence, then shops around London. Repeat the deny path on the US host and confirm the fallback city is New York. Type a postcode and press Search. Confirm the list and the map move and the nearest shop is selected. Search a string Google cannot resolve and confirm the previous shops and the previous area stay, with the config error visible. Search a real place that has no participating shop and confirm the not-available message replaces the cards, with no Find a Store link. Block `/distance/nearby` in DevTools, search again, and confirm "Something went wrong." appears while the previous cards stay. A Junction shop shows the Brompton Junction Store line. Drag, pinch or double-tap, and use + and −. Confirm the map moves and no new shop request is sent. Confirm the mouse wheel scrolls the page. Load more reveals the next shops and the map zooms out to include them.
- [ ] Untouched regression: Open `/find-a-store` in the same visit after a failed postcode on the test-ride page. The finder list must still be its own search, not emptied. The finder location button still asks only after it is tapped. The store-page Book a Test Ride button still opens the overlay. Card text on the test-ride page contains no dealer email. A channel that lacks the four BS-3812 keys shows the UK English sentences. At 1024 pixels and wider, the cards sit in BS-3901's column beside the map. Header and search stay as BS-3801 left them.

### Postman

No collection change. No new request body. The nearby call stays `GET /distance/nearby` with `latitude`, `longitude`, `radius: 300`, and `measure: 'mi'`. Do not fire a live request against production while implementing.

If a 404 for `/find-a-store/test-ride` was cached at the edge before BS-3801 publishes the route, purge that URL after the first deploy that publishes it. The HTTP cache table does not gain this path.

---

## How to Defend This in Refinement

- **Why this approach**: Find a Store already searches Randem around a point and draws Google pins. The request page needs a different camera, a page size of four, a selection that stays on the page, and a failed lookup that keeps the previous shops. Those rules live in new files so the shared finder and its locking tests stay as they are. The order, the Junction label, the participating rule, and the copy fallback each come from the sibling story that owns them. The form and the finder then sort the same way, and an editor fills one set of keys.
- **Alternatives rejected**: Calling `useStoreFinder()` would write `sf_results` and clear Find a Store when a place fails. Editing `StoreFinderMap`'s constructor would change zoom and scroll on `/find-a-store` even if its spec stayed green. `gestureHandling: 'cooperative'` turns a one-finger drag into a page scroll, and the acceptance criterion says drag pans the map. A file at `pages/find-a-store/test-ride.vue` would publish the URL even when the store-finder flag is off. A local sort and a local copy fallback were in the 4 Nov draft. They were dropped because BS-3800 and BS-3812 land first and already provide both.
- **Invariants protected**: Randem stays a 300-mile point search with `measure: 'mi'`. Salesforce is not written. This page does not mutate `sf_results`. `getFilteredStores` and the Junction radius trap stay on the finder. New events do not copy the hashed email, hashed phone, or dealer email on the existing booking overlay. The selected shop's email reaches BS-3804 in memory only.

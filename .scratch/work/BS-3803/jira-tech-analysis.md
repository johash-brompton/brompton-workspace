# `BS-3803` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: L — `5.0` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
Fill the Closest store section on `/find-a-store/test-ride` so it asks the browser for location permission when the section opens, lists four participating shops in distance order, and frames those pins on a map that selects a shop on this page. Product confirmed this permission prompt on 15 Oct 2026.

---

### `pages/TestRide/TestRide.vue`
- BS-3801 creates this file. It is absent on `dev` at `0a068e28`, so fill `#test-ride-closest-store` only after that file exists, and keep `id="test-ride-map"`.
  - Leave the hero, heading, intro, model section, contact section, and `dynamic-page-container` as BS-3801 left them.
- Mount the area sentence, the place field, the unresolved-place error, `TestRideStoreList`, and `TestRideStoreMap` in that section.
- Build the Google `Loader` with the options from `pages/StoreFinder/StoreFinder.vue` lines 163-168, and pass it into the map.
  - The script id is `google-maps-script__${language}`, the key is `NUXT_ENV_STORE_FINDER_API_KEY` at line 165, and the version is `'weekly'`.
  - The loader reads that existing key. `nuxt.config.js` has no `env` block, and this story does not add one.
- Read `showingLocationsNear` and `unresolvedLocationMessage` from `testRidePageConfig`, the page group BS-3801 adds in Bloomreach. Bloomreach is the content system editors use for each market's sentences.
  - Replace `{area}` in `Showing locations near {area}` with `formatted_address`.
  - A missing `showingLocationsNear` shows `Showing locations near {area}`. A missing `unresolvedLocationMessage` shows `We could not find that place. Check the postcode and try again.`
  - `Logger.error` records the key name. Coordinates and the shop email stay out of that log.
- Find a Store still asks for location only after the customer chooses "Use my current location". This section asks for permission when it mounts.
- Import `TestRideStoreList` and `TestRideStoreMap` on this page. Leave out `useStoreFinder`, `StoreFinderMap`, `StoreFinderResults`, `StoreFinderForm`, and `StoreFinderBTRF`.
- Creating `pages/find-a-store/test-ride.vue` would publish `/find-a-store/test-ride` even when `NUXT_ENV_STORE_FINDER_ENABLED` is not `'true'`.
  - Nuxt builds file routes before `extendRoutes` at `nuxt.config.js` line 150.
  - BS-3801 registers `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }` inside that flag at `nuxt.config.js` lines 238-250. This story does not add another route.

### `composables/useTestRideLocation/index.ts`
- Add `useTestRideLocation` for the permission prompt, the nearby shops, and the selected shop.
  - `ssrRef` is the Nuxt 2 value carried from the server render into the browser, and `useAsync` would search while that HTML is built. This composable keeps ordinary refs and starts the search in `onMounted`, so the first HTML for Closest store contains no shops.
- Call `navigator.geolocation.getCurrentPosition` with `enableHighAccuracy: false`, `timeout: 10000`, and `maximumAge: 30000`.
  - Those options match `components/brompton/molecules/StoreFinderForm/StoreFinderForm.vue` lines 233-237. The composable does not log those coordinates.
- Reverse-geocode with `google.maps.Geocoder` and `{ location: { lat, lng } }`, as that form does at lines 241-244.
  - Import `geocoding` and `places` the way the form does at lines 320-322.
- When the first result's country `iso2` is in `storeFinderCountries`, label the area with `formatted_address`, remember that `iso2` for the next typed search, and search from those coordinates.
  - `storeFinderCountries` is `composables/useStoreFinder/assets/index.ts` line 258, and the country check matches `StoreFinderForm.vue` lines 257-264.
  - When a customer on the UK shop allows a location in the United States, the page searches around those coordinates because `US` is in `storeFinderCountries`. The page does not replace those coordinates with London.
- Call `findNearestStores` with `measure: 'mi'`, `radius: 300`, and the coordinates. The method is `composables/useRandem/index.ts` lines 81-86. Randem Retail is the dealer directory.
  - Take only `findNearestStores` from `useRandem()`. `sendBookTestRideEmail` and `sendTestRideEvent` stay unused.
  - Salesforce holds the dealer account data, and this page does not update those records.
  - Pass the nearby shops through `getParticipatingTestRideStores` from BS-3799. If that helper is missing, add it and its spec beside `getFilteredStores`, and leave `getFilteredStores` unchanged.
  - Sort the participating shops by numeric `distance`, then `storeName` from A to Z, and select index 0. Keep that array in one ref so BS-3802 can narrow those same shops.
  - The nearby call sends no country. A shop more than 300 miles from the point stays hidden until the customer types a nearer place, and a shop across a border can sit inside the circle.
- When geolocation is missing, permission is denied, the call times out, the country component is missing, or the country is outside `storeFinderCountries`, the page shows Find a Store's matching `$t` sentence and searches that market's usual city.
  - `GEO_ERROR_CODES.PERMISSION_DENIED` is `1` at `StoreFinderForm.vue` lines 91-93. Timeout and every other geolocation failure use `$t('Something went wrong.')`.
  - The usual city is `storeFinderDefaultLocations[storefrontConfig.name]`. The name comes from `$bigcommerce.config` at `composables/useStoreFinder/index.ts` line 10.
  - The eleven cities stay Brussels, Paris, Berlin, London for Global and the United Kingdom, Milan (`Milano MI, Italia`), Tokyo (`日本、東京都`), Amsterdam, Singapore, Valencia, and New York.
  - After a refusal, that search uses New York on the United States shop and Tokyo on the Japan shop. The lookup country is that city's `iso2`.
- When the customer taps the area name, the page reveals an input and a Search button. The label is the existing `$t('Search')` key.
  - Autocomplete follows `StoreFinderForm.vue` lines 167-173.
  - The request asks for `address_components`, `formatted_address`, and `geometry`, with `types: ['geocode']` and `componentRestrictions.country` set to the current lookup country.
  - A chosen suggestion supplies the geometry for the search. With no suggestion, the page forward-geocodes the typed text in that same country.
  - A resolved place replaces the area, runs the nearby search, resets the visible shops to four, and selects the first shop.
  - When geocoding returns nothing, the page shows the unresolved-place sentence and keeps the previous area, shops, selection, and camera.
  - This typed search must not call `useStoreFinder.search()`.
- When `findNearestStores` returns `undefined`, the page keeps the previous shops and does not show the unresolved-place sentence.
- A resolved place whose participating list is empty replaces the previous shops, clears the selection, and shows the not-available message and the `/find-a-store` link that BS-3799 owns.
- `visibleCount` starts at 4, and each Load more increases it by 4.
- A card click and a marker click store one selected id.
- `useTestRideLocation` does not write `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedLocation`, or `sf_useAsync` (`composables/useStoreFinder/index.ts` lines 20-26 and 63-76).
  - This composable skips `useStoreFinder()`, `getFilteredStores`, and any `dataLayer` push.

### `tests/unit/composables/useTestRideLocation/useTestRideLocation.spec.ts`
- Put this spec under `tests/unit/composables/`, where `useStoreFinder.spec.ts` already lives.
- Lock an allowed location, a refusal that searches the usual city, a typed place that keeps the previous shops when geocoding returns nothing, an undefined nearby result, and an empty participating list.
  - The module source must not import `useStoreFinder`.
  - Mock `useLogger`, because the test logger silences `Logger.error`.

### `components/brompton/molecules/TestRideStoreList/TestRideStoreList.vue`
- There is no list component for this section yet. Each card shows `storeName`, `getStoreAddress(locationInformation)`, and `distanceText`.
- The list renders the current window, four shops at a time. Load more reveals the next four and hides once nothing remains.
  - The button label is `loadMoreStores` from `testRidePageConfig`. A missing key shows `Load more stores`, and `Logger.error` records that key.
- The card click reports the shop id and does not link to `/find-a-store/stores/:id`.
  - The list highlights the card for the selected id and calls `scrollIntoView` on it.
  - The card does not render `emailAddress` or `phone`.
- BS-3800 owns the Brompton Junction Store label on this card.

### `components/brompton/molecules/TestRideStoreList/TestRideStoreList.spec.ts`
- Colocate this spec with the component, matching `StoreFinderResults.spec.ts`.
- Lock the four-shop window, Load more, a card click that stays on this page, and rendered text with no `emailAddress`.

### `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.vue`
- Bind this component to `#test-ride-map`, the empty map box BS-3801 leaves in Closest store.
- Copy `disableDefaultUI: true`, `zoomControl: true` at `LEFT_BOTTOM`, `minZoom: 4`, `maxZoom: 16`, `backgroundColor: '#F2F1F0'`, and `mapId: process.env.NUXT_ENV_STORE_FINDER_MAP_ID` from `components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue` lines 59-67. The map id is line 60.
- Set `scrollwheel: false` and `gestureHandling: 'greedy'`, and leave `disableDoubleClickZoom` unset.
  - The mouse wheel scrolls the page. Drag, pinch, double-tap, and the zoom buttons move the map.
  - Cooperative `gestureHandling` turns a one-finger drag into a page scroll, and this map needs that drag to pan.
- Load the `maps`, `marker`, and `core` libraries with `importLibrary`, as `StoreFinderMap.vue` lines 207-209 do.
- Plot Advanced Markers for the shops in the current slice, and call `fitBounds` on those pins when the slice changes.
  - A single pin, or several pins on the same coordinate, uses `setCenter` on that point and `setZoom` to 16.
  - A failed place lookup skips `fitBounds`. Pan and zoom do not call `findNearestStores`.
  - When a resolved search has no participating shop, clear the pins and centre the searched point at zoom 12.
- A marker click emits the shop id and leaves the route unchanged. The map highlights the pin for the selected id.

### `components/brompton/molecules/TestRideStoreMap/TestRideStoreMap.spec.ts`
- Lock `scrollwheel: false`, `gestureHandling: 'greedy'`, element id `test-ride-map`, and `fitBounds` of the visible pins.
- A marker click emits the shop id without calling `router.push`. Pan and zoom leave `findNearestStores` uncalled, and a failed lookup leaves `fitBounds` uncalled.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `3.5` | Vertical slice: new location helper, card list, dedicated map, page-section wiring, and specs. The page file itself belongs to BS-3801. |
| UI / Styling / SDK (`uiAndSdkSp`) | `1.0` | Google Maps camera, Advanced Markers, Places autocomplete, Geocoder, and the browser location prompt. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | Three optional strings on the test-ride page config. The Randem nearby search is reused, not a new API. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | Ordinary refs. No `useAsync` / `ssrRef`. Shared finder helpers and `sf_*` keys stay untouched, so the isolation cost is the new helper already counted in base scope. |
| **Total → Tier** | **`5.0` → `L`** | `4.0+` selects Tier L. Single repository, so no frontier-model escalation. |

- **Why this size**: This is a location and map slice across several new pieces. The Maps SDK is a full UI point. Keeping Find a Store's shared list alone avoids the server-render point, which is why the new code does not call the existing store-finder search.
- **Sizing comparisons**: `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)`. BS-3801 (3.0 SP — request-page shell) is the page this section fills. It is not a sizing comparison, because that shell has not shipped and it does not include a map.
- **AI Agent Spec**: `.scratch/work/BS-3803/agent-tech-spec.md`

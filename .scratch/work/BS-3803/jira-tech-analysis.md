# `BS-3803` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: L — `5.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: Closest store section (`#test-ride-closest-store`), area sentence, place field, unresolved-place sentence, usual city (`storeFinderDefaultLocations`), participating shops, store cards (**TestRideStoreList**), map (**TestRideStoreMap**), map box (`#test-ride-map`), permission prompt, not-available message.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach
- The `testRidePageConfig` group is created by BS-3801, so these changes land once that story, BS-3799, and BS-3800 are merged
- A fourth optional string should carry the not-available sentence that BS-3812 owns (currently `notAvailableMessage`), with the UK English sentence from BS-3799's spec as the fallback and **Logger.error** called with the key name when it is blank
- Three optional strings should be added to `testRidePageConfig`, and a blank key should show the UK English sentence below and call **Logger.error** with the key name
  - The log line should carry no coordinates and no shop email
- `showingLocationsNear` is "Showing locations near {area}", with `{area}` replaced by `formatted_address`
- `unresolvedLocationMessage` is "We could not find that place. Check the postcode and try again."
- `loadMoreStores` is "Load more stores"

### pages\TestRide\TestRide.vue
- In `#test-ride-closest-store`, the area sentence, the place field, the unresolved-place sentence, **TestRideStoreList**, and **TestRideStoreMap** should be mounted, with `id="test-ride-map"` kept on the map box
- A Google **Loader** should be built with the options from **StoreFinder.vue** and passed into the map
  - `id` is `google-maps-script__${language}`, the key is `NUXT_ENV_STORE_FINDER_API_KEY`, and `version` is `'weekly'`
- No `pages/find-a-store/test-ride.vue` should be created, so the URL stays behind `NUXT_ENV_STORE_FINDER_ENABLED` on the BS-3801 route
- The hero, heading, intro, model section, contact section, `dynamic-page-container`, and the absence of *useStoreFinder*, **StoreFinderMap**, **StoreFinderResults**, **StoreFinderForm**, and **StoreFinderBTRF** will have to be maintained as-is

### composables\useTestRideLocation\index.ts
- A new composable, *useTestRideLocation*, should be added for the permission prompt, the nearby shops, and the selected shop
  - It should use ordinary refs and start the search in **onMounted**, so the first HTML for Closest store contains no shops
- On mount, the permission prompt should open, as Product confirmed on 15 Oct 2026, through **navigator.geolocation.getCurrentPosition** with `enableHighAccuracy: false`, `timeout: 10000`, and `maximumAge: 30000`
  - Those coordinates should not be logged
- The position should be reverse-geocoded with **google.maps.Geocoder** and `{ location: { lat, lng } }`, importing `geocoding` and `places` the way **StoreFinderForm.vue** does
- When the first result's country `iso2` is in **storeFinderCountries**, the area should be labelled with `formatted_address`, that `iso2` kept for the next typed search, and the search run from those coordinates
  - A UK-shop customer who allows a United States location is searched around those coordinates, because `US` is in **storeFinderCountries**
- Only **findNearestStores** should be taken from *useRandem*, and it should be called with `measure: 'mi'`, `radius: 300`, and the coordinates
- The nearby shops should be passed through **getParticipatingTestRideStores** from BS-3799 (written on its local branch, not yet on `dev`), which returns the list only, sorted by numeric `distance` then `storeName` from A to Z, with index 0 selected
  - The participating array should sit in one ref, so BS-3802 can narrow those shops
- When geolocation is missing, denied, or times out, or the country is missing or unserved, Find a Store's matching `$t` sentence should show and the usual city should be searched
  - `GEO_ERROR_CODES.PERMISSION_DENIED` is `1`, and a timeout or any other failure uses `$t('Something went wrong.')`
  - The usual city is `storeFinderDefaultLocations[storefrontConfig.name]`, and the lookup country becomes that city's `iso2`
  - London covers the United Kingdom and Global, and New York covers the United States
- Tapping the area name should reveal an input and a Search button labelled with the existing `$t('Search')` key
  - Autocomplete should request `address_components`, `formatted_address`, and `geometry`, with `types: ['geocode']` and `componentRestrictions.country` set to the current lookup country
  - A chosen suggestion supplies the geometry, and with no suggestion the typed text should be forward-geocoded in that country
- A resolved place should replace the area, run the nearby search, reset the visible shops to four, and select the first shop, without calling **useStoreFinder.search()**
- When geocoding returns nothing, the unresolved-place sentence should show and the previous area, shops, selection, and camera should stay
- When **findNearestStores** returns `undefined`, the previous shops should stay and the unresolved-place sentence should not show
- A resolved place with an empty participating list should replace the previous shops, clear the selection, and show the not-available message from BS-3812 and the `/find-a-store` link
- `visibleCount` should start at 4 and grow by 4 on each Load more, and a card click or a marker click should store one selected id
- **Assumption**: The nearby call sends no country, so a shop more than 300 miles from the point is hidden while a shop across a border can appear in the list.
- `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedLocation`, `sf_useAsync`, *useStoreFinder*, **getFilteredStores**, and the `dataLayer` will have to be maintained as-is, with no write or push from this composable

### components\brompton\molecules\TestRideStoreList\TestRideStoreList.vue
- A new component should render cards with `storeName`, **getStoreAddress** of `locationInformation`, and `distanceText`, four at a time
- Load more should reveal the next four and hide once nothing remains, with its label from `loadMoreStores`
- A card click should report the shop id, highlight that card, and call **scrollIntoView** on it, without linking to `/find-a-store/stores/:id`
- `emailAddress` and `phone` should not be rendered, and BS-3800 adds the Brompton Junction Store label to this card

### components\brompton\molecules\TestRideStoreMap\TestRideStoreMap.vue
- A new component should bind its own map to `#test-ride-map`, the empty map box BS-3801 leaves in Closest store
- The constructor should copy these options from **StoreFinderMap.vue**:
  - `disableDefaultUI: true`, `zoomControl: true` at `LEFT_BOTTOM`, `minZoom: 4`, and `maxZoom: 16`
  - `backgroundColor: '#F2F1F0'` and `mapId: process.env.NUXT_ENV_STORE_FINDER_MAP_ID`
- `scrollwheel: false` and `gestureHandling: 'greedy'` should be added, with `disableDoubleClickZoom` left unset
  - The mouse wheel scrolls the page, and drag, pinch, double-tap, and the zoom buttons move the map
- The `maps`, `marker`, and `core` libraries should be loaded with **importLibrary**, as **StoreFinderMap.vue** does
- Advanced Markers should be plotted for the shops in the visible slice, and **fitBounds** called on those pins when the slice changes
  - A single pin, or several pins on one coordinate, should use **setCenter** on that point and **setZoom** to 16
  - A failed place lookup should skip **fitBounds**, and pan and zoom should not call **findNearestStores**
  - A resolved search with no participating shop should clear the pins and centre the searched point at zoom 12
- A marker click should emit the shop id, keep the current route, and highlight that pin
- **StoreFinderMap.vue** and its constructor will have to be maintained as-is

### tests\unit\composables\useTestRideLocation\useTestRideLocation.spec.ts
- This new spec should mock *useLogger*, because the test logger silences **Logger.error**
- A test can be added that checks an allowed location calls **getCurrentPosition** with the three options, then **findNearestStores** with `measure: 'mi'` and `radius: 300`, and selects the first shop
- A test can be added that checks each prompt failure shows the matching `$t` sentence and searches the usual city without writing `sf_results`
  - New York on the United States shop and London on the United Kingdom shop
- A test can be added that checks a typed place with no geocode result keeps the previous shops, selection, and camera and does not call **useStoreFinder.search**
- A test can be added that checks an `undefined` nearby result keeps the previous shops without the unresolved-place sentence
- A test can be added that checks an empty participating list clears the shops and exposes the not-available state
- A test can be added that checks a null `testRidePageConfig` shows the three UK English sentences and logs each key name
- A test can be added that checks the module source does not import *useStoreFinder*

### components\brompton\molecules\TestRideStoreList\TestRideStoreList.spec.ts
- This new spec should sit beside the component, matching **StoreFinderResults.spec.ts**
- A test can be added that checks four cards render, Load more shows the next four, and the button hides when none remain
- A test can be added that checks a card click selects in place without routing to `/find-a-store/stores/:id`
- A test can be added that checks the rendered text contains no `emailAddress`

### components\brompton\molecules\TestRideStoreMap\TestRideStoreMap.spec.ts
- A test can be added that checks the constructor gets `scrollwheel: false`, `gestureHandling: 'greedy'`, and element id `test-ride-map`, and **fitBounds** frames the visible pins
- A test can be added that checks a marker click emits the shop id without calling **router.push**
- A test can be added that checks pan and zoom leave **findNearestStores** uncalled and a failed lookup leaves **fitBounds** uncalled
- A manual check is needed in a browser that the mouse wheel scrolls the page while drag and pinch move the map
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

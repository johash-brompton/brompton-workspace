# `BS-3803` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: L — `5.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: Closest store section (`#test-ride-closest-store`), area sentence, place field, message line, usual city (`storeFinderDefaultLocations`), participating shops, selected shop, store cards (**TestRideStoreList**), card column (`#test-ride-store-cards`), map (**TestRideStoreMap**), map box (`#test-ride-map`), permission prompt, no-store state, chat.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### pages\TestRide\TestRide.vue
- Currently this file has the Closest store heading and an empty map box and card column in lines 22 to 28, created by BS-3801 and BS-3901, so the section should be filled here
- *useTestRideLocation* should be called once, and the area sentence, the place field, and the message line mounted in `#test-ride-closest-store` above the store row
- **TestRideStoreMap** should be mounted on the map box and **TestRideStoreList** inside the card column, both given the same `stores` array and `selectedStoreId`
  - `stores` is the participating shops, which BS-3802 later narrows by model before passing them in
  - Both `select` events should call **selectStore**
- A Google **Loader** should be built with the options from **StoreFinder.vue** in lines 163 to 168 and passed to the map and the composable
- Every store-search sentence should be a `$t` key, because translation sheet v1.9 on BS-3812 marks these rows "Language file/hardcode"
  - `Showing locations near {location}` with the area, `Postcode` as the place field hint, `Load more stores`, and the existing `Search`
  - The postcode-not-found error is `We couldn't find that location. Please try another`, from sheet row 25, although the criteria say it comes from the VSF config
- When no shop participates within 300 miles, the BS-3799 scenario 5 sentence should show word for word, with no links: "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance"
  - **QA note**: the AC and prototype v1.8 gave different sentences; the AC sentence was chosen on 3 Dec 2026 after the developer spoke with Asitha Navaratne
  - The card column should show one "No test ride stores nearby" card, and the store row should get an empty modifier that greys the map from 1024 pixels and hides it below
  - The sentence and the card are English until the sheet has rows for them
  - Send Request is not greyed (BS-3804) and the desktop "None selected" summary is not built (BS-3901)
- **Assumption**: no story owns a request-failure sentence, so a failed nearby search shows the existing `$t('Something went wrong.')`. If Asitha adds a field and BS-3812 names it, only that mapping changes.
- The hero, heading, intro, model section, contact section, Send Request button, store row classes, and the absence of *useStoreFinder*, **StoreFinderMap**, **StoreFinderResults**, **StoreFinderForm**, and **StoreFinderBTRF** will have to be maintained as-is

### composables\useTestRideLocation\index.ts
- A new composable, *useTestRideLocation*, should hold the area, the participating shops, the selected shop, and the message line state in ordinary refs, with types in `types\index.ts`
  - The search starts in **onMounted**, so the first HTML for Closest store contains no shops
- On mount, the permission prompt should open through **navigator.geolocation.getCurrentPosition** with `enableHighAccuracy: false`, `timeout: 10000`, and `maximumAge: 30000`, as Product confirmed on 15 Oct 2026
  - Those coordinates should not be logged
- The position should be reverse-geocoded with **google.maps.Geocoder**, and when the country `iso2` is in **storeFinderCountries** the area should be labelled with `formatted_address` and searched from those coordinates
- When geolocation is missing, denied, or times out, or the country is missing or unserved, Find a Store's matching `$t` sentence should show and the usual city for that storefront should be searched
  - London covers the United Kingdom and Global, and New York covers the United States
- Only **findNearestStores** and `error` should be taken from *useRandem*, with `measure: 'mi'` and `radius: 300`
- The nearby shops should go through **getParticipatingTestRideStores** from BS-3799, then a copy should be sorted with **compareStoresByDistanceThenName** in the storefront locale, with index 0 selected
- Tapping the area name should reveal the place field with Find a Store's autocomplete options, a `$t('Postcode')` hint, and a `$t('Search')` button, restricted to the current lookup country
- A resolved place should replace the area, run the nearby search, reset the store cards to four, and select the first shop
- When geocoding returns nothing, the message line should show the not-found `$t` sentence and the previous area, shops, selection, and camera should stay
- When **findNearestStores** fails, it returns nothing, and the page should treat that as a failure: the message line should show the request-failure sentence and the previous shops should stay. The page does not rely on the shared `error.findNearestStores` flag, because each new search clears it.
- Each search is numbered, and only the newest one may change the page. A location answer that arrives after the customer has typed a postcode, or an older postcode search that finishes late, is ignored
- After a search with no test ride shops nearby, a postcode Google cannot find should show its own error in place of the 300-mile sentence, while the empty card and the grey map should stay. Searching another real place with no shops should bring the 300-mile sentence back
- Tapping the area name should open an empty postcode box and hide the sentence. A successful search should close the box and show the new area, and a postcode that cannot be found should keep the box open with the error
- On load the page should show the default city's shops straight away (London on the UK site, New York on the US site) while the browser asks for location. If the customer allows it, the cards and map should move to their area. If they decline or ignore the prompt, the default city should stay with no error message
  - That flag should be checked before **getParticipatingTestRideStores**, which turns a failed `undefined` into an empty list
- When Randem answers and no shop participates, the shops and the selection should be cleared and `message` set to `notAvailable`, which drives the no-store state
- **selectedStore** should expose the full Randem record of the selected shop, or `null`, for BS-3804 and BS-3805
- `sf_results`, `sf_findNearestStoresResponse`, `sf_selectedLocation`, `sf_useAsync`, *useStoreFinder*, **getFilteredStores**, and the `dataLayer` will have to be maintained as-is

### composables\useStoreFinder\helpers\nearestStoreOrder.ts
- Currently Find a Store sorts shops by distance alone in **getFilteredStores** in line 87, and Randem returns shops at the same distance in no name order, so shops at an equal distance can come out in any name order today
  - A live London search on 3 Dec 2026 had six equal-distance pairs, and four of them were out of name order
- A new pure compare, **compareStoresByDistanceThenName**, should order shops by distance and then by `storeName` with **localeCompare** in the storefront locale, with a nameless shop last
  - This story builds it so the form can sort, and BS-3800 then uses the same compare on Find a Store
- **getFilteredStores** in `helpers\index.ts` will have to be maintained as-is

### composables\useStoreFinder\helpers\index.ts
- Currently **getStoreAddress** in lines 5 to 13 returns street and city only while BS-3805's request summary adds the postcode itself, so a new **getStoreAddressWithPostcode** should return the **getStoreAddress** text followed by a space and Randem's `zipCode`, leaving out whichever part is empty
  - QA raised the shorter card address as a defect on 4 Dec 2026
- **getStoreAddress** will have to be maintained as-is, because Find a Store's list and map popup print it

### components\brompton\molecules\TestRideSummary\TestRideSummary.vue
- Currently the summary builds street, city and postcode inline in lines 54 to 58, so its `storeAddress` computed can call **getStoreAddressWithPostcode** instead and the card and the summary will show the same text from one place
- The summary's rendered text, which its spec checks as "112 Kingsway, London WC2B 6NS", will have to be maintained as-is

### components\brompton\molecules\TestRideStoreList\TestRideStoreList.vue
- A new component, with an `index.ts` re-export like **StoreFinderResults**, should render four store cards at a time with only `storeName`, **getStoreAddressWithPostcode**, and `distanceText` as Randem sends it, so `emailAddress` and `phone` never appear
- No Junction line should be added: BS-3800 withdrew `getJunctionStoreLabel` on 19 Nov 2026
- Load more should reveal the next four and hide once nothing remains, and a new `stores` array should reset the store cards to four
- A card click should emit `select` with the `locationId`, highlight that card, and call **scrollIntoView**, without linking to `/find-a-store/stores/:id`
  - The highlight copies the model selector's selected card: a 2px black border, a `#f5f5f5` background, the blue tick, and `aria-pressed`
- **StoreFinderResults.vue** and its card links will have to be maintained as-is

### components\brompton\molecules\TestRideStoreList\TestRideStoreList.scss
- Styles can be added for the card, the selected card, the dashed no-store card, and the Load more button
  - The selected card should reuse **TestRideModelSelector.scss** in lines 28 to 30 and 55 to 75

### components\brompton\molecules\TestRideStoreMap\TestRideStoreMap.vue
- A new component, with an `index.ts` re-export like **StoreFinderMap**, should bind its own map to the existing map box rather than render a second `#test-ride-map`
- The constructor should copy `disableDefaultUI`, `zoomControl` at `LEFT_BOTTOM`, `minZoom: 4`, `maxZoom: 16`, `backgroundColor`, and `mapId` from **StoreFinderMap.vue** in lines 59 to 67
- `scrollwheel: false` and `gestureHandling: 'greedy'` should be added from 1024px, so the mouse wheel scrolls the page while drag, pinch, double-tap, and the zoom buttons move the map; below 1024px `gestureHandling: 'cooperative'` should be used instead, so on a phone a one-finger swipe on the map scrolls the page and two fingers move the map
- Advanced Markers should be plotted for the visible store cards only, with **createStoreMarkerElement** as their content so the pins match Find a Store, and **fitBounds** called on them whenever the visible count changes
  - A single pin, or several pins on one coordinate, should use **setCenter** and **setZoom** to 16
  - An empty participating list should clear the pins, centre the searched point at zoom 10, and lock the map until shops return
- The map element should be left without an aria-label, so it matches Find a Store's map
- A marker click should emit `select` with the shop id and keep the current route
- **StoreFinderMap.vue** and its constructor will have to be maintained as-is

### components\brompton\molecules\TestRideStoreMap\TestRideStoreMap.scss
- On desktop the map is as tall as the first four store cards, as in the prototype, and once Load more has run the cards scroll inside the list so the map and the list keep the same height. The map also gets a selected-pin style

### tests\unit\composables\useTestRideLocation\useTestRideLocation.spec.ts
- This new spec should mock *useLogger*, following **useStoreFinder.spec.ts**
- A test can be added that checks an allowed location calls **getCurrentPosition** with the three options, then **findNearestStores** with `measure: 'mi'` and `radius: 300`, and selects the nearest shop
- A test can be added that checks shops at 5, 2, and 2 miles come out in distance then name order without reordering the Randem response
- A test can be added that checks each prompt failure shows its `$t` sentence and searches New York on the United States shop and London on the United Kingdom shop
- A test can be added that checks a place with no geocode result keeps the previous area, shops, and selection and shows the not-found sentence
- A test can be added that checks a failed nearby search keeps the previous shops and shows the request-failure sentence
- A test can be added that checks a failed first search shows the request-failure sentence and not the no-store state
- A test can be added that checks an answered search with no participating shop clears the shops and the selection and sets `notAvailable`
- A test can be added that checks **selectedStore** returns the record for the selected id and `null` for an empty list

### components\brompton\molecules\TestRideStoreList\TestRideStoreList.spec.ts
- A test can be added that checks nine shops show four store cards, then eight, then nine, after which Load more is hidden
- A test can be added that checks a new `stores` array shows four store cards again
- A test can be added that checks a card click emits `select` without calling **router.push** and sets `aria-pressed` on that card only
- A test can be added that checks neither a Junction shop nor a Retailer shows a Junction line, and no card shows `emailAddress` or `phone`

### components\brompton\molecules\TestRideStoreMap\TestRideStoreMap.spec.ts
- A test can be added that checks the constructor gets `#test-ride-map`, `scrollwheel: false`, and `gestureHandling: 'greedy'` on a wide screen or `'cooperative'` on a phone, and **fitBounds** gets the four pins
- A test can be added that checks a visible count of 8 calls **fitBounds** again with eight pins
- A test can be added that checks a marker click emits `select` without calling **router.push**
- A test can be added that checks an empty list clears the pins, centres the searched point at zoom 10, and locks the map

### pages\TestRide\TestRide.spec.ts
- A test can be added that checks the no-store sentence is the exact BS-3799 AC text, with no link inside it
- A test can be added that checks the contact link is absent and nothing throws when the chat has not loaded

### lang\en.js and the other language files
- The new keys should be added with the sheet v1.9 translations for rows 23 to 27, and the no-store sentence and the card lines in `en.js` only
- The existing `Search` value will have to be maintained as-is, so German stays "Suche"
- A manual check is needed in a browser that the mouse wheel scrolls the page while drag and pinch move the map, because Jest does not run Google Maps gestures
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `3.5` | Vertical slice: new location composable, card list, dedicated map, page-section wiring, and four specs. The page file belongs to BS-3801. The shared distance-then-name compare moved here from BS-3800 on 3 Dec 2026. The developer kept the total at 5.5, because the compare is a few lines with four test cases. |
| UI / Styling / SDK (`uiAndSdkSp`) | `1.5` | Google Maps camera, Advanced Markers, Places autocomplete, Geocoder, and the browser location prompt, plus the prototype no-store state from the 2 Dec 2026 grill: the empty card, and the locked and greyed map. The 3 Dec 2026 decision removed the two links and the chat call from the sentence again. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | The Randem nearby call with its error flag. The sentences are `lang/*.js` keys, so no Bloomreach read. No new schema and no new API. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | Ordinary refs. No `useAsync` / `ssrRef`. Shared finder helpers and `sf_*` keys stay untouched. |
| **Total → Tier** | **`5.5` → `L`** | `4.0+` selects Tier L. Single repository, so no frontier-model escalation. At `5.5` the rubric asks for a split check (see below). |

- **Why this size**: This is a location and map slice across several new pieces. The Maps SDK is a full UI point. Keeping Find a Store's shared list alone avoids the server-render point, which is why the new code does not call the existing store-finder search.
- **Split check**: Moving **TestRideStoreMap** and its spec into a separate story is the only clean cut. The selection and zoom criteria need the list and the map together, so this analysis keeps one story. Delivery can still split it at planning.
- **Sizing comparisons**: `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)`. BS-3801 (3.0 SP — request-page shell) is the page this section fills. It is not a sizing comparison, because that shell has not shipped and it does not include a map.
- **AI Agent Spec**: `.scratch/work/BS-3803/agent-tech-spec.md`

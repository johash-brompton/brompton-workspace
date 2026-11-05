# BS-3803 Teach-Me: Request form, location, map and store selection

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code)

Verified Codebase: `brompton-vsf` `origin/dev` @ `81ca1423`, local `HEAD` @ `81ca1423` (fetched 5 Nov 2026). Snippets below were re-read with `git show origin/dev:<path>`. The `brief.md` and `agent-tech-spec.md` line citations for other files were not re-opened in this run, so open them before you quote them in a meeting.

Jira ticket text, code reality, and our recommendations are kept in separate labelled places below.

---

## Layer 1: The 60-Second Big Picture

A customer who wants a test ride opens a new page at `/find-a-store/test-ride`. Near the top, in a section headed "Closest store", the browser asks for their location. If they agree, the page says "Showing locations near [their area]" and shows four participating shops, nearest first, beside a map. They can tap a card or a pin to choose a shop. "Load more stores" shows four more, and the map zooms out to include them. If they would rather search, they tap the area name, type a postcode, and press Search.

This story owns only that section. Its neighbours own everything around it:

| Story | What it owns | What we take from it |
| :--- | :--- | :--- |
| BS-3801 | The page shell and route | The empty section and `#test-ride-map` |
| BS-3901 | The two-column row | `#test-ride-store-cards` |
| BS-3799 | Which shops count as participating | `getParticipatingTestRideStores` |
| BS-3800 | Order and the Junction label | `compareStoresByDistanceThenName`, `getJunctionStoreLabel` |
| BS-3812 | Page sentences in Bloomreach config | `useTestRideCopy().text(key)` |
| BS-3802 | What choosing a model does to the list | We expose `participatingShops` for it to narrow |
| BS-3804 / 3805 | Sending the request | We expose `selectedStore` for them to read |

Jira status of the story: 7 requirements, all settled, no open Product question, 5.0 SP (tier L).

---

## Layer 2: Data Flow

```mermaid
sequenceDiagram
    participant C as Customer browser
    participant P as TestRide.vue (BS-3801)
    participant L as useTestRideLocation
    participant G as Google (Geocoder, Places)
    participant R as Randem GET /distance/nearby
    participant S as TestRideStoreList + TestRideStoreMap

    P->>L: onMounted
    L->>C: navigator.geolocation.getCurrentPosition
    alt allowed
        C-->>L: lat, lng
        L->>G: reverse geocode
        G-->>L: formatted_address, country
        Note over L: country must be in storeFinderCountries
    else denied, timeout, unsupported, country not served
        L->>L: use storeFinderDefaultLocations[storefront]
    end
    L->>R: latitude, longitude, radius 300, measure mi
    R-->>L: shops (or undefined plus error flag)
    L->>L: getParticipatingTestRideStores, then sort copy by distance then name
    L-->>S: stores, selectedStoreId (index 0), areaLabel
    S->>C: 4 cards, pins for those 4, fitBounds
    C->>S: card or pin click
    S-->>L: select(locationId)
```

Nuxt 2 renders the first HTML on the server, then the browser takes over. `navigator.geolocation` exists only in the browser, so this work runs in `onMounted`, not in `useAsync` (the Nuxt helper that runs once on the server and reuses the result in the browser). The state lives in ordinary `ref`s, not `ssrRef` (the reactive value Nuxt carries from the server render into the browser). The server-rendered section therefore has no shops. That avoids painting London and then swapping it after the prompt.

---

## Layer 3: Guided Code Walkthrough

### Codebase Reality: what exists today

Find a Store (`/find-a-store`) already searches Randem Retail (the dealer API) around a point and draws Google Maps pins. The first search does not use the visitor's connection. It uses one fixed city per market. There is no neighbourhood lookup anywhere in the three repos, and there is no `pages/TestRide/TestRide.vue` on `origin/dev` yet.

The first trap is the shared state. `useStoreFinder.search` writes to `sf_results`, and a missing place wipes it:

```28:32:composables/useStoreFinder/index.ts
  const search = async (params: StoreFinderSearchParams, fireStoreSearchEvent = true) => {
    if (!params?.locationDetails?.geometry?.location) {
      findNearestStoresResponse.value = null;
      results.value = null;
    }
```

Only `StoreFinder.vue` calls `useStoreFinder()` today. If the new page called it too, a failed postcode would empty the list that `/find-a-store` reads, because the `ssrRef` keys survive client-side navigation. AC3 says a failed postcode must keep the previous shops, so the new page needs its own composable, `useTestRideLocation`, and never touches `sf_*`.

The second trap is the map. The Find a Store map frames a city rectangle and sets no scroll or gesture options:

```44:48:components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue
    const updateMapLocation = (mapLocation: LocationDetails) => {
      trackZoomEvents.value = false;
      mapLocation.geometry.viewport
        ? map.value.fitBounds(mapLocation.geometry.viewport)
        : map.value.setValues({ center: mapLocation.geometry.location, zoom: 12 });
```

```59:67:components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue
        map.value = new google.maps.Map(document.getElementById('store-finder-map'), {
          mapId: process.env.NUXT_ENV_STORE_FINDER_MAP_ID,
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: { position: google.maps.ControlPosition.LEFT_BOTTOM },
          minZoom: 4,
          maxZoom: 16,
          backgroundColor: '#F2F1F0'
        });
```

AC7 wants the camera to frame the shops on screen, and AC6 wants the wheel off. Editing this constructor would change `/find-a-store` too, and its spec uses `objectContaining`, so the spec would stay green while the live page changed. So the spec creates `TestRideStoreMap`, which copies those options and adds `scrollwheel: false` and `gestureHandling: 'greedy'`.

### Recommendation (provisional until implemented): the plan

**Permission and fallbacks.** On mount, call `getCurrentPosition` with the same options Find a Store uses (`enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000`), then reverse-geocode. If the country is in `storeFinderCountries`, the area label is Google's `formatted_address`. That means a UK-site visitor in the US is searched around their real position. If the browser lacks geolocation, the customer denies, it times out, or the country is not served, the page shows the existing `$t` sentence and searches that storefront's default city instead.

**Typed search.** Tapping the area name reveals a field and a Search button. A chosen Places suggestion is used if there is one. Otherwise the typed string is forward-geocoded inside the lookup country. Zero results set `message = 'locationNotFound'` and keep the previous area, shops, selection, and camera.

**Failed request versus empty list.** This is the subtle one (BS-3799 contract C2). The helper `getParticipatingTestRideStores` turns `undefined` into `[]`, so a network failure would look like "no shops here". The composable checks `error.value.findNearestStores` first:

| Outcome | `message` | Shops, selection, camera |
| :--- | :--- | :--- |
| Randem call failed | `requestFailed` | Unchanged |
| Randem answered, no participating shop | `notAvailable` | Cleared, map centres the searched point at zoom 12 |
| Shops found | `null` | Replaced, first four shown, nearest selected |

**List and selection.** `TestRideStoreList` shows four cards (name, address from `getStoreAddress`, Randem's `distanceText`, and the Junction label when BS-3800's helper returns one). Load more adds four. Clicking a card selects in place and does not navigate to `/find-a-store/stores/:id`. Pins exist only for the visible slice, so every pin has a card. When the slice changes, the map runs `fitBounds` on those pins. A single pin, or several on one coordinate, uses `setCenter` and zoom 16.

**What it hands to siblings:** `participatingShops` (BS-3802 narrows a copy, no second Randem call), the `stores`/`selectedStoreId`/`select` props and event (BS-3802), and `selectedStore` (BS-3804 and BS-3805 read the email from it, but this section never renders, logs, or pushes it).

---

## Layer 4: How to Defend This in Refinement

### What to say in the meeting

- Find a Store already searches Randem around a point and draws pins, but it frames a city, lists every shop, navigates on click, and wipes its list on a failed place. The request page needs four-at-a-time, in-place selection, and keep-the-last-result, so those rules go in new files and the shared finder is untouched.
- Product confirmed on 15 Oct 2026 that we show the browser permission prompt, and David Tidy removed the no-prompt wording from AC1 on 4 Nov 2026. There is no silent neighbourhood lookup in the codebase, so the prompt is the location source. A refusal opens on the market's usual city, so the page is never empty.
- Order, participating rule, Junction label, and copy fallback come from the sibling stories that own them. We call their helpers and copy none of them.

### Invariants protected

- Randem stays a 300-mile point search with `measure: 'mi'`. Salesforce is never written.
- `sf_results` and the other `sf_*` keys are not written by this page.
- `getFilteredStores`, its Junction pinning, and the locking specs for `StoreFinderMap`, `StoreFinderResults`, `StoreFinderForm`, and `useStoreFinder` stay green without edits.
- No GTM event is pushed here, and the dealer email stays in memory only.
- All 11 storefronts follow the same journey, with each storefront's own default city as the fallback.

### Q&A prep

1. **"Why not use `gestureHandling: 'cooperative'` as the brief first suggested?"** Cooperative handling turns a one-finger drag into a page scroll. AC6 says drag pans the map, so we use `greedy` with `scrollwheel: false`. Drag, pinch, double-tap, and the buttons work, and the wheel scrolls the page.
2. **"If the circle is empty, can we say the country has no participating shops?"** No. The nearby call is a 300-mile circle with no country filter, so an empty result means none near that place. A country-wide statement is an epic-level question.
3. **"Why does a US visitor on the UK site get searched around the US?"** Because `US` is in `storeFinderCountries`. We only fall back to the default city when the country is missing or not served.
4. **"Can this ship before its siblings?"** No. It needs BS-3801's page, BS-3901's card column, BS-3799's helper (only on `origin/feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`), BS-3800's sort and label, and BS-3812's copy reader on `dev`.

### Open points to know about

- **Assumption**: no story owns a request-failure sentence, so `requestFailed` reuses the existing `$t('Something went wrong.')`.
- BS-3801 and BS-3812 must agree one config group name (`testRidePageConfig` versus `testRideConfig`). That does not block this story.
- At 5.0 SP the rubric asks for a split check. The map is the only clean split, but selection and zoom need list and map together, so the analysis keeps one story.

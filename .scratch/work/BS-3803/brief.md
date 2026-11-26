# BS-3803 — Request form: location, map and store selection (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`7` GREEN / `0` RED Requirements)
> **Jira**: [BS-3803](https://brompton.atlassian.net/browse/BS-3803) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`, full `0a068e281f008dd6860dc5165d2b8417fcaded02`), re-checked 4 Nov 2026 at `origin/dev` @ `724f0182`

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who is asking for a test ride wants to see participating shops near them, on a map and as a short list, and pick the one that should receive the request.

This story owns that section of the new request page at `/find-a-store/test-ride`. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) owns the page around it (heading, intro, and the order of the sections). [BS-3799](https://brompton.atlassian.net/browse/BS-3799) owns which shops count as participating. [BS-3800](https://brompton.atlassian.net/browse/BS-3800) owns the order of that list. This story's own note, still in the Story Description, says the distance rules live in that sorting story. [BS-3802](https://brompton.atlassian.net/browse/BS-3802) owns what choosing a model does to the list. This story takes the list those stories hand it and shows it.

The acceptance criteria were written into the Story Acceptance Criteria field on 9 Oct 2026 at 11:42, and David Tidy added the default zoom scenario to that same field at 14:20 the same day. That later text is the one we build from. The Story Description was reduced to the user story plus the sorting note at 11:42, so the criteria live in the acceptance-criteria field.

What the customer should be able to do:

1. The page opens by asking for the customer's location. The browser permission prompt is shown. If they allow it, the sentence reads "Showing locations near [area]". Product confirmed this on 15 Oct 2026, and David Tidy removed the no-prompt wording from AC1 on 4 Nov 2026. AC1 still names "the current GeoIP function", which the code does not have, so the browser prompt is the location source.
2. Tapping that area name lets them type a postcode and press Search. The list and the map move to that place, and the nearest shop is already selected.
3. A place the lookup cannot resolve shows an error from the storefront config and leaves the previous place and the previous shops on screen.
4. The list shows four shops, nearest first, each with a name, an address, and a distance. "Load more stores" reveals the next four.
5. Tapping a card or its pin highlights that shop in the list and on the map, and the selected card stays in view.
6. The customer can drag the map, pinch, double-tap, and use the + and − buttons. The scroll wheel scrolls the page past the map.
7. The map frames the four shops on screen. Load more zooms out so the newly revealed shops fit as well.

Asitha Navaratne's comment on 13 Oct 2026 at 06:41 says this ticket covers the map and the store cards for the shop closest to the customer. The Technical Analysis field was set to a note about card appearance at 05:30 that morning and put back to "TBD" at 06:40. The comment places the work on this ticket. The acceptance criteria still say four cards, not a single card.

### 1.2 How the Website Works Today (Codebase Reality)

The customer website is `brompton-vsf`, built with Alokai (the headless storefront, still packaged as Vue Storefront 2) on Nuxt 2. Nuxt renders the first HTML on the server and then continues in the browser. There is no `/find-a-store/test-ride` route. Find a Store is `/find-a-store` and `/find-a-store/stores/:id`, and only when `NUXT_ENV_STORE_FINDER_ENABLED` is the string `'true'` (`nuxt.config.js:238-250`). Booking today is an overlay on a shop the customer has already opened, not a form that starts from a place.

The shop list comes from Randem Retail, the dealer HTTP API, through `GET /distance/nearby`. The call is a 300-mile circle around one point (`measure: 'mi'`, `radius: 300`). Salesforce is not asked for the list. Salesforce field names arrive already copied onto each Randem shop, inside `attributes`.

The first search does not read the visitor's internet connection. `useAsync` (the Nuxt helper that runs once on the server and reuses the result in the browser) searches one fixed city per market from `storeFinderDefaultLocations`. The United Kingdom and Global start at London. The United States starts at New York. Spain starts at Valencia. `ssrRef` is the reactive value Nuxt carries from that server render into the browser. The filtered list is the `ssrRef` named `sf_results`. Find a Store is the only page that calls `useStoreFinder()` today. A second page that calls the same composable writes the same `sf_results`, so a search on the new form would replace the Find a Store list.

There is no neighbourhood lookup in `brompton-vsf`, `brompton-cornerstone`, or `brompton-integrations`. The only device-location control is "Use my current location" on the Find a Store form. That calls `navigator.geolocation.getCurrentPosition`, which asks the browser for permission, then asks Google to turn those coordinates into an address. Order records elsewhere carry `geoip_country`, and a redirect function can read a CloudFront country header for the United States. Neither returns a city or a point the form can search from.

The place search that does exist is Google Places autocomplete on the location field, limited to the selected country and to `types: ['geocode']`. It accepts a postcode, a street, or a town once the customer picks a suggestion. The placeholder is "Enter a location or address". Pressing Search with a typed string and no chosen suggestion has no geometry. `search()` then sets `sf_results` to `null` and Find a Store shows the Vue i18n sentences "Sorry!" and "There are no Brompton brand or retail stores in this location yet." Vue i18n is the translation file in the website. That message is not in the Bloomreach config document `vue-storefront/config`. Bloomreach is the content system that holds per-market copy. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) is the story that moves test-ride sentences into that document.

The map is Google Maps, created in the browser. The constructor turns the default controls off, leaves the + and − control on at the bottom left, and sets zoom limits of 4 and 16. It does not set scroll-wheel or gesture options. The camera frames the searched place (`fitBounds` on that place's rectangle), or it centres the point at zoom 12 when there is no rectangle. Changing the shop list replaces the pins and does not move the camera. A pin click opens a small popup. A click on that popup opens `/find-a-store/stores/:id`. A card in the list is the same kind of link. Nothing on this page highlights a shop in both places and stays there.

The list renders every filtered shop. Each row is the shop name, Randem's `distanceText`, and the street plus city from `getStoreAddress`. There is no "Load more", and the card does not show a Junction label. Dragging the map does not start a new search.

```mermaid
flowchart TD
  Open["Customer opens Find a Store"] --> City["useAsync searches the market's fixed city"]
  City --> Nearby["Randem GET /distance/nearby, 300 miles, measure mi"]
  Nearby --> Raw["ssrRef sf_findNearestStoresResponse"]
  Raw --> Filter["getFilteredStores writes sf_results"]
  Filter --> Cards["Every shop: name, distanceText, street and city"]
  Filter --> Map["Pins for every shop. Camera frames the city, not the pins"]
  Type["Customer types a place"] --> Places["Google Places suggestion, or no geometry"]
  Places -->|suggestion chosen| Nearby
  Places -->|Search with no geometry| Wipe["sf_results set to null, i18n Sorry copy, pins cleared, camera stays"]
  Pin["Pin click"] --> Popup["Popup"]
  Popup --> Details["/find-a-store/stores/:id"]
  Card["Card click"] --> Details
```

#### Key Existing Code Snippets

The first search, and what a place with no geometry does to the shared list (`brompton-vsf` @ `0a068e28`):

```28:32:brompton-vsf/composables/useStoreFinder/index.ts
  const search = async (params: StoreFinderSearchParams, fireStoreSearchEvent = true) => {
    if (!params?.locationDetails?.geometry?.location) {
      findNearestStoresResponse.value = null;
      results.value = null;
    }
```

```63:73:brompton-vsf/composables/useStoreFinder/index.ts
  const useAsyncResponse = useAsync(async () => {
    const storefrontDefaultLocation = storeFinderDefaultLocations[storefrontConfig.name];
    await search(
      {
        location: storefrontDefaultLocation.formatted_address,
        locationDetails: storefrontDefaultLocation,
        storeType: storeFinderDefaultStoreType,
        bikeType: storeFinderDefaultBikeType.value
      },
      false
    );
```

The map camera and the controls the constructor actually sets:

```44:67:brompton-vsf/components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue
    const updateMapLocation = (mapLocation: LocationDetails) => {
      trackZoomEvents.value = false;
      mapLocation.geometry.viewport
        ? map.value.fitBounds(mapLocation.geometry.viewport)
        : map.value.setValues({ center: mapLocation.geometry.location, zoom: 12 });
      isMapLocationUpdated.value = true;
    };
    // ...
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

A pin click opens the popup. The popup click is what leaves the map (`StoreFinderMap.vue:117-120` and `:190-193`). The card is a link to the shop page (`StoreFinderResults.vue:4-16`). The address line is street and city (`helpers/index.ts:5-12`). The device-location button is `getCurrentLocation` at `StoreFinderForm.vue:222-238`.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Find a Store already searches Randem around a point, draws Google Maps pins, and lists name, distance, and street plus city. It opens on a fixed city per market. It does not know a neighbourhood from the connection.
- **Point 2 (What we are changing surgically)**: The new request page gets its own list and its own map options. It shows four participating shops at a time, frames those pins, keeps the previous shops when a place cannot be resolved, and selects a shop in place. Find a Store's shared list, its camera, and its "open the shop page" click stay as they are.
- **Point 3 (What Product confirmed)**: On 15 Oct 2026 Product confirmed that we ask the customer for permission, and that the browser prompt is presented. There is still no silent neighbourhood lookup. The prompt is the location function we already have. If they refuse, or the browser cannot provide a place, the form opens on the market's usual city so shops are still on screen.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses `findNearestStores` for the 300-mile search, `getStoreAddress` and `distanceText` for the card, Google Places for the place lookup, and `fitBounds` to frame pins. The participating set comes from BS-3799. The order and the first-load pre-select come from BS-3800. The error sentence and the "Showing locations near" sentence come from BS-3812.
- **Alternative we rejected & why**: Calling `useStoreFinder()` from the new page would write `sf_results` and clear Find a Store when a place fails. Changing `StoreFinderMap`'s constructor would change zoom and scroll behaviour on `/find-a-store`, and `StoreFinderMap.spec.ts` locks the current options and the city-viewport camera. A new page-level map setup, or optional props whose defaults match today's constructor, keeps those locks green.
- **System invariants protected**: Randem stays a 300-mile point search. Salesforce is not written. The new page does not mutate `sf_results`. Find a Store's All Stores Junction pinning stays in `getFilteredStores` until BS-3800 is decided. New events on this page must not copy the hashed email and phone on the existing booking overlay.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"The story says no permission prompt. Why are we showing one?"***
   - **Your Answer**: Product confirmed on 15 Oct 2026 that we ask the customer, and that the prompt is presented. The written line forbidding the prompt is the old reading. There is no IP-to-neighbourhood call in the three repos. The device-location call already on Find a Store is `navigator.geolocation.getCurrentPosition` (`StoreFinderForm.vue:233`), and that call is what shows the prompt. We present it when the location section opens. A refusal, an unsupported browser, or a failed lookup then uses the market's usual city from `storeFinderDefaultLocations` (`useStoreFinder/index.ts:63-68`), with the message Find a Store already shows, so the customer can still type a place.

2. **Q: *"Should Search accept a typed postcode, or must the customer pick a Google suggestion?"***
   - **Your Answer**: The criteria say to type a postcode and tap Search, and to use the current lookup. Places autocomplete is that lookup (`StoreFinderForm.vue:165-173`). On this page, Search uses a chosen suggestion when there is one, and otherwise asks Google's Geocoder for the typed string inside the market's country. The Geocoder is already used after the location button (`StoreFinderForm.vue:241-244`). Zero results keeps the previous shops and shows the config error. We do not add a separate postcode service, and we do not clear the list the way `search()` does today (`index.ts:29-31`).

3. **Q: *"Does panning the map load new shops?"***
   - **Your Answer**: The criteria never say that. Only Search moves the list. The live map already treats drag as a camera change (`StoreFinderMap.vue` has zoom and idle listeners, and no search on drag). Prototype "search this area" behaviour stays out. The epic lists prototype leftovers as out of scope.

4. **Q: *"Why four cards here when Asitha mentioned the closest shop?"***
   - **Your Answer**: The comment on 13 Oct places the map and the cards on this ticket. The acceptance criteria, including the zoom line added at 14:20 on 9 Oct, say four cards and Load more. The Technical Analysis note about card appearance was replaced with "TBD" the same morning. We show the three fields the criteria name: name, address, distance.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On open, approximate location is taken from the current GeoIP function, and the copy reads "Showing locations near [area]". (The no-prompt wording was removed 4 Nov 2026.) | No neighbourhood lookup exists. First search uses `storeFinderDefaultLocations` (`index.ts:63-68`). `getCurrentLocation` prompts (`StoreFinderForm.vue:222-238`). Find a Store's success line is "available near" plus `formatted_address` (`StoreFinder.vue:28-30`). | A silent neighbourhood cannot be built. Presenting the existing permission prompt can. Product confirmed the prompt on 15 Oct 2026. | New page only. Do not call `useStoreFinder()` or the shared `sf_results` key. Find a Store's location button stays a click, not an automatic prompt. | On open, call `getCurrentPosition` with the same options as Find a Store (`enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 30000`). If allowed, reverse-geocode, label `[area]` with Google's `formatted_address`, search from that point, and pre-select the nearest participating shop. If refused, unsupported, timed out, or the country is outside the storefront's service countries, show the existing message and open on that market's usual city. A later successful Search replaces `[area]` with the place Google returned. | `GREEN` |
| **AC2** | Tap the area name, enter a postcode, tap Search. The current lookup runs, the list and map re-centre, and the nearest shop is pre-selected. | Places autocomplete, country-restricted, `types: ['geocode']` (`StoreFinderForm.vue:165-173`). A typed string with no suggestion has null geometry (`:199-201`). The camera frames the place viewport (`StoreFinderMap.vue:44-48`). | Feasible with Places plus the Geocoder already in the form. Pre-select is a selection on the new list. | New page. Find a Store's autocomplete and its search handler stay. | The area label becomes the field. Search geocodes a chosen suggestion or the typed string. Recentre by framing the shops from AC7, not the city rectangle. Pre-select the first shop in the participating list BS-3800 orders. | `GREEN` |
| **AC3** | An unresolvable postcode shows an error from the VSF config and keeps the previous location and store list. | `search()` nulls `sf_results` (`index.ts:29-31`). The page then shows i18n "Sorry!" (`StoreFinder.vue:23-25`). The map watch leaves the camera and `addMapMarkers` clears the pins (`StoreFinderMap.vue:173-174` and `:225-226`). | Feasible if the new page ignores a failed lookup instead of calling that `search()`. | New page state only. The config sentence is BS-3812. The loader does not fall back to UK English today; that fallback is part of BS-3812. | Keep the previous place, shops, selection, and camera. Show the not-found sentence from the test-ride config. A successful search that returns no participating shop uses the not-available state BS-3799 already owns. | `GREEN` |
| **AC4** | Four cards, nearest first, each with name, address, and distance. "Load more stores" shows the next four. | `StoreFinderResults.vue:2-16` renders every shop that has `locationInformation`: `storeName`, `distanceText`, and street plus city. No page size. | Feasible as a slice of the list this page already holds. | New cards. Do not add paging to `StoreFinderResults`, because `/find-a-store` and `StoreFinderResults.spec.ts` render one row per result. | Slice by four. Hide the button when nothing remains. Address is `getStoreAddress`. Distance is Randem's `distanceText`. Order is the list BS-3800 supplies. | `GREEN` |
| **AC5** | A card or pin highlights the shop in the list and on the map, and the selected shop stays visible. | A card links to `/find-a-store/stores/:id` (`StoreFinderResults.vue:4-9`). A pin opens a popup; the popup navigates (`StoreFinderMap.vue:52-55` and `:190-193`). No shared highlight, no `scrollIntoView`. | Feasible as local selection state on the new page. | New page. Leave the Find a Store link and popup navigation in place. | Select in place. Highlight the card and the pin. If that card is outside the visible four, reveal the group that contains it and scroll the card into view. BS-3800 also pre-selects the nearest shop when the list first loads. | `GREEN` |
| **AC6** | Drag, pinch, double-tap, and + and − pan and zoom. Scroll-wheel zoom is off so the page scrolls past the map. | Constructor sets `disableDefaultUI: true` and `zoomControl: true` (`StoreFinderMap.vue:59-67`). `gestureHandling` and `scrollwheel` are omitted. Drag does not call `search()`. `StoreFinderMap.spec.ts:72-81` locks the keys that are present. | Feasible with cooperative gesture handling on this page's map. Pinch, double-tap, drag, and the buttons still work. The wheel scrolls the page. | This page's map only. The Find a Store constructor stays, so its spec stays green. | Set cooperative gestures when constructing the request-page map. Do not search on pan or zoom. | `GREEN` |
| **AC7** | When four shops are loaded, the map frames those shops. Load more zooms out to include the next shops. Added 9 Oct 2026 14:20. | `fitBounds` frames `geometry.viewport` of the searched place, or zoom 12 on a bare point (`StoreFinderMap.vue:44-48`). Result changes call `addMapMarkers` only (`:240`). The spec expects the city viewport (`StoreFinderMap.spec.ts:85`). | Feasible by fitting the bounds of the pins currently loaded. Existing `minZoom: 4` and `maxZoom: 16` still cap the camera. | New page camera. Find a Store keeps framing the place viewport. | Plot pins for the shops in the current slice. `fitBounds` those pins when the slice changes, including the first four and each Load more. A failed search does not move the camera. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Sibling sync, 26 Nov 2026**: BS-3800 withdrew `getJunctionStoreLabel` (`BS-3800#C2`, 19 Nov), so the card has no Junction line and this story no longer cites that row. BS-3812 now says the four sentences have no Bloomreach field and no `useTestRideCopy` (`BS-3812#C1`), so they stay English code text here. BS-3801's and BS-3901's page-shell rows changed in parts this story does not use, and its mount points are unchanged. Acceptance criterion 3 still says the error comes from the VSF config. The criteria stay the requirement, and the developer decides how to reconcile the two in `grill-log.md` P1. It is not a PO question.
- **Sorting, tie-break, and Junction label**: This story's note says distance rules live in the Store sorting story. BS-3800 AC1 pre-selects the nearest participating shop when the test-ride list loads, and its equal-distance scenario orders names A to Z. The Junction label is BS-3800's finder card, not this story's three fields. Do not re-ask whether `/find-a-store` changes. That conflict is BS-3800 and epic question 1.
- **Who is on the list**: BS-3799. This page renders the participating list it is given. A point search with no participating shop shows the not-available state from that story. An empty 300-mile circle means none near this place. It does not mean the whole country is empty. That market question is epic question 4.
- **Model choice**: BS-3802. This story does not filter or grey out shops because of a model.
- **Page shell and route**: BS-3801 (`BS-3801#C1`, `BS-3801#C2`). This story is the location section inside that page. On 11 Nov 2026 BS-3801 listed this story as a consumer of both rows, and they match what this story already assumed. The page puts an empty `#test-ride-map` in the Closest store section, imports nothing from `useStoreFinder`, and is served at `/find-a-store/test-ride` only while Find a Store is switched on. The same BS-3801 revision moved that page onto BS-3812's single `testRideConfig` group, which settles the config-group name. On 18 Nov 2026 BS-3801 revised `C1` after the BS-3804 grill: Send Request keeps its normal enabled look with no click handler, the model section has no help line until BS-3802 adds one, and the page shows no "already requested" notice. None of that reaches the Closest store section or `#test-ride-map`, so this story changes nothing.
- **`[area]`**: After a successful location allow, it is the formatted address Google returned from the device coordinates. After Search, it is the formatted address of the place they typed. If the prompt is refused or the lookup fails, it is the usual city's `formatted_address`. The sentence is the acceptance-criteria sentence, stored with the other test-ride copy in BS-3812.
- **Jira delta of 3 and 4 Nov 2026**: David Tidy's BS-3798 comments say the Junction pinning is removed (BS-3800 owns it) and that choosing a model narrows the shops through the existing calls (BS-3802 owns it). The epic Feature Descriptions edit of 3 Nov marks prototype 1.4 do not use and adds 1.8. None of it changes a requirement on this story. BS-3799's 600-mile scenario (AC4) was removed on 3 Nov, so this page keeps the 300-mile search. BS-3799's helper exists only on a local branch (`0d0c3677`, not on `origin/dev` @ `724f0182`), and it returns the list only. BS-3812 supplies the not-available sentence.
- **Permission prompt on open**: Product confirmed on 15 Oct 2026 that we ask the customer and present the browser prompt. David Tidy removed the no-prompt wording from AC1 on 4 Nov 2026, so the criteria now agree, and the confirmation closes question 5 on [BS-3798](https://brompton.atlassian.net/browse/BS-3798). The call is the one already in `getCurrentLocation` (`StoreFinderForm.vue:222-238`). This page presents it when the location section opens. Find a Store keeps presenting it only after "Use my current location" is tapped. A refusal, an unsupported browser, a timeout, a missing country, or a country outside `storeFinderCountries` shows the matching sentence already used on Find a Store and then searches the market's usual city, so the form is not empty. The customer can still type a place.
- **Postcode field versus Places**: The criteria say "the current postcode lookup". That lookup is Google Places (`StoreFinderForm.vue:165-173`), and the epic decision says to use the current location functions. Search on this page resolves a chosen suggestion or geocodes the typed string. That is the installed Google library, not a new product choice.
- **Card appearance**: Name, `getStoreAddress`, and `distanceText`, matching the three fields in the criteria and the live row at `StoreFinderResults.vue:11-16`. Asitha's 13 Oct 06:41 comment confirms the cards belong on this ticket. The 05:30 Technical Analysis sentence was replaced with "TBD" at 06:40.
- **Pan does not search**: The criteria name Search as the action that moves the list. `StoreFinderMap.vue:69-81` listens for zoom and idle, not for a new Randem call. The epic marks prototype leftovers out of scope (Feature Descriptions, David Tidy, 9 Oct 2026 16:34).
- **First-load pre-select**: AC2 states it after Search. BS-3800 AC1 states it when the test-ride list loads. Apply both once a place exists.
- **Error wording**: AC3 says the sentence comes from the VSF config. BS-3812 owns the key and the UK English fallback. The current Sorry copy is i18n (`lang/en.js`, rendered at `StoreFinder.vue:23-25`). We do not ask Product to rewrite the sentence on this story.
- **Scroll-wheel and zoom-to-pins**: Both are map options on the new page. Find a Store's constructor and `StoreFinderMap.spec.ts` stay untouched.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The silent-location gap was question 5 on [BS-3798](https://brompton.atlassian.net/browse/BS-3798). Product answered it on 15 Oct 2026: present the permission prompt. The refusal path uses the market's usual city and does not need a second question.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None on this story. The postcode-versus-address reading, the single closest shop versus four cards, and a map that reloads shops when dragged were checked against the 14:20 acceptance criteria, Asitha's comment, and the epic out-of-scope list. They are not two active customer outcomes.

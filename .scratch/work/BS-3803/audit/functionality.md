# BS-3803 functionality audit (read-only; unit specs: 5 suites / 94 tests pass)

Paths relative to brompton-vsf. Line numbers approximate, from the working tree.

## HIGH

### F1. Postcode box never closes after a successful search (CONFIRMED)
- pages/TestRide/TestRide.vue: `placeBoxOpen` is set true at the area button and never set false; `submitPlace` only awaits `searchPlace`.
- Prototype v1.8 `pcGo()` (line 2708): on success the box is hidden and the area sentence returns. `editpc` (line 3248) clears the input and focuses it.
- Scenario: tap area, type SE1, Search. Cards and map move but the input and button stay open with the old text. Reopening does not clear or focus.
- Fix: close after a search that changed the area (keep open on locationNotFound / requestFailed); clear `placeText` and `placeSuggestion` and focus `#test-ride-place` on open. Caution: the form is `v-if`, and `initializeAutocomplete` guards on `autocomplete.value`, so after a close and reopen the Autocomplete stays bound to a DETACHED input and suggestions stop. Use `v-show`, or destroy and recreate the autocomplete on close.
- Tests: "opens a postcode box..." and "searches the typed place..." never assert it closes.

### F2. Not-found / request-failed AFTER a no-store answer drops the empty state (CONFIRMED; handover note is wrong)
- TestRide.vue `isEmpty = message === 'notAvailable'`; useTestRideLocation/index.ts:131-134 and :49-52 overwrite `message`.
- Handover says "the empty list stays". It does not: `isEmpty` turns false, so TestRideStoreList gets `empty=false` and renders nothing (stores is `[]`: no empty card, no Load more), the "no stores within 300 miles" sentence disappears, and the map flips to greedy/zoom controls/not grey (TestRideStoreMap.vue:92-101) with zero pins. Spec §4 says not-found / failed keep the previous state.
- Same on first load: Randem fails with no earlier results gives a blank card column and a live, empty map.
- Fix: derive emptiness from data: `hasResult` ref set in searchAround success; `isEmpty = hasResult && participatingShops.length === 0`; keep `message` only for the sentence. Add a page spec: notAvailable then locationNotFound still shows empty card + sentence + locked map.

### F3. Postcode search unreachable until the first search finishes (CONFIRMED)
- The area button (the only way to open the box) is inside `v-if="areaLabel"`; `areaLabel` is set only on searchAround success (index.ts:58).
  a) Randem fails on first load (index.ts:49-52 returns early): no area sentence, no box, only "Something went wrong.", no retry. Customer is stuck until reload.
  b) Permission prompt left unanswered: `getCurrentPosition` `timeout: 10000` does not count while the prompt is open in Chrome/Firefox, so the await may never settle: empty card column, no loading state, no default city, no way to type a postcode.
- Fix: show a "Search by postcode" affordance when `areaLabel` is empty; add a loading placeholder; race geolocation against a ~10s timer that falls through to `searchDefaultLocation` (and ignore the late device result, see F4).

### F4. No stale-response protection; geolocation vs typed-search race (CONFIRMED by code)
- index.ts:40-64, 69-113, 115-137: no request id.
  a) A late device lookup (prompt answered after the user searched) calls `searchAround(devicePlace)` and overwrites the typed result (area, shops, selection, map).
  b) Two quick searches: the slower one wins regardless of order.
  c) `error` from `useRandem()` is one shared ref; `findNearestStores` resets it to null at the start of each call (useRandem/index.ts:85). If call A fails and call B has started before A resumes, A sees null, treats `response === undefined` as success, and `getParticipatingTestRideStores(undefined)` returns `[]`, so a network failure shows the no-store state.
- Fix: `let latest = 0; const id = ++latest;` in each entry point and `if (id !== latest) return;` after every await. Decide failure by `response === undefined`, not the shared ref. A typed search should invalidate a pending device lookup.
- Tests: none for races.

## MEDIUM

### F5. Pin click scrolls the whole page (SUSPECTED, not run in a browser)
- TestRide.vue `selectAndReveal` uses `scrollIntoView({ block: 'nearest' })`, which scrolls every scrollable ancestor including the window. Below 1024px the map sits above the cards, so tapping a pin can jump the viewport off the map. Prototype scrolls only inside the card container (`bc.scrollTo`, line 3255).
- Fix: scroll `#test-ride-store-cards` only, and only for map-originated selects.

### F6. Load more neither reveals the first new card nor keeps focus (SUSPECTED vs prototype)
- Prototype 3255 scrolls to the first new card. TestRideStoreList `showMore` does not. When the last page loads, the Load more button is removed while focused, so focus drops to body. Fix: after nextTick, focus or scroll to the first new card.

### F7. fitBounds after un-hiding the map may run on a zero-size container (SUSPECTED)
- TestRideStoreMap.vue:160-164 uses `flush: 'post'` (good), but the map is created while visible and then hidden by CSS below 1024px in the no-store state (TestRide.scss `__store-row--empty #test-ride-map`). On the next successful search the un-hide and `fitBounds` happen in the same tick; Google reads size asynchronously, so zoom can clamp wrongly. Fix: requestAnimationFrame, `google.maps.event.trigger(map,'resize')` then fitBounds, or wait for `idle`. Also no padding on fitBounds, so 48px-tall pins at the top edge can clip.

### F8. `google` undeclared when Maps is blocked: `google?.` throws ReferenceError (CONFIRMED pattern)
- TestRide.vue `initializeAutocomplete`: `!google?.maps?.places?.Autocomplete`. Optional chaining does not guard an undeclared identifier; with an ad blocker or bad key, opening the box throws inside `nextTick` (unhandled rejection). Searching still degrades because the composable wraps `new google.maps.Geocoder()` in try. Fix: `typeof google === 'undefined'` guards.

### F9. Enter in the autocomplete dropdown can submit before place_changed (SUSPECTED)
- `<form @submit.prevent="submitPlace">` plus Google's own Enter handling: submit may run with partial text and no `placeSuggestion`, geocoding the half-typed text instead of the highlighted prediction. Fix: geocode by `place_id`, or wait a tick when a `.pac-item-selected` exists.

### F10. Non-English hosts show English for the no-store sentence, empty card, `contact us`, `nearest authorized dealer here` (CONFIRMED, by design)
- Keys exist only in en.js (8 matches vs 3 in each other file); fallbackLocale is en-GB. Spec §9 QA note says this is intended. The other four new keys are present in all nine files; "Search", "Something went wrong.", and the geolocation keys already existed everywhere. Not checked: whether `BrLink link="/find-a-store"` localises the path.

## LOW

- F11. `geolocationMessage` is never cleared, so "Location access denied" stays after a successful typed search. Confirm with design.
- F12. Map slices raw `stores.slice(0, visibleCount)` (TestRideStoreMap.vue:103-105) but the list slices the locationInformation-filtered array. Cannot differ today (participating filter needs locationInformation); a store without lat/lng gets a card and no pin.
- F13. If `createStoreMarkerElement` returns null (no accreditation), the marker uses the default pin and the selected-pin class goes on content that is not drawn, so selection is invisible on the map. Find a Store behaves the same.
- F14. The mount chain keeps running after leaving the page and still fires a Randem request; writes go to dead refs, harmless.
- F15. /find-a-store regression: none found. No edits to useStoreFinder/helpers/index.ts, StoreFinder*, or useRandem; new files plus lang and TestRide only. Loader id and options match StoreFinder.vue:163-168, so client-side navigation between the two pages should not hit a js-api-loader options mismatch.

## Verified OK
- SSR: window, navigator, google and document are touched only in onMounted, onBeforeMount, watch callbacks and handlers. Loader is built in onBeforeMount; the map component mounts only with `v-if="googleMapsLoader"`.
- Markers: `render()` runs `removePins()` first (listeners cleared, `map=null`), so no duplicate pins. Listeners cleared on destroy for markers, map and autocomplete (Google's `.pac-container` stays in body, as on Find a Store).
- visibleCount reset: list watches `stores` identity and emits 4; each search assigns a new array; the map's post-flush watcher sees the reset value. Reframing after Load more is done (spec §4.6).
- Nearest shop is pre-selected after every successful search; pin click emits the id; `aria-pressed` is a "true"/"false" string on each card button.
- Empty state toggles `gestureHandling` none/greedy and zoomControl (tested).
- Autocomplete is restricted to `lookupCountry` and follows it through a watch.

## Test gaps
No test for: box closing, Enter submit, races or stale responses, the shared-error-ref failure path, not-found after no-store at page level (F2), container scrolling, un-hide framing, `google` undefined (F8), pin cleanup on a second non-empty result.

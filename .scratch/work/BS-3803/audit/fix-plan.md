# BS-3803 fix plan: layout, styles and behaviour of the closest-store section

> Verified 2026-12-03 against the uncommitted work on `brompton-vsf` `feature/BS-3803-test-ride-store-selection` (base `origin/dev` @ `d685695f`) and prototype v1.8 (`online-booking-1.8.html`, content hash `5b1cc6954a9d8be1`). Three audit subagents wrote `layout.md`, `styles.md` and `functionality.md` in this folder. Each item below was then re-checked by hand: either measured live in the browser (`localhost:3000/find-a-store/test-ride` at 1280px, prototype at 1280px and 375px) or read in the source. "Verified" means one of those two checks was done. "Suspected" items are listed separately and need a browser or device test before anyone fixes them.

## Why the postcode search sits over the map

The prototype limits everything above the store row to the width of the card column. The rule `.bk>.bk-sec>*{max-width:var(--c1)}` (prototype line ~1366) caps the area sentence, the postcode row and the error line. The map and cards sit in a sibling row below, so the map's top edge lines up with the first card. Measured live: the prototype's postcode row is **493px wide, the same as the card column**.

The build puts the area sentence, the `<form class="test-ride__place">` and the message lines directly in the full-width band (`pages/TestRide/TestRide.vue:24-83`). `.test-ride__place` has no max-width (`TestRide.scss`, BS-3803 block). Measured live: the form is **1201px wide**, which is the whole row. The input runs from x=32 to x=1103 and the Search button sits at x=1111. That is above the map column, which starts at x=648.

## Phase 1: Layout (do first; this is what the developer saw)

| # | Problem (verified) | Fix | Files |
|---|---|---|---|
| L1 | The postcode form and the messages run across both columns on desktop, over the map. | Wrap the area sentence, the form and the three message `<p>`s in one `<div class="test-ride__store-controls">`. From 1024px give it `max-width: calc((100% - var(--brom-spacer-lg)) / 2)`, the same width as one column of `.test-ride__store-row`. | `TestRide.vue`, `TestRide.scss` |
| L2 | The postcode box never closes, and the area sentence stays visible above it. `placeBoxOpen` is only ever set to `true` (`TestRide.vue` `submitPlace`). In the prototype, opening the box hides the sentence and a successful search closes the box. | `v-if="areaLabel && !placeBoxOpen"` on the sentence. After a successful search, set `placeBoxOpen = false` and clear `placeText`; leave the box open on not-found. Change the form from `v-if` to `v-show` so the Places `Autocomplete` stays bound to the same input when the box opens a second time (otherwise `initializeAutocomplete` returns early and leaves the old instance attached to a detached input). Add an Escape or Cancel control only if the developer wants one; the prototype has none. | `TestRide.vue`, `TestRide.spec.ts` |
| L3 | The map height is wrong. `#test-ride-map { height: 300px }` (`TestRideStoreMap.scss`) loses to BS-3901's `.test-ride__map { min-height: calc(5xl + 5xl) }` (`TestRide.scss:138-149`), so the map is 400px, measured live. The prototype sets the height to run from the top of card 1 to the bottom of card 4 (`--maph`). | Measure the first four cards after they render (top of card 1 to bottom of card 4) and write the result to `--test-ride-map-height` on `.test-ride__store-row`. From 1024px set `height: var(--test-ride-map-height, 300px); min-height: 0` on `#test-ride-map`. Remove the dead 300px rule. This changes BS-3901's min-height on this page only, and the handover already asks the developer to decide it. Record the decision in `decisions-fyi.md`. | `TestRide.vue`, `TestRide.scss`, `TestRideStoreMap.scss` |
| L4 | After Load more, the card list grows past the bottom of the map. The prototype holds the list at the four-card height and scrolls inside it from 1024px (`.bk-cards.scroll{height:var(--cardsh);overflow-y:auto}`). | From 1024px give `#test-ride-store-cards` `max-height: var(--test-ride-map-height)` and `overflow-y: auto` once `visibleCount > 4`. | `TestRide.scss` |
| L5 | On a phone the first card touches the bottom of the map (screenshot 08). The prototype leaves about 10 design px. | Below 1024px give `.test-ride__store-cards` `margin-top: var(--brom-spacer-sm)`. | `TestRide.scss` |

## Phase 2: Styles

| # | Problem (verified in prototype CSS and our SCSS) | Fix | File |
|---|---|---|---|
| S1 | The not-found error, "Something went wrong." and the 300-mile sentence are black. In the prototype `.bk-pcerr` is red `#c0392b`. | Give the `role="alert"` line and the no-store sentence `color: var(--c-danger-alt)`, which is the site's existing red token (`assets/styles/variables/_colors.scss:24`). The geolocation-denied line is not red in the prototype's markup that we checked; ask the developer. | `TestRide.scss` |
| S2 | The empty "No test ride stores nearby" card nearly disappears on the grey band. It has no background, a light `#d8d8d8` dashed border and 300px height next to a 400px map. The prototype uses `#F5F5F5` background, `#BDBDBD` dashed border, `#4A4A4A` text, `min-height: 120px` on a phone and `--maph` on desktop. | White or `--c-grey-1` background, a `--c-grey-4` dashed border, `min-height: 7.5rem` on a phone and `var(--test-ride-map-height)` on desktop. Bold title. | `TestRideStoreList.scss` |
| S3 | Load more is left-aligned and black. The prototype centres it, in grey `#6B6B6B` with an underline. | `align-self: center`, grey token colour, `text-underline-offset: 2px`. | `TestRideStoreList.scss` |
| S4 | The area name link has the same weight as the text around it. The prototype makes it bold. | Split `__area-button` from `__contact-us`; give the area button bold weight and `text-underline-offset`. "contact us" stays regular. | `TestRide.scss` |
| S5 | The card address is black; the prototype makes it grey. The `var(--c-grey-N, #hex)` fallbacks do not match the real token values and never apply. `#002fa7` is hard-coded in three places. | Grey address, drop the dead fallbacks, keep one `--test-ride-store-blue` variable (no site token matches). | `TestRideStoreList.scss` |

Deliberate grill decisions (D2b, D3, D4, D5 and D6) are not defects and stay as they are: the 2px selected border, Find a Store's pin images, Places autocomplete, no "away" suffix and no map aria-label.

## Phase 3: Behaviour

| # | Problem (verified in source) | Failure seen by a customer | Fix | File |
|---|---|---|---|---|
| B1 | `isEmpty` is `message === 'notAvailable'`, and the not-found and request-failed values overwrite `message` (`useTestRideLocation/index.ts:49-63, 131-133`). | After a no-store answer, a postcode Google cannot find removes the empty card and the 300-mile sentence. The map unlocks with no pins. **The handover note that "the empty list stays" is wrong.** | Keep the error message separate from emptiness: add `hasSearched` and work out `isEmpty = hasSearched && participatingShops.length === 0`, so `message` only carries the error line. | composable, `TestRide.vue`, specs |
| B2 | `areaLabel` is only set after a Randem call succeeds, and the area button only renders when `areaLabel` is set. | If the first shop request fails, or the location prompt is never answered, the customer sees no cards and has no way to search. There is no loading state. | Show a "Search by postcode" fallback whenever `areaLabel` is empty, using the existing `Postcode` and `Search` keys. Race the geolocation call against a timer, so a prompt left unanswered falls back to the default city. | `TestRide.vue`, composable |
| B3 | Searches have no stale-response guard, and failure is read from `useRandem`'s shared `error` ref. That ref is reset at the start of every call, so a later call clears an earlier call's failure. | If the device lookup finishes after a typed search, the device result replaces the typed result. If two searches overlap and one fails, the failed one can be shown as "no stores within 300 miles". | Number each request and ignore any answer that is not the latest. Treat `response === undefined` as a failure instead of reading `error.value`. | composable, spec |
| B4 | The not-found sentence and similar messages stay forever. `geolocationMessage` is never cleared. | "Location access denied" is still on screen after a successful postcode search. | Clear `geolocationMessage` after a successful typed search. | composable |
| B5 | `initializeAutocomplete` uses `google?.maps`, but `google` is an undeclared global. | If an ad blocker stops the Maps script, opening the postcode box throws a `ReferenceError`. | Use `typeof google !== 'undefined'` or `window.google?.maps`. | `TestRide.vue` |

### Suspected only: run these in the browser or on a phone before fixing

- **B6**: `selectAndReveal` calls `scrollIntoView` on the card. When a customer taps a pin on a phone, where the map is above the cards, this may scroll the page away from the map. The prototype only scrolls inside the card list.
- **B7**: When the map comes back from `display:none` (no-store, then a search with results), `fitBounds` may run on a container with no size.
- **B8**: Pressing Enter while the autocomplete list is open may submit the half-typed text before `place_changed` fires.
- **B9**: Load more does not move focus to the first new card, so focus is lost when the button disappears after the last page.

### Known, by design

The five no-store keys are only in `lang/en.js` until the translation sheet adds rows for them. This is already in the QA handover.

## Tests to add (Red first, per the verifier loop)

- `TestRide.spec.ts`: a successful search closes the box and shows the sentence again. A not-found search keeps the box open. A not-found search after a no-store answer keeps the empty card. The fallback postcode control shows when there is no `areaLabel`. Opening the box with no `google` global does not throw.
- `useTestRideLocation.spec.ts`: a late device result does not replace a typed search. A failed overlapping request sets `requestFailed`, not `notAvailable`. A successful search clears `geolocationMessage`.
- CSS: no unit test. Re-run the browser smoke at 1280px, at 1022px (DPR 1.5 gap: no breakpoint matches at 1023px) and at 375px, and add screenshots to `screenshots/`.

## Order and size

Phase 1 (L1 and L2) fixes the visible complaint. It is about an hour with tests. L3 and L4 need one measurement helper. Phase 2 is CSS only. Phase 3 B1-B3 change the composable's state model, and are about half a day with tests. None of the fixes touches a Find a Store file or a cross-story contract row (C1-C4). After the fixes, update `pr-and-qa-handover.md` (remove the wrong "empty list stays" note) and `manual-test-checklist.json`.

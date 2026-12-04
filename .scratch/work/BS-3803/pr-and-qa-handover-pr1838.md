<!--
Archived 4 Dec 2026: the handover for PR #1838 (merged to dev as 519fcb49), kept when pr-and-qa-handover.md was rewritten for the D17 follow-up PR.
It is not read by the dashboard parser; pr-and-qa-handover.md is the live handover.
-->
# `BS-3803`: Pull Request & QA Handover for PR #1838 (archived)

---

## 1. Suggested Branch & Commit Message

```text
Branch: feature/BS-3803-test-ride-store-selection
Commit: feat(BS-3803): test ride closest store section with location, four-card list and own map
(Already committed and merged with origin/dev @ 7c9c5783 as ebb7fef2: push and open the PR.)
```

---

## 2. Copy-Ready Pull Request Description

````markdown
## Summary (BS-3803)
- **Jira Ticket**: [https://brompton.atlassian.net/browse/BS-3803](https://brompton.atlassian.net/browse/BS-3803)
- **Parent Epic**: [https://brompton.atlassian.net/browse/BS-3798](https://brompton.atlassian.net/browse/BS-3798)
- **What Changed**:
  - Adds the Closest store section to `/find-a-store/test-ride`. On load it lists the storefront's default city (London on UK and Global, New York on US) and asks for the browser location at the same time. If the customer allows it, the cards and map move to their area. If they refuse or ignore the prompt, the default city stays and no message is shown.
  - New composable `useTestRideLocation` owns the section's state and never calls `useStoreFinder`, so Find a Store's `sf_*` state is untouched. It uses `getParticipatingTestRideStores` (BS-3799), selects the nearest shop, and drops any answer that is no longer the newest search, so a late device location cannot overwrite a typed postcode.
  - New shared `compareStoresByDistanceThenName` in `composables/useStoreFinder/helpers/nearestStoreOrder.ts` orders by distance, then by name in the storefront locale, with unnamed shops last. BS-3800 reuses it for Find a Store. `helpers/index.ts` and `getFilteredStores` are unchanged.
  - New `TestRideStoreList` shows four cards at a time (name, street and city, Randem's distance text), and Load more adds four. Each card is a button with `aria-pressed`. From 1024px the map is always four cards tall, and after Load more the list scrolls inside that height.
  - New `TestRideStoreMap` draws its own Google Map on `#test-ride-map` and pins only the visible cards with Find a Store's markers. Pin and card selection stay in sync. On desktop the mouse wheel scrolls the page; on phones one finger scrolls the page and two move the map. If Google cannot draw (for example a refused key), the map stays empty and the rest of the page keeps working.
  - Tapping the area name opens a focused postcode box with Places autocomplete. A place Google finds closes the box and moves the list and map. A place it cannot find keeps the box open with the not-found line and the previous shops. A failed Randem request shows "Something went wrong." and also keeps them. With a suggestion highlighted, Enter picks it and the next Enter searches.
  - When no shop within 300 miles takes part, the red error line shows the BS-3799 acceptance-criteria sentence word for word, with a dashed "No test ride stores nearby" card and a grey, locked map (hidden on phones).
  - New `$t` keys in all nine `lang/*.js` files from the v1.9 translation sheet. The no-store sentence and the empty card text are in `lang/en.js` only, because the sheet has no rows for them yet.
- **AC deviations**: V1 and V2, both not yet confirmed by Product. See the QA comment below.

## System Invariants & Shared Callers Verified
- [x] Untouched callers (`/find-a-store`, `StoreFinderDetails.vue`, etc.) verified unbroken: `StoreFinder.vue`, `StoreFinderMap`, `StoreFinderResults`, `StoreFinderForm`, `StoreFinderDetails`, `StoreFinderBTRF`, `useStoreFinder`, `helpers/index.ts`, `useRandem` and `nuxt.config.js` have no diff, and their specs pass unedited.
- [x] Multi-market behavior checked across all 11 storefronts (`storefronts.config.ts`): the default city comes from `storeFinderDefaultLocations` per storefront; translated keys added for fr, nl, es, it, de and ja; en-US and en-SG use English.
- [x] Zero raw or hashed customer PII added to GTM `dataLayer`: the section pushes no event and logs no coordinates, and cards never show dealer email or phone.

## Merge Danger
- **Door**: Two-way. A revert alone undoes it: new files, page wiring and additive `lang/*.js` keys, with no CMS, config, env or data change.
- **Blast radius**: `/find-a-store/test-ride` only, behind `NUXT_ENV_STORE_FINDER_ENABLED`, on all 11 storefronts. It makes its own `GET /distance/nearby` calls and Google Geocoder and Places calls with the existing `NUXT_ENV_STORE_FINDER_API_KEY` and `NUXT_ENV_STORE_FINDER_MAP_ID`. Find a Store's shared files are untouched.

## Verifier Loop Results (Unit Tests & Linters)
- [x] Baseline locking tests passed: `useStoreFinder.spec.ts`, `helpers.spec.ts`, `getParticipatingTestRideStores.spec.ts`, `useRandem.spec.ts`, `StoreFinderMap.spec.ts`, `StoreFinderResults.spec.ts`, `StoreFinderForm.spec.ts`, `StoreFinderDetails.spec.ts`, `StoreFinderUtils.spec.ts`, unedited.
- [x] New unit tests added & passing: `nearestStoreOrder.spec.ts`, `useTestRideLocation.spec.ts`, `TestRideStoreList.spec.ts`, `TestRideStoreMap.spec.ts`, and BS-3803 cases in `TestRide.spec.ts`. On the branch merged with `origin/dev` @ `7c9c5783`: 18 suites / 305 tests green.
- [x] Linter & TypeScript checks passed: `yarn lint` and `tsc --noEmit` clean.
- [x] Local browser smoke (Step 5b): PASS with skips (`http://localhost:3000/find-a-store/test-ride` and `http://uk.localhost:3000/find-a-store/test-ride`, locale key `GB`, at 375, 768, 1024 and 1280px, after the merge with #1837). Skipped: allowing location (the dev key has no Geocoding API) and Load more (Randem dev has two London shops).
````

---

## 3. Copy-Ready Jira `@QA` Handover Comment

````markdown
### Ready for QA: BS-3803

**Where this build differs from the acceptance criteria (please test against this):**
- V1: AC3 says "an error message from the VSF config is shown". Built: the not-found line ("We couldn't find that location. Please try another") is a language-file key with the v1.9 translation sheet row 25 values, because the sheet marks that row "Language file/hardcode". NOT CONFIRMED BY PRODUCT.
- V2: BS-3799 scenario "No participating stores within 300 miles" says the message is "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". Built: that sentence word for word, with no links. Added from prototype v1.8: a "No test ride stores nearby" card replaces the cards, and the map is grey and locked from 1024px and hidden below. Both are English on every storefront. NOT CONFIRMED BY PRODUCT.

**What was built:**
- On load the page lists the test ride shops near the storefront's city (London on UK, New York on US) with the nearest selected, and asks for your location at the same time. Allow it and the list and map move to your area. Refuse or ignore it and the city's shops stay, with no message.
- Tap the area name to open an empty postcode box with suggestions. If Google finds the place, the box closes and the list and map move there. If not, the box stays open with the red not-found line and the previous shops stay. With a suggestion highlighted, Enter picks it and a second Enter searches.
- Each card shows the shop name, street and city, and distance. Load more stores adds four cards. On a computer the map is always as tall as four cards, and after Load more the cards scroll inside that height.
- Selecting a card or a pin highlights both, with a blue tick on the card, and the page does not jump.
- On a computer the mouse wheel scrolls the page past the map; drag, pinch and the + and - buttons move it. On a phone one finger scrolls the page and two move the map. Screen readers read the postcode box as "Postcode".
- If Google cannot draw the map (for example a refused key), the map stays empty and the cards and form keep working.

**Environment / Config / Bloomreach Dependencies:**
- No new environment variable, Bloomreach field or CMS change. The route needs `NUXT_ENV_STORE_FINDER_ENABLED=true`.
- The no-store sentence and card are English everywhere until the translation sheet has rows for them. On German, "Search" stays "Suche" (a shared key) where the sheet says "Suchen".
- If a 404 for `/find-a-store/test-ride` was cached at the edge before the route went live, purge that URL after deploy.

**Local browser smoke (dev machine):**
- PASS. URL `http://localhost:3000/find-a-store/test-ride` and `http://uk.localhost:3000/find-a-store/test-ride`. Locale key `GB` (loads `en-GB`). Seen, after the merge with the contact form (#1837) at 375, 768, 1024 and 1280px: the default city with no message, opening and closing the postcode box, the not-found line, the no-store sentence, card and grey map, card and pin selection, map gestures, the contact form working beside the section, and `/find-a-store` unchanged.
- SKIPPED. Allowing location (the dev Maps key has no Geocoding API), Load more (Randem dev has two London shops), a failed store request, and German. Please cover these.

**How to Test (Step-by-Step Smoke Check):**
1. **Happy Path**: On the UK host open `/find-a-store/test-ride`. Before answering the prompt, London's shops show with the nearest selected. Allow the prompt: the sentence, cards and map move to your area, and every pin sits inside the map. Press Load more stores: four more cards appear and scroll inside the same height, and the map zooms out to include them.
2. **Edge Case / Tie-Break / Empty State**: Deny the prompt: London stays with no message (New York on the US host). With the prompt still open, search a postcode, then allow: your search stays. Search text Google cannot find: the not-found line shows, the box stays open and the previous cards stay. Search a real place with no participating shop (for example a Shetland postcode): the no-store sentence, card and grey map show (V2), with no map on a phone. A not-found search after that changes only the line. Block `/distance/nearby` in DevTools and search: "Something went wrong." shows and the previous cards stay. With an ad blocker on, the postcode box still opens.
3. **Regression Check (Untouched Flows)**: Verify `/find-a-store` and individual shop pages (`/find-a-store/stores/:id`) behave as before. After a failed search on the test ride page, `/find-a-store` in the same visit still shows its own list. Its "Use my current location" button asks only when tapped, and Book a Test Ride on a shop page still opens the overlay. No card shows a dealer email. The contact form below the section still works.
4. **Multi-Market / Cloudflare Note**: On German the area sentence, "PLZ", the not-found line and "Weitere Geschäfte laden" are German, while the no-store sentence and card are English. Repeat the deny path on the US host for New York. From 1024px the postcode box sits above the cards only, and the cards sit left of the map.
````

---

### Notes for the developer (not for paste)

- **Merged with dev**: `origin/dev` @ `7c9c5783` (#1837 "Added contact form") is merged into the branch (`ebb7fef2`). On 3 Dec the 18 BS-3803 and Find a Store suites passed on the merged branch (305 tests), and `smoke-merge/SUMMARY.md` holds the post-merge browser smoke.
- **3 Dec rework (grill D7 to D11, plus audit L1, L5, S1 to S5 and B5, approved in chat)**: the earlier "not found after no-store replaces the empty list" note is gone. The empty state now follows the shop data (D10). The geolocation sentences ("Location access denied…") are no longer shown on this page (D9), so `geolocationMessage` was removed from the composable.
- **L1 without a wrapper**: the one-column cap is a selector list on `&__area`, `&__place` and `&__store-message`, not a new wrapper `div`. A wrapper would make it the section's second child and break BS-3901's locking test that expects `.test-ride__store-row` there.
- **Postcode form mounts on first open, then `v-show`**: always rendering it would also become the section's second child before the box opens.
- **Map height override**: lives in `TestRideStoreMap.scss` (`#test-ride-map` from 1024px). BS-3801's `.test-ride__map` `min-height` stays untouched, and `TestRide.scss` still has no `height: 300px` (BS-3901 test S4).
- **Interface differences from `agent-tech-spec.md` §4**: `useTestRideLocation` takes `Ref<Loader | null>` because the page builds the `Loader` in `onBeforeMount`. The return also has `lookupCountry` for the autocomplete restriction. No cross-story contract row changed.
- **Spec §9 fixture**: the "country `BR`" example is served (Brazil is in `storeFinderCountries`), so the test uses `NG`. The spec row is corrected.
- **Row 23 placeholder**: the French, Dutch, Spanish, Italian and German row 23 cells have no `{location}`, so the code appends ` {location}`. The Japanese cell already starts with it.
- **Suspected only, not fixed (audit B6 to B9)**: tapping a pin on a phone may scroll the page away from the map, `fitBounds` after the map comes back from `display: none`, Enter while the suggestion list is open, and focus after the last Load more. Each needs a device check.
- **Jira Technical Analysis field** still holds the 26 Nov text. Paste the current `jira-tech-analysis.md` if you want Jira to match the build.
- **`distanceText` unit**: Randem dev sends ".85 km" although the call asks for `measure: 'mi'`. Cards show it unchanged (grill D2b-1), as Find a Store does.
- **Map-error fix (3 Dec, later)**: found while viewing the page in Edge with location allowed on `uk.localhost`. Only `TestRideStoreMap.vue` (`render` and `removePins` each wrap the Google calls in `try`) and its spec (2 tests) changed. Find a Store's `StoreFinderMap` uses the same marker calls without a guard and was not touched.
- **Visual pass 2 (3 Dec, grill D12)**: all of `audit/pass2-review.md` V1 to V12 is applied, plus the map's rounded corners. Three deliberate choices: the postcode input copies the contact form input from `origin/dev` @ `7c9c5783` (2px radius, `--c-grey-3` border) rather than V8's darker border, so expect `TestRide.scss` conflicts next to that form's `&__input` rules when you rebase. The not-found copy and Randem's ".85 km" are unchanged (shared key, and Find a Store shows the same text). BS-3801's `.test-ride__map` phone rule was not moved, so at exactly 1023.x px the map loses its square shape; the BS-3803 rules there are fixed. Found while smoking: the map framed its pins before the card list measured its height, so a 300px frame was squeezed into 200px and the pins fell outside. The map now takes `height` and frames again.
- **D5b and D13 pass (3 Dec, latest)**: the no-store sentence is now the `notAvailable` entry in `STORE_MESSAGE_KEYS`, so it renders in the existing `role="alert"` error line; `BrLink`, the `<i18n>` block, `getLaunchChat`, `chatAvailable` and `openChat` were removed from `TestRide.vue`, and `&__contact-us` from `TestRide.scss`. Removing it left two `&__area-button {` blocks, and the visual-pass-2 style test reads the first, so they were merged into one with `font-family` after the `font: inherit` shorthand (same computed style). The `::v-deep a` and `a:hover` rules for links inside a message (visual pass 2 V3) were removed later on 3 Dec at the developer's request, with their style test, because no message holds a link since D5b. Baseline 3 suites / 114 tests, then 113 after the test removal, all green; `yarn lint` clean. Nothing visible changes, so no browser smoke was run. The D13 tick uses `translate(-50%, -60%)`: the extra 10% lift puts the heavier arm on the centre, checked by eye at 10x.
- **D14 map floor (3 Dec, latest)**: the desktop map floor in `TestRideStoreMap.scss` is now `18.75rem` (300px) instead of `var(--brom-spacer-5xl)` (200px). With the two London shops on Randem dev the map was a 584x200px strip; it is now 584x300px. Only that file and one test in `TestRideStoreMap.spec.ts` changed. With fewer than four shops the map is taller than the card column, which is intended.
- `node scripts/check-contracts.mjs check BS-3803`: 0 sibling changes, no consumer flagged. `BS-3799#C2` already reads "No Find a Store link" (grill D5b), which the build now matches.

# BS-3799 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, and Red-Green steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Specification Basis**: Kamil Stepien's decision on 3 Nov 2026 and David Tidy's acceptance-criteria edit at 09:44 UTC that day. Scenarios 1, 2, and 5 stand. Scenario 3 (blank email, exclude and log) and scenario 4 (whole-market hide) are struck through. A participating shop needs the Test ride flag and the show-email flag, and a blank email does not remove it. Scenario 5 is the 300-mile message after a location search. Entry points show in every market. The 600-mile expanded-search note from the morning of 22 Oct is superseded.

Verified against `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 2026-10-14) and re-checked on 3 Nov 2026 at `origin/dev` @ `724f0182`, where `HEAD` matches. Between those commits only CI workflows, Dockerfiles, `README.md`, and `package.json` changed, so every line cited below still holds. Randem Retail and Salesforce were not called live. `getParticipatingTestRideStores` is not on this commit (it is added to `helpers/index.ts`). The request page file is not on this commit either. BS-3801 owns that page. BS-3803 calls this helper and renders the scenario 5 message after the page exists.

---

## 1. Executive Summary

- **Ticket**: `BS-3799` — Test ride stores: consume participating stores from Randem Retail
- **Target Repository**: `brompton-vsf` (Alokai / Vue Storefront 2 on Nuxt 2, the storefront that renders the first HTML on the server and then continues in the browser)
- **Verified Against**: branch `dev` @ `724f0182` (cited lines first read at `0a068e28`)
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Kamil Stepien's decision and David Tidy's edit on 3 Nov 2026. The 300-mile message stands and the whole-market hide is removed.
- **One-sentence outcome**: The test ride request form receives only shops that pass the existing Book a Test Ride check, while Find a Store's list and that button stay unchanged.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not send the request, email a dealer, register `/find-a-store/test-ride`, or run a second wider search. The bar, the article card, and the bike-page links in BS-3808, BS-3810, and BS-3811 show in every market and read nothing from this story. Salesforce in this repository logs in and reads a knowledge article. The Test ride flag already arrives on the Randem shop.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Salesforce has no shop write**: `SalesforceAPI.login` and `SalesforceAPI.getArticle` are the only remote methods (`integrations/src/salesforce/salesforceService.ts:61-79` and `:81-128`). `integrations/src/salesforce/index.ts:5-9` exposes `getArticle` only. `useRandem.findNearestStores` calls `GET /distance/nearby` with `{ latitude, longitude, radius, measure }` (`composables/useRandem/index.ts:81-94`, `composables/useRandem/types/index.ts:70-75`). A failure logs `Logger.error` and returns `undefined` (`useRandem/index.ts:88-90`). The helper must accept `undefined` and return an empty array.
   - Evidence: `brompton-vsf` @ `0a068e28` — `integrations/src/salesforce/salesforceService.ts:61-128`, `composables/useRandem/index.ts:81-94`
2. **The circle is 300 miles, measured as `mi`**: `useStoreFinder` sends `radius: 300` and `measure: 'mi'` (`composables/useStoreFinder/index.ts:44-48`). The string `'miles'` is not in the params type. The call sends no country. An empty filtered array after a successful request is scenario 5's condition: no participating shop within 300 miles of the submitted point. On the United States shop the usual centre is New York (`composables/useStoreFinder/assets/index.ts:165-180`). On the United Kingdom shop and the Global shop the usual centre is London (`assets/index.ts:149-164` and `:53-68`). Do not add a 600-mile or any second radius. Do not use this call to decide that a whole market has no participating shop. Scenario 4 asked for that and was struck on 3 Nov 2026.
3. **The request form reuses the Book a Test Ride check and leaves the finder filter alone**: `getFilteredStores` keeps Test Rides shops when `Test_Ride__c` lowercases to `'true'`, after applying accreditation and dealer-locator gates (`composables/useStoreFinder/helpers/index.ts:49-51,59-77`). `checkTestRidesAvailableAtStore` requires `Test_Ride__c` and `Show_Email_on_COM__c` (`helpers/index.ts:116-119`). `StoreFinderDetails.vue:105,127` is its only caller today. The new helper calls that function and does not edit it. Scenario 3 withdrew the missing-email exclusion, so the helper does not read `emailAddress`. It does not call `getFilteredStores`.
4. **Customer-facing store type stays `Level__c`**: `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) reads `StoreAttributeName.ACCREDITATION_LEVEL` (`Level__c`, `composables/useStoreFinder/types/index.ts:5-10`) and returns `null` when the label is missing or unknown. Numeric `storeType` is `RandemLocationInformation.storeType` (`composables/useRandem/types/index.ts:51`). The helper returns the original shop record, so both values stay available. It does not relabel the shop, and it does not drop a shop whose `Level__c` is unknown.
5. **Do not write the shared finder refs**: `ssrRef` key `sf_findNearestStoresResponse` holds the raw nearby array (`useStoreFinder/index.ts:24`). `ssrRef` key `sf_results`, returned as `results`, is written by `search` (`index.ts:25` and `:52`). `ssrRef` is the Nuxt 2 value carried from the server render into the browser. This helper must not assign either ref, must not call `useStoreFinder()`, and must not add a new `ssrRef` key. Asitha Navaratne, 13 Oct 2026 06:16, agreed to keep that page-session memory and to add no HTTP cache, local storage, or time-to-live. This helper is stateless.
6. **No exclusion log and no failed-request interpretation**: Scenario 3 is struck through, so the helper imports no logger and writes no log line. `useRandem.findNearestStores` logs a failed request and returns `undefined` (`composables/useRandem/index.ts:80-93`). The caller must inspect that error separately before showing a no-shop message; this pure helper cannot prove whether an empty input came from a successful empty response or a failed request.
7. **No new analytics payload**: This helper pushes no `dataLayer` event. Do not copy `book_a_test_ride_form`, which already sends `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:242-253`).

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy edited the AC at 16:22 BST on 22 Oct 2026: scenario 1 names the Randem Retail store API, scenario 3 is struck, scenario 5 adds the 300-mile message. At 09:22 UTC on 27 Oct 2026 he renamed the story to Randem Retail. The same morning he set Dev Total SPs to `1.5` and moved the sprint to Ready for Sprint Planning. Udana Rathnayaka set QA Total SPs to `1`. On BS-3798 he marked prototype 1.4 do not use and added prototype 1.8. Assumptions A1, A4, A5, and A6 were not edited, and the epic decision line still says the Salesforce data and API. Asitha Navaratne, 13 Oct 2026, named `Test_Ride__c` and `Show_Email_on_COM__c` as the frontend filter and ruled out a new cache. The 600-mile engineering note (saved 13:17 IST, 22 Oct) predates David's edit and is superseded. On 30 Oct Johash Perera proposed a Bloomreach market switch because Randem has no market-wide lookup. On 3 Nov Kamil Stepien decided to remove AC4, and David struck scenario 4 at 09:44 UTC, so neither the switch nor a market function is built. The email send is BS-3805. The page is BS-3801. The search, the cards, and the message render are BS-3803. The copy is BS-3812. |
| 2. Wiki → Graph → Code | `.wiki/invariants/cross-system-contracts.md` and `.wiki/domain/find-a-store.md` cite these lines on `0a068e28`. A re-read on 23 Oct confirmed `checkTestRidesAvailableAtStore` is exported with one caller, and `hasAttribute` is null-safe. `getParticipatingTestRideStores` has no definition and no caller. |
| 3. Existing Composable / Service | Call `checkTestRidesAvailableAtStore` on each shop's `locationInformation`. Do not call `getFilteredStores`, because that adds the accreditation and dealer-locator gates. |
| 4. Platform Native | A pure function with `Array.prototype.filter`. No `useAsync`, no `ssrRef`, no logger. |
| 5. Installed Package | None. |
| 6. Minimal Extension | Add a direct-import helper beside the existing finder helpers. Do not edit a barrel export or any shared function. |
| 7. New Logic | `getParticipatingTestRideStores` as one new export in `composables/useStoreFinder/helpers/index.ts`, plus its spec. No Randem method is added. |

**Chosen approach**: BS-3803 will pass a successful Randem nearby response into a pure helper that keeps a record when `checkTestRidesAvailableAtStore` returns true for its `locationInformation`. BS-3803 owns the 300-mile request, checks request failure separately, and shows scenario 5's message only after a successful response contains no participating shop. Every Find a Store caller stays on today's filter.

---

## 4. Exact Files to Modify & Create

### Modify

This story adds one export to the existing helpers file and creates one spec. No existing export changes. A pure helper is a new export in `helpers/index.ts`, never a loose file at the composable folder root (senior review, 4 Nov 2026).

| File | Change |
| :--- | :--- |
| `composables/useStoreFinder/helpers/index.ts` | Add `export const getParticipatingTestRideStores` after `checkTestRidesAvailableAtStore`. It uses `FindNearestStoresResponseItem` (already imported) and `checkTestRidesAvailableAtStore` (same file, no import). |

### Create

| File | Purpose | Follows |
| :--- | :--- | :--- |
| `tests/unit/composables/useStoreFinder/helpers/getParticipatingTestRideStores.spec.ts` | Imports from `~/composables/useStoreFinder/helpers`. Red cases in §9. No logger mock is needed because the helper does not log. | `tests/unit/composables/useCategory/helpers/createCategoryTreeDictionary.spec.ts` |

### Behaviour of the new function

```ts
export const getParticipatingTestRideStores = (
  stores: FindNearestStoresResponseItem[] | null | undefined
): FindNearestStoresResponseItem[] =>
  (stores ?? []).filter(item => checkTestRidesAvailableAtStore(item?.locationInformation));
```

- `null`, `undefined`, and `[]` return `[]`.
- An item with no `locationInformation` is omitted. `checkTestRidesAvailableAtStore` omits an item whose attributes are missing, or whose Test ride flag or show-email flag is not `'true'` after lowercasing (`helpers/index.ts:49-51` and `:116-119`).
- Keep the same item object when both flags pass. Keeping the item keeps `distance`, `distanceText`, `locationId`, `emailAddress`, `phone`, numeric `storeType`, and `attributes`.
- Do not read `emailAddress`. Scenario 3 is struck, so a blank email stays on the list when both flags are true.
- Do not read `Show_on_Dealer_Locater__c`. Do not call `getStoreAccreditationLevel` or `getFilteredStores` inside the filter. A caller that displays the store type calls `getStoreAccreditationLevel` later and receives `null` when `Level__c` is unknown. The shop still stays on this list when both flags are true.
- Do not sort. BS-3803 sorts by distance and then by name.
- Do not mutate the input array or the shop objects.

### Contract for the scenario 5 message (consumed by BS-3803)

- The message shows when a location has been submitted (typed place or allowed location prompt), Randem returned successfully, and `getParticipatingTestRideStores(nearbyResponse)` returns `[]`. BS-3803 must inspect `useRandem.error.findNearestStores` and show a request-failure state when Randem did not answer.
- The copy is decided on BS-3803 (developer grill D5 and D5a, 2 Dec 2026, deviation V2 in BS-3803’s `manifest.json`). It is the prototype v1.8 sentence, "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance.", held as a BS-3803 `$t` key in `lang/en.js`. It replaces this story’s scenario 5 sentence and is not BS-3812’s `notAvailableMessage`.
- Scenario 5 does not ask for a Find a Store link. BS-3803 adds one anyway, with a customer-service chat link, an empty card and a greyed map, as prototype v1.8 section 1.7 shows (BS-3803 grill D5).

### Scenario 4 (whole-market hide) is removed

Kamil Stepien removed AC4 on 3 Nov 2026 and David Tidy struck it at 09:44 UTC. Do not create `getMarketTestRideAvailability`, a Randem market-list method, or a Bloomreach market switch. Entry points show in every market. BS-3801, BS-3808, BS-3810, and BS-3811 still describe a hide on an `empty` result in their own artifacts and need their own sync.

### Key contracts

- `checkTestRidesAvailableAtStore` — `composables/useStoreFinder/helpers/index.ts:116-119`; preserve this two-flag store-details rule unchanged.
- `StoreAttributeName.TEST_RIDES` = `Test_Ride__c`, `CONTACTABLE` = `Show_Email_on_COM__c`, `SHOW_ON_STORE_FINDER` = `Show_on_Dealer_Locater__c`, `ACCREDITATION_LEVEL` = `Level__c` — `composables/useStoreFinder/types/index.ts:5-10`
- `RandemLocationInformation` — `composables/useRandem/types/index.ts:46-68` (`locationId` at `:47`, no field named `id`)
- `FindNearestStoresResponseItem` — `composables/useRandem/types/index.ts:77-83`
- `sf_findNearestStoresResponse`, `sf_results` — `composables/useStoreFinder/index.ts:24-25`. This story adds no key.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `getParticipatingTestRideStores(stores)` in `composables/useStoreFinder/helpers/index.ts` | BS-3803 | Returns the nearby items for which `checkTestRidesAvailableAtStore(item?.locationInformation)` is true, as the same objects in the same order. `null`, `undefined`, and `[]` return `[]`. It does not sort, read `emailAddress`, or mutate its input. |
| C2 | Scenario 5 message for an empty participating list | BS-3803, BS-3812 | BS-3803 shows it after a submitted location when Randem answered and C1 returns `[]`; when Randem did not answer, BS-3803 shows the request-failure state instead. Since 2 Dec 2026 the wording is the prototype v1.8 sentence "There are no stores offering test rides within 300 miles of your location. Find your nearest authorized dealer here or contact us for assistance.", a BS-3803 `$t` key, not BS-3812’s `notAvailableMessage` (BS-3803 grill D5a, deviation V2). "nearest authorized dealer here" links to Find a Store, and "contact us" opens the customer-service chat when it has loaded. |

### Leave these files unchanged

`composables/useStoreFinder/index.ts`, `integrations/src/salesforce/salesforceService.ts`, `nuxt.config.js`, `pages/StoreFinder/StoreFinder.vue`, `pages/StoreFinder/StoreFinderUtils.ts`, `StoreFinderMap.vue`, `StoreFinderResults.vue`, `StoreFinderDetails.vue`, `StoreFinderBTRF.vue`, `composables/useGTM/`, `Header.vue`, `HeaderMenu.vue`, `Product.vue`, and `composables/useRandem/index.ts`.

In the finder helpers file (the Modify row above), the only change is the new export. Leave every existing function unchanged, in particular `getFilteredStores` (`:59-114`), `checkTestRidesAvailableAtStore` (`:116-119`), and the private `hasAttribute` (`:49-51`).

Do not create `pages/TestRide/TestRide.vue` or a route. BS-3801 registers `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }`. On this commit that route is absent. `/find-a-store` and `/find-a-store/stores/:id` are the only finder routes, and only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` (`nuxt.config.js:238-250`).

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Salesforce shop-list API named in the story title | Resolved | David Tidy renamed the story to Randem Retail at 09:22 UTC on 27 Oct 2026. Scenario 1 already named the Randem Retail store API on 22 Oct. The epic decision line still says the Salesforce data and API and was not edited that morning. Filter the Randem array. |
| Blank email | Withdrawn | Scenario 3 is struck. No email-address check and no log. A shop that passes both flags can reach the form with a blank email. BS-3805 must handle a send with no address. |
| Whole-market hide (scenario 4, assumption A4) | Withdrawn 3 Nov 2026 | Kamil Stepien removed AC4 and David Tidy struck it. Randem has no market-wide lookup, and the Bloomreach switch proposed on 30 Oct is not built. Entry points show in every market. Epic assumption A4 is older text, and the story edit wins. The 300-mile search remains scenario 5. |
| 600-mile expanded search (22 Oct engineering note) | Superseded | Not built. BS-3803 and BS-3812 artifacts still cite the note and need their own `/sync-ticket`. |
| Scenario 5 copy default | Cross-story follow-up | BS-3812 defaults `notAvailableMessage` to "Test rides are not available in this market." That default must change to the scenario 5 sentence. BS-3803 owns the success-empty versus request-failure distinction. |
| Cache | Resolved | No new cache and no new `ssrRef`. Asitha agreed that on 13 Oct 2026 at 06:16. |
| Form must exist first | Sequencing, not a code blocker for this file | The helper and its spec can land before `pages/TestRide/TestRide.vue` exists. QA can test scenario 5 end to end once BS-3801 and BS-3803 are on the branch. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers today**: none for the new function. `checkTestRidesAvailableAtStore` stays unedited. Its Vue caller remains `StoreFinderDetails.vue:105,127`, and the new helper becomes a second caller. After BS-3803, the only caller of the new function is the Closest store section on the request page, which must pass a successful nearby array in and must not pass the result to `useStoreFinder.search`.
- **What would break if `getFilteredStores` or `checkTestRidesAvailableAtStore` changed instead**: `/find-a-store` list and map, `/find-a-store/stores/:id` when the id is already in `sf_results`, the Test Rides dropdown, the Electric Bike Retailers dropdown, the bike-line filter, Junction sorting, the Book a Test Ride button, and `helpers.spec.ts`, `useStoreFinder.spec.ts`, and `StoreFinderDetails.spec.ts`.
- **Locking tests, do not edit**:
  - `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts:73-88`, `:106-122`, `:124-139`, `:141-156`, and `:158-173` lock `measure: 'mi'` and `radius: 300`.
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts:236-267` locks the Test Rides dropdown as `Test_Ride__c` only, after the accreditation and dealer-locator gates.
  - `StoreFinderDetails.spec.ts` locks the Book a Test Ride button for `'TRUE'` on both flags.
  - `StoreFinderBTRF.spec.ts` locks the overlay to an open form plus a non-empty email.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). Every shop uses the same two-flag rule and the same 300-mile circle. The centre of a default search is the city Find a Store already uses. The United States centre is New York, so a participating shop in California is absent from that first circle. The United Kingdom and Global centres are London. Japan starts at Tokyo (`assets/index.ts:85-100`). Singapore starts in Singapore (`assets/index.ts:117-132`). The helper does not read the storefront name. The scenario 5 sentence is per-market config with a UK English fallback.
- **Env mapping trap**: This file reads no `process.env`. `DEFAULT_JUNCTION_PRIORITY_RADIUS` stays inside `getFilteredStores` and stays out of scope.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Bloomreach `vue-storefront/config` scenario 5 sentence | BS-3812 stores the line. Its UK English default becomes the scenario 5 sentence. This story adds no field. | The page shows the UK English scenario 5 sentence and logs the missing key. This helper returns `[]` either way. |
| Randem `GET /distance/nearby` | Already configured. No new token and no second radius. | A failed call returns `undefined` and sets `error.findNearestStores`. BS-3803 must show a request-failure state instead of the successful-empty scenario 5 message. |
| `NUXT_ENV_*` | No new variable and no `nuxt.config.js` `env` entry. | This file reads no environment variable, so a missing variable does not change the list. |

---

## 8. Security / PII / GDPR

- **PII touched?** The helper returns shop records that passed both flags. It reads those flags and logs nothing.
- **Dealer email exposure**: A returned shop can still have a blank `emailAddress`, because scenario 3 is struck. Callers must not render `emailAddress` from this list on the page. BS-3805 owns the send-time decision when the dealer email is unavailable. A shop whose show-email flag is false never reaches this list.
- **GTM / analytics**: No new `dataLayer` event.
- **Cookies / consent**: None.
- **Secrets**: No credentials in this module.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts`, and `StoreFinderDetails.spec.ts`. All must pass before the new export exists.
2. **Red**: Add `getParticipatingTestRideStores.spec.ts` with the cases below. Run the linter first, then confirm the cases fail because the export is missing.
3. **Green**: Add the function until those cases and the linter pass.
4. **Regression**: Re-run the three specs in step 1. They must stay green with no edits.

### Unit test cases to add

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useStoreFinder/helpers/getParticipatingTestRideStores.spec.ts` | One item whose attributes contain Test ride `'true'` and show-email `'true'` | The Book a Test Ride check keeps that same item. | Dropping either flag from the call makes the result empty. |
| same | One item whose Test ride value is `'TRUE'` and whose show-email value is `'TRUE'` | The existing attribute comparison is case-insensitive, so the item stays. | Replacing the call with a case-sensitive comparison makes the result empty. |
| same | Two items: Test ride `'false'` with show-email `'true'`, and Test ride `'true'` with no show-email attribute | Both are omitted. A missing or false flag is not a participating shop. | Treating a missing show-email flag as true, or ignoring a false Test ride flag, keeps an item. |
| same | One item with Test ride `'true'`, show-email `'false'`, and `emailAddress: ''` | The show-email flag fails, so the item is omitted. | Checking only the Test ride flag keeps the item. |
| same | One item with Test ride `'true'`, show-email `'true'`, and `emailAddress: ''` | The struck email scenario leaves the item on the list. | Reading `emailAddress` removes the item. |
| same | One item with both flags `'true'`, dealer-locator `'false'`, and no `Level__c` | The item stays, because finder visibility and accreditation do not define participation. | Calling `getFilteredStores` removes the item. |
| same | One malformed item without `locationInformation` and one item without `attributes` | The helper omits both without throwing. | Treating missing attributes as eligible keeps an item. A separate `!!item?.locationInformation` guard is not a target mutant: `hasAttribute` (`helpers/index.ts:49-51`) is already null-safe, so the guard is redundant and the code omits it. |
| same | `[null]` (cast to `FindNearestStoresResponseItem`) | The helper omits the null item without throwing. | Changing `item?.locationInformation` to `item.locationInformation` throws on the null item. |
| same | Separate calls with `null`, `undefined`, and `[]` | Each call returns `[]`. | Removing the nullish input fallback throws for `null` or `undefined`. |
| same | `[eligibleA, ineligible, eligibleB]`, where eligible means both flags `'true'` | The result is `[eligibleA, eligibleB]` in input order, with the original input unchanged. | Sorting, mapping to new records, or mutating the input fails identity, order, or immutability assertions. |
Build each fixture as a `FindNearestStoresResponseItem` with `locationInformation.attributes` entries of `{ name, value }`. Use `StoreAttributeName` for the names.

### QA smoke (human)

- [ ] Happy path, once BS-3801 and BS-3803 are on the branch: search a place that has a shop flagged for test rides whose email may be shown. That shop appears in the Closest store section with its name and address.
- [ ] Edge: a shop with the Test ride flag set and the show-email flag off does not appear. A shop with both flags set and a blank email still appears, and BS-3805 then handles a send with no address.
- [ ] Scenario 5, owned by BS-3803: submit a place more than 300 miles from every participating shop in the test data. After a successful Randem response, the section shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance" and no shop cards.
- [ ] Request failure, owned by BS-3803: make the Randem request fail and confirm the page shows its lookup error rather than claiming that no shops offer test rides.
- [ ] Untouched: open Find a Store, choose Test Rides, and confirm the list is still that page's own search. A shop hidden from Find a Store can still appear on the request form when both flags are true.
- [ ] United States shop, location declined or unavailable: the shops on the first list are around New York. A California shop appears after the tester types a California place when both flags are true.
- [ ] Entry points, owned by BS-3808, BS-3810, and BS-3811: the test ride bar, the article card, and the bike-page links appear on every storefront, including a market whose test data has no participating shop.

### Postman

No request changes. Do not add a collection entry for `GET /distance/nearby`.

---

## How to Defend This in Refinement

- **Why this approach**: The request form calls the same two-flag check as the live Book a Test Ride button, and it leaves out the email-address exclusion Product struck through. Kamil Stepien removed the whole-market hide on 3 Nov 2026 because Randem Retail cannot list a whole market, so the entry points show everywhere and this story owns only the shop list.
- **Alternatives rejected**: Calling the Find a Store search from the request page would change that page's shared list. Reusing the Find a Store dropdown would also drop a shop for an unknown store type or a hidden dealer-locator flag. David's 22 October edit asks for the 300-mile message, so the earlier 600-mile proposal stays out. The Bloomreach market switch proposed on 30 October was only a way to deliver scenario 4, and that scenario is gone.
- **Invariants protected**: The story title and the first scenario both name Randem Retail as the shop source. Salesforce remains a knowledge-article client. The parent epic's decision line still says the Salesforce data and API, and David left that line unchanged on 27 Oct 2026. The customer-facing store type remains the accreditation label. Find a Store keeps its own results, its Test Rides dropdown, and the Book a Test Ride button. The helper adds no page-session store.

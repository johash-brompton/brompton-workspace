# BS-3799 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, and Red-Green steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Specification Basis**: Acceptance criteria as edited by David Tidy at 16:22 BST on 22 Oct 2026. Scenarios 1, 2, and 5 are agreed. Scenario 3 (blank email, exclude and log) is struck through. Scenario 4 (whole-market hide) is replaced by scenario 5 per David's 21 Oct comment, and a strike-through has been requested. The 600-mile expanded-search note from the morning of 22 Oct is superseded.

Verified against `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 2026-10-14), re-checked 23 Oct 2026 with no commits under `composables/useStoreFinder` or `composables/useRandem`. Randem Retail and Salesforce were not called live. `getParticipatingTestRideStores` is not on this commit. The request page file is not on this commit either. BS-3801 owns that page. BS-3803 calls this helper and renders the scenario 5 message after the page exists.

---

## 1. Executive Summary

- **Ticket**: `BS-3799` — Test ride stores: consume participating stores from Salesforce
- **Target Repository**: `brompton-vsf` (Alokai / Vue Storefront 2 on Nuxt 2, the storefront that renders the first HTML on the server and then continues in the browser)
- **Verified Against**: branch `dev` @ `0a068e28`
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Jira AC as of 22 Oct 2026 16:22. Not blocked.
- **One-sentence outcome**: The test ride request form receives only shops whose Test ride flag and show-email flag are both true, an empty list drives the 300-mile message, and Find a Store's list stays on its own search.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not send the request, email a dealer, hide the test ride bar, register `/find-a-store/test-ride`, or run a second wider search. Salesforce in this repository logs in and reads a knowledge article. The Test ride flag already arrives on the Randem shop.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Salesforce has no shop write**: `SalesforceAPI.login` and `SalesforceAPI.getArticle` are the only remote methods (`integrations/src/salesforce/salesforceService.ts:61-79` and `:81-128`). `integrations/src/salesforce/index.ts:5-9` exposes `getArticle` only. `useRandem.findNearestStores` calls `GET /distance/nearby` with `{ latitude, longitude, radius, measure }` (`composables/useRandem/index.ts:81-94`, `composables/useRandem/types/index.ts:70-75`). A failure logs `Logger.error` and returns `undefined` (`useRandem/index.ts:88-90`). The helper must accept `undefined` and return an empty array.
   - Evidence: `brompton-vsf` @ `0a068e28` — `integrations/src/salesforce/salesforceService.ts:61-128`, `composables/useRandem/index.ts:81-94`
2. **The circle is 300 miles, measured as `mi`**: `useStoreFinder` sends `radius: 300` and `measure: 'mi'` (`composables/useStoreFinder/index.ts:44-48`). The string `'miles'` is not in the params type. The call sends no country. An empty filtered array is exactly scenario 5's condition: no participating shop within 300 miles of the submitted point. On the United States shop the usual centre is New York (`composables/useStoreFinder/assets/index.ts:165-180`). On the United Kingdom shop and the Global shop the usual centre is London (`assets/index.ts:149-164` and `:53-68`). Do not add a 600-mile or any second radius.
3. **Reuse the Book a Test Ride check, do not reuse the Find a Store filter**: `checkTestRidesAvailableAtStore(selectedStore: RandemLocationInformation)` (`composables/useStoreFinder/helpers/index.ts:116-119`) returns true when `Test_Ride__c` and `Show_Email_on_COM__c` both lowercase to `'true'`. It goes through the private `hasAttribute` (`helpers/index.ts:49-51`), which returns `false` when `attributes` is missing. Its only caller today is `StoreFinderDetails.vue:127` (import at `:105`). `getFilteredStores` (`helpers/index.ts:59-114`) drops an unknown accreditation and a shop whose `Show_on_Dealer_Locater__c` lowercases to `'false'` before it looks at `Test_Ride__c` (`helpers/index.ts:71-77`). This helper calls `checkTestRidesAvailableAtStore` as it stands and does not call `getFilteredStores`.
4. **Customer-facing store type stays `Level__c`**: `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) reads `StoreAttributeName.ACCREDITATION_LEVEL` (`Level__c`, `composables/useStoreFinder/types/index.ts:5-10`) and returns `null` when the label is missing or unknown. Numeric `storeType` is `RandemLocationInformation.storeType` (`composables/useRandem/types/index.ts:51`). The helper returns the original shop record, so both values stay available. It does not relabel the shop, and it does not drop a shop whose `Level__c` is unknown.
5. **Do not write the shared finder refs**: `ssrRef` key `sf_findNearestStoresResponse` holds the raw nearby array (`useStoreFinder/index.ts:24`). `ssrRef` key `sf_results`, returned as `results`, is written by `search` (`index.ts:25` and `:52`). `ssrRef` is the Nuxt 2 value carried from the server render into the browser. This helper must not assign either ref, must not call `useStoreFinder()`, and must not add a new `ssrRef` key. Asitha Navaratne, 13 Oct 2026 06:16, agreed to keep that page-session memory and to add no HTTP cache, local storage, or time-to-live. This helper is stateless.
6. **No exclusion log**: Scenario 3 is struck through, so the helper imports no logger and writes no log line. The Randem failure log in `useRandem/index.ts:89` stays the only log on this path.
7. **No new analytics payload**: This helper pushes no `dataLayer` event. Do not copy `book_a_test_ride_form`, which already sends `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:242-253`).

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy edited the AC at 16:22 BST on 22 Oct 2026: scenario 1 names the Randem Retail store API, scenario 3 is struck, scenario 5 adds the 300-mile message. Asitha Navaratne, 13 Oct 2026, named `Test_Ride__c` and `Show_Email_on_COM__c` as the frontend filter and ruled out a new cache. The 600-mile engineering note (saved 13:17 IST, 22 Oct) predates David's edit and is superseded. The email send is BS-3805. The page is BS-3801. The search, the cards, and the message render are BS-3803. The copy is BS-3812. |
| 2. Wiki → Graph → Code | `.wiki/invariants/cross-system-contracts.md` and `.wiki/domain/find-a-store.md` cite these lines on `0a068e28`. A re-read on 23 Oct confirmed `checkTestRidesAvailableAtStore` is exported with one caller, and `hasAttribute` is null-safe. `getParticipatingTestRideStores` has no definition and no caller. |
| 3. Existing Composable / Service | Reuse `checkTestRidesAvailableAtStore` directly. Reuse the nearby array the caller already has. Do not call `findNearestStores` inside this helper. Do not call `getFilteredStores`. |
| 4. Platform Native | A pure function with `Array.prototype.filter`. No `useAsync`, no `ssrRef`, no logger. |
| 5. Installed Package | None. |
| 6. Minimal Extension | None on shared files. `checkTestRidesAvailableAtStore` is already exported, so no export change is needed. |
| 7. New Logic | `getParticipatingTestRideStores` (a null guard plus one filter) and its spec. |

**Chosen approach**: BS-3803 will hold the 300-mile nearby response for the Closest store section and pass that array here. This function returns the shops the form may offer. When it returns `[]` after a location is submitted, BS-3803 shows the scenario 5 message from the BS-3812 config line. Every Find a Store caller stays on today's filter.

---

## 4. Exact Files to Modify & Create

### Modify

This story creates the two files below and edits no existing file. The preserve list at the end of this section stays as it is on `dev`.

### Create

| File | Purpose |
| :--- | :--- |
| `composables/useStoreFinder/getParticipatingTestRideStores.ts` | Export `getParticipatingTestRideStores(stores: FindNearestStoresResponseItem[] \| null \| undefined): FindNearestStoresResponseItem[]`. Import `FindNearestStoresResponseItem` from `~/composables/useRandem/types` and `checkTestRidesAvailableAtStore` from `~/composables/useStoreFinder/helpers`. |
| `tests/unit/composables/useStoreFinder/getParticipatingTestRideStores.spec.ts` | Red cases in §9. No logger mock is needed because the helper does not log. |

### Behaviour of the new function

```ts
export const getParticipatingTestRideStores = (
  stores: FindNearestStoresResponseItem[] | null | undefined
): FindNearestStoresResponseItem[] =>
  (stores ?? []).filter(item => Boolean(item?.locationInformation) && checkTestRidesAvailableAtStore(item.locationInformation));
```

- `null`, `undefined`, and `[]` return `[]`.
- An item with no `locationInformation` is omitted.
- Keep the same item object when `checkTestRidesAvailableAtStore` is true. Keeping the item keeps `distance`, `distanceText`, `locationId`, `emailAddress`, `phone`, numeric `storeType`, and `attributes`.
- Do not check `emailAddress`. Scenario 3 is struck.
- Do not read `Show_on_Dealer_Locater__c`. Do not call `getStoreAccreditationLevel` inside the filter. A caller that displays the store type calls it later and receives `null` when `Level__c` is unknown. The shop still stays on this list.
- Do not sort. BS-3803 sorts by distance and then by name.
- Do not mutate the input array or the shop objects.

### Contract for the scenario 5 message (consumed by BS-3803)

- The message shows when a location has been submitted (typed place or allowed location prompt) and `getParticipatingTestRideStores(nearbyResponse)` returns `[]`. A failed Randem call returns `undefined`, which also yields `[]` and shows the same message.
- The copy comes from the BS-3812 VSF config line (currently `notAvailableMessage`). Its UK English default must change to: "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". The page supplies that UK English fallback and logs the missing key when a market has no value (`useBloomreachVsfConfig` does not fall back, per workspace invariant 6).
- No Find a Store link is required by scenario 5.

### Key contracts

- `checkTestRidesAvailableAtStore` — `composables/useStoreFinder/helpers/index.ts:116-119`; `hasAttribute` — `:49-51`
- `StoreAttributeName.TEST_RIDES` = `Test_Ride__c`, `CONTACTABLE` = `Show_Email_on_COM__c`, `SHOW_ON_STORE_FINDER` = `Show_on_Dealer_Locater__c`, `ACCREDITATION_LEVEL` = `Level__c` — `composables/useStoreFinder/types/index.ts:5-10`
- `RandemLocationInformation` — `composables/useRandem/types/index.ts:46-68` (`locationId` at `:47`, no field named `id`)
- `FindNearestStoresResponseItem` — `composables/useRandem/types/index.ts:77-83`
- `sf_findNearestStoresResponse`, `sf_results` — `composables/useStoreFinder/index.ts:24-25`. This story adds no key.

### Leave these files unchanged

`composables/useStoreFinder/helpers/index.ts`, `composables/useStoreFinder/index.ts`, `composables/useRandem/index.ts`, `integrations/src/salesforce/salesforceService.ts`, `nuxt.config.js`, `pages/StoreFinder/StoreFinder.vue`, `pages/StoreFinder/StoreFinderUtils.ts`, `StoreFinderMap.vue`, `StoreFinderResults.vue`, `StoreFinderDetails.vue`, `StoreFinderBTRF.vue`, `composables/useGTM/`, `Header.vue`, `HeaderMenu.vue`, and `Product.vue`.

Do not create `pages/TestRide/TestRide.vue` or a route. BS-3801 registers `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }`. On this commit that route is absent. `/find-a-store` and `/find-a-store/stores/:id` are the only finder routes, and only when `NUXT_ENV_STORE_FINDER_ENABLED === 'true'` (`nuxt.config.js:238-250`).

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Salesforce shop-list API named in the story title | Resolved | Scenario 1 now names Randem Retail (22 Oct edit). The title still says Salesforce. Filter the Randem array. |
| Blank email | Withdrawn | Scenario 3 is struck. No email check and no log. A flagged shop with a blank email can reach the form. BS-3805 must handle a send with no address. |
| Whole-market hide (scenario 4, assumption A4) | Superseded by scenario 5, strike-through requested | Do not hide the test ride bar, the article card, or the bike-page links (BS-3808, BS-3810, BS-3811). |
| 600-mile expanded search (22 Oct engineering note) | Superseded | Not built. BS-3803 and BS-3812 artifacts still cite the note and need their own `/sync-ticket`. |
| Scenario 5 copy default | Cross-story follow-up | BS-3812 defaults `notAvailableMessage` to "Test rides are not available in this market." That default must change to the scenario 5 sentence. |
| Cache | Resolved | No new cache and no new `ssrRef`. Asitha agreed that on 13 Oct 2026 at 06:16. |
| Form must exist first | Sequencing, not a code blocker for this file | The helper and its spec can land before `pages/TestRide/TestRide.vue` exists. QA can test scenario 5 end to end once BS-3801 and BS-3803 are on the branch. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers today**: none for the new function. `checkTestRidesAvailableAtStore` gains a second caller, read-only, with no signature change, so `StoreFinderDetails.vue` is unaffected. After BS-3803, the only caller of the new function is the Closest store section on the request page, which must pass the nearby array in and must not pass the result to `useStoreFinder.search`.
- **What would break if `getFilteredStores` or `checkTestRidesAvailableAtStore` changed instead**: `/find-a-store` list and map, `/find-a-store/stores/:id` when the id is already in `sf_results`, the Test Rides dropdown, the Electric Bike Retailers dropdown, the bike-line filter, Junction sorting, the Book a Test Ride button, and `helpers.spec.ts`, `useStoreFinder.spec.ts`, and `StoreFinderDetails.spec.ts`.
- **Locking tests, do not edit**:
  - `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts:73-88`, `:106-122`, `:124-139`, `:141-156`, and `:158-173` lock `measure: 'mi'` and `radius: 300`.
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts:236-267` locks the Test Rides dropdown as `Test_Ride__c` only, after the accreditation and dealer-locator gates.
  - `StoreFinderDetails.spec.ts` locks the Book a Test Ride button for `'TRUE'` on both flags.
  - `StoreFinderBTRF.spec.ts` locks the overlay to an open form plus a non-empty email.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). Every shop uses the same two-flag check and the same 300-mile circle. The centre of a default search is the city Find a Store already uses. The United States centre is New York, so a participating shop in California is absent from that first circle. The United Kingdom and Global centres are London. Japan starts at Tokyo (`assets/index.ts:85-100`). Singapore starts in Singapore (`assets/index.ts:117-132`). The helper does not read the storefront name. The scenario 5 sentence is per-market config with a UK English fallback.
- **Env mapping trap**: This file reads no `process.env`. `DEFAULT_JUNCTION_PRIORITY_RADIUS` stays inside `getFilteredStores` and stays out of scope.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Bloomreach `vue-storefront/config` scenario 5 sentence | BS-3812 stores the line. Its UK English default becomes the scenario 5 sentence. This story adds no field. | The page shows the UK English scenario 5 sentence and logs the missing key. This helper returns `[]` either way. |
| Randem `GET /distance/nearby` | Already configured. No new token and no second radius. | A failed call returns `undefined` from `findNearestStores`. This helper turns that into `[]`, so the page shows the scenario 5 message. The caller already logs the Randem error. |
| `NUXT_ENV_*` | No new variable and no `nuxt.config.js` `env` entry. | This file reads no environment variable, so a missing variable does not change the list. |

---

## 8. Security / PII / GDPR

- **PII touched?** The helper returns shop records unchanged and reads only two flag attributes. It logs nothing.
- **Dealer email exposure**: A shop with `Show_Email_on_COM__c` missing or not `'true'` stays out of the returned array even when `emailAddress` is filled. Callers must not render `emailAddress` from this list on the page. The send path is BS-3805.
- **GTM / analytics**: No new `dataLayer` event.
- **Cookies / consent**: None.
- **Secrets**: No credentials in this module.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts`, and `StoreFinderDetails.spec.ts`. All must pass before the new file exists.
2. **Red**: Add `getParticipatingTestRideStores.spec.ts` with the cases below. Confirm the import fails because the module is missing.
3. **Green**: Add the function until those cases and the linter pass.
4. **Regression**: Re-run the three specs in step 1. They must stay green with no edits.

### Unit test cases to add

| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `tests/unit/composables/useStoreFinder/getParticipatingTestRideStores.spec.ts` | Both flags `'true'` | That same item object is returned. |
| same | Both flags `'TRUE'` | The shop is kept. |
| same | `Test_Ride__c` missing or `'false'`, show-email `'true'` | The shop is omitted. |
| same | Test ride `'true'`, `Show_Email_on_COM__c` `'false'` or missing | The shop is omitted. |
| same | Both flags `'true'`, `emailAddress` `''` | The shop is kept (scenario 3 withdrawn). |
| same | Both flags `'true'`, `Show_on_Dealer_Locater__c` `'false'`, `Level__c` missing | The shop is kept. Numeric `storeType` is unchanged. |
| same | Item with `locationInformation` missing, and item with `attributes` missing | Both omitted, no throw. |
| same | `null`, `undefined`, and `[]` | `[]`. |
| same | Mixed array of eligible and ineligible shops | Only eligible shops, in input order. The input array is not mutated. |

Build each fixture as a `FindNearestStoresResponseItem` with `locationInformation.attributes` entries of `{ name, value }`. Use `StoreAttributeName` for the names.

### QA smoke (human)

- [ ] Happy path, once BS-3801 and BS-3803 are on the branch: search a place that has a shop flagged for test rides whose email may be shown. That shop appears in the Closest store section with its name and address.
- [ ] Edge: a shop flagged for test rides whose email must not be shown on the website does not appear, even when the email field is filled.
- [ ] Scenario 5: submit a place more than 300 miles from every participating shop in the test data. The section shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance" and no shop cards.
- [ ] Untouched: open Find a Store, choose Test Rides, and confirm the list is still that page's own search. A shop hidden from Find a Store can still appear on the request form when both flags are true.
- [ ] United States shop, location declined or unavailable: the shops on the first list are around New York. A California shop appears after the tester types a California place, when both flags are true.
- [ ] Entry points: on a market with few participating shops, the test ride bar, the article card, and the bike-page links stay visible.

### Postman

No request shape changes. Do not add a collection entry and do not call Randem or Salesforce from this story.

---

## How to Defend This in Refinement

- **Why this approach**: The flags the story asks about already sit on the Randem shop, and the Find a Store details panel already checks both of them before it offers Book a Test Ride. A separate function reuses that check for the form and returns an empty list when nothing within 300 miles qualifies, which is the trigger for David's new message. It never writes the list Find a Store keeps for the rest of the visit.
- **Alternatives rejected**: We rejected a new Salesforce shop API and a country-wide query because the website has neither. Calling `useStoreFinder.search` from the request page or editing `getFilteredStores` would change Find a Store and its locking tests. A 600-mile second search was proposed on the morning of 22 Oct, and David's edit that afternoon asks for the 300-mile message, so we follow the edit and leave out the second Randem call and its loading state.
- **Invariants protected**: Randem remains the shop list, and Salesforce remains a knowledge-article client. `Level__c` remains the customer-facing store type. `sf_results` and `sf_findNearestStoresResponse` stay the Find a Store state. The Test Rides dropdown spec stays "Test ride flag only", and the Book a Test Ride check is reused without an edit.

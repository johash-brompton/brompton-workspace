# BS-3799 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, and Red-Green steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Specification Basis**: Working Fallback pending Product striking scenario 4. Scenarios 1, 2, and 5 are agreed. Scenario 3 (blank email, exclude and log) is struck through. Scenario 4 still actively requires a whole-market hide, while scenario 5 and David Tidy's 21 Oct comment require a local 300-mile message. The Working Fallback keeps entry points visible and follows scenario 5. The 600-mile expanded-search note from the morning of 22 Oct is superseded.

Verified against `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 2026-10-14), re-checked 26 Oct 2026 from a feature branch at the same commit. The unrelated working-tree changes are for BS-1461 translations. Randem Retail and Salesforce were not called live. `getParticipatingTestRideStores` is not on this commit. The request page file is not on this commit either. BS-3801 owns that page. BS-3803 calls this helper and renders the scenario 5 message after the page exists.

---

## 1. Executive Summary

- **Ticket**: `BS-3799` — Test ride stores: consume participating stores from Salesforce
- **Target Repository**: `brompton-vsf` (Alokai / Vue Storefront 2 on Nuxt 2, the storefront that renders the first HTML on the server and then continues in the browser)
- **Verified Against**: branch `dev` @ `0a068e28`
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Working Fallback pending Product reply on the active whole-market scenario.
- **One-sentence outcome**: The test ride request form receives only shops whose Test ride flag is true, while Find a Store's list and its stricter Book a Test Ride button rule stay unchanged.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not send the request, email a dealer, hide the test ride bar, register `/find-a-store/test-ride`, or run a second wider search. Salesforce in this repository logs in and reads a knowledge article. The Test ride flag already arrives on the Randem shop.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Salesforce has no shop write**: `SalesforceAPI.login` and `SalesforceAPI.getArticle` are the only remote methods (`integrations/src/salesforce/salesforceService.ts:61-79` and `:81-128`). `integrations/src/salesforce/index.ts:5-9` exposes `getArticle` only. `useRandem.findNearestStores` calls `GET /distance/nearby` with `{ latitude, longitude, radius, measure }` (`composables/useRandem/index.ts:81-94`, `composables/useRandem/types/index.ts:70-75`). A failure logs `Logger.error` and returns `undefined` (`useRandem/index.ts:88-90`). The helper must accept `undefined` and return an empty array.
   - Evidence: `brompton-vsf` @ `0a068e28` — `integrations/src/salesforce/salesforceService.ts:61-128`, `composables/useRandem/index.ts:81-94`
2. **The circle is 300 miles, measured as `mi`**: `useStoreFinder` sends `radius: 300` and `measure: 'mi'` (`composables/useStoreFinder/index.ts:44-48`). The string `'miles'` is not in the params type. The call sends no country. An empty filtered array after a successful request is scenario 5's condition: no participating shop within 300 miles of the submitted point. On the United States shop the usual centre is New York (`composables/useStoreFinder/assets/index.ts:165-180`). On the United Kingdom shop and the Global shop the usual centre is London (`assets/index.ts:149-164` and `:53-68`). Do not add a 600-mile or any second radius.
3. **The request-form participation rule is narrower than existing finder rules**: `getFilteredStores` keeps Test Rides shops when `Test_Ride__c` lowercases to `'true'`, after applying accreditation and dealer-locator gates (`composables/useStoreFinder/helpers/index.ts:49-51,59-77`). `checkTestRidesAvailableAtStore` also requires `Show_Email_on_COM__c` (`helpers/index.ts:116-119`), and `StoreFinderDetails.vue:105,127` is its only caller. Scenario 1 names only the Test ride flag, and scenario 3 withdrew the missing-email exclusion. The new helper therefore reads `Test_Ride__c` directly and does not call either shared helper.
4. **Customer-facing store type stays `Level__c`**: `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) reads `StoreAttributeName.ACCREDITATION_LEVEL` (`Level__c`, `composables/useStoreFinder/types/index.ts:5-10`) and returns `null` when the label is missing or unknown. Numeric `storeType` is `RandemLocationInformation.storeType` (`composables/useRandem/types/index.ts:51`). The helper returns the original shop record, so both values stay available. It does not relabel the shop, and it does not drop a shop whose `Level__c` is unknown.
5. **Do not write the shared finder refs**: `ssrRef` key `sf_findNearestStoresResponse` holds the raw nearby array (`useStoreFinder/index.ts:24`). `ssrRef` key `sf_results`, returned as `results`, is written by `search` (`index.ts:25` and `:52`). `ssrRef` is the Nuxt 2 value carried from the server render into the browser. This helper must not assign either ref, must not call `useStoreFinder()`, and must not add a new `ssrRef` key. Asitha Navaratne, 13 Oct 2026 06:16, agreed to keep that page-session memory and to add no HTTP cache, local storage, or time-to-live. This helper is stateless.
6. **No exclusion log and no failed-request interpretation**: Scenario 3 is struck through, so the helper imports no logger and writes no log line. `useRandem.findNearestStores` logs a failed request and returns `undefined` (`composables/useRandem/index.ts:80-93`). The caller must inspect that error separately before showing a no-shop message; this pure helper cannot prove whether an empty input came from a successful empty response or a failed request.
7. **No new analytics payload**: This helper pushes no `dataLayer` event. Do not copy `book_a_test_ride_form`, which already sends `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:242-253`).

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy edited the AC at 16:22 BST on 22 Oct 2026: scenario 1 names the Randem Retail store API, scenario 3 is struck, scenario 5 adds the 300-mile message. Asitha Navaratne, 13 Oct 2026, named `Test_Ride__c` and `Show_Email_on_COM__c` as the frontend filter and ruled out a new cache. The 600-mile engineering note (saved 13:17 IST, 22 Oct) predates David's edit and is superseded. The email send is BS-3805. The page is BS-3801. The search, the cards, and the message render are BS-3803. The copy is BS-3812. |
| 2. Wiki → Graph → Code | `.wiki/invariants/cross-system-contracts.md` and `.wiki/domain/find-a-store.md` cite these lines on `0a068e28`. A re-read on 23 Oct confirmed `checkTestRidesAvailableAtStore` is exported with one caller, and `hasAttribute` is null-safe. `getParticipatingTestRideStores` has no definition and no caller. |
| 3. Existing Composable / Service | Reuse the Randem nearby-array type and the `StoreAttributeName.TEST_RIDES` constant. Neither existing filter matches the edited AC: one adds finder visibility gates, while the other adds the show-email flag. |
| 4. Platform Native | A pure function with `Array.prototype.filter`. No `useAsync`, no `ssrRef`, no logger. |
| 5. Installed Package | None. |
| 6. Minimal Extension | Add a direct-import helper beside the existing finder helpers. Do not edit a barrel export or any shared function. |
| 7. New Logic | `getParticipatingTestRideStores` (a null guard plus one filter) and its spec. |

**Chosen approach**: BS-3803 will pass a successful Randem nearby response into a pure helper that keeps records whose `Test_Ride__c` value is `'true'`, compared without letter-case sensitivity. BS-3803 owns the 300-mile request, checks request failure separately, and shows scenario 5's message only after a successful response contains no participating shop. Every Find a Store caller stays on today's filter.

---

## 4. Exact Files to Modify & Create

### Modify

This story creates the two files below and edits no existing file. The preserve list at the end of this section stays as it is on `dev`.

### Create

| File | Purpose |
| :--- | :--- |
| `composables/useStoreFinder/getParticipatingTestRideStores.ts` | Export `getParticipatingTestRideStores(stores: FindNearestStoresResponseItem[] \| null \| undefined): FindNearestStoresResponseItem[]`. Import `FindNearestStoresResponseItem` from `~/composables/useRandem/types` and `StoreAttributeName` from `~/composables/useStoreFinder/types`. |
| `tests/unit/composables/useStoreFinder/getParticipatingTestRideStores.spec.ts` | Red cases in §9. No logger mock is needed because the helper does not log. |

### Behaviour of the new function

```ts
export const getParticipatingTestRideStores = (
  stores: FindNearestStoresResponseItem[] | null | undefined
): FindNearestStoresResponseItem[] =>
  (stores ?? []).filter(item =>
    item?.locationInformation?.attributes?.some(
      attribute =>
        attribute.name === StoreAttributeName.TEST_RIDES &&
        attribute.value?.toLowerCase() === 'true'
    ) ?? false
  );
```

- `null`, `undefined`, and `[]` return `[]`.
- An item with no `locationInformation`, no `attributes`, or no true Test ride flag is omitted.
- Keep the same item object when `Test_Ride__c` is true. Keeping the item keeps `distance`, `distanceText`, `locationId`, `emailAddress`, `phone`, numeric `storeType`, and `attributes`.
- Do not check `Show_Email_on_COM__c` or `emailAddress`. Scenario 1 defines participation by the Test ride flag, and scenario 3 is struck.
- Do not read `Show_on_Dealer_Locater__c`. Do not call `getStoreAccreditationLevel` inside the filter. A caller that displays the store type calls it later and receives `null` when `Level__c` is unknown. The shop still stays on this list.
- Do not sort. BS-3803 sorts by distance and then by name.
- Do not mutate the input array or the shop objects.

### Contract for the scenario 5 message (consumed by BS-3803)

- The message shows when a location has been submitted (typed place or allowed location prompt), Randem returned successfully, and `getParticipatingTestRideStores(nearbyResponse)` returns `[]`. BS-3803 must inspect `useRandem.error.findNearestStores` and show a request-failure state when Randem did not answer.
- The copy comes from the BS-3812 VSF config line (currently `notAvailableMessage`). Its UK English default must change to: "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". The page supplies that UK English fallback and logs the missing key when a market has no value (`useBloomreachVsfConfig` does not fall back, per workspace invariant 6).
- No Find a Store link is required by scenario 5.

### Key contracts

- `checkTestRidesAvailableAtStore` — `composables/useStoreFinder/helpers/index.ts:116-119`; preserve this two-flag store-details rule unchanged.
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
| Whole-market hide (scenario 4, assumption A4) | `RED`: active conflict, Product strike-through requested | A 300-mile point search cannot prove that a whole market is empty. The Working Fallback keeps the test ride bar, article card, and bike-page links visible (BS-3808, BS-3810, BS-3811) and uses scenario 5 after a successful local search. Do not implement until Product accepts that fallback or strikes scenario 4. |
| 600-mile expanded search (22 Oct engineering note) | Superseded | Not built. BS-3803 and BS-3812 artifacts still cite the note and need their own `/sync-ticket`. |
| Scenario 5 copy default | Cross-story follow-up | BS-3812 defaults `notAvailableMessage` to "Test rides are not available in this market." That default must change to the scenario 5 sentence. BS-3803 owns the success-empty versus request-failure distinction. |
| Cache | Resolved | No new cache and no new `ssrRef`. Asitha agreed that on 13 Oct 2026 at 06:16. |
| Form must exist first | Sequencing, not a code blocker for this file | The helper and its spec can land before `pages/TestRide/TestRide.vue` exists. QA can test scenario 5 end to end once BS-3801 and BS-3803 are on the branch. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers today**: none for the new function. `checkTestRidesAvailableAtStore` keeps its one caller at `StoreFinderDetails.vue:105,127` and is not edited. After BS-3803, the only caller of the new function is the Closest store section on the request page, which must pass a successful nearby array in and must not pass the result to `useStoreFinder.search`.
- **What would break if `getFilteredStores` or `checkTestRidesAvailableAtStore` changed instead**: `/find-a-store` list and map, `/find-a-store/stores/:id` when the id is already in `sf_results`, the Test Rides dropdown, the Electric Bike Retailers dropdown, the bike-line filter, Junction sorting, the Book a Test Ride button, and `helpers.spec.ts`, `useStoreFinder.spec.ts`, and `StoreFinderDetails.spec.ts`.
- **Locking tests, do not edit**:
  - `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts:73-88`, `:106-122`, `:124-139`, `:141-156`, and `:158-173` lock `measure: 'mi'` and `radius: 300`.
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts:236-267` locks the Test Rides dropdown as `Test_Ride__c` only, after the accreditation and dealer-locator gates.
  - `StoreFinderDetails.spec.ts` locks the Book a Test Ride button for `'TRUE'` on both flags.
  - `StoreFinderBTRF.spec.ts` locks the overlay to an open form plus a non-empty email.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). Every shop uses the same Test ride flag rule and the same 300-mile circle. The centre of a default search is the city Find a Store already uses. The United States centre is New York, so a participating shop in California is absent from that first circle. The United Kingdom and Global centres are London. Japan starts at Tokyo (`assets/index.ts:85-100`). Singapore starts in Singapore (`assets/index.ts:117-132`). The helper does not read the storefront name. The scenario 5 sentence is per-market config with a UK English fallback.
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

- **PII touched?** The helper returns shop records unchanged and reads only the Test ride flag. It logs nothing.
- **Dealer email exposure**: The helper can return a shop whose `Show_Email_on_COM__c` is missing or false because that field no longer defines participation in this story. Callers must not render `emailAddress` from this list on the page. BS-3805 owns the send-time decision when the dealer email is unavailable.
- **GTM / analytics**: No new `dataLayer` event.
- **Cookies / consent**: None.
- **Secrets**: No credentials in this module.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `tests/unit/composables/useStoreFinder/helpers.spec.ts`, `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts`, and `StoreFinderDetails.spec.ts`. All must pass before the new file exists.
2. **Red**: Add `getParticipatingTestRideStores.spec.ts` with the cases below. Run the linter first, then confirm the import fails because the module is missing.
3. **Green**: Add the function until those cases and the linter pass.
4. **Regression**: Re-run the three specs in step 1. They must stay green with no edits.

### Unit test cases to add

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `tests/unit/composables/useStoreFinder/getParticipatingTestRideStores.spec.ts` | One item whose attributes contain `{ name: StoreAttributeName.TEST_RIDES, value: 'true' }` | AC1 keeps that same item. | Changing the attribute-name or `'true'` comparison makes the result empty. |
| same | One item whose Test ride value is `'TRUE'` | The existing Randem attribute contract is case-insensitive, so the item stays. | Removing `.toLowerCase()` makes the result empty. |
| same | Two items: one with Test ride `'false'` and one with no Test ride attribute | AC1 omits both because neither is flagged for test rides. | Flipping the value predicate or treating a missing attribute as true keeps an item. |
| same | One item with Test ride `'true'`, show-email `'false'`, and `emailAddress: ''` | AC1 and the withdrawn AC3 keep the item. | Adding the existing two-flag Book a Test Ride predicate or an email-value check removes the item. |
| same | One item with Test ride `'true'`, dealer-locator `'false'`, and no `Level__c` | AC1 keeps the item because finder visibility and accreditation do not define participation. | Calling `getFilteredStores` or adding either finder gate removes the item. |
| same | One malformed item without `locationInformation` and one item without `attributes` | The null-safe helper omits both without throwing. | Removing either optional guard throws. |
| same | Separate calls with `null`, `undefined`, and `[]` | Each call returns `[]`. | Removing the nullish input fallback throws for `null` or `undefined`. |
| same | `[eligibleA, ineligible, eligibleB]` | The result is `[eligibleA, eligibleB]` in input order, with the original input unchanged. | Sorting, mapping to new records, or mutating the input fails identity, order, or immutability assertions. |

Build each fixture as a `FindNearestStoresResponseItem` with `locationInformation.attributes` entries of `{ name, value }`. Use `StoreAttributeName` for the names.

### QA smoke (human)

- [ ] Happy path, once BS-3801 and BS-3803 are on the branch: search a place that has a shop flagged for test rides whose email may be shown. That shop appears in the Closest store section with its name and address.
- [ ] Edge: a shop flagged for test rides still appears when its show-email flag is false or its email field is blank. BS-3805 must then handle whether the request can be sent.
- [ ] Scenario 5, owned by BS-3803: submit a place more than 300 miles from every participating shop in the test data. After a successful Randem response, the section shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance" and no shop cards.
- [ ] Request failure, owned by BS-3803: make the Randem request fail and confirm the page shows its lookup error rather than claiming that no shops offer test rides.
- [ ] Untouched: open Find a Store, choose Test Rides, and confirm the list is still that page's own search. A shop hidden from Find a Store can still appear on the request form when its Test ride flag is true.
- [ ] United States shop, location declined or unavailable: the shops on the first list are around New York. A California shop appears after the tester types a California place when its Test ride flag is true.
- [ ] Entry points: on a market with few participating shops, the test ride bar, the article card, and the bike-page links stay visible.

### Postman

No request shape changes. Do not add a collection entry and do not call Randem or Salesforce from this story.

---

## How to Defend This in Refinement

- **Why this approach**: The edited acceptance criterion defines participation with the Test ride flag, while the existing Book a Test Ride button also checks whether the website may use the shop's email. A separate pure helper follows the narrower criterion and leaves both existing finder rules untouched.
- **Alternatives rejected**: The website has no Salesforce shop API or country-wide Randem query. Calling `useStoreFinder.search` from the request page would change Find a Store's shared state, and reusing either existing filter would add rules the edited criterion does not contain. David's 22 October edit asks for the 300-mile message, so the design also leaves out the earlier 600-mile proposal.
- **Invariants protected**: Randem remains the shop source, and Salesforce remains a knowledge-article client. `Level__c` remains the customer-facing store type. Find a Store keeps `sf_results` and `sf_findNearestStoresResponse`, and its Test Rides dropdown and Book a Test Ride button keep their current, separately tested rules.

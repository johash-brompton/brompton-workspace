# BS-3799 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code)`
> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, and Red-Green steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Specification Basis**: Working Fallback pending Product reply on Question 1 in `po-questions.md`. Acceptance criteria 1–3 are agreed. Acceptance criterion 4 stays on the fallback: entry points stay visible, and an empty circle means no participating shop near that place.

Verified against `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 2026-10-14). Randem Retail and Salesforce were not called live. `getParticipatingTestRideStores` is not on this commit. The request page file is not on this commit either. BS-3801 owns that page. BS-3803 calls this helper after the page exists.

---

## 1. Executive Summary

- **Ticket**: `BS-3799` — Test ride stores: consume participating stores from Salesforce
- **Target Repository**: `brompton-vsf` (Alokai / Vue Storefront 2 on Nuxt 2, the storefront that renders the first HTML on the server and then continues in the browser)
- **Verified Against**: branch `dev` @ `0a068e28`
- **Dev Total SPs**: `1.0` · **Complexity Tier**: `S`
- **Specification Basis**: Working Fallback pending PO reply on Question 1. The helper itself is not blocked.
- **One-sentence outcome**: The test ride request form receives only shops flagged for a test ride whose email the website may use and whose email is filled in, and Find a Store's list stays on its own search.

`brompton-cornerstone` and `brompton-integrations` stay untouched. This story does not send the request, email a dealer, hide the test ride bar, or register `/find-a-store/test-ride`. Salesforce in this repository logs in and reads a knowledge article. The Test ride flag already arrives on the Randem shop.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Salesforce has no shop write**: `SalesforceAPI.login` and `SalesforceAPI.getArticle` are the only remote methods (`integrations/src/salesforce/salesforceService.ts:61-79` and `:81-128`). `integrations/src/salesforce/index.ts:5-9` exposes `getArticle` only. `useRandem.findNearestStores` calls `GET /distance/nearby` with `{ latitude, longitude, radius, measure }` (`composables/useRandem/index.ts:81-94`, `composables/useRandem/types/index.ts:70-75`). A failure logs `Logger.error` and returns `undefined` (`useRandem/index.ts:88-90`). The helper must accept `undefined` and return an empty array.
   - Evidence: `brompton-vsf` @ `0a068e28` — `integrations/src/salesforce/salesforceService.ts:61-128`, `composables/useRandem/index.ts:81-94`
2. **The circle is 300 miles, measured as `mi`**: `useStoreFinder` sends `radius: 300` and `measure: 'mi'` (`composables/useStoreFinder/index.ts:44-48`). The string `'miles'` is not in the params type. The call sends no country. An empty array means no participating shop inside that circle. On the United States shop the usual centre is New York (`composables/useStoreFinder/assets/index.ts:165-180`). On the United Kingdom shop and the Global shop the usual centre is London (`assets/index.ts:149-164` and `:53-68`).
3. **Do not reuse the Find a Store filter**: `getFilteredStores` (`composables/useStoreFinder/helpers/index.ts:59-114`) drops an unknown accreditation and a shop whose `Show_on_Dealer_Locater__c` lowercases to `'false'` before it looks at `Test_Ride__c` (`helpers/index.ts:71-77`). `checkTestRidesAvailableAtStore` (`helpers/index.ts:116-119`) requires `Test_Ride__c` and `Show_Email_on_COM__c` and does not require a non-empty `emailAddress`. The Book a Test Ride overlay also requires `emailAddress` (`components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:157`). This helper applies the two flags and the non-empty email. It keeps a shop Find a Store would drop for accreditation or the dealer-locator flag.
4. **Customer-facing store type stays `Level__c`**: `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) reads `StoreAttributeName.ACCREDITATION_LEVEL` (`Level__c`, `composables/useStoreFinder/types/index.ts:5-10`) and returns `null` when the label is missing or unknown. Numeric `storeType` is `RandemLocationInformation.storeType` (`composables/useRandem/types/index.ts:51`). The helper returns the original shop record, so both values stay available. It does not relabel the shop, and it does not drop a shop whose `Level__c` is unknown.
5. **Do not write the shared finder refs**: `ssrRef` key `sf_findNearestStoresResponse` holds the raw nearby array (`useStoreFinder/index.ts:24`). `ssrRef` key `sf_results`, returned as `results`, is written by `search` (`index.ts:25` and `:52`). `ssrRef` is the Nuxt 2 value carried from the server render into the browser. The only production caller of `getFilteredStores` is that `search`. This helper must not assign either ref, must not call `useStoreFinder()`, and must not add a new `ssrRef` key. Asitha Navaratne, 13 Oct 2026 06:16, agreed to keep that page-session memory and to add no HTTP cache, local storage, or time-to-live. This helper is stateless.
6. **Production keeps `error` and drops `info` and `warn`**: `useLogger` maps `production` and `prod` to `'error'` (`composables/useLogger/index.ts:21-23`) and replaces `info`, `warn`, and `debug` with no-ops (`index.ts:56-63`). `NODE_ENV=test` maps to `'none'`, which also swallows `error` (`index.ts:16` and `:65-71`). The exclusion log is `Logger.error`. A client-side caller, which is what BS-3803 specifies for the Closest store section, writes that line to the visitor's browser console. A server-side caller would write it to Node stdout. This story does not add a staff dashboard or a Salesforce update.
7. **No new analytics payload**: This helper pushes no `dataLayer` event. Do not copy `book_a_test_ride_form`, which already sends `hashed_em`, `hashed_phone_no`, and `dealer_email` (`StoreFinderBTRF.vue:242-253`).

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy wrote the acceptance criteria at 11:52 on 9 Oct 2026 and has not edited them since. Assumption A4 is still in the epic Feature Descriptions at 16:34 that day. Asitha Navaratne, 13 Oct 2026 06:16, said the list comes from Randem, to keep filtering on the website, to keep `Test_Ride__c` and `Show_Email_on_COM__c`, and to add no new cache. He also said this ticket follows the form on the test ride page. The email send is BS-3805. The page is BS-3801. The search and the cards are BS-3803. |
| 2. Wiki → Graph → Code | `.wiki/invariants/cross-system-contracts.md` and `.wiki/domain/find-a-store.md` cite these lines on `0a068e28`. A re-read of those ranges matches. `getParticipatingTestRideStores` has no definition and no caller. |
| 3. Existing Composable / Service | Reuse the nearby array the caller already has. Reuse the attribute names in `StoreAttributeName`. Do not call `findNearestStores` inside this helper. Do not call `getFilteredStores` or `checkTestRidesAvailableAtStore`. |
| 4. Platform Native | A pure function. `useLogger()` does not need a component setup context (`composables/useLogger/index.ts:12-89`). No `useAsync` and no `ssrRef`. |
| 5. Installed Package | None. The attribute check is a few lines already present as the private `hasAttribute`. |
| 6. Minimal Extension | None on shared files. Exporting `hasAttribute` would edit `helpers/index.ts`. Copy the same `.some` comparison into the new file: `attr.name === name && attr.value.toLowerCase() === 'true'`. |
| 7. New Logic | `getParticipatingTestRideStores` and `getParticipatingTestRideStores.spec.ts`. |

**Chosen approach**: BS-3803 will hold the nearby response for the Closest store section and pass that array here. This function returns the shops the form may offer and leaves every Find a Store caller on today's filter. A shop flagged for a test ride that fails the email checks is omitted and logged. A shop that is not flagged is omitted with no log, because that is the ordinary filter, not a broken shop record.

---

## 4. Exact Files to Modify & Create

### Modify

This story creates the two files below and edits no existing file. The preserve list at the end of this section stays as it is on `dev`.

### Create

| File | Purpose |
| :--- | :--- |
| `composables/useStoreFinder/getParticipatingTestRideStores.ts` | Export `getParticipatingTestRideStores(stores: FindNearestStoresResponseItem[] \| null \| undefined): FindNearestStoresResponseItem[]`. Import the item type from `~/composables` and `useLogger` from `~/composables/useLogger`. Import `StoreAttributeName` from `~/composables/useStoreFinder/types`. |
| `tests/unit/composables/useStoreFinder/getParticipatingTestRideStores.spec.ts` | Red cases in §9. Mock `~/composables/useLogger` so `Logger.error` is a `jest.fn()`. The real composable swallows `error` when `NODE_ENV` is `test`. |

### Behaviour of the new function

- `null`, `undefined`, and `[]` return `[]` and do not log.
- Read flags from `item.locationInformation.attributes`. A missing `locationInformation` is omitted with no log.
- `Test_Ride__c` is true when any attribute has that name and `value.toLowerCase() === 'true'` (`'TRUE'` passes, matching `StoreFinderDetails.spec.ts`). Anything else, including a missing attribute, is omitted with no log.
- When `Test_Ride__c` is true, keep the same item object when `Show_Email_on_COM__c` is true and `emailAddress.trim()` is non-empty. Keeping the item keeps `distance`, `distanceText`, `locationId`, `phone`, numeric `storeType`, and `attributes`.
- When `Test_Ride__c` is true and the show-email flag is not true, or the email is blank or whitespace, omit the item and call `Logger.error` once. The payload is the string `'getParticipatingTestRideStores'` plus `{ locationId, storeName, reasons }`. `locationId` is `locationInformation.locationId`, then the wrapper `locationId` when the inner id is missing. `reasons` contains `'show-email-flag'`, `'blank-email'`, or both, in that order. The payload has no `emailAddress`, no phone, and no customer fields.
- Do not read `Show_on_Dealer_Locater__c`. Do not call `getStoreAccreditationLevel` inside the filter. A caller that displays the store type calls `getStoreAccreditationLevel` later and receives `null` when `Level__c` is unknown. The shop still stays on this list.
- Do not sort. BS-3803 sorts by distance and then by name.
- Do not mutate the input array or the shop objects. `Array.filter` is enough.

### Key contracts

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
| Salesforce shop-list API named in the story title | Resolved | There is no shop read or shop write. Filter the Randem array. The exclusion log is the handoff a person uses to fix the shop in Salesforce. |
| Blank email versus the show-email flag | Resolved in refinement | The acceptance criterion excludes a blank email and asks for a log. Asitha Navaratne, 13 Oct 2026 06:16, said to keep both flags rather than checking a populated email. The overlay also refuses a blank email (`StoreFinderBTRF.vue:157`). The helper requires all three. This is not re-opened for Product. |
| Whole-market empty check (acceptance criterion 4, assumption A4) | Open. Working Fallback is Option A in `po-questions.md` | Do not hide the test ride bar, the article card, or the bike-page links. Those components are BS-3808, BS-3810, and BS-3811. An empty return from this helper means the circle around the searched point had no participating shop. The not-available sentence is BS-3812, shown by the page when this helper returns `[]`. |
| Cache | Resolved | No new cache and no new `ssrRef`. Asitha agreed that on 13 Oct 2026 at 06:16. |
| Form must exist first | Sequencing, not a code blocker for this file | Asitha said this ticket follows the form. The helper and its spec can land before `pages/TestRide/TestRide.vue` exists. The customer sees the list when BS-3803 calls this function. BS-3803's spec already names `getParticipatingTestRideStores` and says not to copy the flag rules into `useTestRideLocation`. |
| Where the log is visible | Fail loud, not a blocker | BS-3803 runs the search in the browser after the location prompt. `Logger.error` then appears in the visitor's console. Staff do not get a Salesforce case from this story. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers today**: none. The function does not exist. After BS-3803, the only caller is the Closest store section on the request page. That caller must pass the nearby array in and must not pass the result to `useStoreFinder.search`.
- **What would break if `getFilteredStores` changed instead**: `/find-a-store` list and map, `/find-a-store/stores/:id` when the id is already in `sf_results`, the Test Rides dropdown, the Electric Bike Retailers dropdown, the bike-line filter, Junction sorting, and `helpers.spec.ts` plus `useStoreFinder.spec.ts`.
- **Locking tests, do not edit**:
  - `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts:73-88`, `:106-122`, `:124-139`, `:141-156`, and `:158-173` lock `measure: 'mi'` and `radius: 300`.
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts:236-267` locks the Test Rides dropdown as `Test_Ride__c` only, after the accreditation and dealer-locator gates.
  - `StoreFinderDetails.spec.ts` locks the Book a Test Ride button for `'TRUE'` on both flags.
  - `StoreFinderBTRF.spec.ts` locks the overlay to an open form plus a non-empty email.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). Every shop uses the same three checks. The centre of a default search is the city Find a Store already uses. The United States centre is New York, so a participating shop in California is absent from that first circle. The United Kingdom and Global centres are London. Japan starts at Tokyo (`assets/index.ts:85-100`). Singapore starts in Singapore (`assets/index.ts:117-132`). The helper does not read the storefront name.
- **Env mapping trap**: This file reads no `process.env`. `DEFAULT_JUNCTION_PRIORITY_RADIUS` stays inside `getFilteredStores` and stays out of scope.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Bloomreach `vue-storefront/config` not-available sentence | BS-3812. This story adds no field. | The page story shows its own UK English wording when a market has not filled the sentence. This helper returns `[]` either way. |
| Randem `GET /distance/nearby` | Already configured. No new token. | A failed call returns `undefined` from `findNearestStores`. This helper turns that into `[]` and does not log a shop exclusion. The caller already logs the Randem error. |
| `NUXT_ENV_*` | No new variable and no `nuxt.config.js` `env` entry. | This file reads no environment variable, so a missing variable does not change the list. |

---

## 8. Security / PII / GDPR

- **PII touched?** The helper reads the shop `emailAddress` to decide blank versus filled. It does not return a copy that strips other fields, and it does not log the email, the phone, or any customer name.
- **Dealer email exposure**: A shop with `Show_Email_on_COM__c` missing or not `'true'` stays out of the returned array even when `emailAddress` is filled. Callers must not render `emailAddress` from this list on the page. The send path is BS-3805.
- **GTM / analytics**: No new `dataLayer` event.
- **Cookies / consent**: None.
- **Secrets**: No credentials in this module.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `tests/unit/composables/useStoreFinder/helpers.spec.ts` and `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts`. Both must pass before the new file exists.
2. **Red**: Add `getParticipatingTestRideStores.spec.ts` with the cases below. Confirm the import fails because the module is missing.
3. **Green**: Add the function until those cases and the linter pass.
4. **Regression**: Re-run the two specs in step 1. They must stay green with no edits.

### Unit test cases to add

| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `tests/unit/composables/useStoreFinder/getParticipatingTestRideStores.spec.ts` | Both flags `'true'` and a non-empty email | That same item is returned. `Logger.error` is not called. |
| same | Both flags `'TRUE'` | The shop is kept. |
| same | `Test_Ride__c` missing or `'false'` | The shop is omitted. `Logger.error` is not called. |
| same | Test ride true, `Show_Email_on_COM__c` `'false'` or missing, email filled | Omitted. One error log with `locationId`, `storeName`, and `reasons` containing `'show-email-flag'`. The log arguments do not contain the email string. |
| same | Test ride true, show-email true, email `''` or `'   '` | Omitted. `reasons` contains `'blank-email'`. |
| same | Test ride true, show-email false, email blank | One log whose `reasons` are `['show-email-flag', 'blank-email']`. |
| same | Test ride true, show-email true, email filled, `Show_on_Dealer_Locater__c` `'false'`, `Level__c` missing | The shop is kept. Numeric `storeType` is unchanged. |
| same | `null`, `undefined`, and `[]` | `[]`, and `Logger.error` is not called. |
| same | `Logger.info` and `Logger.warn` | Not called on any case. |

Build each fixture as a `FindNearestStoresResponseItem` with `locationInformation.attributes` entries of `{ name, value }`. Use `StoreAttributeName` for the names.

### QA smoke (human)

- [ ] Happy path, once BS-3801 and BS-3803 are on the branch: search a place that has a shop flagged for test rides with a usable email. That shop appears on the request form with its name and address.
- [ ] Edge: a shop flagged for test rides with a blank email does not appear. The browser console error names the shop id and the reason, and the email address is absent from that line.
- [ ] Edge: a shop flagged for test rides whose email must not be shown on the website does not appear, even when the email field is filled.
- [ ] Untouched: open Find a Store, choose Test Rides, and confirm the list is still that page's own search. A shop hidden from Find a Store can still appear on the request form when the three checks pass.
- [ ] United States shop, location declined or unavailable: the shops on the first list are around New York. A California shop appears after the tester types a California place, when that shop passes the three checks.

### Postman

No request shape changes. Do not add a collection entry and do not call Randem or Salesforce from this story.

---

## How to Defend This in Refinement

- **Why this approach**: The flags the story is asking Salesforce for already sit on the Randem shop, and Find a Store already searches a 300-mile circle. A separate function applies the form's three checks without writing the list Find a Store stores for the rest of the visit.
- **Alternatives rejected**: A new Salesforce shop API, a country-wide query, calling `useStoreFinder.search` from the request page, and editing `getFilteredStores`. The first two do not exist on this website. The last two would change Find a Store and its locking tests. Hiding every test ride entry point from an empty New York search would hide the journey from a customer whose shop sits outside that circle, so that hide waits on Product.
- **Invariants protected**: Randem remains the shop list. Salesforce remains a knowledge-article client. The log names the shop and the reason. `Level__c` remains the customer-facing store type. `sf_results` and `sf_findNearestStoresResponse` stay the Find a Store state. The Test Rides dropdown spec stays "Test ride flag only".

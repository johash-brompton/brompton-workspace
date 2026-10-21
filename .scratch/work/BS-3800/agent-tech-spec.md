# `BS-3800` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier S).
> **Model Fit**: Tier Standard. Single repository. No checkout or payment change.

---

## 1. Executive Summary
- **Ticket**: `BS-3800` — Store sorting: nearest first, remove Junction pinning (form and store finder)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28` (full `0a068e281f008dd6860dc5165d2b8417fcaded02`)
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `S`
- **Specification Basis**: Working Fallback pending PO reply on Question 1 (Option B). Option A is specified below and must not be coded until Product confirms it.
- **One-sentence outcome**: Find a Store cards gain the existing words "Brompton Junction Store" on a Junction shop, the Closest store section orders participating shops by distance and then by name and selects the first, and Find a Store's All Stores order stays Junction-first until Product says otherwise.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Junction identity comes from `Level__c`**: The website does not ask Salesforce for shops. Customer-facing type is `getStoreAccreditationLevel` reading `Level__c`, never numeric `storeType`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/helpers/index.ts:20-27`, `composables/useRandem/types/index.ts:46-51`
2. **The nearby search is a 300-mile circle**: This story sorts a list it is given. It does not widen the search or send a country to Randem.
   - Evidence: `composables/useStoreFinder/index.ts:44-48` (`radius: 300`, `measure: 'mi'`)
3. **`sf_results` is the shared Find a Store list**: `useStoreFinder` writes the filtered array to `ssrRef` key `sf_results`. The list, the grid, and the map read that array. Option B must not change its order. `ssrRef` is the Nuxt 2 value copied from the server render into the browser.
   - Evidence: `composables/useStoreFinder/index.ts:24-25` and `:52`; `pages/StoreFinder/StoreFinder.vue:33`, `:59`, `:66-77`
4. **The All Stores pin is the live order**: When `filter.types === '*'`, a Junction shop with `distance <= junctionPriorityRadius` sorts ahead of a closer shop. A missing or non-positive channel metafield uses `40233`, which is larger than the 300-mile circle, so every Junction shop in the response leads. The helper reads `process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS`. Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`, and `nuxt.config.js` has no `env` block, so the code uses `40233`.
   - Evidence: `helpers/index.ts:57` and `:90-107`; `composables/useStoreFinder/index.ts:15-18`
5. **No new analytics payload**: The result-card click already pushes `cta_click` with the shop name and the view name. This story must not add email, phone, or a customer name.
   - Evidence: `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue:48-50`; `composables/useGTM/events/index.ts:304-309`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | AC2 and the story note, both saved on 9 Oct 2026, disagree about Find a Store. Question 1 in `po-questions.md` is still open. The silent default is Option B: the Closest store section is nearest-first, Find a Store keeps the pin. BS-3803 builds that section and currently inlines the same sort. This story owns the single compare so the two do not drift. The form card label stays on this story. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` and `.wiki/invariants/cross-system-contracts.md` already cite the pin. Graphify (`.scratch/graphify/vsf`) shows one production call: `useStoreFinder()` → `getFilteredStores()` at `index.ts:52`, and `StoreFinder.vue` setup → `useStoreFinder()` at `StoreFinder.vue:134`. |
| 3. Existing Composable / Service | Reuse `getStoreAccreditationLevel` and `storeAccreditations[JUNCTION].marker_image_alt` (`assets/index.ts:184-187`), which is already `"Brompton Junction Store"`. There is no shorter product string. The filter name at `assets/index.ts:231-234` is the same phrase. |
| 4. Platform Native | `String.prototype.localeCompare` with the storefront locale. `localeCompare` is unused in this repo today. `StoreFinder.vue:124` already reads `useContext().i18n.locale` for the map script. `i18n.config.ts` defaults to `en-GB`. |
| 5. Installed Package | None. No new dependency. |
| 6. Minimal Extension | A new pure module. One re-export from the helpers barrel. The Find a Store card renders the label. `getFilteredStores` is not called from the request page and is not edited under Option B. |
| 7. New Logic | `compareStoresByDistanceThenName` and `getJunctionStoreLabel`. Option A, if confirmed, is the only edit to the body of `getFilteredStores`. |

**Chosen approach**: Randem already returns numeric `distance` and `locationInformation.storeName`. The request page sorts a copy of the participating list with the new compare and selects index 0. The Find a Store card reads `Level__c` through the existing accreditation helper and prints the existing Junction phrase. The All Stores pin in `getFilteredStores` stays, so the list customers already see on Find a Store does not move.

```mermaid
flowchart TD
  Nearby["Randem nearby list"] --> Participating["BS-3799 participating shops"]
  Participating --> Compare["compareStoresByDistanceThenName"]
  Compare --> Selected["Closest store section selects index 0"]
  Nearby --> Filtered["getFilteredStores unchanged under Option B"]
  Filtered --> Results["ssrRef sf_results"]
  Results --> Cards["Find a Store list and grid cards"]
  Cards --> Label["getJunctionStoreLabel on a Junction shop"]
```

---

## 4. Exact Files to Modify & Create

### Modify (Option B — code this)

| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useStoreFinder/helpers/index.ts` | Add a re-export of `compareStoresByDistanceThenName` and `getJunctionStoreLabel` only. Do not edit `getFilteredStores` (`59-114`), `createStoreMarkerElement` (`34-47`), or `DEFAULT_JUNCTION_PRIORITY_RADIUS` (`57`). | The only production caller is `useStoreFinder/index.ts:52`. `helpers.spec.ts` and `useStoreFinder.spec.ts` must stay green without edits. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue` | Under the header at `11-16`, when `getJunctionStoreLabel(store.locationInformation)` returns a string, render it. Append that string to the `BrLink` `aria-label` (`8`), which today is the shop name alone and would otherwise hide the new line from the accessible name. Do not render `emailAddress`. The click handler at `48-50` still sends the shop name only. | List (`StoreFinder.vue:33`) and grid (`StoreFinder.vue:59`) both use this component, so both gain the line. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.scss` | Add one small line style beside `&-address` (`31-34`), same size step as the address. | Do not restyle the header, the distance, or the card border. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.spec.ts` | Add cases beside the existing ones at `43-64`. | Existing cases: empty results, one row per result, drop a row with no `locationInformation`. |

### Create

| File | Purpose |
| :--- | :--- |
| `composables/useStoreFinder/helpers/nearestStoreOrder.ts` | `getJunctionStoreLabel(location)` returns `storeAccreditations[JUNCTION].marker_image_alt` when `getStoreAccreditationLevel(location) === StoreAccreditationLevel.JUNCTION` (`'Junction'`, `types/index.ts:27`), otherwise `null`. `compareStoresByDistanceThenName(a, b, locale = 'en-GB')` sorts a copy's comparator: both distances finite and unequal → `a.distance - b.distance`; both finite and equal → `storeName.localeCompare(other, locale, { sensitivity: 'base' })`; either distance not finite → `0` so a later Option A wiring does not reshuffle rows that have no distance. Shop name is `locationInformation.storeName` (`useRandem/types/index.ts:49`). |
| `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts` | The cases in §9. |

### Form card and form sort (still Option B, only when those files exist)

`TestRideStoreList.vue` and `useTestRideLocation` are not on `dev` @ `0a068e28`. Do not create the request page, the route, or those files.

When `composables/useTestRideLocation/index.ts` is on the branch, replace its inline distance-then-name sort with `compareStoresByDistanceThenName`, passing `useContext().i18n.locale`. Sort a shallow copy. Select index 0 of that copy. An empty participating list selects nothing. Do not call `getFilteredStores` or `useStoreFinder()`.

When `components/brompton/molecules/TestRideStoreList/TestRideStoreList.vue` is on the branch, render `getJunctionStoreLabel` the same way as the Find a Store card. Do not show the label for any other accreditation.

If those files are absent, ship the helper, the Find a Store card, and the unit tests. The form card edit stays in this story and lands in a follow-up commit on the same branch once BS-3803 has added the component.

### Option A — do not code unless Question 1 is confirmed

In `getFilteredStores`, replace both sort branches (`helpers/index.ts:90-107`) with one sort of every remaining filter, including All Stores and the Junction filter, through `compareStoresByDistanceThenName`. Leave the `junctionPriorityRadius` argument on the signature so existing calls still compile, and do not read it. Do not delete `DEFAULT_JUNCTION_PRIORITY_RADIUS`, the channel metafield read, the Docker arg, or the workflow variable.

Pass the storefront locale in from `useStoreFinder`. `getFilteredStores` has no locale today.

Update only these locks, and only under Option A:

- `tests/unit/composables/useStoreFinder/helpers.spec.ts:216-227`. Input order is retailer 5, Junction 30, retailer 8, Junction 35, retailer 12. Expected order becomes retailer 5, retailer 8, retailer 12, Junction 30, Junction 35.
- `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts:257-289`. Invalid metafield must no longer put Junction distance 300 ahead of retailer distance 5.
- `useStoreFinder.spec.ts:222-255` currently passes with radius `'10'` because that radius already yields nearest-first. Rewrite it so it no longer claims the metafield changed the order.

Run the rest of `helpers.spec.ts` (`132-383`) before changing expected order. The comparator returns `0` when a distance is not finite, so these membership cases should keep input order: accreditation exclusion `161-177`, dealer-locator `'FALSE'` `179-214`, multi-value filter `302-331`. If a fixture has two finite equal distances, update that expected order and record it. Do not "fix" them by dropping the name tie-break.

### Key contracts

- `sf_results` — `composables/useStoreFinder/index.ts:25`. Option B does not write it.
- `sf_findNearestStoresResponse` — `index.ts:24`. Never sort this array in place.
- `storeJunctionPriorityRadius` — `index.ts:15-18`. Still decides All Stores order under Option B.
- `marker_image_alt` — `composables/useStoreFinder/assets/index.ts:186`. Read it. Do not change it. Changing it would change the map pin alt and fail `helpers.spec.ts` around `101-114`.

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Question 1, Find a Store order | Open. Fallback is Option B | Blocks Option A only. The card label and the request-list compare can be implemented now. |
| BS-3799 participating shops | Not on this branch | The compare sorts the array that helper returns. It does not re-implement the Test ride flag, the show-email flag, or the non-empty email check. |
| BS-3801 request page and BS-3803 Closest store section | Not on this branch. BS-3803's manifest depends on this story | Do not create the page. Export the compare so BS-3803 calls it instead of an inline sort. Add the Junction line to `TestRideStoreList` when that file exists. |
| `DEFAULT_JUNCTION_PRIORITY_RADIUS` name mismatch | Live on `dev` | Leave it. Option B still depends on it for All Stores. Mapping `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS` into `nuxt.config.js` is out of scope. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: `getFilteredStores` is called in production only from `useStoreFinder/index.ts:52`. `useStoreFinder()` is called only from `pages/StoreFinder/StoreFinder.vue:134`. `<StoreFinderResults>` appears only in that page. The map popup (`StoreFinderMap.vue:102-114`) and the shop page (`StoreFinderDetails.vue:5-11`) do not use the result card. Option B does not change `sf_results` order, pin coordinates, or pin alt text.
- **Locking tests that must stay green under Option B**:
  - `tests/unit/composables/useStoreFinder/helpers.spec.ts:216-227` — Junction at 30 and 35 before retailers at 5, 8, and 12.
  - `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts:257-289` — invalid metafield puts Junction at 300 before retailer at 5.
  - `useStoreFinder.spec.ts:222-255` — metafield `'10'` puts retailer at 5 before Junction at 30.
  - `e2e/spec/storeFinder/storeFinder.spec.ts:11-56` — UK scenario checks that named London shops are visible. It does not assert order. The words "Brompton Junction" at line 43 are the CMS hero, not the card.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - The card phrase is the English string already used for the Junction filter, on every regional shop, including Japan (`ja-JP`). Find a Store does not translate that filter name.
  - The request-list tie-break uses that shop's `i18n` locale. On the Japan shop that locale is `ja-JP`. On the United Kingdom shop it is the default `en-GB`.
  - Under Option B, All Stores on every regional shop still pins Junction shops inside that channel's `storeJunctionPriorityRadius`, or inside `40233` when the metafield is missing. The usual search city is unchanged (London for the United Kingdom and Global, New York for the United States).
- **Env mapping trap**: Do not add an `env` block and do not rename `DEFAULT_JUNCTION_PRIORITY_RADIUS` in this story.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Phrase "Brompton Junction Store" | None. Read `storeAccreditations[JUNCTION].marker_image_alt` | The string is in source. There is no Bloomreach key to fill. |
| `storeJunctionPriorityRadius` | None under Option B. Channel metafield still drives All Stores order | Non-positive or non-numeric values use `40233`, so every Junction shop in the 300-mile response leads on All Stores |
| Storefront locale | None. The request page passes `i18n.locale` into the compare | The compare defaults to `en-GB`, matching `i18n.config.ts` |

---

## 8. Security / PII / GDPR

- **PII touched?** No. The new line is an accreditation phrase. The card must not render `emailAddress`, phone, or a customer name.
- **GTM / analytics**: Do not add a `dataLayer` field. The existing `cta_click` keeps the shop name as `click_name`.
- **Cookies / consent**: N/A. No new cookie and no location prompt. The location prompt belongs to BS-3803.
- **Secrets**: No credentials in the client bundle. Do not log shop email when a label is missing.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `tests/unit/composables/useStoreFinder/helpers.spec.ts` and `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts`. The Junction-first cases must pass before any edit.
2. **Red**: Add `nearestStoreOrder.spec.ts` and the new `StoreFinderResults.spec.ts` cases. Confirm they fail.
3. **Green**: Add the module, the re-export, and the card line until those tests and the linter pass.
4. **Regression**: Re-run the two locking specs in step 1. They must still show Junction-first order. Do not update them on this path.
5. **Form follow-up**: When `useTestRideLocation` and `TestRideStoreList` exist, switch the inline sort to the helper and add the label, then re-run the new specs. Still do not edit `getFilteredStores`.
6. **Option A, only after Product confirms Question 1**: Write the failing order assertions in §4 first, then change `getFilteredStores`, then re-run the whole helper spec.

### Unit test cases to add or update

| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts` | Junction distance 30 and retailer distance 5 | Retailer first. The compare does not read `Level__c`. |
| `nearestStoreOrder.spec.ts` | Equal finite distances, names `amsterdam` and `Brompton`, locale `en-GB` | `amsterdam` then `Brompton` (`sensitivity: 'base'`). |
| `nearestStoreOrder.spec.ts` | Equal distances, locale argument changes order for a pair that differs by locale (Swedish `å` after `z`, `en-GB` the other way) | The `locale` argument is what `localeCompare` receives. |
| `nearestStoreOrder.spec.ts` | One distance missing | Comparator returns `0`. |
| `nearestStoreOrder.spec.ts` | `Level__c` `Junction` | Label is `Brompton Junction Store`. A Gold shop and a missing attribute return `null`. |
| `StoreFinderResults.spec.ts` | One Junction result and one retailer | The Junction row text contains `Brompton Junction Store`. The retailer row does not. The rendered HTML does not contain the fixture email. The Junction link accessible name includes the phrase and the shop name. |

### QA smoke (human)

- [ ] UK Find a Store, All Stores: a farther Junction shop still appears above a closer independent shop. The Junction card shows Brompton Junction Store in the list and in the grid. The independent card shows name, distance, and address.
- [ ] UK Find a Store: open the map pin and the shop page for that Junction shop. The pin description can already say Brompton Junction Store. The popup and the shop page show the shop name and the address, and they do not gain a second Junction line from this story.
- [ ] Closest store section, once BS-3803 has landed: a closer participating independent shop appears above a farther Junction shop, the closest shop is already selected, and two shops at the same distance follow name order. The Junction card shows Brompton Junction Store.
- [ ] Japan shop, Closest store section: two shops at the same distance follow Japanese name order.
- [ ] Find a Store after using the Closest store section: the Find a Store list is still its own search, with today's All Stores order.

### Postman

No request or payload change. Do not add a collection entry.

---

## How to Defend This in Refinement

- **Why this approach**: The pin lives in the website, in the All Stores branch of `getFilteredStores`, after Randem has already sent the distance and the shop name. The request page can sort its own participating list without touching that branch, and the card can reuse the phrase the Junction filter already shows.
- **Alternatives rejected**: Sorting inside Randem, Salesforce, or Bloomreach. Those systems are not where the pin happens. Rewriting `getFilteredStores` before Product answers Question 1 would change the list, the grid, and the map on all 11 regional shops while the story note that protects Find a Store is still active.
- **Invariants protected**: Shop lists stay on Randem inside the 300-mile circle. Junction identity stays on `Level__c`. `sf_results` stays the Find a Store list and keeps today's order under Option B. The card click does not grow a new analytics payload. The shop-details booking overlay stays as it is.

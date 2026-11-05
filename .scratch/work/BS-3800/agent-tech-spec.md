# `BS-3800` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Model Fit**: Tier Standard. Single repository. No checkout or payment change.
> **Synced**: 4 Nov 2026. Kamil Stepien assigned the start to Asitha Navaratne, and David Tidy confirmed on BS-3798 that Junction pinning is removed. The requirements and implementation contract did not change. The dependency wording did: BS-3799 is not a prerequisite for the Find a Store half (§5). Code evidence was re-checked against `origin/dev` @ `724f0182`; none of the cited files differ from `0a068e28`.
> **Earlier sync**: 27 Oct 2026. The Epic named prototype v1.8 as the visual reference, and BS-3800 moved to "Ready for Sprint Planning!".

---

## 1. Executive Summary
- **Ticket**: `BS-3800` — Store sorting: nearest first, remove Junction pinning (form and store finder)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ commit `724f0182` (full `724f01820f0c21bedb9158ce753da36927e2abad`). Line numbers first read at `0a068e28` and unchanged.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Product confirmed (Dave, 22 Oct 2026). Nearest shops come first on Find a Store and on the form, and equal distances sort alphabetically by `storeName`.
- **One-sentence outcome**: Find a Store sorts every filter by distance and then shop name with no Junction pin, its result cards show "Brompton Junction Store" on Junction shops, and the "Closest store" section of the request page uses the same compare and pre-selects the nearest participating shop.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Junction identity comes from `Level__c`**: The website does not ask Salesforce for shops. The customer-facing type is `getStoreAccreditationLevel` reading `Level__c`, never the numeric `storeType` or the unused Randem `priority` number.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/helpers/index.ts:20-27`, `composables/useRandem/types/index.ts:46-51`
2. **The nearby search is a 300-mile circle**: This story sorts the list it is given. It does not widen the search or send a country to Randem.
   - Evidence: `composables/useStoreFinder/index.ts:44-49` (`measure: 'mi'`, `radius: 300`)
3. **`sf_results` is the shared Find a Store list**: `useStoreFinder` writes the filtered array to the `ssrRef` key `sf_results`, which is the Nuxt 2 value copied from the server render into the browser. The list, the grid, and the map read that array, so an order change reaches all three views.
   - Evidence: `composables/useStoreFinder/index.ts:24-25` and `:52`; `pages/StoreFinder/StoreFinder.vue:33`, `:59`, `:66-77`
4. **`sf_findNearestStoresResponse` is never sorted in place**: `getFilteredStores` filters into a new array (`helpers/index.ts:67`) before sorting, so the raw Randem response stays in Randem order for later filter changes. Keep the sort on the filtered copy.
5. **Junction priority radius no longer affects order**: `storeJunctionPriorityRadius` and `DEFAULT_JUNCTION_PRIORITY_RADIUS` stay in code for compatibility, and nothing may reorder results by them after this story.
   - Evidence: `helpers/index.ts:57` and `:90-107` (to be replaced); `composables/useStoreFinder/index.ts:15-18`
6. **No new analytics payload**: The result-card click already pushes `cta_click` with the shop name and the view name. This story must not add email, phone, or a customer name.
   - Evidence: `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue:48-52`; `composables/useGTM/events/index.ts:304-309`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Dave confirmed nearest-first on Find a Store (22 Oct 2026), which settles AC2 against the old story note. BS-3803 builds the "Closest store" section, and this story owns the single compare so the form and the finder cannot drift. |
| 2. Wiki → Graph → Code | `.wiki/domain/find-a-store.md` cites the pin. There is one production call: `useStoreFinder()` → `getFilteredStores()` at `index.ts:52`. |
| 3. Existing Composable / Service | Reuse `getStoreAccreditationLevel` and `storeAccreditations[JUNCTION].marker_image_alt` (`assets/index.ts:184-187`). |
| 4. Platform Native | `String.prototype.localeCompare` with the storefront locale. `StoreFinder.vue:124` already reads `useContext().i18n.locale`; `useStoreFinder` does not read `i18n` today. |
| 5. Installed Package | None needed. |
| 6. Minimal Extension | Add `compareStoresByDistanceThenName` and `getJunctionStoreLabel` in `nearestStoreOrder.ts`, and sort inside `getFilteredStores` for every filter. |
| 7. New Logic | Only the pure compare module and the card label. The sort is one shared function, not a set of inline sorts. |

**Chosen approach**: Replace the All Stores Junction-first sort and the separate Junction-filter sort with one `compareStoresByDistanceThenName` sort after filtering. Add an optional `locale` argument to `getFilteredStores` and pass the storefront locale from `useStoreFinder`. The request page sorts participating shops with the same helper.

```mermaid
flowchart TD
  Nearby["Randem nearby list"] --> Filtered["getFilteredStores: filter then compareStoresByDistanceThenName"]
  Filtered --> Results["ssrRef sf_results"]
  Results --> Cards["Find a Store list, grid, map order"]
  Nearby --> Participating["BS-3799 participating shops"]
  Participating --> Compare["compareStoresByDistanceThenName"]
  Compare --> Selected["Closest store section selects index 0"]
  Cards --> Label["getJunctionStoreLabel on Junction row"]
```

### Target signatures

```ts
// composables/useStoreFinder/helpers/nearestStoreOrder.ts
export const compareStoresByDistanceThenName = (
  storeA: FindNearestStoresResponseItem,
  storeB: FindNearestStoresResponseItem,
  locale = 'en-GB'
): number; // distance ascending; equal distance -> storeName.localeCompare(other, locale); missing name sorts last

export const getJunctionStoreLabel = (location: RandemLocationInformation): string | null;
// returns storeAccreditations[JUNCTION].marker_image_alt when getStoreAccreditationLevel(location) === JUNCTION, else null

// composables/useStoreFinder/helpers/index.ts
export const getFilteredStores = (
  findNearestStoresResponse: FindNearestStoresResponseItem[],
  filter: StoreTypeFilter,
  bikeType: StoreAttributeName | '*',
  junctionPriorityRadius: number = DEFAULT_JUNCTION_PRIORITY_RADIUS, // kept, unused for order
  locale = 'en-GB'
) => FindNearestStoresResponseItem[] | null;
```

---

## 4. Exact Files to Modify & Create

### Modify

| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useStoreFinder/helpers/index.ts` | Re-export `compareStoresByDistanceThenName` and `getJunctionStoreLabel`. Replace the sort branches at `90-107` with `stores.sort((a, b) => compareStoresByDistanceThenName(a, b, locale))`. Add the trailing optional `locale` parameter (default `en-GB`). Keep `junctionPriorityRadius` on the signature without reading it for order. | Filter logic at `67-88`, the bike-type filter at `109-111`, `DEFAULT_JUNCTION_PRIORITY_RADIUS`, `createStoreMarkerElement`, `checkTestRidesAvailableAtStore`. |
| `composables/useStoreFinder/index.ts` | Destructure `i18n` from `useContext()` at line 10 and pass `i18n?.locale` as the fifth argument at line 52. Read it with optional chaining because the unit test mock has no `i18n`. | Randem call, all `ssrRef` keys, the metafield computed at `15-18`. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue` | Render `getJunctionStoreLabel(store.locationInformation)` under the header at `11-14` when it is not null, and append it to the link `aria-label` at line 8. | Click handler and `cta_click` payload at `48-52`. No email on the card. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.scss` | One rule for the label line. | Existing header and address styles. |
| `components/brompton/molecules/StoreFinderResults/StoreFinderResults.spec.ts` | Add a Junction case (label shown) and a Retailer case (no label). | Existing empty and missing-location cases. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | Rewrite the case at `216-227` to expect distance order with Junction shops at their real position, and add an equal-distance name case. | All filter-membership cases from `229` onward. |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | Add `i18n: { locale: 'en-GB' }` to the `useContext` mock at `52-60`. Rewrite `222-255` so it no longer asserts metafield-driven Junction-first order. Rewrite `257-289` so an invalid metafield leaves a Junction at 300 after a retailer at 5. | Every other scenario. |

### Create

| File | Purpose |
| :--- | :--- |
| `composables/useStoreFinder/helpers/nearestStoreOrder.ts` | `compareStoresByDistanceThenName` and `getJunctionStoreLabel` with the signatures in §3. |
| `tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts` | The compare and label cases listed in §9. |

### Form card and form sort (when BS-3803 files exist)

When `composables/useTestRideLocation/index.ts` and `TestRideStoreList.vue` exist, sort with `compareStoresByDistanceThenName` and render `getJunctionStoreLabel`. Do not call `getFilteredStores` for the form list. Neither file exists on `dev` @ `0a068e28`.

### Key contracts

- `sf_results`: distance then name for every filter after this story.
- `sf_findNearestStoresResponse`: never sorted in place.
- `marker_image_alt`: read only; the phrase is `Brompton Junction Store` (`assets/index.ts:186`).

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `compareStoresByDistanceThenName(storeA, storeB, locale = 'en-GB')` in `composables/useStoreFinder/helpers/nearestStoreOrder.ts`, re-exported from `helpers/index.ts` | BS-3803 | A pure compare for `Array.prototype.sort` on `FindNearestStoresResponseItem`. Numeric `distance` ascending. Equal distance orders `locationInformation.storeName` with `localeCompare` in `locale`. A missing name sorts last. It reads no Junction priority radius and mutates nothing. |
| C2 | `getJunctionStoreLabel(location)` in the same file, re-exported from `helpers/index.ts` | BS-3803 | Returns `storeAccreditations[JUNCTION].marker_image_alt` ("Brompton Junction Store") when `getStoreAccreditationLevel(location)` is the Junction level from `Level__c`, otherwise `null`. Pure, no logging. |

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Find a Store order | **Resolved** (Dave, 22 Oct 2026) | Implement nearest-first in `getFilteredStores` for every filter. |
| BS-3799 participating shops | **Not a prerequisite for the finder half.** Only the form wiring uses it. `getParticipatingTestRideStores` is on local branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`, not on `origin/dev` @ `724f0182`, and it only filters. | Build and ship the finder sort, the label, and the three locking tests from `origin/dev` now. The form sorts the BS-3799 result with `compareStoresByDistanceThenName` later. Both stories edit `helpers/index.ts` in different hunks (BS-3799 adds an export after `checkTestRidesAvailableAtStore`; this story changes the sort and signature), so expect a trivial merge. Do not branch from or copy the BS-3799 helper. |
| BS-3803 "Closest store" section | Depends on this story | Export the compare and label for BS-3803; the form wiring lands when that section exists. |
| `DEFAULT_JUNCTION_PRIORITY_RADIUS` | Live on `dev` | Leave the constant and the metafield read in place; both stop affecting order. |
| Jira story text still contradicts | Open in Jira, settled here | The Jira story note still says "This should not change current store finder behaviour", and the Technical Analysis field says TBD. Dave (22 Oct), Asitha (21 Oct comment) and David Tidy (4 Nov, BS-3798) all say Junction pinning goes. Follow AC2 and this spec, not the note. |
| Jira delta sync (4 Nov) | **Resolved** | Epic Feature Descriptions edited 3 Nov: scope bullet and [A5] still say distance-only on both lists with the Junction label. The edit diff was not read, so no other change is ruled out. Kamil's comment only assigns the start. |
| Jira delta sync (27 Oct) | **Resolved on 27 Oct** | A direct read-only Jira check confirmed that the Epic only replaced the prototype reference and BS-3800 only changed Sprint. The acceptance criteria, comments, Product decision, and implementation contract remain unchanged. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: `getFilteredStores` ← `useStoreFinder/index.ts:52` ← `StoreFinder.vue`. The list, the grid, and the map share `sf_results`.
- **Locking tests to update**:
  - `helpers.spec.ts:216-227`: nearest-first order.
  - `useStoreFinder.spec.ts:222-255`: metafield no longer drives order.
  - `useStoreFinder.spec.ts:257-289`: no Junction pin when the metafield is invalid.
- **Order change on non-Junction filters**: Test Rides, Electric Bike Retailers, Gold, Retailer, Service Only, and Bike Hire Dock currently keep Randem's order. After this story they are explicitly sorted. If Randem already returns distance order the customer sees no change except name tie-breaks.
- **11 storefronts**: Every market gets nearest-first on every filter. The name tie-break uses each shop's `i18n.locale` (for example `ja-JP` on Japan, `types/storefront/index.ts:22`).
- **E2E**: `e2e/spec/storeFinder/storeFinder.spec.ts` checks visibility, not order, so manual QA covers the sort.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Phrase "Brompton Junction Store" | None | Read from `assets/index.ts:186`. |
| `storeJunctionPriorityRadius` | None | Ignored for ordering after this story. |
| Storefront locale | Passed from `useStoreFinder` | The compare defaults to `en-GB` when `i18n` is absent. |

---

## 8. Security / PII / GDPR

- No new PII in the UI or in GTM. Do not render `emailAddress` on cards.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: Run `helpers.spec.ts`, `useStoreFinder.spec.ts`, and `StoreFinderResults.spec.ts` on `dev` before edits. The Junction-first tests must pass.
2. **Red**: Rewrite the three locking tests to expect nearest-first and run them. They must fail against the current `getFilteredStores`.
3. **Red**: Add `nearestStoreOrder.spec.ts` with these cases and confirm they fail until the module exists:
   - Retailer at 5 sorts before Junction at 30.
   - Two shops at equal distance sort `Alpha` before `Beta` in `en-GB`.
   - Equal-distance Japanese names follow `ja-JP` collation.
   - A shop with no `storeName` sorts after a named shop at the same distance.
   - `getJunctionStoreLabel` returns `Brompton Junction Store` for `Level__c` Junction and `null` for Retailer and for a missing `Level__c`.
4. **Red**: Add the Junction and Retailer card cases to `StoreFinderResults.spec.ts`.
5. **Green**: Implement `nearestStoreOrder.ts`, wire `getFilteredStores`, pass the locale, render the card label, and add the mock `i18n`.
6. **Regression**: Run the full `tests/unit/composables/useStoreFinder` folder and the `StoreFinderResults` spec, then lint.

### QA smoke (human)

- [ ] UK Find a Store, All Stores: a closer independent shop appears above a farther Junction shop, and the Junction card shows Brompton Junction Store.
- [ ] UK Find a Store, grid view: the order matches the list view.
- [ ] UK Find a Store, Test Rides or Gold filter: results run closest to farthest.
- [ ] UK Find a Store: two shops at the same distance follow A to Z name order.
- [ ] Japan shop: equal-distance names follow Japanese order.
- [ ] "Closest store" section (when BS-3803 lands): the nearest participating shop is pre-selected with the same order.

### Postman

No API change, so no collection update is needed.

---

## How to Defend This in Refinement

- **Why this approach**: Product chose the closest shop over Junction pinning because a Junction shop can be far from the customer. The website already holds a numeric distance and a name for every shop Randem returns, so one compare in the website delivers the rule without touching the feed or the content system.
- **Alternatives rejected**: Keeping Junction-first on Find a Store was dropped once Dave answered on 22 Oct. Sorting inside Randem or Salesforce was never on the table, because the pin has always been applied in the website after Randem responds.
- **Invariants protected**: The search still covers the same 300-mile circle, Junction identity still comes from `Level__c`, and map pins stay on each shop's coordinates. The card click sends the same analytics event as today, so no new customer data reaches GTM.

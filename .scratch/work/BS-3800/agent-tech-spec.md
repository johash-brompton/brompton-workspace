# `BS-3800` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Model Fit**: Tier Standard. Single repository. No checkout or payment change.
> **Synced**: 3 Dec 2026. The Jira change was a Rank move only (Udana Rathnayaka, 2 Dec), and the Story Notes text is unchanged since 9 Oct. The code changed: PR 1821 (`5c262cf7`, Asitha Navaratne, merged 11 Nov) removed the Junction pin, the radius constant and the metafield read, and sorts every filter by `distance` alone (`helpers/index.ts:87` @ `d685695f`). It built no label and no name tie-break. A live read of Randem's London response on 3 Dec found six equal-distance pairs, four of them out of A to Z order, so AC4 is not met on Find a Store. The developer decided on 3 Dec that BS-3803 builds `compareStoresByDistanceThenName` (now `BS-3803#C4`, so C1 here is moved) and that this story's remaining work is a follow-up that wires it into `getFilteredStores`. Dev Total SPs set to 1.5 by the developer.
> **Synced**: 4 Nov 2026. Kamil Stepien assigned the start to Asitha Navaratne, and David Tidy confirmed on BS-3798 that Junction pinning is removed. The requirements and implementation contract did not change. The dependency wording did: BS-3799 is not a prerequisite for the Find a Store half (§5). Code evidence was re-checked against `origin/dev` @ `724f0182`; none of the cited files differ from `0a068e28`.
> **Synced**: 22 Nov 2026. David Tidy crossed out the Junction label scenario (19 Nov), so the label, `getJunctionStoreLabel`, the card edits and contract C2 are withdrawn. He also confirmed the nearest store is pre-selected on the form (AC1 unchanged). Code not re-read in this sync; Verified Against stays `724f0182`. Dev Total SPs left at 2.0 pending the developer (the 0.5 UI line is now unused, see `grill-log.md`).
> **Earlier sync**: 27 Oct 2026. The Epic named prototype v1.8 as the visual reference, and BS-3800 moved to "Ready for Sprint Planning!".

---

## 1. Executive Summary
- **Ticket**: `BS-3800` — Store sorting: nearest first, remove Junction pinning (form and store finder)
- **Target Repository**: `brompton-vsf`
- **Verified Against**: `origin/dev` @ commit `d685695f` (3 Dec 2026), which contains PR 1821 (`5c262cf7`). Pre-PR line numbers kept in the sync history were read at `724f0182`.
- **Dev Total SPs**: `1.5` · **Complexity Tier**: `M`
- **Specification Basis**: Product confirmed (Dave, 22 Oct 2026). Nearest shops come first on Find a Store and on the form, and equal distances sort alphabetically by `storeName`.
- **One-sentence outcome**: Find a Store already sorts every filter by distance with no Junction pin (PR 1821), the follow-up makes equal distances sort A to Z by shop name with BS-3803's shared compare, and the "Closest store" section that BS-3803 builds uses the same compare and pre-selects the nearest participating shop.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop lists come from Randem, and Junction identity comes from `Level__c`**: The website does not ask Salesforce for shops. The customer-facing type is `getStoreAccreditationLevel` reading `Level__c`, never the numeric `storeType` or the unused Randem `priority` number.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useStoreFinder/helpers/index.ts:20-27`, `composables/useRandem/types/index.ts:46-51`
2. **The nearby search is a 300-mile circle**: This story sorts the list it is given. It does not widen the search or send a country to Randem.
   - Evidence: `composables/useStoreFinder/index.ts:44-49` (`measure: 'mi'`, `radius: 300`)
3. **`sf_results` is the shared Find a Store list**: `useStoreFinder` writes the filtered array to the `ssrRef` key `sf_results`, which is the Nuxt 2 value copied from the server render into the browser. The list, the grid, and the map read that array, so an order change reaches all three views.
   - Evidence: `composables/useStoreFinder/index.ts:24-25` and `:52`; `pages/StoreFinder/StoreFinder.vue:33`, `:59`, `:66-77`
4. **`sf_findNearestStoresResponse` is never sorted in place**: `getFilteredStores` filters into a new array (`helpers/index.ts:67`) before sorting, so the raw Randem response stays in Randem order for later filter changes. Keep the sort on the filtered copy.
5. **Junction priority radius is gone**: PR 1821 deleted `DEFAULT_JUNCTION_PRIORITY_RADIUS`, the `storeJunctionPriorityRadius` read and the radius parameter, and nothing may reintroduce a Junction reorder.
   - Evidence: `brompton-vsf` @ `d685695f` — `composables/useStoreFinder/helpers/index.ts:57-61` (signature), `:87` (distance sort); `5c262cf7` diff
6. **No new analytics payload**: The result-card click already pushes `cta_click` with the shop name and the view name. This story must not add email, phone, or a customer name.
   - Evidence: `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue:48-52`; `composables/useGTM/events/index.ts:304-309`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Dave confirmed nearest-first on Find a Store (22 Oct 2026), which settles AC2 against the old story note. PR 1821 shipped the pin removal. BS-3803 builds the "Closest store" section and, since 3 Dec 2026, the single compare (`BS-3803#C4`), so the form and the finder cannot drift. |
| 2. Wiki → Graph → Code | There is one production call: `useStoreFinder()` → `getFilteredStores()` at `index.ts:45` @ `d685695f`. |
| 3. Existing Composable / Service | None needed for the label, which Product withdrew on 19 Nov 2026. |
| 4. Platform Native | `String.prototype.localeCompare` with the storefront locale. `StoreFinder.vue:124` already reads `useContext().i18n.locale`; `useStoreFinder` does not read `i18n` today. |
| 5. Installed Package | None needed. |
| 6. Minimal Extension | Import `BS-3803#C4` into `getFilteredStores` and add an optional `locale` parameter. |
| 7. New Logic | None here. BS-3803 writes the compare. |

**Chosen approach**: PR 1821 already replaced both Junction sorts with one `stores.sort((storeA, storeB) => storeA.distance - storeB.distance)` at `helpers/index.ts:87`. The follow-up swaps that compare for `compareStoresByDistanceThenName` from `BS-3803#C4`, adds an optional `locale` argument to `getFilteredStores`, and passes the storefront locale from `useStoreFinder`. The request page sorts participating shops with the same helper inside BS-3803.

```mermaid
flowchart TD
  Nearby["Randem nearby list"] --> Filtered["getFilteredStores: filter then compareStoresByDistanceThenName"]
  Filtered --> Results["ssrRef sf_results"]
  Results --> Cards["Find a Store list, grid, map order"]
  Nearby --> Participating["BS-3799 participating shops"]
  Participating --> Compare["compareStoresByDistanceThenName"]
  Compare --> Selected["Closest store section selects index 0"]
```

### Target signatures

```ts
// composables/useStoreFinder/helpers/nearestStoreOrder.ts (BS-3803#C4, built by BS-3803)
export const compareStoresByDistanceThenName = (
  storeA: FindNearestStoresResponseItem,
  storeB: FindNearestStoresResponseItem,
  locale = 'en-GB'
): number; // distance ascending; equal distance -> storeName.localeCompare(other, locale); missing name sorts last

// composables/useStoreFinder/helpers/index.ts
export const getFilteredStores = (
  findNearestStoresResponse: FindNearestStoresResponseItem[],
  filter: StoreTypeFilter,
  bikeType: StoreAttributeName | '*',
  locale = 'en-GB' // new, trailing and optional
) => FindNearestStoresResponseItem[] | null;
```

---

## 4. Exact Files to Modify & Create

### Modify (follow-up, after BS-3803 merges)

| File | Change | Preserve |
| :--- | :--- | :--- |
| `composables/useStoreFinder/helpers/index.ts` | Import `compareStoresByDistanceThenName` from `./nearestStoreOrder` (`BS-3803#C4`). Replace line 87 with `stores.sort((storeA, storeB) => compareStoresByDistanceThenName(storeA, storeB, locale))`. Add the trailing optional `locale` parameter (default `en-GB`) after `bikeType` at line 60. | Filter logic at `64-85`, the bike-type filter at `89-91`, `createStoreMarkerElement`, `checkTestRidesAvailableAtStore`, `getParticipatingTestRideStores`. |
| `composables/useStoreFinder/index.ts` | Destructure `i18n` from `useContext()` at line 9 and pass `i18n?.locale` as the fourth argument at line 45. Read it with optional chaining because the unit test mock has no `i18n`. | Randem call and all `ssrRef` keys. |
| `tests/unit/composables/useStoreFinder/helpers.spec.ts` | Add an equal-distance case to the `getFilteredStores` block (`132` onward): two shops at the same distance passed as "Beta", "Alpha" come back "Alpha" first. | The distance case at `216` and every filter-membership case. |
| `tests/unit/composables/useStoreFinder/useStoreFinder.spec.ts` | Add `i18n: { locale: 'en-GB' }` to the `useContext` mock at line 51. | Every existing scenario. |

PR 1821 already rewrote the Junction-first locking tests, deleted the radius scenarios, and removed the lines that set `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS` in `.vuestorefrontcloud/docker/Dockerfile` and `.github/workflows/deploy-vue-storefront-cloud.yml`. `scripts/devops-ownership.json` lists both as DevOps-owned. That change is merged, and the follow-up touches neither file.

### Create

None. `nearestStoreOrder.ts` and its spec belong to BS-3803 (`BS-3803#C4`).

### Form sort

BS-3803 sorts the participating list with the compare in `useTestRideLocation` and pre-selects the first shop. This story touches none of the form files.

### Key contracts

- `sf_results`: distance order for every filter on `dev` today, and distance then name after the follow-up.
- `sf_findNearestStoresResponse`: never sorted in place.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C2 | Withdrawn 19 Nov 2026 (synced 22 Nov): `getJunctionStoreLabel` is not built | BS-3803 | David Tidy crossed out the Junction label scenario on BS-3800. Nothing is provided. BS-3803 must not render a Junction label from this story and must stop citing `BS-3800#C2`. |

C1 (`compareStoresByDistanceThenName`) moved to BS-3803 on 3 Dec 2026 by the developer and is now `BS-3803#C4`.

- Consumed: `BS-3803#C4`.

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| Find a Store order | **Shipped** in PR 1821 (`5c262cf7`, 11 Nov 2026) | Distance order for every filter is on `dev`. The equal-distance name order (AC4) is not. |
| Equal-distance name order (AC4) | **Open, follow-up**. Randem's London response on 3 Dec 2026 had six equal-distance pairs, four out of A to Z order | Wire `BS-3803#C4` into `getFilteredStores` after BS-3803 merges (§4). QA can test AC1 to AC3 now; AC4 waits for the follow-up. |
| BS-3799 participating shops | On `origin/dev` @ `d685695f` (`helpers/index.ts:101-104`) | Not used by the finder follow-up. BS-3803 sorts the BS-3799 result on the form. |
| BS-3803 compare (`BS-3803#C4`) | **Prerequisite for the follow-up** (developer, 3 Dec 2026) | Branch the follow-up from a `dev` that contains BS-3803's `nearestStoreOrder.ts`. Do not write a second compare here. |
| `DEFAULT_JUNCTION_PRIORITY_RADIUS` | Deleted by PR 1821 | Nothing to keep. PR 1821 also edited two DevOps-owned deploy files; that is merged and outside the follow-up. |
| Jira story text still contradicts | Open in Jira, settled here | The Jira story note still says "This should not change current store finder behaviour", and the Technical Analysis field says TBD. Dave (22 Oct), Asitha (21 Oct comment) and David Tidy (4 Nov, BS-3798) all say Junction pinning goes. Follow AC2 and this spec, not the note. |
| Jira delta sync (4 Nov) | **Resolved** | Epic Feature Descriptions edited 3 Nov: scope bullet and [A5] still say distance-only on both lists with the Junction label. The edit diff was not read, so no other change is ruled out. Kamil's comment only assigns the start. |
| Jira delta sync (27 Oct) | **Resolved on 27 Oct** | A direct read-only Jira check confirmed that the Epic only replaced the prototype reference and BS-3800 only changed Sprint. The acceptance criteria, comments, Product decision, and implementation contract remain unchanged. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: `getFilteredStores` ← `useStoreFinder/index.ts:52` ← `StoreFinder.vue`. The list, the grid, and the map share `sf_results`.
- **Locking tests**: PR 1821 rewrote the Junction-first cases. The follow-up keeps `helpers.spec.ts:216` (distance order) green and adds one equal-distance case.
- **Order change**: PR 1821 already sorts every filter by distance. The follow-up changes only the order of shops at exactly the same distance, which in Randem's response means listings at the same address (for example a shop and its bike-hire dock).
- **11 storefronts**: Every market gets nearest-first on every filter. The name tie-break uses each shop's `i18n.locale` (for example `ja-JP` on Japan, `types/storefront/index.ts:22`).
- **E2E**: `e2e/spec/storeFinder/storeFinder.spec.ts` checks visibility, not order, so manual QA covers the sort.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `storeJunctionPriorityRadius` | None | No longer read since PR 1821, so its value has no effect. |
| Storefront locale | Passed from `useStoreFinder` | The compare defaults to `en-GB` when `i18n` is absent. |

---

## 8. Security / PII / GDPR

- No new PII in the UI or in GTM. Do not render `emailAddress` on cards.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`, follow-up)

1. **Baseline Green**: On a branch from a `dev` that contains BS-3803's `nearestStoreOrder.ts`, run `helpers.spec.ts`, `useStoreFinder.spec.ts`, and `nearestStoreOrder.spec.ts`. All pass.
2. **Red**: Add the equal-distance case to `helpers.spec.ts` ("Beta" and "Alpha" at the same distance come back "Alpha" first). It fails against line 87.
3. **Green**: Import the compare, replace line 87, add the `locale` parameter, pass `i18n?.locale` from `useStoreFinder`, and add the mock `i18n`.
4. **Mutation check**: Revert line 87 to the distance-only compare and confirm the new case fails, then restore.
5. **Regression**: Run the full `tests/unit/composables/useStoreFinder` folder, then lint.

### QA smoke (human)

- [x] UK Find a Store, All Stores: a closer independent shop appears above a farther Junction shop (shipped in PR 1821).
- [ ] UK Find a Store, grid view: the order matches the list view.
- [ ] UK Find a Store, Test Rides or Gold filter: results run closest to farthest.
- [ ] UK Find a Store: two shops at the same distance follow A to Z name order. Search the London default: "J E James Cycles Barnsley" must come before "JE James Barnsley" (they were reversed on 3 Dec 2026).
- [ ] Japan shop: equal-distance names follow Japanese order.
- [ ] "Closest store" section (when BS-3803 lands): the nearest participating shop is pre-selected with the same order.

### Postman

No API change, so no collection update is needed.

---

## How to Defend This in Refinement

- **Why this approach**: Product chose the closest shop over Junction pinning because a Junction shop can be far from the customer. The website already holds a numeric distance and a name for every shop Randem returns, so one compare in the website delivers the rule without touching the feed or the content system.
- **Alternatives rejected**: Keeping Junction-first on Find a Store was dropped once Dave answered on 22 Oct. Sorting inside Randem or Salesforce was never on the table, because the pin has always been applied in the website after Randem responds.
- **Invariants protected**: The search still covers the same 300-mile circle, Junction identity still comes from `Level__c`, and map pins stay on each shop's coordinates. The card click sends the same analytics event as today, so no new customer data reaches GTM.

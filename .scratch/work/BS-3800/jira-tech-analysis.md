# `BS-3800` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `1.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: nearest-first order (**compareStoresByDistanceThenName**), Junction shop, retailer, Find a Store list (`sf_results`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### composables\useStoreFinder\helpers\index.ts
- Currently line 87 sorts every filter by distance alone, after PR 1821 removed the Junction pin and its radius, so two shops at the same distance can come back in any name order
  - A London search on 3 Dec 2026 returned six pairs of shops at the same distance, and four of them were not in name order
  - "JE James Barnsley" shows before "J E James Cycles Barnsley" on the page today
- Line 87 should sort with **compareStoresByDistanceThenName**, imported from `nearestStoreOrder.ts`, which BS-3803 creates for the request form
- A trailing optional `locale` parameter with default `en-GB` should be added after `bikeType` in line 60
- The membership filter, the bike-type filter, **createStoreMarkerElement**, **checkTestRidesAvailableAtStore**, and **getParticipatingTestRideStores** will have to be maintained as-is

### composables\useStoreFinder\index.ts
- Currently line 9 reads the storefront config from **useContext()** without `i18n`, so `i18n` should be destructured there
- `i18n?.locale` should be passed as the fourth argument of **getFilteredStores** in line 45, with optional chaining because the unit-test mock has no `i18n`
- The Randem call and the `ssrRef` keys will have to be maintained as-is

### tests\unit\composables\useStoreFinder\helpers.spec.ts
- A test can be added that checks two shops at the same distance, passed as "Beta" then "Alpha", come back with "Alpha" first
- The distance-order case in line 216 and the filter-membership cases will have to be maintained as-is

### tests\unit\composables\useStoreFinder\useStoreFinder.spec.ts
- `i18n: { locale: 'en-GB' }` should be added to the **useContext** mock in line 51
- Every other scenario will have to be maintained as-is
- A manual check is needed on UK Find a Store that "J E James Cycles Barnsley" now comes before "JE James Barnsley" in the list and the grid
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | PR 1821 (`5c262cf7`): the Junction pin, the radius constant and the metafield read removed from `getFilteredStores` and `useStoreFinder`. The follow-up wires BS-3803's compare into line 87 and passes the locale. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | Product withdrew the Junction label on 19 Nov 2026, and PR 1821 built none. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach field, metafield edit, or new Randem call. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | `sf_results` order changed on all 11 storefronts, and PR 1821 rewrote the Junction-first locking tests in `helpers.spec.ts` and `useStoreFinder.spec.ts`. |
| **Total → Tier** | **`1.5` → `M`** | Set by the developer on 3 Dec 2026. The compare itself moved to BS-3803. |

- **Why this size**: The sort change is small, but it reorders the shared Find a Store list that the list, the grid and the map read on every market, which is why the locking tests changed with it. The compare and its four unit tests moved to BS-3803 on 3 Dec 2026, so this story keeps only the wiring.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)` is a contained list-page change of the same shape. `BS-3431 (2.0 SP — logic for list page component display)` is the larger anchor this story was first sized against, before the label and the compare left its scope.
- **Product decision**: Dave, 22 Oct 2026. Nearest first on Find a Store (not Junction priority), then alphabetical on ties.
- **AI Agent Spec**: `.scratch/work/BS-3800/agent-tech-spec.md`

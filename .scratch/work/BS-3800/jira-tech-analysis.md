# `BS-3800` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: nearest-first order (**compareStoresByDistanceThenName**), Junction label (**getJunctionStoreLabel**, `Brompton Junction Store`), Junction shop, retailer, Find a Store list (`sf_results`), store card (**StoreFinderResults**).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### composables\useStoreFinder\helpers\nearestStoreOrder.ts
- These changes land once BS-3799 is merged.
- A new file should export **compareStoresByDistanceThenName**, which orders by distance and uses `localeCompare` on the shop name for an equal distance
  - The locale is `en-GB` when the caller passes none, and a missing name sorts last
- **getJunctionStoreLabel** should return `marker_image_alt`, which is `Brompton Junction Store`, for a Junction shop and `null` for every other accreditation
- Both functions should be exported for BS-3803, which uses them on the request form
- `marker_image_alt` in `composables/useStoreFinder/assets/index.ts` will have to be maintained as-is

### composables\useStoreFinder\helpers\index.ts
- The sort branches between lines 90 and 107 should be replaced with `stores.sort((a, b) => compareStoresByDistanceThenName(a, b, locale))`
- A trailing optional `locale` parameter with default `en-GB` should be added, and **junctionPriorityRadius** should stay on the signature without being read for order
- **compareStoresByDistanceThenName** and **getJunctionStoreLabel** should be re-exported
- The membership filter, the bike-type filter, `DEFAULT_JUNCTION_PRIORITY_RADIUS`, **createStoreMarkerElement**, and **checkTestRidesAvailableAtStore** will have to be maintained as-is

### composables\useStoreFinder\index.ts
- Currently line 10 reads the storefront config from **useContext()** without `i18n`, so `i18n` should be destructured there
- `i18n?.locale` should be passed as the fifth argument of **getFilteredStores** in line 52, with optional chaining because the unit-test mock has no `i18n`
- The Randem call, the `ssrRef` keys, and the metafield computed will have to be maintained as-is

### components\brompton\molecules\StoreFinderResults\StoreFinderResults.vue
- **getJunctionStoreLabel** should be rendered under the header between lines 11 and 14 when it is not `null`
- The same words should be appended to the link `aria-label` in line 8
- The click handler, the `cta_click` payload, and the card without an email address will have to be maintained as-is

### components\brompton\molecules\StoreFinderResults\StoreFinderResults.scss
- One rule should be added for the Junction label line
- The header and address rules will have to be maintained as-is

### tests\unit\composables\useStoreFinder\nearestStoreOrder.spec.ts
- A test can be added to this new spec that checks a retailer at 5 sorts before a Junction at 30
- A test can be added that checks `Alpha` sorts before `Beta` at an equal distance in `en-GB`
- A test can be added that checks equal-distance Japanese names follow `ja-JP` collation
- A test can be added that checks a shop with no `storeName` sorts after a named shop at the same distance
- A test can be added that checks **getJunctionStoreLabel** returns `Brompton Junction Store` for a Junction `Level__c` and `null` for Retailer or a missing `Level__c`

### tests\unit\composables\useStoreFinder\helpers.spec.ts
- The case between lines 216 and 227 should be rewritten to expect distance order, with Junction shops at their real position
- A test can be added that checks equal-distance shops follow name order
- The filter-membership cases will have to be maintained as-is

### tests\unit\composables\useStoreFinder\useStoreFinder.spec.ts
- `i18n: { locale: 'en-GB' }` should be added to the **useContext** mock between lines 52 and 60
- The case between lines 222 and 255 should be rewritten so it no longer asserts Junction-first order from the metafield
- The case between lines 257 and 289 should be rewritten so an invalid metafield leaves a Junction at 300 after a retailer at 5
- Every other scenario will have to be maintained as-is

### components\brompton\molecules\StoreFinderResults\StoreFinderResults.spec.ts
- A test can be added that checks a Junction card shows Brompton Junction Store
- A test can be added that checks a Retailer card shows no label
- The empty and missing-location cases will have to be maintained as-is
- A manual check is needed in a browser that the UK Find a Store list and grid views share the closest-first order
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | New pure module `nearestStoreOrder.ts` (distance-then-name compare plus Junction label helper) wired into `getFilteredStores`, locale pass-through from `useStoreFinder`, and unit tests. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | Junction label line and `aria-label` on `StoreFinderResults.vue`, one SCSS rule, card spec cases. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | Phrase already at `composables/useStoreFinder/assets/index.ts:186`. No Bloomreach field, metafield edit, or new Randem call. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | `sf_results` order changes on all 11 storefronts. Rewrite `helpers.spec.ts:216-227`, `useStoreFinder.spec.ts:222-255`, and `useStoreFinder.spec.ts:257-289`. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The sorting logic is small, but it replaces the ordering that the shared Find a Store list hands to the list, the grid, and the map on every market, so three locking tests change alongside the new rule. The card label adds a little UI work. Nothing outside `brompton-vsf` changes, which keeps this below the 2.5-class page stories.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` is the finished story of the same shape, a contained logic change on a list page. `BS-3430 (1.0 SP — grid position for a list-page component)` is the smaller anchor this story outgrows because of the shared-list blast radius. `BS-3803` is the unshipped "Closest store" section that calls this rule, named only to show where the form half lands.
- **Product decision**: Dave, 22 Oct 2026. Nearest first on Find a Store (not Junction priority), then alphabetical on ties.
- **AI Agent Spec**: `.scratch/work/BS-3800/agent-tech-spec.md`

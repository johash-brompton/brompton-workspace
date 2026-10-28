# `BS-3800` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.0` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
Find a Store should list shops nearest first on every filter, and use the shop name when two distances match. A Junction shop keeps the words Brompton Junction Store and takes its place by distance.

---

### `composables/useStoreFinder/helpers/nearestStoreOrder.ts`
- Add `compareStoresByDistanceThenName`. Distance sets the order. An equal distance uses `localeCompare` on the shop name, with locale `en-GB` when the caller passes none. A missing name sorts last.
- Add `getJunctionStoreLabel`. A Junction shop gets `marker_image_alt` from `composables/useStoreFinder/assets/index.ts` line 186, which is `Brompton Junction Store`. Every other accreditation gets null.
- When `composables/useTestRideLocation/index.ts` and `TestRideStoreList.vue` exist, the request form uses this compare and this label. Neither file is on `dev` at `0a068e28`, so this story does not create them.

### `composables/useStoreFinder/helpers/index.ts`
- `getFilteredStores` keeps the membership filter at lines 67-88 and the bike-type filter at lines 109-111.
- Replace the sort branches at lines 90-107 with one call to `compareStoresByDistanceThenName`.
- Keep `junctionPriorityRadius` on the signature. The replacement sort does not read that argument.
- Re-export `compareStoresByDistanceThenName` and `getJunctionStoreLabel`.

### `composables/useStoreFinder/index.ts`
- Line 10 reads the storefront config from `useContext()` and does not read `i18n`.
- Pass `i18n?.locale` as the fifth argument of `getFilteredStores` at line 52. Optional chaining is required because the unit-test mock has no `i18n`.

### `components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue`
- The link `aria-label` on line 8 is the shop name, and the header is lines 11-14.
- Render `getJunctionStoreLabel` under that header when the result is not null, and append the same words to the `aria-label`.
- The click handler at lines 48-52 stays, and the card still omits the email address.

### `components/brompton/molecules/StoreFinderResults/StoreFinderResults.scss`
- Add one rule for the Junction label line. The header rule and the address rule stay as they are.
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

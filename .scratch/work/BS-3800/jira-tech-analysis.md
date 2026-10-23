# `BS-3800` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **M** — `2.0` Dev Total SPs (single repository, shared Find a Store list order plus a card label).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).
> **Regenerated**: 23 Oct 2026. Jira was last edited 21 Oct 2026, and `brompton-vsf` `dev` is still at `0a068e28`, so the requirements match the 22 Oct refinement. This version moves the copy block onto the Tier M headings.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3800: Store sorting: nearest first, remove Junction pinning (form and store finder)

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: M Standard Three-Amigos Spec
- **Dev Total SPs**: `2.0 SP` (~2.0 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Final Agreed Requirements (Product confirmation from Dave, 22 Oct 2026)

---

## 1. What the customer sees today, and what changes
- **Today**: When a customer views all shops on the Find a Store page, a Brompton Junction shop (a store Brompton runs itself) can appear above an independent shop that is closer to them. The website moves Junction shops to the top after the dealer directory returns its results, and in a market with no priority distance set, every Junction shop in the search moves up. The shop cards in the list and grid show the name, distance, and address, but they do not say which shops are Junction stores.
- **After this story**: Every filter on Find a Store lists the closest shop first, and a Junction shop appears where its distance puts it. Two shops at the same distance appear in alphabetical order by name. Junction shop cards in the list and grid show the words "Brompton Junction Store". The "Closest store" section of the new test ride request page uses the same order and pre-selects the closest participating shop.
- **Open assumption**: There is no open assumption. The written criteria and the later Product confirmation agree. A note on the story once asked us to leave Find a Store unchanged, and Dave replaced it on 22 Oct 2026 by confirming that the closest shop comes first on both lists, because a Junction shop can be a long way from the customer.

## 2. Content, admin, and external systems
- This story does not add a content field, an environment variable, or a new external call. Shop names and distances already arrive from Randem Retail, the dealer directory that supplies every shop list on the site, and the website sorts that list after it arrives.
- Each market has a BigCommerce setting called the Junction priority radius, which today decides how far away a Junction shop can be and still jump to the top. After this story the setting no longer changes the order customers see, and nobody needs to edit or remove it.
- The words "Brompton Junction Store" already appear on the map pin and in the filter menu, so the card label needs no new translation or content entry.

## 3. Where the work lands
- **`brompton-vsf` / Find a Store results**: The website replaces the Junction-first ordering with one shared rule that sorts by distance and then by shop name in the market's language. The list, the grid, and the map all read the same ordered list, so the change reaches all three views at once.
- **`brompton-vsf` / Find a Store shop cards**: The result card shows the existing "Brompton Junction Store" wording on any shop whose Salesforce shop level is Junction. Nothing else on the card changes.
- **`brompton-vsf` / test ride request page**: The "Closest store" section, which BS-3803 builds, calls the same sorting rule on the participating shops from BS-3799 and selects the first one. This story supplies the rule, and BS-3803 wires it into the section.

## 4. What stays as it is, and what QA should try
- **Stays as it is**: Map pins stay on each shop's real location, and the map popup and shop details page keep showing only the name and address. The search still covers the same 300-mile area around the customer's location, so the set of shops returned does not change. Shop card clicks send the same analytics event as today, with no customer details added.
- **What QA should try**:
  - Open Find a Store on the UK shop with all shops showing, search near a Junction shop that has a closer independent shop, and confirm the independent shop is listed first.
  - Switch to the grid view on the same search and confirm the order matches the list, with "Brompton Junction Store" on each Junction card.
  - Pick a filter other than all shops, such as Test Rides or Gold, and confirm the results still run from closest to farthest.
  - Find two shops that show the same distance and confirm their names appear in A to Z order.
  - Repeat a search on the Japan shop and confirm that shops at the same distance follow Japanese name order.
  - When the "Closest store" section is available, search from a postcode and confirm the closest participating shop is already selected.

## 5. Estimated effort
- **Dev Total SPs**: `2.0 SP` (~2.0 tracked developer days)
- **Why this size**: Base `1.0` (one shared sorting rule used by Find a Store and the request page, with its unit tests) + UI and browser SDKs `0.5` (the Junction label and its styling on the result card) + content and external systems `0.0` (the wording and the shop data already exist) + server render and shared-page risk `0.5` (the order change reaches the shared list that the server renders for all 11 regional shops, and two existing tests that lock the old order need rewriting)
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

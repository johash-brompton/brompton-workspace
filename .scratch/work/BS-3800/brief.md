# BS-3800 — Store sorting: nearest first, remove Junction pinning (form and store finder) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `REFINED` (`4` GREEN / `0` RED Requirements) — Product (Dave): nearest shops first on Find a Store, then A–Z by name when distance ties (`2026-10-22`)
> **Jira**: [BS-3800](https://brompton.atlassian.net/browse/BS-3800) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d685695f`, fetched 3 Dec 2026. It contains PR 1821 (`5c262cf7`, merged 11 Nov), which removed the Junction pin. Lines in §1 to §3 that describe the pin were read at `724f0182` (full `724f01820f0c21bedb9158ce753da36927e2abad`) and describe the code before that PR.
> **Design Source**: prototype v1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html`, content hash `5b1cc6954a9d8be1`), epic inventory `.scratch/work/BS-3798/design-inventory-v1.8.md`, re-checked 3 Dec 2026. It is indicative. It pre-selects the nearest store and shows no Junction label on the card, which matches the acceptance criteria since 19 Nov.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who is looking for a shop, or asking for a test ride, wants the closest shop first. A Brompton Junction shop is a store Brompton itself runs. This story says that shop should not jump ahead of a closer independent shop just because Brompton owns it.

The story covers two lists. The first is the new test ride request form, which does not exist on the site yet. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) builds the location search and the store cards on that form, and its note says the sorting rules live in this story. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) decides which shops count as participating. This story, once that list and a location exist, pre-selects the nearest participating shop and does not let a Junction shop outrank a closer one.

The second list is the public Find a Store page at `/find-a-store`. The acceptance criteria say that page should also list the nearest shop first, with Junction shops in their real distance position. The third scenario, which asked for a "Brompton Junction" label on a Junction shop's card, was crossed out by David Tidy on 19 Nov 2026, so no label is built. When two shops are the same distance away, the criteria say the names go A to Z.

A note on the same story, saved six seconds before those criteria, said this work should not change current Find a Store behaviour. Product (Dave, 22 Oct 2026) confirmed the customer-facing rule anyway: the closest shop comes first on Find a Store as well as on the form, because a Junction shop can be far from the customer. When two shops share the same distance, their names sort A to Z. That settles the old note versus acceptance-criteria tension in favour of nearest-first on both lists.

### 1.2 How the Website Works Today (Codebase Reality)

Find a Store lives in `brompton-vsf`, the customer website. That site is built with Alokai, still packaged as Vue Storefront 2, on Nuxt 2. Nuxt renders the first HTML on the server and then continues in the browser. The shop list comes from Randem Retail, the dealer HTTP API. Each shop can carry Salesforce field names inside an `attributes` array, including `Level__c`. The website never asks Salesforce for this list, and Bloomreach (the content system) does not sort it.

On All Stores, which is the default filter, the website re-orders the list after Randem responds. A Junction shop whose distance is within a priority radius is placed in a first group. Everyone else follows. Inside each group the shops are ordered by the numeric `distance` Randem already returned. There is no comparison of shop names.

The radius comes from a channel metafield, `storeJunctionPriorityRadius`. Channel metafields are per-market settings stored on the BigCommerce sales channel. When that value is missing or not a positive number, the code uses `40233`. The search itself only looks 300 miles out, and the code compares `40233` directly with the distance number Randem returned. `40233` is larger than every shop in that search, so a missing market setting puts every Junction shop in the first group.

The Junction-only filter already sorts by distance alone. Test Rides, Electric Bike Retailers, Gold, Retailer, Service Only, and Bike Hire Dock are filtered and then left in the order Randem sent. The result row shows the shop name, Randem's distance text, and the street and city. It does not show a Junction label. The words "Brompton Junction Store" already exist as the map-pin description and as the name of the Junction filter.

`ssrRef` is the Nuxt value that travels from the server render into the browser. The filtered list is stored as `sf_results`. The list view, the grid view, and the map all read that same list. Map pins stay on each shop's coordinates. The order the customer reads is the order of that list.

```mermaid
flowchart TD
  Search["Customer searches /find-a-store"] --> Nearby["Randem GET /distance/nearby returns distance and storeName"]
  Nearby --> Raw["ssrRef sf_findNearestStoresResponse"]
  Raw --> Filter["getFilteredStores"]
  Filter --> AllStores{"Filter is All Stores?"}
  AllStores -->|yes| Pin["Junction shops inside the priority radius first, then by distance"]
  AllStores -->|Junction filter only| ByDistance["Sort by distance only"]
  AllStores -->|any other filter| RandemOrder["Keep Randem's order"]
  Pin --> Shown["ssrRef sf_results"]
  ByDistance --> Shown
  RandemOrder --> Shown
  Shown --> List["List and grid cards: name, distance, street and city"]
  Shown --> Map["Map pins at lat/lng, popup shows name and address"]
```

#### Key Existing Code Snippets

All Stores is the only filter that pins Junction shops. The comparator is in `brompton-vsf` @ `0a068e28`:

```90:107:brompton-vsf/composables/useStoreFinder/helpers/index.ts
  if (filter && filter.types === '*') {
    stores.sort((storeA, storeB) => {
      const isStoreAPriority =
        getStoreAccreditationLevel(storeA.locationInformation) === StoreAccreditationLevel.JUNCTION &&
        storeA.distance <= junctionPriorityRadius;
      const isStoreBPriority =
        getStoreAccreditationLevel(storeB.locationInformation) === StoreAccreditationLevel.JUNCTION &&
        storeB.distance <= junctionPriorityRadius;
      if (isStoreAPriority !== isStoreBPriority) {
        return isStoreAPriority ? -1 : 1;
      }
      return storeA.distance - storeB.distance;
    });
  }

  if(filter && filter.types !== '*' && filter.types.includes(StoreAccreditationLevel.JUNCTION)) {
    stores.sort((storeA, storeB) => storeA.distance - storeB.distance);
  }
```

The backup radius is `Number(process.env.DEFAULT_JUNCTION_PRIORITY_RADIUS) || 40233` (`helpers/index.ts:57`). The market value wins only when it is a finite number greater than 0 (`composables/useStoreFinder/index.ts:15-18`). Deploy sets `NUXT_ENV_DEFAULT_JUNCTION_PRIORITY_RADIUS`. `nuxt.config.js` has no `env` block that copies that name onto `DEFAULT_JUNCTION_PRIORITY_RADIUS`, so a missing metafield uses `40233`.

The result row the acceptance criteria call a card:

```11:16:brompton-vsf/components/brompton/molecules/StoreFinderResults/StoreFinderResults.vue
        <div class="store-finder__list-item-header">
          <h5 v-if="store.locationInformation.storeName">{{ store.locationInformation.storeName }}</h5>
          <span v-if="store.distanceText" class="store-finder__list-item-distance">{{ store.distanceText }}</span>
        </div>

        <p class="store-finder__list-item-address">{{ getStoreAddress(store.locationInformation) }}</p>
```

The same `storeFinderResults` list is passed to the list (`StoreFinder.vue:33`), the grid (`StoreFinder.vue:59`), and the map (`StoreFinder.vue:66-77`). `getFilteredStores` is called from one production place, `useStoreFinder/index.ts:52`.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Junction-first ordering already lives in the website, in the All Stores branch of `getFilteredStores`. Randem supplies the distance and the shop name. Bloomreach does not sort this list. The map pin and the Junction filter already say "Brompton Junction Store". The result row does not, and Product (David Tidy, 19 Nov 2026) said it need not: the store name "Brompton Junction" is identity enough.
- **Point 2 (What we are changing surgically)**: The new test ride form pre-selects the nearest participating shop (David Tidy confirmed on 19 Nov 2026 that this is required, because it removes a step for the customer) and orders equal distances by shop name. No Junction label is added to any card. We do not build a new shop API to do any of that.
- **Point 3 (What Product settled)**: Find a Store stops pinning Junction shops. Dave confirmed nearest-first on the live page for convenience when a Junction is far away, with alphabetical order on equal distance. We remove the All Stores Junction-first branch in `getFilteredStores`, sort every filter by distance then shop name, and update the two unit tests that locked the old pin.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses `getFilteredStores` and `useStoreFinder` for Find a Store, and it reads `storeName` and numeric `distance` from the Randem location (`composables/useRandem/types/index.ts:49` and `:79`). `getStoreAccreditationLevel` already reads `Level__c`, and the customer phrase "Brompton Junction Store" already exists in `composables/useStoreFinder/assets/index.ts:186`. The sort takes the participating-shop list from BS-3799 and the location from BS-3803.
- **Alternative we rejected & why**: A new sort in the Randem feed, in Salesforce, or in Bloomreach. The website already re-orders the array in memory, and those systems are not where the pin happens. Asitha's 13 Oct idea of a flag so the form skips the pin while Find a Store keeps it is no longer needed, because Product removed the pin everywhere.
- **System invariants protected**: Shop lists still come from Randem `GET /distance/nearby` inside a 300-mile circle. Customer-facing shop type still comes from `Level__c`, not from the numeric `storeType` and not from the unused `priority` number on the same record (`types/index.ts:51` and `:65`). The list, the grid, and the map keep sharing `sf_results`. No customer email, phone, or name is added to analytics. The existing Book a Test Ride overlay on a shop's details page stays as it is. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) says those entry points continue with the existing UI.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"Where does Junction-first ordering live today: the website, the store feed, or Bloomreach?"***
   - **Your Answer**: In the website. After Randem returns shops with a distance, `getFilteredStores` puts in-radius Junction shops first when the filter is All Stores (`helpers/index.ts:90-103`). The Junction-only filter already sorts by distance (`helpers/index.ts:105-107`). Bloomreach is not in that path. Randem's own `priority` field is not read. When the per-market radius is missing, the backup number `40233` is larger than the 300-mile search, so every Junction shop in the results jumps ahead. `helpers.spec.ts:216-226` locks a Junction at 30 ahead of a retailer at 5. `useStoreFinder.spec.ts:257-289` locks a Junction at 300 ahead of a retailer at 5 when the market setting is invalid.

2. **Q: *"Should Find a Store stop pinning Junction shops?"***
   - **Your Answer**: Yes. Dave answered that nearest shops should come first, not Junction shops, because Junction stores can be far from the customer. Find a Store and the test ride form both use distance first, then shop name when distances match. The old story note that asked to leave Find a Store unchanged is overridden by this Product call, which matches AC2 and the epic feature text from 9 Oct.

3. **Q: *"Does a Junction shop card need a 'Brompton Junction' label?"***
   - **Your Answer**: No. Udana Rathnayaka asked on 19 Nov 2026 and David Tidy answered the same day: the label is not required, because the store name "Brompton Junction" already identifies it, and he crossed out that scenario in the acceptance criteria. No label goes on the Find a Store result row or on the form card. The map pin description and the filter dropdown keep their existing "Brompton Junction Store" wording (`assets/index.ts:186` and `:232`), untouched.

4. **Q: *"Does the customer's location come from GeoIP?"***
   - **Your Answer**: This story starts after a location exists. BS-3803 owns how that location is chosen. On 15 Oct 2026 Product confirmed that the form presents the browser permission prompt. Whatever place that prompt or a later typed place supplies, this story sorts from it and pre-selects the first participating shop.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | Given GeoIP or postcode, when the test ride store list loads, the nearest participating store is pre-selected (confirmed required by David Tidy, 19 Nov 2026), and a Junction store is not prioritised over a closer store. | There is no `/find-a-store/test-ride` route (`nuxt.config.js:238-250`). The current booking UI is the overlay on a shop the customer already opened. All Stores pinning is `helpers/index.ts:90-103` and runs only for that filter. | The form can sort the participating list by numeric `distance`, then `storeName`, and select the first shop. It must not call the All Stores pin. Location is BS-3803. Who is participating is BS-3799. | New form only. `getFilteredStores` stays as it is for `/find-a-store` under the silent default. | Pre-select the first shop after distance, then name. An empty participating list selects nothing and leaves the empty-state copy to BS-3799. | `GREEN` |
| **AC2** | On `/find-a-store`, stores are listed nearest first, and Junction stores appear in their distance position, not pinned to the top. Tagged [A5]. | All Stores pins Junction shops with `distance <= junctionPriorityRadius`, then sorts by distance. A missing metafield uses `40233`, which pins every Junction shop inside the 300-mile search. Other filters are not re-sorted, except the Junction filter, which is distance-only. | Product confirmed nearest-first on Find a Store (Dave, 22 Oct 2026). Replace the Junction-first branch with one distance-then-name sort for every filter in `getFilteredStores`. | List, grid, and shared `sf_results` on all 11 storefronts. Update `helpers.spec.ts:216-226` and `useStoreFinder.spec.ts:257-289`. Map pin positions stay on lat/lng. | Ship nearest-first on Find a Store. Leave `junctionPriorityRadius` on the function signature but stop using it for order. Shipped in PR 1821 (`5c262cf7`): every filter now sorts by distance, and the radius and metafield read are deleted. | `GREEN` |
| **AC3** | ~~When a Junction store appears in the results and the customer views its card, the card shows a "Brompton Junction" label.~~ Crossed out by David Tidy on 19 Nov 2026: not required, the store name is identity enough. | The result row shows `storeName`, `distanceText`, and street plus city (`StoreFinderResults.vue:11-16`). It has no Junction label today. | Nothing to build. | None. `StoreFinderResults.vue`, its SCSS and its spec are no longer in scope. | Withdrawn by Product. PR 1821 built no label (checked 3 Dec 2026 at `5c262cf7`), so nothing is removed. | `GREEN` |
| **AC4** | When two stores are the same distance away, they are ordered alphabetically by store name. | The All Stores comparator ends at `storeA.distance - storeB.distance` (`helpers/index.ts:101`). The Junction filter is the same distance-only compare. `storeName` is already on the location. | Compare `storeName` with the active storefront locale when the numeric distances are equal. | Same comparator on the form and on Find a Store via `compareStoresByDistanceThenName`. | Distance, then shop name on both surfaces. Not met on `dev` @ `d685695f`: PR 1821 sorts by distance alone, and Randem returned four of six equal-distance London pairs out of name order (3 Dec 2026). Developer decided on 3 Dec that BS-3803 builds the compare (`BS-3803#C4`) and a BS-3800 follow-up wires it into `getFilteredStores`. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Where the pin lives**: Settled by the code, and already stated by Asitha Navaratne on 13 Oct 2026 at 06:22. It is the All Stores branch of `getFilteredStores` (`helpers/index.ts:90-103`). Randem returns `distance` and `storeName`. Bloomreach does not sort the list. The developer note on the story is answered.
- **The request form is nearest-first**: AC1 was saved at 11:40:36 on 9 Oct and has not been edited. The story note only protects Find a Store. The user story, the story title, and the epic scope bullet kept at 16:34 all include the form. BS-3803 repeats that the nearest shop is pre-selected after a postcode search, and points sorting rules back to this story.
- **GeoIP and postcode**: The "Given" on AC1 is a precondition. BS-3803 owns that search. On 15 Oct 2026 Product confirmed that the form presents the browser permission prompt. This story sorts whatever place that prompt, or a later typed place, supplies. It does not ask the location question again.
- **Participating shops**: Defined by BS-3799. Only the form wiring sorts the list that story produces. Asitha wrote on 13 Oct that the work comes after BS-3799. Checked 4 Nov: that holds for the form only. BS-3799's `getParticipatingTestRideStores` (local branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`, not on `origin/dev` @ `724f0182`) is a plain filter with no sort, and nothing in the Find a Store sort, the label, or the three locking tests touches it. So the finder half can start from `origin/dev` today. The form half later calls `compareStoresByDistanceThenName` on the BS-3799 result.
- **Jira sync 4 Nov 2026**: Kamil Stepien (07:43 UTC) asked Asitha Navaratne to start the work today. That is scheduling and changes no requirement. David Tidy (BS-3798 comment, 08:46 UTC) wrote that the Junction pinning "has been requested to be removed", which is the same answer Dave gave on 22 Oct and Asitha repeated on 21 Oct. The Epic Feature Descriptions were edited on 3 Nov at 09:17 UTC. The scope bullet and [A5] still say distance-only on both lists with a Junction label. The edit diff itself was not read. The sort spec holds.
- **Jira text that still misleads**: The story's own note still says "This should not change current store finder behaviour" and its Technical Analysis field says TBD. Both are stale. AC2, Dave, Asitha and David Tidy override the note.
- **Junction label withdrawn (Jira sync 22 Nov 2026)**: David Tidy (19 Nov, 10:47 UTC) answered Udana Rathnayaka's question: the label is not required because the store name "Brompton Junction" is identity enough, and he crossed out the acceptance scenario. The earlier "Brompton Junction Store" wording rule no longer applies, and `getJunctionStoreLabel` (contract C2) is withdrawn. David Tidy also confirmed the nearest store must be pre-selected on the form (AC1 stands as written). No PO question was open, so nothing is a proposed answer; the acceptance criteria themselves changed. The epic still says [A5] "Junction identifiable"; the story's struck scenario and David's comment are newer for this story.
- **Jira sync 22 Nov 2026, status and testing**: Jira shows the story in "60. QA Test" with Dev PR 1821 (comments from 10 and 11 Nov, "merged to dev today"). Udana Rathnayaka (20 Nov) says testing is on hold until the Test ride UI design tickets finish, because the pre-selection needs them. This is scheduling and changes no requirement. Not verified in code: whether PR 1821 shipped the label. Pending for the developer in `grill-log.md`.
- **Jira sync 3 Dec 2026, and the code PR 1821 shipped**: The only Jira change since 26 Nov was a Rank move (Udana Rathnayaka, 2 Dec). The Story Notes text is unchanged since 9 Oct, so the dashboard's "notes edited" flag came from the field fingerprint, not a real edit. The code did change. Asitha Navaratne's PR 1821 (`5c262cf7`, merged to `dev` on 11 Nov) removed the Junction pin, the radius constant and the metafield read, and sorts every filter by numeric distance alone (`helpers/index.ts:87` @ `d685695f`). It built no Junction label, so `grill-log.md` P1 needs no removal. It also built no name tie-break. A live read of the London Find a Store search on 3 Dec found six pairs of shops at exactly the same distance in Randem's response, and four of them were out of A to Z order. One pair is visible on the page today: "JE James Barnsley" shows before "J E James Cycles Barnsley". So AC4 is not met on Find a Store. The developer decided on 3 Dec that BS-3803 builds `compareStoresByDistanceThenName` for the form (it is now `BS-3803#C4`, and C1 here is moved), and this story's remaining work is a small follow-up that wires the same compare into `getFilteredStores` with the storefront locale. The developer set Dev Total SPs to 1.5. PR 1821 also removed two lines from DevOps-owned deploy files (`.vuestorefrontcloud/docker/Dockerfile`, `.github/workflows/deploy-vue-storefront-cloud.yml`). That is already merged, and the follow-up touches neither file.
- **Jira sync 7 Dec 2026, QA report and status**: Udana Rathnayaka (4 Dec, 10:36 UTC) posted screenshots and restated AC1, AC2 and AC4 as her test notes, and added that no dev store pair has equal distances, so the tie-break could not be tested in DEV. The story moved to "70. Dev Completed" the same day. The acceptance criteria and story notes read the same as after 19 Nov (AC3 still struck), so the changed field hashes come from markup, not from new wording. No requirement, PO question or contract moved. The tie-break gap in the AC4 row stands: Jira's "Dev Completed" status does not mean AC4 is met on `dev` @ `d685695f`, because the name compare is still the BS-3800 follow-up.
- **Prototype v1.8 re-check, 3 Dec 2026**: The content hash still matches the epic inventory. The inventory's one BS-3800 difference (no Junction label on the card) closed when David Tidy struck AC3 on 19 Nov, and the prototype's pre-selected nearest store matches AC1. No difference is left to grill.
- **Name tie-break on the form and Find a Store**: AC4 is specific. `storeName` is on the record. Both lists break equal numeric distances by name in the active storefront locale.
- **Find a Store order (Product confirmed)**: Dave (22 Oct 2026): nearest shops first, not Junction priority, then alphabetical when distance ties. PR 1821 removed the All Stores Junction-first branch, and every filter now sorts by distance. The name step follows in the BS-3800 follow-up.
- **Which filters pin today**: None since PR 1821. After the follow-up, all filters use the shared distance-then-name compare.
- **Epic Story Description**: Still lists assumptions A2, A3, and A7. Feature Descriptions at 16:34 dropped those three and kept A5 and the both-lists scope bullet. The Story Description is the creation snapshot. It does not reopen A2, A3, or A7 inside this story.
- **Prototype reference**: David Tidy updated the Epic on 27 Oct 2026 to mark v1.4 "DO NOT USE" and link v1.8 as the current visual reference. The edit did not change this story's sorting scope, exclusions, or A5 assumption.
- **Sprint move**: David Tidy moved BS-3800 from "Ready for Dev Refinement" to "Ready for Sprint Planning!" on 27 Oct 2026. This administrative change did not alter the acceptance criteria or reopen a Product decision.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. Distance, shop name, and Junction identity are already on the shop record the website sorts. These four scenarios do not assume a country-wide shop query or a Salesforce write-back.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. Find a Store order was Bucket C until Product answered. Dave confirmed Reading A (nearest-first on Find a Store, then A to Z on ties). See Bucket A above.

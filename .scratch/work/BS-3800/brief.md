# BS-3800 — Store sorting: nearest first, remove Junction pinning (form and store finder) (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`3` GREEN / `1` RED Requirements)
> **Jira**: [BS-3800](https://brompton.atlassian.net/browse/BS-3800) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`, full `0a068e281f008dd6860dc5165d2b8417fcaded02`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who is looking for a shop, or asking for a test ride, wants the closest shop first. A Brompton Junction shop is a store Brompton itself runs. This story says that shop should not jump ahead of a closer independent shop just because Brompton owns it.

The story covers two lists. The first is the new test ride request form, which does not exist on the site yet. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) builds the location search and the store cards on that form, and its note says the sorting rules live in this story. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) decides which shops count as participating. This story, once that list and a location exist, pre-selects the nearest participating shop and does not let a Junction shop outrank a closer one.

The second list is the public Find a Store page at `/find-a-store`. The acceptance criteria say that page should also list the nearest shop first, with Junction shops in their real distance position, and that a Junction shop's card should still say it is a Brompton Junction. When two shops are the same distance away, the criteria say the names go A to Z.

A note on the same story, saved six seconds before those criteria, says this work should not change current Find a Store behaviour. Both texts are still active. That is the only decision still open. Section 2 explains how to talk about it, and section 4 records what we will build if Product does not answer before planning.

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

- **Point 1 (What already exists)**: Junction-first ordering already lives in the website, in the All Stores branch of `getFilteredStores`. Randem supplies the distance and the shop name. Bloomreach does not sort this list. The map pin and the Junction filter already say "Brompton Junction Store". The result row does not.
- **Point 2 (What we are changing surgically)**: The new test ride form pre-selects the nearest participating shop and orders equal distances by shop name. The Find a Store result row gains the existing "Brompton Junction Store" label. We do not build a new shop API to do any of that.
- **Point 3 (What is blocked or needs PO confirmation)**: Whether Find a Store itself stops pinning Junction shops. The acceptance criteria and the epic feature text kept at 16:34 on 9 Oct say yes. The story note saved at 11:40 the same morning says leave Find a Store as it is. Asitha Navaratne asked on 13 Oct and the Technical Analysis field was put back to TBD. If Product stays silent, we leave the live page order alone and still build the form nearest-first.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses `getFilteredStores` and `useStoreFinder` for Find a Store, and it reads `storeName` and numeric `distance` from the Randem location (`composables/useRandem/types/index.ts:49` and `:79`). `getStoreAccreditationLevel` already reads `Level__c`, and the customer phrase "Brompton Junction Store" already exists in `composables/useStoreFinder/assets/index.ts:186`. The sort takes the participating-shop list from BS-3799 and the location from BS-3803.
- **Alternative we rejected & why**: A new sort in the Randem feed, in Salesforce, or in Bloomreach. The website already re-orders the array in memory, and those systems are not where the pin happens. We also rejected rewriting every filter before Product answers. Asitha's flag, so the form can skip the pin while Find a Store keeps it, is the small extension if the answer is to leave the live page alone.
- **System invariants protected**: Shop lists still come from Randem `GET /distance/nearby` inside a 300-mile circle. Customer-facing shop type still comes from `Level__c`, not from the numeric `storeType` and not from the unused `priority` number on the same record (`types/index.ts:51` and `:65`). The list, the grid, and the map keep sharing `sf_results`. No customer email, phone, or name is added to analytics. The existing Book a Test Ride overlay on a shop's details page stays as it is. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) says those entry points continue with the existing UI.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"Where does Junction-first ordering live today: the website, the store feed, or Bloomreach?"***
   - **Your Answer**: In the website. After Randem returns shops with a distance, `getFilteredStores` puts in-radius Junction shops first when the filter is All Stores (`helpers/index.ts:90-103`). The Junction-only filter already sorts by distance (`helpers/index.ts:105-107`). Bloomreach is not in that path. Randem's own `priority` field is not read. When the per-market radius is missing, the backup number `40233` is larger than the 300-mile search, so every Junction shop in the results jumps ahead. `helpers.spec.ts:216-226` locks a Junction at 30 ahead of a retailer at 5. `useStoreFinder.spec.ts:257-289` locks a Junction at 300 ahead of a retailer at 5 when the market setting is invalid.

2. **Q: *"Should Find a Store stop pinning Junction shops?"***
   - **Your Answer**: That is the one question in `po-questions.md`. The acceptance criteria, saved at 11:40:36 on 9 Oct and never edited, say yes. The epic Feature Descriptions, re-saved at 16:34 the same day, still say both the form and Find a Store are nearest-first, and assumption A5 was kept while A2, A3, and A7 were dropped. The story note, saved at 11:40:30, was changed on purpose from "This changes current store finder behaviour" to "This should not change current store finder behaviour." If we hear nothing before planning, the form is nearest-first and Find a Store keeps today's All Stores order. The epic refinement pack recommended the other silent default, because the later feature text and the acceptance criteria agree. This story prefers not to change a live page in all 11 markets while that note is still active. Say that difference out loud so the two documents sound like one decision with a safer planning default.

3. **Q: *"The criteria say the label is 'Brompton Junction'. The site says 'Brompton Junction Store'. Which words go on the card?"***
   - **Your Answer**: We use "Brompton Junction Store". That is the phrase already on the map pin and in the filter dropdown (`assets/index.ts:186` and `:232`). The acceptance line and assumption A5 ask for the shop to stay recognisable. They do not set up a second wording choice. The label goes on the Find a Store result row and on the new form's store card. The shop details page and the map popup stay name and address. The pin description already identifies the Junction shop on the map.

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
| **AC1** | Given GeoIP or postcode, when the test ride store list loads, the nearest participating store is pre-selected, and a Junction store is not prioritised over a closer store. | There is no `/find-a-store/test-ride` route (`nuxt.config.js:238-250`). The current booking UI is the overlay on a shop the customer already opened. All Stores pinning is `helpers/index.ts:90-103` and runs only for that filter. | The form can sort the participating list by numeric `distance`, then `storeName`, and select the first shop. It must not call the All Stores pin. Location is BS-3803. Who is participating is BS-3799. | New form only. `getFilteredStores` stays as it is for `/find-a-store` under the silent default. | Pre-select the first shop after distance, then name. An empty participating list selects nothing and leaves the empty-state copy to BS-3799. | `GREEN` |
| **AC2** | On `/find-a-store`, stores are listed nearest first, and Junction stores appear in their distance position, not pinned to the top. Tagged [A5]. | All Stores pins Junction shops with `distance <= junctionPriorityRadius`, then sorts by distance. A missing metafield uses `40233`, which pins every Junction shop inside the 300-mile search. Other filters are not re-sorted, except the Junction filter, which is distance-only. | Both orders are possible in `getFilteredStores`. They cannot both ship. The story note at 11:40:30 and this acceptance line at 11:40:36 are both still active. Epic Feature Descriptions at 16:34 still includes both lists. | Reading A changes list, grid, and the order of the shared `sf_results` array on all 11 storefronts. Update `helpers.spec.ts:216-226` and `useStoreFinder.spec.ts:257-289`. Map pin positions stay on lat/lng. The UK end-to-end test checks that named shops are visible. It does not assert order. | Question 1. If Product is silent, leave All Stores pinning in place. The form still sorts nearest-first. | `RED` |
| **AC3** | When a Junction store appears in the results and the customer views its card, the card shows a "Brompton Junction" label. Tagged [A5]. | The result row shows `storeName`, `distanceText`, and street plus city (`StoreFinderResults.vue:11-16`). Details and the map popup do the same for name and address. The pin alt and the filter name are already "Brompton Junction Store". | Add that existing phrase to the result row and to the form card, from `Level__c` via `getStoreAccreditationLevel`. | `StoreFinderResults.vue` and its spec, plus the new form card. Details and the map popup stay as they are. Shared sort callers are untouched. | Ship the label on both cards whether or not Find a Store order changes. Use the existing phrase "Brompton Junction Store". | `GREEN` |
| **AC4** | When two stores are the same distance away, they are ordered alphabetically by store name. | The All Stores comparator ends at `storeA.distance - storeB.distance` (`helpers/index.ts:101`). The Junction filter is the same distance-only compare. `storeName` is already on the location. | Compare `storeName` with the active storefront locale when the numeric distances are equal. | On the form, always. On Find a Store, only if Product chooses to change that page, in the same comparator change as AC2. Under the silent default the finder comparator is left untouched, so `helpers.spec.ts` and `useStoreFinder.spec.ts` stay green. | Form: distance, then shop name. Finder name order waits on question 1. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Where the pin lives**: Settled by the code, and already stated by Asitha Navaratne on 13 Oct 2026 at 06:22. It is the All Stores branch of `getFilteredStores` (`helpers/index.ts:90-103`). Randem returns `distance` and `storeName`. Bloomreach does not sort the list. The developer note on the story is answered.
- **The request form is nearest-first**: AC1 was saved at 11:40:36 on 9 Oct and has not been edited. The story note only protects Find a Store. The user story, the story title, and the epic scope bullet kept at 16:34 all include the form. BS-3803 repeats that the nearest shop is pre-selected after a postcode search, and points sorting rules back to this story.
- **GeoIP and postcode**: The "Given" on AC1 is a precondition. BS-3803 owns that search. On 15 Oct 2026 Product confirmed that the form presents the browser permission prompt. This story sorts whatever place that prompt, or a later typed place, supplies. It does not ask the location question again.
- **Participating shops**: Defined by BS-3799. This story sorts the list that story produces. Asitha said this work follows BS-3799. That is sequencing, not a new product choice.
- **Junction label wording**: AC3 and kept assumption A5 require the shop to stay identifiable. Nothing withdraws the label. The live phrase is "Brompton Junction Store". Use it on the result row and the form card. Do not ask Product to pick between the short and long phrase.
- **Name tie-break on the form**: AC4 is specific and has not been edited. `storeName` is on the record. The form always breaks equal numeric distances by name. Finder tie-break rides with question 1, because changing the live comparator at all is the behaviour the note protects.
- **Which filters pin today**: Only All Stores. A future "yes, change Find a Store" should sort every filter on that page by distance and then name, and remove the Junction-first branch. Leaving the other filters in Randem's original order would make "nearest first" depend on the feed. The Junction filter is already distance-only.
- **Epic Story Description**: Still lists assumptions A2, A3, and A7. Feature Descriptions at 16:34 dropped those three and kept A5 and the both-lists scope bullet. The Story Description is the creation snapshot. It does not reopen A2, A3, or A7 inside this story.
- **Prototype**: The epic marks remembered request state, cancel, and reschedule as out of scope. This story does not add them. The clickable prototype is visual reference only.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. Distance, shop name, and Junction identity are already on the shop record the website sorts. These four scenarios do not assume a country-wide shop query or a Salesforce write-back.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- **Find a Store order**: Reading A is AC2, the story title, the user story's "strictly by distance", and the epic Feature Descriptions scope bullet and assumption A5, re-saved at 16:34 on 9 Oct 2026. The customer sees the closest shop first on Find a Store, including a closer independent shop above a Junction shop. Reading B is the story note edited at 11:40:30 the same morning, from "this changes current store finder behaviour" to "this should not change current store finder behaviour." The customer sees today's All Stores order, where a Junction shop inside the priority radius stays above a closer shop. The form is nearest-first in both readings. Recommended silent default: Reading B for the live page, Reading A for the form.

# BS-3800 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3800)

I've reviewed BS-3800 against the parent feature, the prototype, and how Find a Store works today. One point still describes two different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

### 1. Order of shops on Find a Store

- **Option A (Nearest shop first on Find a Store too)**: On the test ride form and on Find a Store, the closest shop is first. A Brompton Junction shop sits further down when another shop is closer. The Brompton Junction label stays on Junction shops. If two shops are the same distance away, their names go A to Z.
- **Option B (Leave Find a Store as it is)**: The test ride form lists the closest participating shop first, and pre-selects that shop. Find a Store keeps today's order, where a Junction shop can stay above a closer shop.

**Why we need a decision**: The acceptance criteria, and the feature description saved later the same day, say both lists are nearest-first. A note on this story, saved the same minute, says Find a Store should keep its current behaviour. The form is nearest-first in both options.

**Recommended fallback if we need to proceed before a decision**: Option B. We will build the test ride form nearest-first, and we will not change the order customers already see on Find a Store until you confirm Option A. The Brompton Junction label on the shop card still goes ahead either way.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Where the pin lives**: All Stores branch of `getFilteredStores` in `brompton-vsf/composables/useStoreFinder/helpers/index.ts:90-103`. Asitha Navaratne said the same on 13 Oct 2026 at 06:22, then the Technical Analysis field was set back to TBD. Randem returns `distance` and `storeName`. Bloomreach is not in the sort. `locationInformation.priority` and numeric `storeType` are unread.
- **Form nearest-first and pre-select**: AC1 at 11:40:36 on 9 Oct, never edited. The note only shields Find a Store. BS-3803 owns the place. Product confirmed on 15 Oct 2026 that the form presents the browser permission prompt. This story pre-selects the nearest shop after that place exists. Do not re-ask the location question here.
- **Label**: Result rows omit it (`StoreFinderResults.vue:11-16`). Pin alt and the filter dropdown already say "Brompton Junction Store" (`assets/index.ts:186` and `:232`). Use that phrase on the finder row and the form card. Details page and map popup stay name and address.
- **Tie-break**: AC4 is specific. The form always uses numeric `distance`, then `storeName` via the active locale. Under Option B the finder comparator is not edited, so equal-distance finder rows stay in today's order.
- **Epic Story Description**: Creation snapshot. Feature Descriptions at 16:34 dropped A2, A3, and A7 and kept A5 plus the both-lists scope bullet.
- **Earlier epic-pack fallback**: `.scratch/work/BS-3798/po-questions.md` question 1 recommended Option A if Product stayed silent, because the 16:34 feature text and the acceptance criteria agree. This story recommends Option B instead. The live page is all 11 storefronts, the note was an intentional edit from "this changes" to "this should not change", and `helpers.spec.ts:216-226` plus `useStoreFinder.spec.ts:257-289` lock the current order. Say that difference in refinement so the two packs are one decision.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact**:
  - **If Option A is chosen**: In `getFilteredStores`, sort every filter by numeric `distance`, then `storeName`, and remove the Junction-first branch (`helpers/index.ts:90-103`). The Junction-only branch at `105-107` folds into that same compare. `storeJunctionPriorityRadius` and `DEFAULT_JUNCTION_PRIORITY_RADIUS` stop affecting order. Update `helpers.spec.ts` (Junction at 30 before retailer at 5) and `useStoreFinder.spec.ts` (invalid metafield puts Junction at 300 first). List, grid, and map all read `sf_results` (`StoreFinder.vue:33`, `:59`, `:66-77`). Pin coordinates do not move. Add the "Brompton Junction Store" label on `StoreFinderResults.vue` and the new form card. The form pre-selects index 0 of the participating list from BS-3799. Do not reuse the All Stores pin for the form even after Option A, because that list is participating shops only.
  - **If Option B (Fallback) is chosen**: Leave `getFilteredStores`, the two locking tests, and the metafield radius as they are. Give the new form its own distance-then-name sort and pre-select the first participating shop. Asitha's flag on `getFilteredStores` is the small switch if Option A is chosen later, so `/find-a-store` and its tests stay green until then. Still add the Junction label on the finder result row and the form card.

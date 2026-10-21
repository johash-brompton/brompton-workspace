# BS-3799 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3799)

I've reviewed BS-3799 against the parent feature, the prototype, and how the website works today. One point still describes different outcomes for the customer. This is the same decision as question 4 on BS-3798. Could you confirm which behaviour you want so we can build from one version?

### 1. What the customer sees when we cannot find a participating shop

- **Option A (Always show the entry points)**: The test ride bar, the article card, and the bike-page links always show in that market. If the search finds no participating shop near the place we are using, the test ride page says a test ride is not available near them and links to Find a store.
- **Option B (Hide the entry points when the market's usual city has none)**: If a search around that market's usual city finds no participating shop, hide the bar, the article card, and the bike-page links, and show the not-available message on the test ride page.

**Why we need a decision**: The story says that when a market has no shop flagged for test rides, those entry points stay hidden. The website can look for shops inside a 300-mile circle around one place. An empty result means there is no participating shop near that place. It does not mean the whole country has none. In a large market such as the United States, a shop far from the usual starting city can sit outside that first search, so hiding the whole market would hide test rides from customers who do have a shop.

**Recommended fallback if we need to proceed before a decision**: Option A. We only say "none near this place", which is what a search can actually tell us. The form still shows the not-available message and a link to Find a store when that local search is empty.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Salesforce shop API**: Settled by Asitha Navaratne's comment on BS-3799 at 13 Oct 2026 06:16, and by `SalesforceAPI` exposing only `getArticle` (`brompton-vsf` `integrations/src/salesforce/index.ts:6-9` on `dev` @ `0a068e28`). The Test ride flag already arrives on the Randem shop.
- **Blank email versus show-email flag**: The acceptance criterion excludes a blank email. The live button also requires `Show_Email_on_COM__c` (`helpers/index.ts:116-119`), and Asitha said to keep that flag. The form offers a shop only when `Test_Ride__c` is true, `Show_Email_on_COM__c` is true, and `emailAddress` is non-empty. Log the shop id, name, and reason with `Logger.error`.
- **Salesforce write-back**: The scenario says "logged so the data can be fixed". There is no shop update method. The log is the handoff.
- **Store type**: Customer label from `Level__c` via `getStoreAccreditationLevel`. Numeric `storeType` stays on the record.
- **Dealer-locator flag and unknown accreditation**: Those gates belong to `getFilteredStores` for Find a Store. The form list does not use them.
- **Cache**: Asitha, 13 Oct 2026 06:16, confirmed the existing `ssrRef` page-session memory and ruled out a new time-to-live cache.
- **Bloomreach send**: David removed "Email sent from Bloomreach?" from the story notes at 14:11 on 9 Oct 2026. The send is BS-3805.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact** (same customer choice as BS-3798 question 4; keep the option letters aligned):
  - **If Option A is chosen**: Bar, article card, and bike-page links render in all 11 storefronts. BS-3808, BS-3810, and BS-3811 do not call a market-empty check. The form's empty state, on BS-3801, uses the BS-3812 "not available" copy plus a link to `/find-a-store` when `getParticipatingTestRideStores` returns no shops for the current point. Global still has commerce switched off, so the bike-page links only matter on storefronts that render the bike page.
  - **If Option B is chosen**: On each storefront, run the existing default-city search (`storeFinderDefaultLocations`) and hide the entry points when that circle has no participating shop. Document the false hide for shops outside the circle, especially the United States around New York. The form page still needs the empty copy for a postcode search that returns nothing. Do not store that hide flag inside `sf_results`.
  - **Either option**: New helper and a new unit spec. Do not change `getFilteredStores`, `checkTestRidesAvailableAtStore`, or `helpers.spec.ts:236-267`. Do not call `useStoreFinder.search` from the form page, because that writes `sf_results`.

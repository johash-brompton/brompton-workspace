# BS-3798 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3798)

I've reviewed the online test ride feature, the child stories, the prototype, and how the website works today. Four points still describe different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

Question 5 is closed. On 15 Oct 2026 you confirmed that the test ride form asks for location permission and presents the browser prompt.

### 1. Order of shops on Find a store

- **Option A (Nearest shop first on both lists)**: On the test ride form and on Find a store, the closest shop is first. A Brompton Junction shop sits further down when another shop is closer. The Brompton Junction label stays on Junction shops.
- **Option B (Leave Find a store as it is)**: The test ride form lists the closest participating shop first. Find a store keeps today's order, where a Junction shop can stay above a closer shop.

**Why we need a decision**: The sorting story's acceptance criteria, and the feature description saved later the same day, say both lists are nearest-first. A note on that story, saved the same minute as the acceptance criteria, says Find a store should keep its current behaviour.

**Recommended fallback if we need to proceed before a decision**: Option A. The later feature description and the acceptance criteria agree, and the Junction label stays either way.

### 2. What choosing a model does to the shop list

- **Option A (Tell the shop only)**: The customer can pick one or more models, or Any model. Every participating shop stays on the list. Nothing is greyed out. The email tells the shop which models the customer hopes to ride. Renewed bikes are not offered.
- **Option B (Narrow the list to shops listed for those ranges)**: After the customer picks models, they only see shops that are listed as selling those ranges. If they pick a shop first, ranges that shop is not listed as selling are greyed out and cannot be selected.

**Why we need a decision**: The model story contains both behaviours. We can tell which ranges a shop is listed as selling. We cannot see whether a demo bike is in that shop today, and the feature says demo-bike availability is out of scope for this phase.

**Recommended fallback if we need to proceed before a decision**: Option A. That is the original scenario, and it matches the out-of-scope line on demo bikes.

### 3. When the test ride bar appears on an article

- **Option A (Bar after most of the article)**: On the home page the bar is there when the page loads. On an article, the card appears about halfway down, and the sticky bar appears after the reader has scrolled most of the way through. Before that, chat sits on its own.
- **Option B (Bar as soon as the article loads)**: On the home page and on an article, the sticky bar is there when the page loads. The halfway card still appears in the article.

**Why we need a decision**: The bar story now says the bar shows when an article page loads. The article story says the bar appears only after most of the article, and that chat floats alone before then. Category pages such as Bikes are already out of the later bar story, so this question is only about articles.

**Recommended fallback if we need to proceed before a decision**: Option A. The article story is the one written for that page, and it was not withdrawn. The home page still gets the bar on load. Category pages stay without the bar.

### 4. Hiding test ride when a search finds no participating shop

- **Option A (Always show the entry points)**: The bar, the article card, and the bike-page links always show. If the search finds no participating shop near the place we are using, the form says a test ride is not available near them and links to Find a store.
- **Option B (Hide the entry points when the market's usual city has none)**: If a search around that market's usual city finds no participating shop, hide the bar, the article card, and the bike-page links, and show the not-available message on the form.

**Why we need a decision**: The website can look for shops inside a 300-mile circle around one place. An empty result means there is no participating shop near that place. It does not mean the whole country has none. In a large market such as the United States, a shop far from the usual starting city can sit outside that first search.

**Recommended fallback if we need to proceed before a decision**: Option A. We only claim "none near this place", which is what the search can actually tell us.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **BCC, reply-to, and Turnstile**: Struck or removed on BS-3805 at 9 Oct 2026 14:31. Assumptions A2 and A7 removed from Feature Descriptions at 16:34. Epic Story Description still lists them and is the stale snapshot.
- **Hire, subscription, FAQ**: Still an active scenario on BS-3801. Johash struck the question on the epic comment on 13 Oct. A new route must embed that lower content.
- **Existing shop-page test ride**: BS-3801 at 14:14 changed the outcome to "continue with the existing UI". Leave `StoreFinderDetails` and `StoreFinderBTRF` on `/find-a-store`.
- **Category pages**: BS-3808 summary and acceptance criteria rewritten at 16:58–16:59 from PLPs to articles. Later than the feature line that still says Home and PLPs. Johash struck the PLP question.
- **Remembered state, cancel, reschedule, appointment slot**: Feature out-of-scope list plus BS-3807. Desktop Email store was added to BS-3807 at 16:57, so it is in scope. Gate it with the same shops we allow on the form (`Test_Ride__c`, non-empty email, `Show_Email_on_COM__c`).
- **Top banner**: No Vue banner links to `/find-a-store/test-ride`. Content change in Bloomreach alongside the release. Title and feature scope still say the bar replaces it.
- **Salesforce write-back**: The acceptance criterion says log the exclusion. `SalesforceService` has no shop update. Log shop id and reason with `Logger.error` so it survives production log filtering.
- **Article card at halfway**: Developer note on BS-3810 asks us to choose the mechanism. Block guides: insert after the middle block (`RenderContent.vue`). HTML articles (`BlogArticle.vue`, `SalesforceArticle.vue`): insert after the nearest paragraph around halfway. Do not ask Product to choose the mechanism.
- **Model-line pre-selection data**: BigCommerce `Product` has no line enum. Under Option A, match the product name or `BRAND__Text` against the known line labels. No match leaves Any model.
- **UK copy fallback**: Build it in the new test-ride config reader. `useBloomreachVsfConfig` does not fall back to UK English today. Log a missing key at error level.
- **Asitha Technical Analysis**: Cleared back to TBD on 13 Oct for BS-3799, BS-3800, BS-3801, BS-3805, BS-3807, and BS-3808. BS-3802 still says "Stores will have to be filtered by exact model as well" (13 Oct 07:05). That is a lean toward Option B of question 2, and it does not remove the Interest only scenario, so the question still stands.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Change the All Stores branch of `getFilteredStores` in `brompton-vsf/composables/useStoreFinder/helpers/index.ts` so Junction distance no longer outranks a closer shop. Add an alphabetical tie-break. Update `tests/unit/composables/useStoreFinder/helpers.spec.ts` (Junction-at-30-before-retailer-at-5) and `useStoreFinder.spec.ts` (metafield radius cases). Map and result list both read `sf_results`, so they follow together.
  - **If Option B is chosen**: Add a flag so only the test-ride page skips Junction pinning. Leave the All Stores path and those locking tests unchanged. The form still pre-selects the nearest participating shop and tie-breaks by name.
- **Question 2 Technical Impact**:
  - **If Option A is chosen**: Multi-select writes the chosen labels into the dealer email and the Engage `bike_type` string. The shop query stays "test ride + email". No change to `getFilteredStores` bike filtering for Find a store.
  - **If Option B is chosen**: Filter with the existing dealer-line attributes (`C_Line_Dealer__c` and the rest of `ATTRIBUTE_META_CONFIG`). Case-insensitive `true`, consistent with the button. Do not call a stock endpoint. `Electric_A_Line` is not in the map and is not in the story. Grey-out state lives in the form only.
- **Question 3 Technical Impact**:
  - **If Option A is chosen**: Home mounts the bar in `layouts/default.vue` on load. Article pages mount it after an 80% scroll listener and unmount or hide it on leave. Inline card is separate. Category routes and the product page do not mount it. Session minimise (BS-3809) applies to whichever surface is showing the bar.
  - **If Option B is chosen**: Home and article pages mount the bar on load. The 80% scenario in BS-3810 is dropped. The halfway card still ships.
- **Question 4 Technical Impact**:
  - **If Option A is chosen**: Bar, card, and product-page links render in all 11 storefronts. The form's empty state uses the config "not available" copy plus a link to `/find-a-store` when the 300-mile result has no participating shop. Global still has commerce switched off, so the product-page links only matter on storefronts that render the bike page.
  - **If Option B is chosen**: On each storefront, run the existing default-city search and hide the entry points when that circle has no participating shop. Document the false hide for shops outside the circle, especially the United States around New York. The form page still needs the empty copy for a postcode search that returns nothing.
### Answered question (do not re-ask)

- **Question 5, answered 15 Oct 2026**: Present the browser location prompt when the BS-3803 location section opens, using `getCurrentPosition` with the options already in `StoreFinderForm.vue:233-237`. On allow, reverse-geocode and search from that point. On deny, an unsupported browser, a timeout, or a country outside the storefront's service countries, show the existing message and search `storeFinderDefaultLocations`. Find a Store still prompts only from its location button. Do not call `useStoreFinder()` from the new page.

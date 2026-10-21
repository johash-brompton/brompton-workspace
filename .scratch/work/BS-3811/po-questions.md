# BS-3811 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3811)

I've reviewed BS-3811 against the parent feature and how the website works today. One point still describes different outcomes for the customer. This is the same decision as question 4 on BS-3798 and question 1 on BS-3799. Could you confirm which behaviour you want so we can build from one version?

### 1. What the customer sees on a bike page when we cannot find a participating shop

- **Option A (Always show the link and the card)**: On a bike page, the "Test ride a Brompton" link and the card above Reviews & Questions always show. If the test ride page then finds no participating shop near the place we are using, it says a test ride is not available near them and links to Find a store.
- **Option B (Hide the link and the card when the market's usual city has none)**: If a search around that market's usual city finds no participating shop, the bike page hides the link and the card. The test ride page shows the not-available message.

**Why we need a decision**: The story says that when a market has no shop taking part in test rides, the link and the card stay hidden. The website can look for shops inside a 300-mile circle around one place, usually one city for that market. An empty result means there is no participating shop near that city. In a large market such as the United States, a shop far from that city can sit outside the first search, so hiding the bike-page link would hide test rides from customers who do have a shop. The location prompt you confirmed for the test ride form on 15 Oct stays on that form. The bike page stays free of a location prompt in both options.

**Recommended fallback if we need to proceed before a decision**: Option A. The bike page shows the link and the card. The test ride page says a test ride is not available near the place we searched, with a link to Find a store, when that search comes back empty.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Scroll versus redirect**: David Tidy, 9 Oct 2026 17:04, changelog `1180128`, added the sticky scenario with "scrolls to the test ride block". The model scenario says the block's button loads `/find-a-store/test-ride`. Asitha's Technical Analysis at 04:41 on 20 Oct describes a redirect. The acceptance criteria were not edited. Scroll controls are `BrButton` plus `scrollIntoViewPDP`. The card button is the `BrLink`. `BrLink.vue:45-47` always navigates.
- **Card, not the form**: The scenario says the block is the same as the article card. BS-3810 is heading, body, and a button. Asitha's 04:30 comment asked whether the form and map should be embedded, and whether to split that into another ticket. The form stays BS-3801.
- **BRAND__Text, not a Category custom field**: `helpers/customFieldsMapper.ts:1-15` maps `BRAND__Text` and has no Category key. The C Line mock is `C LINE` (`tests/__mocks__/product/product.mock.ts:1418-1419`) and the name is `Mocked C Line Explore` (`:15`). `productCategory` is the breadcrumb category (`Product.vue:818-820`). Match name and `BRAND__Text` to the nine labels in `ATTRIBUTE_META_CONFIG`. If the text contains "electric" and a line name, pick the Electric label, because `Electric C Line` is not a substring of `C LINE ELECTRIC`. An unknown value omits `model`, and BS-3802 shows Any model. Electric A Line is in `LINE_LOGOS` (`useProduct/helpers/index.ts:182`) and is not one of the nine, so it also opens on Any model.
- **No location prompt on the bike page, and no per-bike hide**: A4 and AC5 are market-level. `C_Line_Dealer__c` means the shop sells that range (`types/index.ts:14-23`). Product confirmed on 15 Oct 2026 that the form (BS-3803) presents the browser location prompt. Find a Store still prompts only from its location button (`StoreFinderForm.vue:222-233`). The bike page does not prompt.
- **Out of stock and subscriptions**: The scenario does not require Add to cart to be on screen. The button sits under whichever purchase control is showing, including the out-of-stock store link and the subscription form.
- **Do not call `useStoreFinder()` from the product page**: Construction runs the default search and writes `sf_results` (`useStoreFinder/index.ts:63-76`). Find a Store reads that list.
- **Analytics**: BS-3813 owns the PDP link and PDP block events. This story adds no new `dataLayer` payload.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact** (same customer choice as BS-3798 question 4 and BS-3799 question 1; keep the option letters aligned):
  - **If Option A is chosen**: The bike-page link and card render on bike pages in all 11 storefronts. BS-3811 does not call Randem. The form's empty state, on BS-3801, uses the BS-3812 "not available" copy plus a link to `/find-a-store` when the participating-shop helper returns no shops for the current point. Global still has commerce switched off, so the bike-page links only matter on storefronts that render the bike page.
  - **If Option B is chosen**: On each storefront, search `storeFinderDefaultLocations` for that market's usual city with radius 300 and keep shops whose `Test_Ride__c` is true. Hide the link and the card when that circle is empty. Document the false hide for shops outside the circle, especially the United States around New York. Do not filter by the bike's dealer flag. Do not call `useStoreFinder.search`, because that writes `sf_results`. Do not change `getFilteredStores` or `helpers.spec.ts:236-267`.
  - **Either option**: A new card molecule with `id="test-ride-block"`, a scroll button in `Product.vue` and in `ProductStickyBar.vue` outside `desktop-only`, and the `model` query on the card button. `ProductStickyBar.spec.ts:146-156` must still see a menu click call `window.scrollTo`. There is no `pages/Product/Product.spec.ts`.

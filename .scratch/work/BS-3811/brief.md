# BS-3811 — PDP: test ride block and link under Add to cart (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`4` GREEN / `1` RED Requirements)
> **Jira**: [BS-3811](https://brompton.atlassian.net/browse/BS-3811) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-21`)

Randem Retail was not called live while writing this brief. The search shape below is what the website code sends.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A shopper on a bike product page (the page the team calls a PDP) should be able to ask for a test ride of the model they are looking at. This story owns two links and one card on that page. It does not own the request form, the shop list, or the analytics events. Those sit on [BS-3801](https://brompton.atlassian.net/browse/BS-3801), [BS-3802](https://brompton.atlassian.net/browse/BS-3802), and [BS-3813](https://brompton.atlassian.net/browse/BS-3813).

David Tidy saved the acceptance criteria at 11:44 on 9 Oct 2026. At 15:42 the same day he added "and I can add more" to the model scenario (changelog `1180078`). At 17:04 he added the sticky-banner scenario (changelog `1180128`). The five scenarios now say:

- On a bike page in a market with participating shops, a "Test ride a Brompton" link shows under Add to cart, and tapping it scrolls to the test ride block.
- When the page has scrolled far enough for the product sticky banner to appear, the same link shows in that banner and also scrolls to the block.
- When the customer reaches Reviews & Questions, the test ride block sits directly above it. The block is the same as the article card.
- Tapping the block's button on the C Line page loads `/find-a-store/test-ride` with C Line pre-selected, and the customer can add more models.
- When the market has no participating shops, neither the link nor the block is shown.

The article card is defined on [BS-3810](https://brompton.atlassian.net/browse/BS-3810): a heading, body copy, and a "Test ride a Brompton" button from the VSF config, and the button opens `/find-a-store/test-ride`. VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system that stores per-market copy. Vue Storefront, also called Alokai, is the website that renders the bike page.

The parent feature's actively edited field is Feature Descriptions, last saved at 16:34 on 9 Oct 2026. Assumption A4 is still in that field: test ride entry points show in a market only when it has at least one shop flagged Test ride. The same edit kept customer-facing copy in the VSF config. The epic Story Description is the older snapshot.

Asitha Navaratne commented at 04:30 on 20 Oct 2026 with three questions, and there is no reply on the ticket. At 04:41 the same morning his Technical Analysis says the link should carry the bike type as a query parameter, the page should search stores with Store Type "Test Rides" and that bike type, and the sticky bar needs a click handler that redirects to the test ride page. Dev Total SPs on the ticket moved from 4 to 3 at 04:37.

### 1.2 How the Website Works Today (Codebase Reality)

The bike page is `/p/:id/:slug/` (`pages/Product/Product.vue`). It has no test ride link and it does not import the store finder. Find your nearest store goes to `/find-a-store` and pushes a Google Tag Manager event named `store_finder_click` with no product fields (`Product.vue:1006`). Google Tag Manager is the analytics tag layer.

When the bike can be bought, and it is not a subscription, Add to cart stays and Find your nearest store sits under it. A subscription product is one that has subscription plans (`Product.vue:864-865`), and that page hides the secondary store link. When the variant is out of stock, not marked always-in-stock, and a category on the product has the BigCommerce channel setting `DISPLAY_STORE_FINDER_CTA_FOR_OOS_PRODUCTS_{country}` equal to the string `true`, the store link replaces Add to cart. Channel settings are BigCommerce metafields on the sales channel, so each market can turn that treatment on or off. The country suffix is the second half of the locale, so `en-GB` looks up `_GB` (`Product.vue:889-893`).

```351:358:brompton-vsf/pages/Product/Product.vue
            <template v-if="!showStoreFinderOOS && !subscriptionProduct">
              <BrLink
                class='button button--secondary product__store-finder-cta product__store-finder-cta--secondary'
                link="/find-a-store"
                @link-click="storeFinderClickHandler"
              >
                {{ $t('Find your nearest store') }}
              </BrLink>
```

The sticky bar is `ProductStickyBar`, mounted only from this page. It is fixed at the top and appears after the customer scrolls past `.product__store-finder-cta`, or past `.product-subscription-form` on a subscription (`Product.vue:6`, `ProductStickyBar.vue:270-275`). The desktop menu is marked `desktop-only`. Its Reviews & Questions item scrolls. It does not navigate.

```28:32:brompton-vsf/components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue
      <li class="product-sticky-bar__menu-item">
        <BrButton
          class="button--pure"
          @click="menuItemClickHandler('reviews & questions', '.product__reviews-section')"
        >
```

`menuItemClickHandler` pushes `pdp_stickybar_click` and calls `scrollIntoViewPDP` (`ProductStickyBar.vue:261-267`). That helper uses `window.scrollTo` and subtracts the sticky bar height (`helpers/ui-helpers.ts:14-28`). A sticky call-to-action that carries a `link` is a `BrLink`, and `BrLink` always navigates after the click (`BrLink.vue:45-47`). On an out-of-stock bike both sticky actions are Find your nearest store with `link: '/find-a-store'` (`Product.vue:14-23`). On a phone the menu and the primary button sit in a `desktop-only` container. The phone bar shows the product name and the secondary button, which is marked `smartphone-only` (`ProductStickyBar.vue:14-18`, `:57`, `:129-147`).

Reviews & Questions is a heading inside `<div class="product__reviews-section">`. That div has no `id`. Tech specs render immediately above it (`Product.vue:398-413`).

The words beside the logo come from the product custom field `BRAND__Text`, read as `brandText` (`Product.vue:802`, `helpers/customFieldsMapper.ts:3`). The C Line product mock stores `C LINE` there, and the product name is `Mocked C Line Explore` (`tests/__mocks__/product/product.mock.ts:15` and `:1418-1419`). `customFieldsMapper.ts` has no key named Category. `productCategory` is the name of the last BigCommerce category on the product, used for breadcrumbs (`Product.vue:818-820`). The only on-page "is this a bike?" check is the JobRad widget: the parent category slug contains `bikes` (`Product.vue:879-883`). That parent is `product.categories[0]` (`composables/useCategory/index.ts:124-132`).

The nine line labels the form will offer live in `ATTRIBUTE_META_CONFIG`: A Line, C Line, P Line, G Line, T Line, Electric C Line, Electric P Line, Electric G Line, and Electric T Line (`composables/useStoreFinder/types/index.ts:39-49`). [BS-3802](https://brompton.atlassian.net/browse/BS-3802) reads a `model` query and pre-selects a known label, then lets the customer add more. An unknown or missing value shows Any model. There is no route named `/find-a-store/test-ride` on `dev`. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) creates that page. This story is build step 14 in the epic, after that page and after the model field.

```mermaid
flowchart LR
    PDP["Bike page /p/:id/:slug/"]
    Scroll["scrollIntoViewPDP"]
    Card["Card above Reviews"]
    Form["/find-a-store/test-ride?model="]
    PDP -->|"Test ride a Brompton link"| Scroll
    Scroll --> Card
    Card -->|"Block button"| Form
```

A store search on this site is Randem Retail's `GET /distance/nearby`, a 300-mile circle around one point. Randem Retail is the dealer directory. The first search uses one city per storefront, such as London for the UK and New York for the United States. Creating `useStoreFinder()` runs that default search during the server render and stores the filtered list in `sf_results` (`composables/useStoreFinder/index.ts:24-25` and `:63-76`). `sf_results` is an `ssrRef`, a value Nuxt 2 serialises from the server into the browser so Find a Store can reuse it. Nuxt 2 is the framework that draws the first HTML on the server. The product page does not call this composable today. Calling it from the product page would replace the list Find a Store is holding.

Salesforce, in this repository, logs in and reads a knowledge article. It does not return a shop list. The Test ride flag already arrives on each Randem shop as `Test_Ride__c`.

#### Key Existing Code Snippets

The brand line the page already shows:

```802:802:brompton-vsf/pages/Product/Product.vue
    const brandText = computed(() => findCustomField(product.value, customFieldsMapper.brandText)?.value);
```

The scroll the sticky bar already uses:

```14:28:brompton-vsf/helpers/ui-helpers.ts
export const scrollIntoViewPDP = (target) => {
  const el = document.querySelector(target) as HTMLElement | null;

  if (el) {
    let scrollTo = el.offsetTop;
    const stickyBar = document.querySelector(
      '.product-sticky-bar'
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The bike page already offers Find your nearest store, under Add to cart when the bike can be bought, and in place of Add to cart when the out-of-stock treatment is on. The sticky bar already scrolls to Reviews & Questions. The page does not load a shop list, and it has no test ride card.
- **Point 2 (What we are changing surgically)**: We add a "Test ride a Brompton" control under the purchase actions and another in the sticky bar. Both scroll to a card placed immediately above Reviews & Questions. The card is the article card: heading, body, and a button. The button opens `/find-a-store/test-ride` with the matched line on `model`, and [BS-3802](https://brompton.atlassian.net/browse/BS-3802) lets the customer add more lines.
- **Point 3 (What is blocked or needs PO confirmation)**: The last scenario hides the link and the card when the market has no participating shop. A search can say whether a participating shop sits within 300 miles of one city. It cannot say the whole country is empty. Until Product picks, the bike page shows the link and the card. The same choice is question 4 on [BS-3798](https://brompton.atlassian.net/browse/BS-3798) and question 1 on [BS-3799](https://brompton.atlassian.net/browse/BS-3799).

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses `scrollIntoViewPDP`, the sticky bar's existing menu click, `brandText` from `BRAND__Text`, and the nine line labels in `ATTRIBUTE_META_CONFIG`. The page and the "add more" control stay on [BS-3801](https://brompton.atlassian.net/browse/BS-3801) and [BS-3802](https://brompton.atlassian.net/browse/BS-3802). The card copy stays on [BS-3812](https://brompton.atlassian.net/browse/BS-3812).
- **Alternative we rejected & why**: David Tidy's sticky scenario, added at 17:04 on 9 Oct 2026, says the banner link scrolls to the block. The model scenario says the block's button loads the form. The Technical Analysis saved at 04:41 on 20 Oct 2026 sends that sticky click straight to the test ride page and searches for shops that sell this bike. Creating the store-finder composable on the product page runs a search immediately and overwrites the list Find a Store is showing. Product confirmed on 15 Oct 2026 that the test ride form asks for location permission. That prompt belongs on the form, once the customer has opened the request. These scenarios do not ask the bike page to request permission in order to show the link.
- **System invariants protected**: Shops still come from Randem Retail inside a 300-mile circle. Salesforce stays the knowledge-article client. Find your nearest store and `store_finder_click` stay. The product page does not write `sf_results`. A new click does not send the customer's email, phone, or name.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Asitha sized this with a redirect on the sticky link. Why are we scrolling?"***
   - **Your Answer**: The acceptance criteria still say both links scroll to the block. David added the banner scenario at 17:04 on 9 Oct 2026, changelog `1180128`, and he did not edit it when the Technical Analysis was written on 20 Oct. The block button is the control that opens `/find-a-store/test-ride`. Reviews & Questions in the sticky bar already scrolls through `scrollIntoViewPDP` (`ProductStickyBar.vue:28-32` and `:265-267`). A `BrLink` with a path always navigates (`BrLink.vue:45-47`), so the scroll controls are buttons, the same as that menu.
2. **Q: *"Category or Brand Text: which one is the model line?"***
   - **Your Answer**: The field the page already shows beside the logo is `BRAND__Text`, read as `brandText` (`Product.vue:802`). The C Line mock stores `C LINE` there, and the product name is `Mocked C Line Explore` (`product.mock.ts:15` and `:1418-1419`). `customFieldsMapper.ts` has no Category key. `productCategory` is the BigCommerce category name used for breadcrumbs (`Product.vue:818-820`). We match the product name and `BRAND__Text` to the nine labels. A value that contains the word electric and a line name maps to the Electric label, because `Electric C Line` is not a substring of `C LINE ELECTRIC`. If nothing matches, the button still opens the form and [BS-3802](https://brompton.atlassian.net/browse/BS-3802) shows Any model.
3. **Q: *"If this bike has no test ride shop nearby, do we hide the link, and do we ask for the customer's location?"***
   - **Your Answer**: The scenario and assumption A4 on the parent describe the market. Asitha's question was about this bike and about the customer's street. The dealer line flags mean the shop sells that range. The website has no count of demo bikes in the shop today. Product confirmed on 15 Oct 2026 that the test ride form asks for location permission. That prompt stays on the form. The bike page does not ask for it. Whether an empty search around the market's usual city hides the link is the open question. Until Product answers, the link and the card stay visible.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On a bike page in a market with participating shops, a "Test ride a Brompton" link shows under Add to cart and scrolls to the test ride block. | In stock, and not a subscription, Find your nearest store is a `BrLink` to `/find-a-store` under Add to cart (`Product.vue:351-358`). Out of stock with the category flag on, that link replaces Add to cart (`Product.vue:286-293` and `:889-893`). A subscription hides the secondary link (`Product.vue:864-865`). A `BrLink` navigates (`BrLink.vue:45-47`). | Feasible. The scroll helper already exists. | `pages/Product/Product.vue`. Do not put `product__store-finder-cta` on the new control. That class is the element the sticky bar watches (`Product.vue:6`), and `querySelector` returns the first match. Find your nearest store and `store_finder_click` stay. | On a bike page, add a button under the purchase actions that calls `scrollIntoViewPDP('#test-ride-block')`. When Add to cart has been replaced, the button sits under the store link that replaced it. A subscription bike still gets the button under the subscription form. An accessory, whose parent category slug does not contain `bikes` and whose name and brand text match no line, gets neither the button nor the card. | `GREEN` |
| **AC2** | When the sticky banner appears, a "Test ride a Brompton" link shows in the banner and scrolls to the block. | The bar appears after the watched element scrolls away (`ProductStickyBar.vue:270-275`). The desktop menu scrolls. The menu is `desktop-only` (`ProductStickyBar.vue:18`). The phone bar shows the name and the secondary button (`:129-147`). A CTA with `link` navigates. Menu clicks push `pdp_stickybar_click` (`:261-263`). | Feasible on desktop and on a phone if the new control is outside `desktop-only`. | `ProductStickyBar.vue` and `ProductStickyBar.spec.ts`. The menu scroll lock is `:146-156`. Link CTAs rendered as `<a href>` are `:218-228` and `:259-268`. Leave the primary and secondary CTA props as they are, including the out-of-stock Find your nearest store links. | Add a button, visible at both widths, that calls the same scroll helper with `#test-ride-block`. Do not give it an `href`. The dedicated test-ride analytics event belongs to [BS-3813](https://brompton.atlassian.net/browse/BS-3813). Reusing the menu handler would also push the existing `pdp_stickybar_click`. That event has no email, phone, or name. | `GREEN` |
| **AC3** | At Reviews & Questions, the test ride block, the same as the article card, sits directly above it. | Reviews is `.product__reviews-section` with no id (`Product.vue:406-413`). Tech specs sit above it (`:398-404`). The article card does not exist yet. [BS-3810](https://brompton.atlassian.net/browse/BS-3810) defines it as heading, body, and a button from config that opens the form. | Feasible as one card component placed before that div. | `Product.vue` and a new card molecule. [BS-3810](https://brompton.atlassian.net/browse/BS-3810) should render the same molecule. Copy keys belong to [BS-3812](https://brompton.atlassian.net/browse/BS-3812). | Insert the card immediately above `.product__reviews-section` with `id="test-ride-block"`. Heading, body, and button label come from the VSF config, with the UK English words this story already quotes when a key is missing. The button is the navigation. The two links above only scroll here. | `GREEN` |
| **AC4** | On the C Line page, the block button loads `/find-a-store/test-ride` with C Line pre-selected, and the customer can add more. | The page links to `/find-a-store` with no model (`Product.vue:289` and `:354`). The route does not exist. The product has a name and free-text `BRAND__Text`. It has no line enum. [BS-3802](https://brompton.atlassian.net/browse/BS-3802) reads `model` and pre-selects one of the nine labels. | Feasible once BS-3801 has created the route and BS-3802 reads the query. This story writes the query. "Add more" is the form control, not a second picker on the bike page. | The button's `href` only. Do not import `useStoreFinder` here. | Link to `/find-a-store/test-ride?model=C%20Line` when the name or `BRAND__Text` matches C Line. Match the longer Electric label when the text contains "electric" and the line name, so `C LINE ELECTRIC` becomes Electric C Line. Electric A Line has a logo (`useProduct/helpers/index.ts:182`) and is not one of the nine labels, so that bike opens the form on Any model. Ship this button after BS-3801, or the path 404s. | `GREEN` |
| **AC5** | When the market has no participating shops, neither the link nor the block is shown. | Randem answers "no shop inside this 300-mile circle". The default centre is one city per storefront. `useStoreFinder()` writes `sf_results` and runs that search on creation (`useStoreFinder/index.ts:28-49` and `:63-76`). A missing lat/lng clears results and does not call Randem (`:28-32`). The geolocation prompt is `StoreFinderForm.vue:222-233`. Assumption A4 is still in Feature Descriptions at 16:34 on 9 Oct 2026. The same rule is the last scenario on [BS-3799](https://brompton.atlassian.net/browse/BS-3799). | The literal country-wide hide is not feasible from this search. Hiding when the usual city's circle is empty is feasible and will hide shops that sit outside that circle. | A new helper must not call `useStoreFinder.search`, because that writes `sf_results`. Do not change `getFilteredStores` or `helpers.spec.ts:236-267` and `:359-382`. | Question 1. If Product is silent, show the link and the card on every bike page. The form page still explains an empty local search. Do not filter visibility by this bike's dealer flag. Do not prompt for location on the bike page. The form prompt is [BS-3803](https://brompton.atlassian.net/browse/BS-3803), confirmed by Product on 15 Oct 2026. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Links scroll, the card button navigates**: David Tidy, 9 Oct 2026 17:04, changelog `1180128`, added the sticky scenario with "scrolls to the test ride block". The model scenario, extended at 15:42 the same day (changelog `1180078`), says the block's button loads the form. The Technical Analysis at 04:41 on 20 Oct describes a redirect. The acceptance criteria were not edited that day. Scroll controls are buttons. The card button is the link.
- **The block is the article card, not the form and map**: The scenario says "the same as the article card". [BS-3810](https://brompton.atlassian.net/browse/BS-3810) is heading, body, and a button that opens `/find-a-store/test-ride`. Asitha's 04:30 question about embedding the form, and about splitting that form into another ticket, is already answered by those two scenarios. The form remains [BS-3801](https://brompton.atlassian.net/browse/BS-3801).
- **Brand text, not a Category custom field**: `customFieldsMapper.ts:1-15` has `BRAND__Text` and has no Category key. The C Line mock value is `C LINE` (`product.mock.ts:1418-1419`). The product name in that mock is `Mocked C Line Explore` (`:15`). Asitha's 04:30 question names two custom fields. The second name is the BigCommerce category used for breadcrumbs (`Product.vue:818-820`). Matching uses the product name and `BRAND__Text`, with an electric token so `C LINE ELECTRIC` does not become C Line. [BS-3802](https://brompton.atlassian.net/browse/BS-3802) already owns "add more" and Any model for an unknown value.
- **Visibility is the market, not this bike's line, and the bike page does not ask for location**: The scenario says the market has no participating shops. Feature Descriptions A4, saved 16:34 on 9 Oct 2026, says the same. Dealer flags such as `C_Line_Dealer__c` mean the shop sells that range (`types/index.ts:14-23`). Product confirmed on 15 Oct 2026 that the test ride form asks for location permission and shows the browser prompt. That decision is [BS-3803](https://brompton.atlassian.net/browse/BS-3803). It does not move the prompt onto the bike page. Find a Store still prompts only after its own location button (`StoreFinderForm.vue:222-233`).
- **Out of stock and subscription bikes still show the link**: The scenario says a bike page in a market with participating shops. It does not say the link exists only while Add to cart is on screen. When the store link has replaced Add to cart, the test ride button sits under that store link. A subscription bike gets it under the subscription form.
- **Accessories stay plain**: The page's existing bike check is a parent category slug containing `bikes` (`Product.vue:879-883`). A page that matches one of the nine labels is also treated as a bike page. Anything else gets no link and no card.
- **Do not mount `useStoreFinder` on the product page**: Creating it runs the default search and writes `sf_results` (`useStoreFinder/index.ts:63-76`). Find a Store and the map read that list. A market check, if Product later asks for one, uses a separate call that does not write `sf_results`.
- **Analytics wait for BS-3813**: This story does not add a new dataLayer event. The existing sticky click event has no personal data. [BS-3813](https://brompton.atlassian.net/browse/BS-3813) names the PDP link and the PDP block as sources.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Whole-market empty check (AC5, assumption A4)**: The scenario hides the link and the card when the market has no participating shop. Randem answers "no participating shop within 300 miles of this point". It does not answer "this country has none". Question 1. This is the same decision as question 4 on [BS-3798](https://brompton.atlassian.net/browse/BS-3798) and question 1 on [BS-3799](https://brompton.atlassian.net/browse/BS-3799).

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The sticky redirect in the Technical Analysis contradicts the acceptance criteria, and the acceptance criteria are the requirement. The filter-versus-interest conflict on [BS-3802](https://brompton.atlassian.net/browse/BS-3802) does not change this page: the button passes one line, and the form lets the customer add more.

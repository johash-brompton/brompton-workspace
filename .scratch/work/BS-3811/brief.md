# BS-3811 — PDP: test ride block and link under Add to cart (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (pending developer grill item P1) (`5` GREEN / `0` RED Requirements)
> **Jira**: [BS-3811](https://brompton.atlassian.net/browse/BS-3811) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `81ca1423` (`HEAD` and `origin/dev` match, fetched 7 Nov 2026). The files this brief cites did not change since `0a068e28`, so every line number below still holds.
> **Jira Sync**: 7 Nov 2026. The block scenario is struck, Asitha Navaratne's three questions are answered, and the market-hide scenario follows the BS-3799 decision. Details are in Bucket A.

Randem Retail was not called live while writing this brief. The search shape below is what the website code sends.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A shopper on a bike product page (the page the team calls a PDP) should be able to ask for a test ride of the model they are looking at. This story now owns two links on that page: one under the purchase actions and one in the sticky banner. It does not own the request form, the shop list, the article card, or the analytics events. Those sit on [BS-3801](https://brompton.atlassian.net/browse/BS-3801), [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3813](https://brompton.atlassian.net/browse/BS-3813).

David Tidy saved the acceptance criteria at 11:44 on 9 Oct 2026. He added the sticky-banner scenario at 17:04 the same day (changelog `1180128`). At 10:15 on 21 Oct 2026 he struck through the "Test ride block" scenario (changelog `1186454`). That was 16 seconds after the comment that scrapped the block. The scenarios that remain say:

- On a bike page, a "Test ride a Brompton" link shows under Add to cart. The text still says tapping it scrolls to the test ride block.
- When the page has scrolled far enough for the product sticky banner to appear, the same link shows in that banner. The text again says it scrolls to the block.
- Tapping the control on the C Line page loads `/find-a-store/test-ride` with C Line pre-selected, and the customer can add more models. The text says "the block's button".
- When the market has no participating shops, neither the link nor the block is shown.

The block no longer exists, so the scroll wording and the "block's button" wording have no target. Asitha Navaratne's Technical Analysis, last saved at 10:37 on 22 Oct 2026 (changelog `1187283`), says the links redirect to the test ride page with the bike type as a query parameter and that the sticky bar needs a click handler for that redirect. The two links are therefore the controls that open the form.

Asitha asked three questions at 04:30 on 20 Oct 2026. A reply on the ticket at 10:14 on 21 Oct, recorded under Asitha's name, says: use Category; the block "will be scrapped"; and David would request an API from Randem Retail for the availability question. Randem Retail is the dealer directory behind the shop list. Story Points moved to 5 at 08:40 UTC on 4 Nov, Dev Total SPs is 3, and QA Total SPs is 1.5. Those are sizing fields and change no requirement.

The parent feature's Feature Descriptions field was edited again after the first brief. It still holds assumption A4: test ride entry points show in a market only when it has at least one shop flagged Test ride. The newer BS-3799 decision in Bucket A overrides A4. Vue Storefront, also called Alokai, is the website that renders the bike page. VSF config is the Bloomreach document `vue-storefront/config`, which holds per-market copy.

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

The sticky bar is `ProductStickyBar`, mounted only from this page. It is fixed at the top and appears after the customer scrolls past `.product__store-finder-cta`, or past `.product-subscription-form` on a subscription (`Product.vue:6`, `ProductStickyBar.vue:270-275`). The desktop menu is marked `desktop-only`. On a phone the bar shows the product name and the secondary button, which is marked `smartphone-only` (`ProductStickyBar.vue:14-18`, `:57`, `:129-147`). A call-to-action that carries a `link` is a `BrLink`, and `BrLink` always navigates after the click (`BrLink.vue:45-47`). On an out-of-stock bike both sticky actions are Find your nearest store with `link: '/find-a-store'` (`Product.vue:14-23`).

The bike type needs a source. The words beside the logo come from the product custom field `BRAND__Text`, read as `brandText` (`Product.vue:802`, `helpers/customFieldsMapper.ts:3`). `customFieldsMapper.ts` has no key named Category, and the C Line product mock has no Category custom field, so the Category that Product chose on 21 Oct 2026 is not mapped in the code or in the mock. `productCategory` is the name of the last BigCommerce category on the product, used for breadcrumbs (`Product.vue:818-820`). The only on-page "is this a bike?" check is the JobRad widget: the parent category slug contains `bikes` (`Product.vue:879-883`). That parent is `product.categories[0]` (`composables/useCategory/index.ts:124-132`). Which Category field the developer reads is a check against a live BigCommerce product, not a Product question, and it is written down in Bucket A.

The nine line labels the form will offer live in `ATTRIBUTE_META_CONFIG`: A Line, C Line, P Line, G Line, T Line, Electric C Line, Electric P Line, Electric G Line, and Electric T Line (`composables/useStoreFinder/types/index.ts:39-49`). [BS-3802](https://brompton.atlassian.net/browse/BS-3802) reads a `model` query and pre-selects a known label, then lets the customer add more. An unknown or missing value shows Any model. There is no route named `/find-a-store/test-ride` on `dev`. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) creates that page. This story is build step 14 in the epic, after that page and after the model field.

```mermaid
flowchart LR
    PDP["Bike page /p/:id/:slug/"]
    Link["Link under purchase actions"]
    Sticky["Link in sticky banner"]
    Form["/find-a-store/test-ride?model="]
    PDP --> Link
    PDP --> Sticky
    Link -->|"navigates"| Form
    Sticky -->|"navigates"| Form
```

A store search on this site is Randem Retail's `GET /distance/nearby`, a 300-mile circle around one point. The first search uses one city per storefront, such as London for the UK and New York for the United States. Creating `useStoreFinder()` runs that default search during the server render and stores the filtered list in `sf_results` (`composables/useStoreFinder/index.ts:24-25` and `:63-76`). `sf_results` is an `ssrRef`, a value Nuxt 2 serialises from the server into the browser so Find a Store can reuse it. Nuxt 2 is the framework that draws the first HTML on the server. The product page does not call this composable today. Calling it from the product page would replace the list Find a Store is holding. Asitha's analysis suggests `useStoreFinder` for a per-bike availability check. That check is not part of this story any more, as Bucket A explains.

Salesforce, in this repository, logs in and reads a knowledge article. It does not return a shop list. The Test ride flag already arrives on each Randem shop as `Test_Ride__c`.

#### Key Existing Code Snippets

The brand line the page already shows:

```802:802:brompton-vsf/pages/Product/Product.vue
    const brandText = computed(() => findCustomField(product.value, customFieldsMapper.brandText)?.value);
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The bike page already offers Find your nearest store, under Add to cart when the bike can be bought, and in place of Add to cart when the out-of-stock treatment is on. The sticky bar already has links and a phone layout. The page does not load a shop list, and it has no test ride link.
- **Point 2 (What we are changing surgically)**: We add a "Test ride a Brompton" `BrLink` under the purchase actions and another in the sticky bar. Both open `/find-a-store/test-ride` with the matched line on `model`, and [BS-3802](https://brompton.atlassian.net/browse/BS-3802) lets the customer add more lines. There is no card and no scroll target on the bike page.
- **Point 3 (What is settled by a sibling)**: The market-wide hide is gone. Kamil Stepien removed it on [BS-3799](https://brompton.atlassian.net/browse/BS-3799) at 08:55 UTC on 3 Nov 2026 and David struck that scenario at 09:44 UTC. The links show on every bike page in every market. David's Randem Retail API request, from the 21 Oct reply, is a possible later change and not part of this story.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The links reuse `BrLink`, the sticky bar's existing call-to-action layout, the bike check on the page, and the nine line labels in `ATTRIBUTE_META_CONFIG`. [BS-3802](https://brompton.atlassian.net/browse/BS-3802) exports `matchModelLineFromText`. The form and the "add more" control stay on [BS-3801](https://brompton.atlassian.net/browse/BS-3801) and [BS-3802](https://brompton.atlassian.net/browse/BS-3802). Copy stays on [BS-3812](https://brompton.atlassian.net/browse/BS-3812).
- **Alternative we rejected & why**: Asitha's analysis searches shops for the bike type from the product page. Creating the store-finder composable there runs a search at once and overwrites the list Find a Store is showing. With the market hide removed there is nothing for that search to decide. Product confirmed on 15 Oct 2026 that the test ride form asks for location permission. That prompt belongs on the form, so the bike page never asks for it.
- **System invariants protected**: Shops still come from Randem Retail inside a 300-mile circle. Salesforce stays the knowledge-article client. Find your nearest store and `store_finder_click` stay. The product page does not write `sf_results`. A new click does not send the customer's email, phone, or name.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"The acceptance criteria still say the link scrolls to the block. Why are we redirecting?"***
   - **Your Answer**: David struck the block scenario at 10:15 on 21 Oct 2026 (changelog `1186454`), right after the reply that said the block "will be scrapped". The block was the scroll target and the button that opened the form. With it gone, the links are the only controls left, and Asitha's analysis of 22 Oct sends them to the test ride page. The scroll sentence in the first two scenarios and the "block's button" in the model scenario were not edited. David can tidy those at his next edit. They need no new question.
2. **Q: *"Category or Brand Text: which one is the model line?"***
   - **Your Answer**: Product answered "going ahead with category" on 21 Oct 2026, and Asitha's analysis of 22 Oct dropped the Brand Text lines. The code has no Category custom field mapped (`customFieldsMapper.ts:1-15`), and the C Line mock has none. At build time the developer reads a live bike's custom fields in BigCommerce to learn the real key. If the key is not there, the product name and `BRAND__Text` are the fallback. `matchModelLineFromText` from [BS-3802](https://brompton.atlassian.net/browse/BS-3802) maps the text to one of the nine labels, longest first, so `C LINE ELECTRIC` does not become C Line. A value that matches nothing opens the form on Any model.
3. **Q: *"Do we hide the link when this bike has no test ride shop nearby, and do we ask for the customer's location?"***
   - **Your Answer**: No on both. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) removed the market hide on 3 Nov 2026, so the links show everywhere. A per-bike check would need the Randem Retail API David said he would request, and no such API exists on the ticket. The location prompt stays on the form (confirmed 15 Oct 2026).

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `81ca1423`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | A "Test ride a Brompton" link shows under Add to cart on a bike page. The text says tapping it scrolls to the test ride block. | In stock, and not a subscription, Find your nearest store is a `BrLink` to `/find-a-store` under Add to cart (`Product.vue:351-358`). Out of stock with the category flag on, that link replaces Add to cart (`Product.vue:286-293` and `:889-893`). A subscription hides the secondary link (`Product.vue:864-865`). A `BrLink` navigates (`BrLink.vue:45-47`). | Feasible. | `pages/Product/Product.vue`. Do not put `product__store-finder-cta` on the new control. That class is the element the sticky bar watches (`Product.vue:6`), and `querySelector` returns the first match. Find your nearest store and `store_finder_click` stay. | The block is scrapped (comment 21 Oct 10:14, strike at 10:15), so the link is a `BrLink` to `/find-a-store/test-ride?model=<line>`. When Add to cart has been replaced, it sits under the store link that replaced it. A subscription bike gets it under the subscription form. An accessory, whose parent category slug does not contain `bikes` and whose Category, name, and brand text match no line, gets no link. | `GREEN` |
| **AC2** | When the sticky banner appears, a "Test ride a Brompton" link shows in the banner. The text says it scrolls to the block. | The bar appears after the watched element scrolls away (`ProductStickyBar.vue:270-275`). The desktop menu is `desktop-only` (`:18`). The phone bar shows the name and the secondary button (`:129-147`). A CTA with `link` navigates. | Feasible on desktop and on a phone if the new link is outside `desktop-only`. | `ProductStickyBar.vue` and `ProductStickyBar.spec.ts`. The menu scroll lock is `:146-156`. Leave the primary and secondary CTA props as they are, including the out-of-stock Find your nearest store links. | Add a `BrLink`, visible at both widths, to the same `model` URL as AC1. Asitha's analysis says the bar can take the line from the product or as a prop from the page, and a prop from the page avoids matching twice. The click event belongs to [BS-3813](https://brompton.atlassian.net/browse/BS-3813). | `GREEN` |
| **AC3** | ~~Test ride block above Reviews & Questions, same as the article card.~~ | Struck through by David Tidy at 10:15 on 21 Oct 2026. Reviews is `.product__reviews-section` with no id (`Product.vue:406-413`). | Nothing to build. | None. Neither the card molecule nor the `id="test-ride-block"` anchor is created here. | Removed from scope. [BS-3810](https://brompton.atlassian.net/browse/BS-3810) keeps its own article card. | `GREEN` |
| **AC4** | Tapping the control on the C Line page loads `/find-a-store/test-ride` with C Line pre-selected, and the customer can add more. | The page links to `/find-a-store` with no model (`Product.vue:289` and `:354`). The route does not exist. [BS-3802](https://brompton.atlassian.net/browse/BS-3802) reads `model` and pre-selects one of the nine labels. | Feasible once BS-3801 has created the route and BS-3802 reads the query. This story writes the query. "Add more" is the form control. | The links' `href` only. Do not import `useStoreFinder` here. | Link to `/find-a-store/test-ride?model=C%20Line` when the Category value matches C Line. Use `matchModelLineFromText` from BS-3802. Electric A Line has a logo (`useProduct/helpers/index.ts:182`) and is not one of the nine labels, so that bike opens the form on Any model. Ship this after BS-3801, or the path 404s. | `GREEN` |
| **AC5** | When the market has no participating shops, neither the link nor the block is shown. | Randem answers "no shop inside this 300-mile circle". It cannot say a whole country is empty. `useStoreFinder()` writes `sf_results` on creation (`useStoreFinder/index.ts:63-76`). | The literal country-wide hide is not feasible and is no longer asked for. | None. No Randem call is added to the product page. | Show the links on every bike page in every market. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) removed the same rule (Kamil Stepien, 3 Nov 2026 08:55 UTC; David struck it at 09:44 UTC). The form page shows the 300-mile message when its own search is empty. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Link text is code text (BS-3812#C2, 22 Nov 2026)**: BS-3812 changed its contract C2. Bloomreach has no `testRideFormConfig` property for the call-to-action label, so "Test ride a Brompton" stays code text in this story and `useTestRideCopy().text('ctaLabel')` is not called. This story no longer waits for BS-3812. The acceptance criteria already name that text, so no requirement moved and no Product question is needed. When a field appears, BS-3812's row names it and this story wires it then.
- **BS-3812#C2 reworded (3 Dec 2026)**: BS-3812's grill G3 found that the sheet v1.9 places the call-to-action labels and bar copy in a Bloomreach Engage weblayer, with no wording yet. The row still says there is no `testRideFormConfig` field and no `$t` key, and that this story does not call `useTestRideCopy`, so the code text "Test ride a Brompton" stands and no requirement moved. Which PDP element, if any, is that weblayer is left to this story's own refinement. The acceptance criteria name the two links, so they stay the requirement. The open decision is in `grill-log.md` as pending.
- **Jira re-read (7 Dec 2026)**: The acceptance criteria and Story Notes hashes moved, but the ticket's `updated` stamp is still 18 Nov 2026 and the criteria text matches the scenarios above, so the hash change is a normalisation difference and no scenario changed. Priority is Could (David Tidy, 18 Nov), which changes no requirement.
- **Block scrapped (21 Oct 2026)**: The reply at 10:14 on 21 Oct says "This will be scrapped" for the test ride block, and David Tidy struck the scenario at 10:15 (changelog `1186454`). Asitha's question 2 about embedding the form is closed. There is no card, no anchor, and no scroll on the bike page.
- **Links redirect**: The first two scenarios still say the link scrolls to the block, and the model scenario still says "the block's button". The text was not edited after the strike. Asitha's analysis of 22 Oct says the links redirect with the bike type as a query parameter. The links navigate to `/find-a-store/test-ride?model=`. David can tidy the wording at his next edit.
- **Category is the bike type source (21 Oct 2026)**: The reply says "Going ahead with category". The code has no Category custom field in the mapper or the mock. At build time the developer finds the key on a live BigCommerce bike. If it is absent, the product name and `BRAND__Text` are the fallback. This is a developer check, not a Product question. The earlier brief chose `BRAND__Text` from the code. The Product decision replaces it.
- **No market hide (BS-3799, 3 Nov 2026)**: Kamil Stepien commented on BS-3799 at 08:55 UTC on 3 Nov and David Tidy struck that story's market-hide scenario at 09:44 UTC. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) states that BS-3811 shows in every market and needs its own sync. This story's last scenario is not struck on BS-3811 and assumption A4 is still in Feature Descriptions. The newer, more specific decision on the shared rule wins. This is the same rule that was question 1 here. David's 21 Oct note that he would request a Randem Retail API for availability is a later possibility. No API is named on the ticket.
- **The bike page does not ask for location, and the search stays off the page**: Product confirmed on 15 Oct 2026 that the test ride form asks for location permission. That decision is [BS-3803](https://brompton.atlassian.net/browse/BS-3803). Creating `useStoreFinder` on the product page runs the default search and writes `sf_results` (`useStoreFinder/index.ts:63-76`), so the analysis suggestion to use it here is dropped.
- **Out of stock and subscription bikes still show the link**: When the store link has replaced Add to cart, the test ride link sits under it. A subscription bike gets it under the subscription form.
- **Accessories stay plain**: The page's bike check is a parent category slug containing `bikes` (`Product.vue:879-883`). A page whose Category matches one of the nine labels is also a bike page. Anything else gets no link.
- **Analytics wait for BS-3813**: This story adds no dataLayer event. [BS-3813](https://brompton.atlassian.net/browse/BS-3813) names the PDP link as a source. Its spec still lists a PDP block source from this story, which no longer exists, so BS-3813 needs its own sync.
- **Sizing fields**: Story Points 5, Dev Total SPs 3, QA Total SPs 1.5, and the move to Ready for Sprint Planning on 3 Nov change no requirement. Ranking edits are noise.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None. The whole-market empty check was the only item, and [BS-3799](https://brompton.atlassian.net/browse/BS-3799) removed that rule.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The scroll wording in the acceptance criteria contradicts the struck block and the Technical Analysis. The newer strike and the 22 Oct analysis settle it.

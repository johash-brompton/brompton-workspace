# BS-3813 — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: `M` (2.0 SP)
> **Names**: bar (the sticky Test ride bar), tab (the minimised bar), article card, PDP link, PDP block, shop panel (the Book a test ride button on a shop page), Request sent sheet.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### composables\useGTM\events\index.ts
- These changes land once BS-3805, BS-3807, BS-3808, BS-3809, BS-3810, and BS-3811 are merged, because the call sites sit in files those stories create
- Currently the file ends with **buildCtaClickEvent** in lines 304 to 309, so the builders can be added below it
  - **buildTestRideCtaClickEvent** (source, pageType, storefront) returning `event: 'test_ride_cta_click'` with `source`, `page_type`, and `storefront`
  - **buildTestRideBarImpressionEvent** (pageType, storefront) returning `event: 'test_ride_bar_impression'` with `page_type` and `storefront`
  - **buildTestRideBarActionEvent** (action, pageType, storefront) returning `event: 'test_ride_bar_action'`, `action`, `page_type`, and `storefront`
    - `action` is `minimise` or `restore`
- **buildTestRideRequestSubmittedEvent** (storeId, models, storefront) can be added returning `event: 'test_ride_request_submitted'` with `store_id`, `models`, and `storefront`
- The `source` values should be limited to `sticky_bar`, `article_card`, `pdp_link`, `pdp_block`, and `store_finder`
- The `page_type` values should be limited to `home`, `article`, `product`, `store_finder`, and `other`
- **buildCtaClickEvent** and every other existing builder will have to be maintained as-is

### composables\useGTM\helpers\index.ts
- **getTestRidePageType** (routeName, path) can be added as a new export after the last current export in the file, returning `article` for *blog-article*, `product` for *product*, `store_finder` for *store-finder* and *store-finder-details*, `home` for the catch-all *all* at `/`, `article` for every other *all* path, and `other` otherwise
  - **Assumption**: the bar and the article card only appear on home and articles, so a catch-all page that is not `/` is an article. If BS-3808 or BS-3810 ships its own page classifier, that one should be reused and this export dropped
- **buildBreadcrumbsByCategoryURL** and the other current exports will have to be maintained as-is

### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.vue
- Currently **bookTestRideClickHandler** pushes only `cta_click` in line 145, so a second **dataLayerPush** of **buildTestRideCtaClickEvent** with `store_finder`, `store_finder`, and the storefront name can be added directly after it
  - The storefront name is *useContext* `$bigcommerce.config.storefrontConfig.name`, the same way **StoreFinderForm.vue** reads it. **useContext** should be called in setup and the name read inside the handler, because the existing spec mounts without that context and has no click test today
- The other click handlers and the Book a test ride form flow will have to be maintained as-is

### components\brompton\molecules\TestRideStickyBar\TestRideStickyBar.vue
- This file is created by BS-3808 and extended by BS-3809, so these changes land once both stories are merged. **Assumption**: **TestRideStickyBar** is the working name, as in BS-3809
- The click handler of the Test ride a Brompton button should call **dataLayerPush** with **buildTestRideCtaClickEvent** using `sticky_bar`
- The minimise button handler should push **buildTestRideBarActionEvent** with `minimise`, and the tab handler should push it with `restore`, and the tab should not push a CTA click
- A plain `impressedPath` variable (not *ssrRef*) can be added, and a function called from **onMounted** and from a watcher on the route path and the minimised state should push **buildTestRideBarImpressionEvent** once per path
  - The function returns without pushing while the tab is shown, so a page that opens minimised sends its impression when the visitor restores the bar
  - It also returns without pushing while the bar is hidden by the BS-3808 route rule or the BS-3810 article gate
- The bar layout, the link to `/find-a-store/test-ride`, and the `testRideBarMinimised` session key will have to be maintained as-is

### components\brompton\molecules\TestRideArticleCard\TestRideArticleCard.vue
- This file is created by BS-3810, so these changes land once that story is merged. **Assumption**: **TestRideArticleCard** is a working name, and only this path changes if BS-3810 names it otherwise
- The click handler of its Test ride a Brompton button should push **buildTestRideCtaClickEvent** with `article_card`
- The card layout and copy keys will have to be maintained as-is

### pages\Product\Product.vue
- This page gains the PDP link from BS-3811, so these changes land once that story is merged
- The click handler of the link under Add to cart and of the same link in the product sticky banner should push **buildTestRideCtaClickEvent** with `pdp_link` and `product`
- **storeFinderClickHandler** and its `store_finder_click` push will have to be maintained as-is

### components\brompton\molecules\TestRideProductBlock\TestRideProductBlock.vue
- This file is created by BS-3811, so these changes land once that story is merged. **Assumption**: **TestRideProductBlock** is a working name, and only this path changes if BS-3811 names it otherwise
- The click handler of the block's Test ride a Brompton button should push **buildTestRideCtaClickEvent** with `pdp_block` and `product`

### pages\TestRide\TestRide.vue
- This file is created by BS-3801 and receives the `request-sent` handler from BS-3807, so these changes land once both stories are merged
- Directly after the handler calls **presentTestRideConfirmation**, **dataLayerPush** should be called with **buildTestRideRequestSubmittedEvent**, the shop's `locationId`, the model string shown on the Request sent sheet (`Any model` included), and the storefront name
  - A failed send emits no `request-sent`, so no event is pushed
- **StoreFinderBTRF.vue** and its `book_a_test_ride_form` push in lines 242 to 253 will have to be maintained as-is, so the old overlay keeps its hashed email, hashed phone, and shop email

### tests\unit\composables\useGTM\events.spec.ts
- This new spec should follow `helpers.spec.ts` in the same folder
- A test can be added that checks each of the four builders returns exactly the keys above for one set of inputs
- A test can be added that checks the submission event has no key named `email`, `hashed_em`, `hashed_phone_no`, or `dealer_email`, and that `store_id` equals the `locationId` passed in

### tests\unit\composables\useGTM\helpers.spec.ts
- A test can be added that checks **getTestRidePageType** returns `home`, `article`, `article`, `product`, `store_finder`, and `other` for (*all*, `/`), (*all*, `/guides/x`), (*blog-article*, `/blog/a`), (*product*, `/p/1/x/`), (*store-finder-details*, `/find-a-store/stores/9`), and (`null`, `/`)

### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.spec.ts
- A test can be added that checks a click on Book a test ride calls **dataLayerPush** twice, first with `cta_click` and `book test ride`, then with `test_ride_cta_click`, `store_finder`, `store_finder`, and `Spain`

### components\brompton\molecules\TestRideStickyBar\TestRideStickyBar.spec.ts
- A test can be added that checks a click on the Test ride a Brompton button pushes `test_ride_cta_click` with `sticky_bar` and `home`
- A test can be added that checks two runs of the impression function on the same path push one `test_ride_bar_impression`, and a route change to `/blog/a` pushes a second with `article`
- A test can be added that checks mounting with `testRideBarMinimised` set to `1` pushes no impression, and clicking the tab then pushes `restore` followed by one impression
- A test can be added that checks the minimise button pushes `minimise` and the tab pushes `restore` with no `test_ride_cta_click`

### components\brompton\molecules\TestRideArticleCard\TestRideArticleCard.spec.ts
- A test can be added that checks one click pushes one `test_ride_cta_click` with `article_card` and `article`
- The same kind of test can be added to the specs of the PDP link and the PDP block, checking `pdp_link` and `pdp_block` with `product`

### pages\TestRide\TestRide.spec.ts
- A test can be added that checks `request-sent` with `locationId` `L1` and models `C Line` pushes `test_ride_request_submitted` with `store_id` `L1` after the confirmation flag is true
- A test can be added that checks no `test_ride_request_submitted` is pushed when the form does not emit `request-sent`
- A manual check with `NODE_ENV=production` and `window.dataLayer` open is needed, because **@nuxtjs/gtm** is disabled in every other environment and Jest cannot show the Google Tag Manager container
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | Two shared GTM files and a new spec, plus one-line pushes in six sibling files (shop panel, bar, article card, PDP link, PDP block, request page) and their specs. Each push is small, but the specs and the unshipped file names add reading time. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No markup or styling. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach field. The Google Tag Manager container mapping sits outside the repository. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | The impression flag must stay browser-only and reset per path, and the shop panel edit sits in a component shared by two routes. |
| **Total → Tier** | **`2.0` → `M`** | The Jira field says `1.0` (Asitha Navaratne, 15 Oct 2026). That figure fits the builders alone, not six call sites. |

- **Why this size**: The new code is five small pure functions, and most of the time goes to six call sites in files other stories create, each with a test that needs that story's mount setup. The browser-only impression guard adds half a point.
- **Sizing comparisons**: `BS-1461 (1.5 SP — add missing translations to the VSF language file for Find a Store)` is a finished story that touched several files with one-line edits. `BS-3805 (2.0 SP — send the test ride request email to the shop)` is a sibling of similar test effort, named only as a size reference.
- **Merge-alone check**: If this story merged before its siblings, only the shop panel click and the builders would work. `/implement-ticket` should start after BS-3801, BS-3805, BS-3807, BS-3808, BS-3809, BS-3810, and BS-3811 merge.
- **AI Agent Spec**: `.scratch/work/BS-3813/agent-tech-spec.md`

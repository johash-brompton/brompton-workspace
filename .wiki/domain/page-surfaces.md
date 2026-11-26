---
category: domain
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@0a068e28
verifiedOn: 2026-10-27
status: current
tickets:
  - "[[BS-1461]]"
  - "[[BS-3801]]"
  - "[[BS-3811]]"
  - "[[BS-3622]]"
systems:
  - "[[Algolia]]"
  - "[[BigCommerce]]"
  - "[[Bloomreach CMS]]"
  - "[[Bloomreach Engage]]"
  - "[[CycleScheme]]"
  - "[[JobRad]]"
  - "[[Salesforce Knowledge]]"
---
# Home, PLP, and article surfaces

> **Verified**: `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`). Page routes re-read 2026-10-21. The page-hero banner, hero height, and page-width shells were re-read 2026-10-27 on `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6` (`b2a1d1b604e6119973a0c876af2dc6c983583105`). Those files match the parent commit `0a068e28`.
> **Scope**: Where a site-wide bar or an in-article card would sit, and what product data exists for a model-line pre-select. Store search and the booking overlay stay in [find-a-store.md](find-a-store.md) and [book-a-test-ride.md](book-a-test-ride.md).

Bloomreach CMS (the content system that stores page components) supplies most marketing blocks. Vue Storefront renders them. There is no Vue chat-widget component in this repository.

## Routes

There is no `pages/index.vue`. `/` is the catch-all route `/*` named `all`, which renders `pages/_.vue` (`nuxt.config.js:232-234`). That page mounts Bloomreach container `dynamic-page-container` (`pages/_.vue:1-2`).

Product listing pages are `/c/:slug_1/...` and render `pages/Category/Category.vue` (`nuxt.config.js:162-164`). The product page is `/p/:id/:slug/` (`nuxt.config.js:157-159`). Blog articles are `/blog/:article` and render `pages/BlogArticle.vue` (`nuxt.config.js:188-189`). Guide-style URLs that are not those explicit routes fall through to `pages/_.vue`.

`layouts/default.vue` wraps ordinary pages: `Header`, Bloomreach `body-top-container`, `<Nuxt />`, then `footer-shared` and `footer` (`layouts/default.vue:3-17`). Those nodes sit inside `<br-page v-if="content">` (`:3`). `content` starts null (`:94`) and is assigned from Bloomreach `initialize` during server render (`:128-133`). No route name removes the header or the footer. When that ref is set, a new page still gets both. A bar that must appear on Home and on listing pages belongs in this layout, or in a Bloomreach container those pages already mount. A bar that must appear only on one page belongs in that page file.

The layout folder has two files, `layouts/default.vue` and `layouts/error.vue`. No page sets `layout`, so there is no `blank` layout. Nuxt uses `default` for ordinary routes. The error page does not mount `Header` or the modals from `default.vue`. Its non-404 Back button calls `router.go(-1)` (`layouts/error.vue:43-47`).

## Banners that already exist

No Vue file hardcodes a test-ride black bar, and none links to `/find-a-store/test-ride`. That path is not a route on `dev`. BS-3801's PR #1830 (open on 2026-11-25, `brompton-vsf` @ `7bb3969e`) registers it and reuses the `PageHero` organism there with a picture from the `testRideFormConfig` config group instead of a CMS page component ([book-a-test-ride.md](book-a-test-ride.md), 2026-11-25 stow note).

- **USP banner** (`components/cms/page/USPBanner.vue` mapped as `vuestorefront:USPBannerMain` in `RenderContent.vue:54`). The molecule `components/brompton/molecules/USPBanner/USPBanner.vue` is a normal-flow bar. Background colour comes from the CMS document (`USPBanner.vue` passes `backgroundColour`). It is not `position: fixed`. Links are CMS link objects, not a test-ride URL in code.
- **PLP hero** (`components/cms/page/BannerPLP.vue`, molecule `components/brompton/molecules/BannerPLP`). Image and heading props only. No test-ride link in the component.
- **Page hero banner** (`vuestorefront:PageHero` in `RenderContent.vue:40`). The CMS wrapper `components/cms/page/PageHero.vue` reads `image_desktop` and `image_mobile` from the page component (`PageHero.vue:181-182`) and passes them to the organism `components/brompton/organisms/PageHero/PageHero.vue`. The phone image is `.page-hero__mobile-img.smartphone-only` (`PageHero.vue:21-25`). The wide image is `.page-hero__desktop-img.desktop-only` (`:13-16`). Storefront UI hides `.smartphone-only` from 1024px and `.desktop-only` below 1024px (`node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:1-29`, included from `_breakpoints-classes.scss`). The organism can show `headingText` and `marketingText` on the picture (`:33-36`). `desktopImage` and `mobileImage` are required strings (`:110-117`). The hero box is `min-height: 80vh` (`PageHero.scss:9`) and `min-height: 500px` from `for-desktop` (`:32-37`). It does not read `vue-storefront/config`. A click event is pushed only from `linkClickHandler` when a banner link is present (`:216-221`).
- **CMS sticky banner** (`components/cms/page/StickyBanner.vue`, molecule `components/brompton/molecules/StickyBanner/StickyBanner.vue`). `position: fixed; top: var(--header-height); z-index: 2` (`StickyBanner.scss:1-11`). The CTA `ctaLink` is a CMS string. It is a top bar, not a bottom bar.
- **Product sticky bar** (`components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue`) is mounted only from `pages/Product/Product.vue`. It is `position: fixed; top: 110px` with `z-index: 2` (`ProductStickyBar.scss:10-15`). Desktop moves that bar to `top: 85px` (`:19-20`). Its primary action can become “Find your nearest store” linking to `/find-a-store` when the product is out of stock. That link is documented in [book-a-test-ride.md](book-a-test-ride.md).

## Page width shells

No stylesheet sets `max-width: 1400px` or `87.5rem`. The default layout uses `#layout-full-width` (`layouts/default.vue:8`). On desktop that box only sets `margin: auto` (`assets/styles/_global-styles.scss:31-37`). `#layout` in the same file is `max-width: 1240px; margin: auto` from `for-desktop` (`:43-47`), and no template uses `id="layout"`. The centred form already in use is `.auth-page__inner` at `max-width: 30rem; margin: 0 auto` (`pages/Login/Login.scss:8-10`). Register, forgot-password, and update-password use the same 30rem cap (`Register.scss:9`, `ForgotPassword.scss:9`, `UpdatePassword.scss:9`).

## Where an inline article card would go

CMS pages are a list of blocks. `RenderContent.vue` loops `content` and picks a component from `mapping` (`RenderContent.vue:2-8` and `:24-62`). `BRXComponent.vue` resolves one Bloomreach document into that list. A new card on a block-built guide is another block in the container, placed by the CMS author. The code has no “halfway down the article” hook.

Two article bodies are one HTML string, not a block list:

- Blog: `pages/BlogArticle.vue:16-19` does `v-html="getArticleContent(page)"`, and `getArticleContent` returns `page.getDocument().model.data.content.value` (`BlogArticle.vue:84-86`).
- Salesforce Knowledge: `SalesforceService.getArticle` takes the layout item whose label is `Content` and returns `pageContent.value` (`integrations/src/salesforce/salesforceService.ts:99-103`). `components/cms/page/SalesforceArticle.vue` loads that string, and `components/brompton/molecules/SalesforceArticle/SalesforceArticle.vue:6` renders it with `v-html`.

A card at 50% of those HTML bodies has to split the HTML string. There is no block boundary in the Vue template.

The blog related-article list is outside that HTML string. `BlogArticle.vue:23-36` renders the divider and `blog-article-page-article-list-component` after the `v-html` div, so halfway through the article body is earlier than halfway down the page.

Home and a block-built guide share one renderer. `/` and every unmatched URL use `pages/_.vue`, which mounts `dynamic-page-container` (`pages/_.vue:1-2`, route `/*` at `nuxt.config.js:232-234`). `RenderContent.vue` has no field that marks a document as a guide. Inserting a card after the middle block of every container would also insert it on the home page.

The Salesforce article end-to-end spec is skipped, with the comment that those pages will not be used for MLP (`e2e/spec/content/salesforceArticle.spec.ts:6-18`). The skipped test opens `/salesforce-article-test-page`. No article component listens for a scroll percentage. `StickyBanner.vue:132-140` uses `window.scrollY` to show or hide the top content banner. `Category.vue` uses `IntersectionObserver` for product-list paging.

## Cookie banner, country picker, and chat

Cookiebot is not a Vue component. End-to-end helpers look for `#CybotCookiebotDialog` (`e2e/helpers/popupHandler.ts:9-12`). The script tag is not in `nuxt.config.js` `head` or in `plugins/`. `components/cms/layout/Meta.vue:50-68` can inject whatever scripts the Bloomreach page SEO document lists, and `@nuxtjs/gtm` is enabled (`nuxt.config.js:117`). Either of those can load Cookiebot or a chat widget at runtime. This repository has no chat, messenger, or live-chat component to name, and no z-index shared with Cookiebot.

`CountrySelector` sits in the header (`components/brompton/organisms/Header/Header.vue:38`). Its modal uses `z-index: 2` (`CountrySelector.scss:15-16`). It is a manual storefront list, not an IP lookup. The CMS sticky banner and the product sticky bar also use `z-index: 2`. Nothing in the layout coordinates those layers.

> [!contradicted] Since BS-3622 (brompton-vsf #1815 and #1826) the country selector is a 15rem dropdown panel under the flag, not an `SfBottomModal`, and it no longer covers the viewport; its `z-index: 2` is now at `CountrySelector.scss:37` on `origin/dev` @ `7d296d1e`. See [country-selector.md](country-selector.md). (2026-11-26)

## Engage weblayer startup and visit memory

Bloomreach Engage is the marketing system (also called Exponea in the code) that can inject a banner, called a weblayer, without a Vue component. `app.html:6-15` loads that snippet on every page and lists `showWebLayer` and `reloadWebLayers` on `window.exponea`. The page config sets `experimental.non_personalized_weblayers: true` (`app.html:8-11`), and the snippet then calls `_preInitialize` before `exponea.start()`.

`layouts/default.vue:137` calls `useExponeaStartup` after the page mounts. That helper calls `window.exponea.start()` straight away, or waits for Cookiebot's `CookiebotOnAccept` event and a marketing consent flag, when the channel setting is on (`composables/useExponeaStartup/index.ts:9-18`). The setting is the BigCommerce channel metafield read as `configRequireMarketingConsentForExponeaSdkInitialization` (`stores/configStore.ts:35-37`). `ConfigurationService.convertText` builds that name from the metafield namespace and key (`integrations/src/service/configurationService.ts:72-74`). The live true/false value per market is not in the repository.

No Vue, TypeScript, or JavaScript file calls `showWebLayer` or `reloadWebLayers`. A search of `brompton-vsf` on `dev` @ `0a068e28` finds no `sessionStorage`. Cart priority and the guest wishlist use `localStorage`, which is still there on the next visit (`composables/useCart/index.ts:398-407`).

## Bottom edge

`layouts/default.vue` also mounts `CartSidebar`, `ViewCartDetailsModal`, `VerificationModal`, and `PDPAccessDeniedModal` inside `#layout-full-width` (`layouts/default.vue:8-13`), then `#root-modal` and `HreflangTags` (`:22-23`). None of those is `position: fixed; bottom: 0`. A search of the repo finds no `scroll-padding` or `scroll-margin`. No unit spec imports `layouts/default.vue`.

These layers cover the bottom of the viewport when they are open:

- The mobile menu is `position: fixed` on all four edges, `z-index: 1` (`HeaderMenu.scss:8-19`), and it shows when `isMobileMenuOpen` is true (`HeaderMenu.vue:13`).
- The product-list filter sheet is `position: fixed; top: 0; height: 100vh; z-index: 5` (`FacetsSidebar.scss:1-8`). A `bottom: 0` rule for `facets-sidebar__content__results-button` (`FacetsSidebar.scss:62-66`) is not used by `FacetsSidebar.vue`.
- The country picker is an `SfBottomModal`. The open flag is `isCountrySelectorModalOpen`, and it starts `false` (`useUiState/index.ts:8` and `:79-84`). The flag button is the only opener (`CountrySelector.vue:16-19` and `:76-78`).

  > [!contradicted] Since BS-3622 (brompton-vsf #1815 and #1826) the country selector is a 15rem dropdown panel under the flag, not an `SfBottomModal`, and it no longer covers the viewport; its `z-index: 2` is now at `CountrySelector.scss:37` on `origin/dev` @ `7d296d1e`. See [country-selector.md](country-selector.md). (2026-11-26)

- On a small screen the store-finder test-ride form and the store contact form are `position: fixed` from the header to the bottom of the viewport, `z-index: 2` (`StoreFinderBTRF.scss:4-16`, `StoreFinderCF.scss:4-16`).

The header is `position: sticky; top: 0; z-index: 3` (`Header.scss:1-7`). The product-list mobile toolbar sticks to the top, `z-index: 2` (`Category.scss:180-187`).

There is no Vue component named Geo Locator. Router middleware is `trailing-slash`, `rakuten`, and `is-authenticated`. None of them redirects by country. None of them reads vue-router's `from`. `trailing-slash.ts:3` takes `route` and `redirect`. `is-authenticated.ts:7-14` sends a logged-out visitor to `/login` with the current path as `redirectPath`. `Login.vue:147` reads that query. `pages/Rakuten.vue:10` runs `rakuten`, which reads the current query and redirects (`middleware/rakuten.ts:6-29`). End-to-end tests dismiss an external popup with `a[class*="closetext"]` (`e2e/helpers/popupHandler.ts:26-28`). Store search uses the browser `navigator.geolocation` API only after the visitor taps the control on that form (`StoreFinderForm.vue:223-233`).

Cookiebot rules in `_global-styles.scss:172-183` set `display: none` on the powered-by mark, the widget logo, and the detail footer. They set no `z-index`. `useNorthbeamPixel` also listens for `CookiebotOnAccept` (`composables/useNorthbeamPixel/index.ts:15-20`).

`window.embedded_svc` is declared (`types/index.ts:112`) and is not referenced anywhere else. A search for gorgias, zendesk, intercom, livechat, tidio, freshchat, hubspot, and genesys returns no files.

Bloomreach Engage (the marketing script, still called Exponea in code) loads from `app.html:6-15`. That snippet lists `showWebLayer` and `reloadWebLayers`, and it calls `_preInitialize` because `non_personalized_weblayers` is true, so a layer can be prepared before `exponea.start()`. The layout starts the SDK in `onMounted` through `useExponeaStartup` (`layouts/default.vue:136-137`, `composables/useExponeaStartup/index.ts:9-18`). When the channel asks for marketing consent, start waits for `CookiebotOnAccept` and `window.Cookiebot.consent.marketing`. No Vue file calls `showWebLayer` or `reloadWebLayers`.

Salesforce Knowledge articles are not a route in `nuxt.config.js`. They appear when a catch-all Bloomreach document includes the content type `vuestorefront:SalesforceArticle` (`RenderContent.vue:49`).

The store-details control labelled “Book a Test Ride” uses the class `store-details__action--black` and calls `showBookTestRideForm()` (`StoreFinderDetails.vue:64-71` and `:142-146`). It does not link to `/find-a-store/test-ride`.

A layout-level bar can read the flags on the module-level `reactive` object in `useUiState` (`composables/useUiState/index.ts:4-21`): `isCartSidebarOpen`, `isWishlistSidebarOpen`, `isNewsletterModalOpen`, `isCountrySelectorModalOpen`, `isCategoryGridView`, `isFilterSidebarOpen`, `isMobileMenuOpen`, `isFacetsSidebarOpen`, `isSearchDropdownOpen`, `storeFinderActiveView`, `isStoreContactFormOpen`, `isSizeGuideModalOpen`, `isVerificationModalOpen`, `isPdpAccessDeniedModalOpen`, `isViewCartDetailsModalOpen`, `isBookTestRideFormOpen`. `NewsletterModal.vue` is the only file that reads `isNewsletterModalOpen`, and the default layout does not mount it.

## Product model line

The product page reads the BigCommerce `Product` type from `@vsf-enterprise/bigcommerce-api` (`composables/useProduct/types/index.ts:1-8`). The local mock of that type has `name`, `sku`, `type: ProductType.Physical` (a physical-or-digital catalogue type, not a bike line), `categories` as numeric ids, and `custom_fields` as `{ name, value }[]` (`tests/__mocks__/product/product.mock.ts:13-35`). `helpers/customFieldsMapper.ts` maps merchandising keys such as `BRAND__Text` and `STICKY-BAR__Background`. It has no C Line / P Line field. There is no C Line enum on the product. `CycleSchemeProductType` is only `bike` or `other` (`integrations/src/cycleScheme/types.ts:146-149`). Accessory logos in `LINE_LOGOS` do include the string `'electric a line'` (`composables/useProduct/helpers/index.ts:176-187`). That map is not a store-finder flag and is not read by the test-ride form.

`BRAND__Text` is free text shown beside the logo (`pages/Product/Product.vue:802`). The search-index mock stores `'C LINE ELECTRIC'` there (`tests/__mocks__/algolia-product/product.mock.ts:31`). That string is not an enum and is not mapped to `StoreAttributeName`.

`COMPATIBLE_WITH_1` and its siblings say which lines an accessory fits (`composables/useProduct/helpers/index.ts:195-217`, rendered by `ProductTechSpecs.vue`). They are not the bike’s own line.

`AlgoliaProduct.categories` can hold path strings such as `Bikes > Folding Bikes > C Line` (`types/algolia-product/index.ts:23`, mock at `product.mock.ts:43-53`). That shape is the search index, not the product-page `Product`.

### 2026-10-21 note (BS-3811, `dev` @ `0a068e28`)

Reviews & Questions is the heading inside `<div class="product__reviews-section">` (`pages/Product/Product.vue:406-413`). That div has no `id`. `ProductReviews` (`components/trustpilot/ProductReviews.vue:1`) also has no `id`. "Read all reviews" and the sticky-bar "Reviews & Questions" button both call `scrollIntoViewPDP('.product__reviews-section')` (`Product.vue:1001-1003`, `ProductStickyBar.vue:28-32` and `:265-267`). Product details scrolls to `.techSpecs` (`ProductTechSpecs.vue:2`). Delivery scrolls to `#product-delivery-and-returns` (`ProductDelivery.vue:4`). `scrollIntoViewPDP` uses `window.scrollTo` and subtracts the sticky-bar height (`helpers/ui-helpers.ts:14-28`). The sticky bar appears after `window.scrollY` passes the bottom of `elementSelector` (`ProductStickyBar.vue:270-275`). That selector is `.product-subscription-form` for a subscription and `.product__store-finder-cta` otherwise (`Product.vue:6`). Menu clicks scroll. A CTA that has a `link` navigates (`ProductStickyBar.vue:108-116`). `ProductStickyBar.spec.ts:146-156` locks the menu scroll. `:218-228` and `:259-268` lock a link CTA as an `<a href>`.

`brandText` is `customFieldsMapper.brandText`, which is the string `BRAND__Text` (`helpers/customFieldsMapper.ts:3`, read at `Product.vue:802`). `LINE_LOGOS` keys are `'c line'` and `'electric c line'` (`useProduct/helpers/index.ts:176-187`). `getLineLogoUrl` lowercases and trims, then returns null when the key is missing (`:189-192`), so `'C LINE ELECTRIC'` does not hit a logo. The only on-page bike check is JobRad: `getProductParentCategory(product)?.slug?.includes('bikes')` (`Product.vue:879-883`). That parent is `product.categories[0]` (`useCategory/index.ts:124-132`). `productCategory` is the name of the last channel category (`Product.vue:818-820`).

Category custom field check, 2026-11-07 (BS-3811 auto-sync), `brompton-vsf` @ `81ca1423`: `helpers/customFieldsMapper.ts:1-15` maps no Category key, and only `BRAND__Text` carries the bike type. `Product.vue:6,286-293,351-358,406-413,1006` and `ProductStickyBar.vue` are unchanged since `0a068e28`. A developer has to check the real Category field on a live BigCommerce bike before BS-3811 relies on it.

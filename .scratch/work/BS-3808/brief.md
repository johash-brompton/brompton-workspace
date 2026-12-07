# `BS-3808` — Sticky "Test ride a Brompton" bar on Home and article pages (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`4` GREEN / `1` RED Requirements)
> **Jira**: [`BS-3808`](https://brompton.atlassian.net/browse/BS-3808) | **Parent Epic**: [`BS-3798`](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A visitor on the home page or on an article should be able to start a test ride without scrolling back to the top. This story owns that sticky bar. The page it opens is [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801). The card part-way through an article, and the moment the bar is allowed to appear on that article, are [`BS-3810`](https://brompton.atlassian.net/browse/BS-3810). Shrinking the bar to a small tab for the rest of the visit is [`BS-3809`](https://brompton.atlassian.net/browse/BS-3809). The button words for each market come from the storefront config in [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812). The click event is [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813).

David Tidy saved the acceptance criteria that are live now at 16:59 UK time on 9 Oct 2026. On the home page or an article, in a market with participating shops, the page loads and a sticky bar sits at the bottom. It shows a "Test ride a Brompton" button, with the chat button to the left of that button. Tapping it goes to `/find-a-store/test-ride`. If the cookie banner or the Geo Locator is open, those sit above the bar, neither covers the other, and the bar takes no click until they close. On a bike page or on the form, the bar is absent and chat stays in its usual place. Moving through the page with a keyboard never leaves the focused control hidden behind the bar (WCAG 2.2 SC 2.4.11).

The same day's edits change what this story is responsible for. At 15:37 David removed the scenario that hid the existing black top test-ride banner on every page, and he added the Geo Locator plus the "not clickable until those close" line. At 16:58 he changed the summary to Home and article pages, and the summary still says the bar replaces the top banner. At 16:59 he changed the first scenario from category pages (PLPs) to article pages. Feature Descriptions on the parent, saved earlier at 16:34, still say the bar replaces the top banner on Home and category pages. Johash struck the category-page question on the epic comment on 13 Oct 2026. Assumption A4 on that feature, still marked to confirm, says test ride entry points show only when the market has at least one shop flagged for test rides. Assumption A6, the minimised tab, is the minimise story.

Asitha Navaratne wrote in Technical Analysis at 05:36 on 13 Oct 2026 that the bar UI needed adding and that a Bloomreach weblayer, a banner the marketing tool can inject onto the page, can be used. At 06:55 he shortened that field to "A Bloomreach weblayer can be used for this." There are no comments on this ticket. On the article story, Asitha asked at 07:01 the same day for clarification and said that work looks like a content-system change. There is no Product reply.

David Tidy saved Feature Descriptions on the parent at 09:19 UTC on 27 Oct 2026. That save marks the 1.4 home prototype "DO NOT USE" and adds prototype 1.8, `online-booking-1.8.html#future/testride`. The scope sentence in that field is still the 16:34 wording, which puts the bar on Home and category pages. Assumptions A4 and A6 use the same words as the 16:34 save. At 09:25 UTC he moved this story from Dev Refinement to Parking Lot, and at 09:26 UTC he removed it from the Ready for Dev Refinement sprint. The acceptance criteria, the user story, and the empty comment list match the 9 Oct text. Product has not replied on when the bar appears on an article.

### 1.2 How the Website Works Today (Codebase Reality)

Alokai, also called Vue Storefront, is the website framework. Every customer page uses one layout, `layouts/default.vue`. That layout draws the header, the page, and the footer. Nothing in it is fixed to the bottom of the screen.

Home is the address `/`. There is no separate home file. The catch-all route `/*`, named `all`, renders `pages/_.vue` (`nuxt.config.js:231-234`). A blog article is the route `blog-article` at `/blog/:article` (`nuxt.config.js:187-189`). A Salesforce Knowledge article is not its own route. It appears when a catch-all page includes the Bloomreach content type `vuestorefront:SalesforceArticle` (`components/cms/page/RenderContent.vue:49`). Bloomreach CMS is the content system that stores those page blocks. A category page such as Bikes is the route `category` (`nuxt.config.js:161-164`). A bike page is the route `product` (`nuxt.config.js:157-159`). `/find-a-store/test-ride` is not registered. Store Finder is only `/find-a-store` and `/find-a-store/stores/:id`, and only when store finder is switched on (`nuxt.config.js:238-250`), so the test-ride address currently falls through to the same catch-all as home.

The content system can pin a banner under the header. That banner is `position: fixed; top: var(--header-height); z-index: 2` (`components/brompton/molecules/StickyBanner/StickyBanner.scss:1-11`). Its link is a content field. No Vue file contains the words "Test ride a Brompton" or a link to `/find-a-store/test-ride`. The bike page has its own sticky bar, also fixed to the top, and it is mounted only from `pages/Product/Product.vue:5-19`.

Cookiebot is the cookie dialog. The page does not include its script. End-to-end tests look for `#CybotCookiebotDialog` (`e2e/helpers/popupHandler.ts:11-12`). The same helper closes a separate geo popup by clicking `a[class*="closetext"]` (`popupHandler.ts:26-28`). That link is not in any Vue file. The header country picker is a different control: a bottom sheet opened from the flag button, with the open flag `isCountrySelectorModalOpen` (`composables/useUiState/index.ts:8` and `components/brompton/organisms/CountrySelector/CountrySelector.vue:16-19`). Its stacking level is `z-index: 2`.

Bloomreach Engage is the marketing system. The code still calls it Exponea. `app.html:6-15` loads that script and turns on non-personalised weblayers, so the script can prepare a banner before anyone starts it. The layout starts the script after the page mounts (`layouts/default.vue:136-137`, `composables/useExponeaStartup/index.ts:9-18`). No Vue file asks it to show a weblayer. There is no chat component in the repository. `window.embedded_svc` is declared (`types/index.ts:112`) and nothing reads it. A search of the styles finds no `scroll-padding` and no `scroll-margin`. No unit test imports the layout.

```mermaid
flowchart TD
    Layout["Default layout on every page"]
    Home["Home at /"]
    Blog["Blog article /blog/:article"]
    Knowledge["Catch-all page that includes a knowledge article"]
    Bike["Bike page /p/:id/:slug/"]
    Form["/find-a-store/test-ride once BS-3801 registers it"]
    Bar["Bottom bar in the layout"]
    Off["Bar not mounted"]
    Layout --> Home --> Bar
    Layout --> Blog --> Bar
    Layout --> Knowledge --> Bar
    Layout --> Bike --> Off
    Layout --> Form --> Off
    Bar --> Dest["Link to /find-a-store/test-ride"]
```

#### Key Existing Code Snippets

The layout that would hold the bar. Nothing here is fixed to the bottom.

```1:24:brompton-vsf/layouts/default.vue
<template>
  <div class="root" :class="{ 'root--non-ecomm': storefrontConfig.eCommDisabled }">
    <br-page :configuration="configuration" :mapping="mapping" :page="content" v-if="content">
      <Header />
      <br-component component="body-top-container" class="br-shared" />
      <div id="layout-full-width">
        <Nuxt />
        <CartSidebar v-if="!storefrontConfig.eCommDisabled" />
        <ViewCartDetailsModal />
        <VerificationModal />
        <PDPAccessDeniedModal />
      </div>
      <br-component component="footer-shared" class="br-shared" />
      <br-component component="footer" />
      <br-component component="meta" />
      <br-component component="style-guide" />
    </br-page>
    <div id="root-modal"></div>
    <HreflangTags :key="route.path" />
  </div>
</template>
```

The content banner is a top bar. Its link comes from the page document.

```1:11:brompton-vsf/components/brompton/molecules/StickyBanner/StickyBanner.scss
.sticky-banner {
  --sticky-banner-z-index: 2;
  --sticky-banner-color: var(--c-black);
  color: var(--sticky-banner-color);
  background-color: var(--sticky-banner-background-color);
  position: fixed;
  top: var(--header-height);
  left: 0;
  right: 0;
  z-index: var(--sticky-banner-z-index);
```

The geo popup the tests already dismiss, beside the cookie dialog:

```9:28:brompton-vsf/e2e/helpers/popupHandler.ts
export async function handleCookieBanner(page: Page) {
  // ... #CybotCookiebotDialog ...
}

async function handleGeoPopup(page: Page) {
  const stayHereSelector = 'a[class*="closetext"]';
  const stayHereLink = page.locator(stayHereSelector);
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Every page uses one layout: header, page, footer. The content system can pin a banner under the header. Cookie consent and a separate geo popup can sit on top of the page. The website code has no bottom Test ride bar and no chat button of its own.
- **Point 2 (What we are changing surgically)**: We add one bottom bar in that layout. It shows on the home page when the page loads, and on an article at the moment Product confirms. The button goes to the test ride page. On a bike page and on the form the bar stays off, so chat remains where its script placed it. While the cookie dialog or the geo popup is open, the bar sits underneath and its button takes no click. Keyboard focus gets clear space above the bar.
- **Point 3 (What is blocked or needs PO confirmation)**: On an article, this story shows the bar as soon as the page loads, and the article story shows it only after the reader has scrolled most of the way. Home is already settled. If Product does not answer, the article waits until that scroll point, and the home page still shows the bar on load. Prototype 1.8, which David Tidy pointed to on 27 Oct 2026, shows that same wait on an article. Moving this story to Parking Lot has left the question open.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses the default layout, the route names for the bike page and the blog article, the country-picker open flag, and the cookie dialog id the end-to-end tests already look for.
- **Alternative we rejected & why**: Drawing the bar as a Bloomreach Engage weblayer. Asitha wrote on 13 Oct 2026 that a weblayer can be used. The page has to hide the bar on a bike page and on the form, keep the button inert while consent or the geo popup is open, and leave room so keyboard focus stays visible. The hide rule reads the Vue route. The minimise tab in BS-3809 has to be the same bar. The Engage script can inject a layer, and no Vue file calls `showWebLayer`.
- **System invariants protected**: All 11 storefronts share this layout, so they share the bar. The bike page keeps its own top sticky bar. Find a Store keeps Book a Test Ride on the shop card. The bar does not search for shops and does not put an email or a phone number into analytics.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why build this in the page instead of the marketing weblayer Asitha mentioned?"***
   - **Your Answer**: The bar has to follow the route, sit under the cookie dialog and the geo popup, and keep keyboard focus visible. BS-3809 then collapses that same bar for the rest of the visit. A weblayer is a banner the Engage script injects, and this repository never asks that script to show one. One component in the layout keeps the route rules and the minimise tab on the same element.
2. **Q: *"Why would the article wait until the reader has scrolled most of the way?"***
   - **Your Answer**: The article story still says the bar appears after that scroll, and that chat sits on its own before then. The bar story says the bar is there when the article loads. Until you pick one, we follow the article story on that page. The home page still shows the bar as soon as it loads. The card part-way through the article still appears. Category pages such as Bikes stay without this bar. The 1.8 prototype shows chat and a restore button on the article until that scroll, then opens the tray. The acceptance criteria on this story say the bar is there when the article loads, so this question stays open until Product picks one.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On the home page or an article, in a market with participating shops, when the page loads, a sticky bottom bar shows "Test ride a Brompton" with the chat button to its left. | Home is `/` via `pages/_.vue`. Blog articles are route `blog-article`. Knowledge articles are the content type `vuestorefront:SalesforceArticle` inside the catch-all. No bottom bar exists. No Vue chat widget exists. The shop search answers a 300-mile circle, which [`BS-3799`](https://brompton.atlassian.net/browse/BS-3799) already covers. | The bar can mount from the layout on `/`, on `blog-article`, and on a page that renders a knowledge article. The article "on load" timing conflicts with [`BS-3810`](https://brompton.atlassian.net/browse/BS-3810). | `layouts/default.vue` is on every page. The bar's own visibility check keeps it off other routes. No layout unit test exists. | Show the bar on the home page as soon as it loads. On an article, wait until the reader has scrolled most of the way, which is the article story, and leave chat alone before that. Show the bar in every market until the epic's shop-list question is answered. Put the button at the trailing end and leave a clear gap on its leading side for the injected chat control. | `RED` |
| **AC2** | Tapping "Test ride a Brompton" goes to `/find-a-store/test-ride`. | That path is not a route. It currently renders the catch-all content page. [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) owns the page. | A link to that path is feasible once the page route exists. | The link lives on the new bar only. Find a Store and the shop-card Book a Test Ride button stay as they are. | Link to `/find-a-store/test-ride`. Do not open the shop-page overlay. Mount the bar only where `NUXT_ENV_STORE_FINDER_ENABLED === 'true'`, because `BS-3801#C2` serves that path only then. | `GREEN` |
| **AC3** | While the cookie banner and/or Geo Locator is showing, they stack above the bar, neither covers the other, and the bar is not clickable until they close. | Cookiebot is `#CybotCookiebotDialog`. The geo popup the tests close is `a[class*="closetext"]`, and it is not a Vue component. The country picker is `isCountrySelectorModalOpen` at `z-index: 2`. This repo sets no z-index for Cookiebot. | The bar can watch those nodes and the country-picker flag, drop its own stacking while they are open, and disable its button. | The watchers are local to the bar. Cookiebot consent listeners in `useExponeaStartup` and `useNorthbeamPixel` stay as they are. | Treat the cookie dialog and the `closetext` geo popup as the two overlays in the scenario. Also disable the button while the country sheet is open, because that sheet covers the bottom edge. | `GREEN` |
| **AC4** | On a bike page or on `/find-a-store/test-ride`, the bar is absent and chat floats in its usual position. | The bike page is route `product` and already has its own top sticky bar. The form path is unregistered today. Chat is injected by a script, so leaving our bar unmounted leaves that script's button where it is. | A route check is enough. | `pages/Product/Product.vue` is untouched. [`BS-3811`](https://brompton.atlassian.net/browse/BS-3811) adds the bike-page links. | Do not mount the bar when the route name is `product` or the path is `/find-a-store/test-ride`. Category pages stay off as well, from the 16:59 edit. | `GREEN` |
| **AC5** | Keyboard focus is never hidden behind the bar (WCAG 2.2 SC 2.4.11). | The repo has no `scroll-padding` and no `scroll-margin`. | When the bar is visible, padding at the bottom of the page and `scroll-padding-bottom` equal to the bar height let the browser keep the focused control in view. | The offset applies only while this bar is mounted. The header and the bike-page sticky bar are unchanged. | Add the offset on the layout root for as long as the bar is showing, including the minimised tab once [`BS-3809`](https://brompton.atlassian.net/browse/BS-3809) lands. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Category pages**: Between 16:58 and 16:59 on 9 Oct 2026 David rewrote the summary, the user story, and the first scenario from Home and category pages to Home and article pages. That edit is later than the 16:34 feature line that still says Home and category pages. Johash struck the category-page question on the epic comment on 13 Oct 2026. The bar stays off route `category`.
- **Top banner**: At 15:37 David removed the scenario that hid the black top test-ride banner on every page. The summary saved at 16:58 still says this bar replaces that banner, and the 16:34 feature line says the same. No active line says the old banner stays beside the new one. No Vue file is that banner. On the home page and on articles, the current test-ride strip is turned off in the content system or in Engage in the same release. This story does not add a Vue switch to hide it.
- **Weblayer**: Asitha's 13 Oct note says a weblayer can be used. The visitor outcome is the same either way. The route rules, the inert button, the focus offset, and the [`BS-3809`](https://brompton.atlassian.net/browse/BS-3809) tab all sit on one Vue bar in the layout.
- **Which URLs count as an article**: The blog route and a catch-all page that renders `vuestorefront:SalesforceArticle` are the article bodies in the repo. Home is path `/` and shows the bar on load. Other catch-all marketing pages stay without the bar until [`BS-3810`](https://brompton.atlassian.net/browse/BS-3810) names the guide template, and then the bar uses that same page list.
- **Geo Locator**: The scenario added at 15:37 matches the external popup `handleGeoPopup` already closes. The header country sheet is a separate bottom sheet. The bar stays inert for both, and for Cookiebot.
- **Chat**: There is no chat component to move. The button sits at the trailing end of the bar with a clear gap on its leading side. On a bike page and on the form the bar is absent, so the injected chat control stays where its script put it.
- **Participating shops**: The "market with participating stores" line is assumption A4 and the shop-list question already on the epic and on [`BS-3799`](https://brompton.atlassian.net/browse/BS-3799). This story does not ask it again. Until that answer, the bar shows in every market. An empty 300-mile search means no participating shop near one place.
- **Minimise**: Assumption A6 and [`BS-3809`](https://brompton.atlassian.net/browse/BS-3809) own the tab. That brief, refined on 21 Oct 2026, already follows the article-scroll fallback below. If Product chooses the bar on article load, the tab still applies whenever the bar is visible.
- **Sibling contract `BS-3801#C2` (11 Nov 2026)**: BS-3801 now lists this story as a consumer of the route `{ name: 'test-ride-request', path: '/find-a-store/test-ride' }`. BS-3801 registers it inside the Find a Store flag, so with the flag off the path falls through to the catch-all content page. This story takes that row as the agreed requirement and does not restate it. The bar's link target is that path, and the bar stays off that path by route check, as AC4 already says. Working Fallback: do not mount the bar in a market where the flag is off, so the link never lands on the catch-all. No acceptance criterion contradicts the row, so no new RED row and no PO question. The BS-3801 row, not this brief, owns the wording.
- **Sibling contract `BS-3812#C2` (3 Dec 2026)**: BS-3812 now lists this story as a consumer of C2: no `testRideFormConfig` property and no `$t` key for the call-to-action labels or the bar copy, because sheet v1.9 places them in a Bloomreach Engage weblayer with no wording yet. This story does not call `useTestRideCopy`, so the earlier line that the button words come from the storefront config no longer holds. The acceptance criteria still name the label "Test ride a Brompton" and stay the requirement, so there is no new RED row and no PO question. How the website hands off to a weblayer is a developer decision, recorded as pending P1 in `grill-log.md` (recommended: keep the Vue bar). BS-3812's row owns the wording.
- **Jira ISSUE_UPDATED flag (27 Oct 2026)**: The unexplained update is David Tidy's rank moves at 09:26 and 09:27 UTC, already in the Parking Lot line below. No requirement changed.
- **Prototype 1.8 and Parking Lot (27 Oct 2026)**: David Tidy's Feature Descriptions save at 09:19:48 UTC (changelog `1189218`) marks `online-booking-1.4.html#future/home` "DO NOT USE" and points at `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`. The Home-and-PLPs scope sentence and assumptions A1, A4, A5, and A6 are the same words as the 16:34 save. In that 1.8 file, the home note shows the tray when home loads and says the old top banner slot is removed. The article note starts the tray minimised, with chat and a restore button, and opens the tray after 80% scroll. The form note says there is no tray. Category paths in that file are an empty list. The tray label in the file is "Take a test ride". The 16:59 acceptance criteria on this story remain the wording we build from. The remembered "Sent" tray in that file stays out of this story, because the feature out-of-scope list drops remembered request state. Parking Lot at 09:25:42 UTC (changelog `1189229`) and the cleared sprint at 09:26:09 UTC (changelog `1189231`) move the story out of the refinement queue. The article-timing question stays open.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None on this ticket. The market-wide empty check is already the epic's shop-list question.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- **When the bar appears on an article**: [`BS-3808`](https://brompton.atlassian.net/browse/BS-3808) scenario 1, saved 16:59 on 9 Oct 2026, shows the bar when an article loads. [`BS-3810`](https://brompton.atlassian.net/browse/BS-3810), unchanged since 11:44 the same day, shows the bar only after the reader scrolls past about 80% of that page, and says chat floats alone before that. Home is the same in both: the bar is there on load. The halfway card still belongs to the article story. Recommended fallback: follow the article story on articles, and keep the home page on load. This is the same choice as question 3 on the epic, with the same option letters.

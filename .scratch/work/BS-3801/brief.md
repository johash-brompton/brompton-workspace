# BS-3801 — Request page: /find-a-store/test-ride layout and intro (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (4 GREEN / 0 RED Requirements)
> **Jira**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

Bloomreach, Randem Retail, and the clickable prototype were not opened live while writing this brief. The prototype claim below is Asitha Navaratne's comment on this story. The route and layout claims are what the website code does on that commit.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story owns the page at `/find-a-store/test-ride`. A customer who wants to try a Brompton should land on one focused page, read a short explanation, and see a single form. The store contacts them afterwards. The form's actual choices, the map behaviour, and the emails belong to the next stories. This one builds the page those stories sit on.

David Tidy last saved the acceptance criteria at **14:14 UK time on 9 Oct 2026**. The four scenarios, in the words that are live now, say:

- In a market that has participating stores, the page shows a hero image, a heading, and an intro sentence from the VSF config, then the form in this order: model(s), closest store, contact details. The prototype wording quoted in the story is "Try a Brompton" and "Submit this form and the store will contact you to schedule an appointment." VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system editors use to change copy per market without a code release. Vue Storefront (also called Alokai) is the storefront framework this site runs on Nuxt 2, which draws the first HTML on the server and then hands the page to the browser.
- The page has no sticky bar and no booking tray.
- After the form, the existing hire, subscription, and FAQ content is still shown. The scenario is labelled **[A3]** and was not struck through.
- A test-ride action on a store page or on Find a Store continues with the existing screen. It does not send the customer to this new page.

That 14:14 edit removed two earlier lines. The page no longer hides site navigation, search, or the chat button. The store-page and Find a Store actions no longer "land on `/find-a-store/test-ride`".

The parent feature's actively edited field is **Feature Descriptions**, last saved at **16:34** the same day. David removed assumption A3 from the "assumptions to confirm" list in that edit. He did not add "remove the hire, subscription, and FAQ blocks" to Out of scope, and he did not strike the scenario on this story. The epic **Story Description** is the older snapshot and still lists A3. The URL decision in Feature Descriptions is still `/find-a-store/test-ride`.

Asitha Navaratne commented on this story at **06:34 on 13 Oct 2026** (edited 07:15). He read the work as an empty form, the map, and the current layout underneath. He said the design follows today's Find a Store page unless separate designs arrive. He asked whether desktop and mobile should be two tickets. He also noted that the prototype ends after the Send Request button, and he asked for confirmation that the ticket is the version to build. His Technical Analysis sentence ("placeholder form and section") was written at 05:22 that morning and cleared back to TBD at 06:24, so that sentence is not an approved spec.

[BS-3802](https://brompton.atlassian.net/browse/BS-3802) owns which models the customer can pick. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) owns location, store cards, and how the map moves. [BS-3804](https://brompton.atlassian.net/browse/BS-3804) owns contact details, terms, and the marketing tick. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) already says the new Test ride bar is absent on this URL and that chat stays in its usual place. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) owns the "not available in this market" message. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) owns the config keys and the UK English fallback when a key is missing.

### 1.2 How the Website Works Today (Codebase Reality)

`/find-a-store/test-ride` is not a page in the Vue app. Find a Store is registered only as `/find-a-store` and `/find-a-store/stores/:id`, and only when the environment variable `NUXT_ENV_STORE_FINDER_ENABLED` is the string `true`. Both of those addresses render the same component. An address the router does not know, including `/find-a-store/test-ride`, falls through to the catch-all page. That catch-all shows a Bloomreach page when one is published at that path, and a 404 when it is not. This repository does not contain that Bloomreach document, so this brief cannot say whether hire, subscription, and FAQ are published there today.

```238:250:brompton-vsf/nuxt.config.js
      if (process.env.NUXT_ENV_STORE_FINDER_ENABLED === 'true') {
        routes.push({
          name: 'store-finder',
          path: '/find-a-store',
          component: resolve(__dirname, 'pages/StoreFinder/StoreFinder.vue'),
          children: [
            {
              name: 'store-finder-details',
              path: '/find-a-store/stores/:id',
              component: resolve(__dirname, 'pages/StoreFinder/StoreFinder.vue')
            }
          ]
        });
      }
```

```1:3:brompton-vsf/pages/_.vue
<template>
  <br-component component="dynamic-page-container" v-if="!notFoundError" />
  <ErrorLayout :error="{ statusCode: 404 }" v-else />
```

Find a Store itself is a sidebar plus a map, with one Bloomreach content area underneath. The sidebar has breadcrumbs, the heading "Find a Store", a location search, and the store list. The map column also mounts the contact overlay and the Book a Test Ride overlay. Those overlays draw nothing until a store is selected and the customer opens them. There is no hero image in this Vue template.

```79:85:brompton-vsf/pages/StoreFinder/StoreFinder.vue
            <StoreFinderCF :selectedStore="selectedStore" />
            <StoreFinderBTRF :selectedStore="selectedStore" />
          </div>
        </div>
      </div>

      <br-component v-if="pageState === pageStateTypes.FINDER" component="find-a-store-page-container" />
```

Book a Test Ride on a store page does not go to `/find-a-store/test-ride`. The button shows when that store's Randem record has both `Test_Ride__c` and `Show_Email_on_COM__c` set to true. Randem Retail is the dealer directory. Clicking the button opens the overlay on the same page.

```142:146:brompton-vsf/components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue
    const bookTestRideClickHandler = () => {
      showBookTestRideForm();
      hideStoreContactForm();
      dataLayerPush(buildCtaClickEvent('book test ride'));
    };
```

The store list has no test-ride button. Each row links to `/find-a-store/stores/{id}`.

The site header, including search, wraps every page from `layouts/default.vue`. Search is hidden only when that storefront has commerce switched off (`Header.vue:22-23`). There is no chat component in this repository. A chat widget can still be injected by a Bloomreach script or by Google Tag Manager, which is the analytics tag layer. The Book a Test Ride overlay is a full-height panel fixed under the header on mobile (`StoreFinderBTRF.scss:4-16`). It is mounted only inside Find a Store, so a new page does not inherit it. The product sticky bar is mounted only on the bike page.

The config document the story wants the hero and intro to come from has no test-ride section today (`types/bloomreach/VueStorefrontConfigBR.ts:125-135`). Other sections of that same document can store an image. The loader reads the current market's document and does not substitute UK English when a key is missing (`composables/useBloomreachVsfConfig/index.ts:50-69`). Find a Store headings use translation files, not this document.

The filtered store list lives in a shared `ssrRef` named `sf_results` (`composables/useStoreFinder/index.ts:25`). `ssrRef` is a value Nuxt carries from the server render into the browser. A second page that calls `useStoreFinder()` writes into the same list Find a Store is showing.

```mermaid
flowchart TD
    URL["/find-a-store/test-ride today"]
    CatchAll["Catch-all pages/_.vue"]
    CMS["Bloomreach page if one is published, otherwise 404"]
    Finder["/find-a-store"]
    Details["Store details"]
    Overlay["Book a Test Ride overlay on the same page"]
    NewPage["New page this story adds"]
    Lower["Content area under the form"]

    URL --> CatchAll --> CMS
    Finder --> Details --> Overlay
    NewPage --> Lower
```

Registering the new address replaces the catch-all for that path. The layout still asks Bloomreach for the page model of the current path (`layouts/default.vue:101-106`). A content area renders only if the new page mounts it. The container used on Find a Store is not automatically present on a different path.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Find a Store is a sidebar, a map, and a Bloomreach content area underneath. Book a Test Ride is an overlay on the store page. The address `/find-a-store/test-ride` is not a Vue page. If a content page is published there, the catch-all is what shows it.
- **Point 2 (What we are changing surgically)**: Add one new page at that address: hero, heading, intro, then three empty sections in the order model, closest store, contact. Put a map region in the closest-store section. Under the form, mount the published content area so hire, subscription, and FAQ can stay. Leave the store-page overlay where it is. Leave the site header and search visible.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing on this story. Model behaviour, map behaviour, contact fields, the empty-market message, and the config key list are the neighbouring stories. The prototype stopping at Send Request does not override the unstruck A3 scenario.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: The new page sits inside the default layout (header, search, footer) and mounts the same kind of Bloomreach content area that Find a Store already uses. The heading, intro, and hero image come from the config document, the same way bike registration already reads an image. The story adds one new page file and one new route inside the existing store-finder feature flag.
- **Alternative we rejected & why**: Pointing `/find-a-store/test-ride` at `StoreFinder.vue` would show today's search page, because any route name other than `store-finder-details` is the finder (`StoreFinder.vue:139-141`). Calling `useStoreFinder()` from the new page would overwrite `sf_results` on Find a Store. Reusing `StoreFinderMap` unchanged would send a popup click to `/find-a-store/stores/:id` (`StoreFinderMap.vue:52-55` and `:117-120`) and would look up the element id `store-finder-map`. Pin selection on the new form is [BS-3803](https://brompton.atlassian.net/browse/BS-3803), so this shell reserves the map region and does not take over that click.
- **System invariants protected**:
  - Find a Store's search, sort, and Book a Test Ride overlay stay on their current callers.
  - `sf_results` stays the Find a Store list. This page does not write it.
  - Randem remains the shop directory. This shell does not add a Salesforce shop read.
  - The 300-mile search limit stays a [BS-3799](https://brompton.atlassian.net/browse/BS-3799) question. This page does not pretend an empty circle means the country has no shop.
  - Header and search stay, because the 14:14 edit removed the hide-navigation line. All 11 storefronts share the unprefixed path.
  - The new page does not copy the old overlay's analytics, which include a hashed email and phone.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "The prototype ends at Send Request. Why are we keeping hire, subscription, and FAQ?"**
   - **Your Answer**: David left that scenario in the acceptance criteria at 14:14 on 9 Oct and did not strike it. At 16:34 he took A3 off the "please confirm" list on the feature. He did not put "remove those blocks" in Out of scope. A2 and A7 left that list and were also withdrawn on their own stories. A3 was not. Asitha flagged the prototype on 13 Oct. The live scenario is the requirement. We show a content area under the form. We do not build those three blocks in Vue, because they are not in the Find a Store code. Content editors keep them published in that area.

2. **Q: "Should Book a Test Ride on the store page open this new form?"**
   - **Your Answer**: No. At 14:14 David replaced "land on `/find-a-store/test-ride`" with "continue with the existing UI". Today that button opens the overlay on the same page (`StoreFinderDetails.vue:142-146`). The new bar, the article card, and the bike page are the entry points that go to this URL, and they are [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811).

3. **Q: "Asitha asked to split desktop and mobile. Do we need two stories?"**
   - **Your Answer**: No. The acceptance criteria describe one page. Find a Store is already one responsive page, and he said to follow that design unless separate designs arrive. None have. We build one page. Splitting the ticket would be a planning choice, not a different customer outcome.

4. **Q: "Does this story fill in the model dropdown, the store cards, and the contact fields?"**
   - **Your Answer**: It places the three sections in that order, including a map region in the closest-store section. [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), and [BS-3804](https://brompton.atlassian.net/browse/BS-3804) fill the controls. Send Request does not email anyone in this story.

5. **Q: "Will the new route hide the content page that might already live at that address?"**
   - **Your Answer**: Yes, the catch-all stops handling that path once we register it. The new page has to mount the content area itself, or whatever is published there disappears. Before implementation, open the Bloomreach page for `/find-a-store/test-ride` and mount the container that actually holds those blocks. This repo does not contain that document.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On `/find-a-store/test-ride`, in a market with participating stores, show the hero image, heading, and intro from the VSF config, then the form sections in order: model(s), closest store, contact details. Prototype examples: "Try a Brompton" / "Submit this form and the store will contact you to schedule an appointment." | The path is not a Vue route. The catch-all can show a Bloomreach page or a 404 (`pages/_.vue:1-2`, `nuxt.config.js:232-250`). `VueStorefrontConfigBR` has no test-ride section (`VueStorefrontConfigBR.ts:125-135`). The loader does not fall back to UK English (`useBloomreachVsfConfig/index.ts:50-69`). Other config sections can store an image. | Feasible. The page, the route, and the three config fields are new. The empty-market sentence is [BS-3799](https://brompton.atlassian.net/browse/BS-3799). | New page and one route inside the existing store-finder flag. Do not edit `StoreFinder.vue`. Do not call `useStoreFinder()`. | Render the hero slot, heading, intro, and three section shells in that order. Heading and intro come from new config keys, with UK English when a market key is missing, logged at error. Add the hero image key here even though [BS-3812](https://brompton.atlassian.net/browse/BS-3812) does not list it yet. Leave the controls to BS-3802, BS-3803, and BS-3804. | `GREEN` |
| **AC2** | No sticky bar and no booking tray. The 14:14 edit removed "hide navigation, search, and the chat button". | Header and search come from `layouts/default.vue` and `Header.vue:22-35`. The product sticky bar is only on the bike page. `StoreFinderBTRF` is only inside `StoreFinder.vue:79-80` and is a full-height overlay, not a bottom tray. There is no Vue chat component. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) already keeps the new Test ride bar off this URL. | Feasible by not mounting those pieces. | New page only. A shared Bloomreach top container can still show a banner that content placed on every page. | Do not mount the Test ride bar, the product sticky bar, or `StoreFinderBTRF`. Leave header, search, and any injected chat in place. | `GREEN` |
| **AC3** | Below the form, show the existing hire, subscription, and FAQ content. Labelled [A3]. Not struck. Feature Descriptions dropped A3 from assumptions at 16:34 and did not ban it. | No Vue file under Find a Store renders those three blocks. "Brompton Bike Hire Dock" is a store-type filter (`useStoreFinder/assets/index.ts:235-238`). FAQ is the CMS block `vuestorefront:FAQ` (`RenderContent.vue:53`). The content under Find a Store is `find-a-store-page-container` (`StoreFinder.vue:85`). The Bloomreach document at `/find-a-store/test-ride` is not in git and was not fetched. | Feasible as a mounted content area. The website cannot invent those blocks from the repository. | Registering the route stops the catch-all rendering that path. The new page must mount the container or the published blocks disappear. | Mount the published content area under the form. Do not hardcode hire, subscription, or FAQ. Before coding, read the Bloomreach page for this path and use the container that holds those blocks. If nothing is published, the area stays empty until content editors publish them. | `GREEN` |
| **AC4** | On a store page or Find a Store, a test-ride action continues with the existing UI. The 14:14 edit replaced "land on `/find-a-store/test-ride`". | The details button opens `StoreFinderBTRF` on the same page (`StoreFinderDetails.vue:63-72`, `:142-146`). The results list links to the store page and has no test-ride button. | Feasible by leaving those callers alone. | `StoreFinderDetails.spec.ts` locks the button's presence. It does not lock a destination URL. Do not change that button. | No code change on Find a Store or the store page for this story. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Hire, subscription, and FAQ stay under the form**: Acceptance criteria, David Tidy, 9 Oct 2026 14:14. The A3 scenario was left in place. Feature Descriptions at 16:34 removed A3 from "assumptions to confirm" and did not add a ban to Out of scope. A2 and A7 were withdrawn on their own stories as well. A3 was not. Asitha's 13 Oct comment describes the prototype ending at Send Request. The unstruck scenario is the requirement. Johash's epic comment the same morning says a note was added to the story. The story description has no notes section and was last edited at 11:41 on 9 Oct. The missing note does not replace the acceptance criterion.
- **Header, search, and chat stay visible**: The same 14:14 edit deleted "site navigation, search and the chat button are hidden". [BS-3808](https://brompton.atlassian.net/browse/BS-3808) keeps the new Test ride bar off this page and leaves chat in its usual place.
- **Store page and Find a Store keep today's test-ride UI**: The same 14:14 edit. The button already opens the overlay. Do not retarget it.
- **One responsive page, not a desktop ticket and a mobile ticket**: Asitha asked on 13 Oct. No acceptance criterion describes two different pages. He also said to follow Find a Store unless separate designs are provided. None are.
- **Empty sections, not the finished form**: [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), and [BS-3804](https://brompton.atlassian.net/browse/BS-3804) own the controls. This story fixes the order and includes the map region. Asitha's "empty form plus the map" matches that split. The Technical Analysis field was cleared to TBD at 06:24 on 13 Oct, so the earlier "placeholder" sentence is not the spec.
- **Hero image is a config field**: The acceptance criterion says the image comes from the VSF config. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) lists the heading and intro and does not list the image. Add the image key with the heading and intro. Do not hardcode the prototype sentence.
- **Empty-market message**: Owned by [BS-3799](https://brompton.atlassian.net/browse/BS-3799). This story's Given is a market that has participating stores.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The content blocks are not in the Vue repository. The acceptance criterion already chooses "show the existing content", and the site can mount a Bloomreach area under the form. That is a content dependency, not a second customer outcome.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The prototype and the A3 scenario disagree, and the scenario is the text that was left in force. See the first Bucket A item.

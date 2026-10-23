# BS-3801 — Request page: /find-a-store/test-ride layout and intro (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (3 GREEN / 0 RED Requirements, A3 withdrawn on 21 Oct 2026)
> **Jira sync**: Synced 23 Oct 2026 against David Tidy's acceptance-criteria edit (21 Oct 09:53) and Asitha Navaratne's comment (21 Oct 10:21).
> **Jira**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

Bloomreach, Randem Retail, and the clickable prototype were not opened live while writing this brief. The prototype claim below is Asitha Navaratne's comment on this story. The route and layout claims are what the website code does on that commit.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story owns the page at `/find-a-store/test-ride`. A customer who wants to try a Brompton should land on one focused page, read a short explanation, and see a single form. The store contacts them afterwards. The form's actual choices, the map behaviour, and the emails belong to the next stories. This one builds the page those stories sit on.

David Tidy last saved the acceptance criteria at **09:53 UK time on 21 Oct 2026**. The three scenarios, in the words that are live now, say:

- In a market that has participating stores, the page shows a hero image, a heading, and an intro sentence from the VSF config, then the form in this order: model(s), closest store, contact details. The prototype wording quoted in the story is "Try a Brompton" and "Submit this form and the store will contact you to schedule an appointment." VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system editors use to change copy per market without a code release. Vue Storefront (also called Alokai) is the storefront framework this site runs on Nuxt 2, which draws the first HTML on the server and then hands the page to the browser.
- The page has no sticky bar and no booking tray.
- A test-ride action on a store page or on Find a Store continues with the existing screen, so it keeps the customer where they are instead of sending them to this new page.

An earlier edit at 14:14 on 9 Oct removed two lines. The page no longer hides site navigation, search, or the chat button, and the store-page and Find a Store actions no longer "land on `/find-a-store/test-ride`".

The 21 Oct edit deleted the scenario labelled **[A3]**, which had kept the existing hire, subscription, and FAQ content under the form. The parent feature's **Feature Descriptions** field had already taken A3 off its "assumptions to confirm" list at 16:34 on 9 Oct, and the feature has not been edited since 14 Oct. The URL decision there is still `/find-a-store/test-ride`.

Asitha Navaratne commented on this story twice. At **06:34 on 13 Oct 2026** (edited 07:15) he read the work as an empty form plus the map, asked whether desktop and mobile should be two tickets, and pointed out that the prototype ends after the Send Request button. At **10:21 on 21 Oct 2026**, half an hour after David's edit, he answered both points: "This ticket will be split into two. The designs for desktop will be provided" and "The page will end after the 'Send Request' button, i.e. nothing after it". No second ticket exists under the epic yet, and no desktop design is attached. His Technical Analysis sentence ("placeholder form and section") was written at 05:22 on 13 Oct and cleared back to TBD at 06:24, so that sentence is not an approved spec.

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
    Lower["Page ends after the form (no content area)"]

    URL --> CatchAll --> CMS
    Finder --> Details --> Overlay
    NewPage --> Lower
```

Registering the new address replaces the catch-all for that path. The layout still asks Bloomreach for the page model of the current path (`layouts/default.vue:101-106`), but a content area renders only if the new page mounts one, and the container used on Find a Store is not automatically present on a different path. Because the page now ends after the form, the new page mounts no content area. Anything editors may have published at `/find-a-store/test-ride` stops showing once the route ships, which is what the 21 Oct edit asks for.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Find a Store is a sidebar, a map, and a Bloomreach content area underneath. Book a Test Ride is an overlay on the store page. The address `/find-a-store/test-ride` is not a Vue page. If a content page is published there, the catch-all is what shows it.
- **Point 2 (What we are changing surgically)**: Add one new page at that address with a hero, a heading, an intro, and then three empty sections in the order model, closest store, contact, with a map region inside the closest-store section. The page ends after the form, so nothing from Bloomreach is mounted below it. The store-page overlay stays where it is, and the site header and search stay visible.
- **Point 3 (What is blocked or needs PO confirmation)**: No product decision is open. Asitha has said the ticket will be split into desktop and mobile and that desktop designs will follow, but neither the second ticket nor the designs exist yet, so the split of the 3.0 SP is provisional until they appear.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: The new page sits inside the default layout, which already supplies the header, search, and footer. The heading, intro, and hero image come from the config document, the same way bike registration already reads an image. The story adds one new page file and one new route inside the existing store-finder feature flag.
- **Alternative we rejected & why**: Pointing `/find-a-store/test-ride` at `StoreFinder.vue` would show today's search page, because any route name other than `store-finder-details` is the finder (`StoreFinder.vue:139-141`). Calling `useStoreFinder()` from the new page would overwrite `sf_results` on Find a Store. Reusing `StoreFinderMap` unchanged would send a popup click to `/find-a-store/stores/:id` (`StoreFinderMap.vue:52-55` and `:117-120`) and would look up the element id `store-finder-map`. Pin selection on the new form is [BS-3803](https://brompton.atlassian.net/browse/BS-3803), so this shell reserves the map region and does not take over that click.
- **System invariants protected**:
  - Find a Store's search, sort, and Book a Test Ride overlay stay on their current callers.
  - `sf_results` stays the Find a Store list. This page does not write it.
  - Randem remains the shop directory. This shell does not add a Salesforce shop read.
  - The 300-mile search limit stays a [BS-3799](https://brompton.atlassian.net/browse/BS-3799) question. This page does not pretend an empty circle means the country has no shop.
  - Header and search stay, because the 14:14 edit removed the hide-navigation line. All 11 storefronts share the unprefixed path.
  - The new page does not copy the old overlay's analytics, which include a hashed email and phone.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "Do hire, subscription, and FAQ still appear under the form?"**
   - **Your Answer**: No. David deleted that scenario from the acceptance criteria at 09:53 on 21 Oct, and Asitha confirmed at 10:21 that the page ends after Send Request with nothing after it. That now matches the prototype. The page mounts no Bloomreach content area below the form, and the site footer still comes from the shared layout like on every other page.

2. **Q: "Should Book a Test Ride on the store page open this new form?"**
   - **Your Answer**: No. At 14:14 David replaced "land on `/find-a-store/test-ride`" with "continue with the existing UI". Today that button opens the overlay on the same page (`StoreFinderDetails.vue:142-146`). The new bar, the article card, and the bike page are the entry points that go to this URL, and they are [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811).

3. **Q: "Asitha asked to split desktop and mobile. Do we need two stories?"**
   - **Your Answer**: Yes. Asitha decided on 21 Oct that the ticket will be split, and he said desktop designs will be provided. The customer still gets one responsive page at one address, so the split is about delivery order, and the acceptance criteria stay the same. Until the second ticket appears, our working recommendation is that BS-3801 keeps the route, the config group, the page shell, and the mobile layout (which can follow today's Find a Store look), and the new ticket takes the desktop layout once its designs are attached. That recommendation is provisional until Asitha or David creates the second ticket.

4. **Q: "Does this story fill in the model dropdown, the store cards, and the contact fields?"**
   - **Your Answer**: It places the three sections in that order, including a map region in the closest-store section. [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), and [BS-3804](https://brompton.atlassian.net/browse/BS-3804) fill the controls. Send Request does not email anyone in this story.

5. **Q: "Will the new route hide the content page that might already live at that address?"**
   - **Your Answer**: Yes, the catch-all stops handling that path once we register it, and the new page mounts no content area. That is the intended result since the 21 Oct edit, because the page ends after the form. If editors have published anything at `/find-a-store/test-ride`, tell them before release that it will stop showing there.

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
| ~~**AC3**~~ | **Withdrawn.** David Tidy deleted "Existing content retained [A3]" at 09:53 on 21 Oct 2026. Asitha Navaratne, 21 Oct 10:21: "The page will end after the 'Send Request' button, i.e. nothing after it". | No Vue file under Find a Store renders hire, subscription, or FAQ. The content under Find a Store is `find-a-store-page-container` (`StoreFinder.vue:85`), mounted only there. | Not applicable. | Registering the route stops the catch-all rendering that path, so anything published there stops showing. That is now intended. | Mount no `br-component` under the form. Assert its absence in the page spec. | `WITHDRAWN` |
| **AC4** | On a store page or Find a Store, a test-ride action continues with the existing UI. The 14:14 edit replaced "land on `/find-a-store/test-ride`". | The details button opens `StoreFinderBTRF` on the same page (`StoreFinderDetails.vue:63-72`, `:142-146`). The results list links to the store page and has no test-ride button. | Feasible by leaving those callers alone. | `StoreFinderDetails.spec.ts` locks the button's presence. It does not lock a destination URL. Do not change that button. | No code change on Find a Store or the store page for this story. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **The page ends after the form (A3 withdrawn)**: David Tidy deleted the "Existing content retained [A3]" scenario at 09:53 on 21 Oct 2026, and Asitha Navaratne wrote at 10:21 the same day that the page ends after Send Request with nothing after it. The prototype already ended there, and Feature Descriptions had dropped A3 from its assumptions at 16:34 on 9 Oct, so all three sources now agree. The page mounts no Bloomreach content area under the form. The site footer comes from the shared layout and is not page content, so it stays. This replaces the earlier Bucket A item that kept hire, subscription, and FAQ.
- **Desktop and mobile become two tickets (decided, not yet created)**: Asitha wrote at 10:21 on 21 Oct that the ticket will be split and that desktop designs will be provided. This replaces the earlier Bucket A item that kept one ticket. The decision belongs to the tech lead and does not change what the customer sees, so it is not a Product question. No second ticket exists under BS-3798 and no desktop design is attached as of 23 Oct. The working recommendation is that BS-3801 keeps the route, the config group, the shell, and the mobile layout, and the new ticket takes the desktop layout. Run `/sync-ticket BS-3801` again when the second ticket or the designs appear.
- **Header, search, and chat stay visible**: The same 14:14 edit deleted "site navigation, search and the chat button are hidden". [BS-3808](https://brompton.atlassian.net/browse/BS-3808) keeps the new Test ride bar off this page and leaves chat in its usual place.
- **Store page and Find a Store keep today's test-ride UI**: The same 14:14 edit. The button already opens the overlay. Do not retarget it.
- **Empty sections, not the finished form**: [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), and [BS-3804](https://brompton.atlassian.net/browse/BS-3804) own the controls. This story fixes the order and includes the map region. Asitha's "empty form plus the map" matches that split. The Technical Analysis field was cleared to TBD at 06:24 on 13 Oct, so the earlier "placeholder" sentence is not the spec.
- **Hero image is a config field**: The acceptance criterion says the image comes from the VSF config. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) lists the heading and intro and does not list the image. Add the image key with the heading and intro. Do not hardcode the prototype sentence.
- **Empty-market message**: Owned by [BS-3799](https://brompton.atlassian.net/browse/BS-3799). This story's Given is a market that has participating stores.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The content-area dependency went away when A3 was withdrawn on 21 Oct.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The earlier disagreement between the prototype and the A3 scenario was resolved on 21 Oct, when David withdrew the scenario. See the first Bucket A item.

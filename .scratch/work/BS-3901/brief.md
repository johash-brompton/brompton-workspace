# BS-3901 — Request page: /find-a-store/test-ride layout and intro Desktop (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (3 GREEN / 0 RED Requirements)
> **Jira**: [BS-3901](https://brompton.atlassian.net/browse/BS-3901) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `5c262cf7` (re-verified `2026-11-12`; local `HEAD` `0a068e28`). First pass read `b2a1d1b6` on `2026-10-27`; the layout files have not changed since.

The prototype at `online-booking-1.8.html` was read as source on 27 Oct 2026. The screen claims below are that file. The route and layout claims are what the website code does on the commit above.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story is the wide-screen layout of `/find-a-store/test-ride`. A customer on a large window who wants to try a Brompton should see one focused page: a hero, a short explanation, and a single form. The shop contacts them afterwards. The model choices, the way the map moves, and the contact fields belong to the neighbouring stories. This one decides how those sections sit when the window is wide.

David Tidy cloned [BS-3901](https://brompton.atlassian.net/browse/BS-3901) from [BS-3801](https://brompton.atlassian.net/browse/BS-3801) at 09:02 UK time on 27 Oct 2026, two minutes after renaming BS-3801 to the mobile story. At 09:09 he saved the acceptance criteria that are live now. In a market that has participating stores, the page shows a hero image, a heading, and an intro from the VSF config. VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system editors use to change copy for each market without a code release. The example still written in the criteria is "Try a Brompton" and "Submit this form and the store will contact you to schedule an appointment." The sections run down the page in this order: model(s), then the closest store and the map beside each other, then contact details, then the submit button. The 09:09 edit is the phrase that puts the store and the map in one row. The clone, saved a few minutes earlier, had listed "closest store/Map" inside the stacked order.

The page has no sticky bar and no booking tray. A test-ride action on a store page or on Find a Store continues with the screen it uses today.

The Technical Analysis field, saved at 09:07, links the clickable prototype `online-booking-1.8.html`, screen `future/testride`. At 09:19 David updated Feature Descriptions on the parent feature [BS-3798](https://brompton.atlassian.net/browse/BS-3798), marked the older 1.4 prototype "DO NOT USE", and pointed the feature at that same 1.8 file. Assumptions A2, A3, and A7 stay off that list, as they have since 16:34 on 9 Oct. On a window at least 1024px wide, the 1.8 screen draws the shop cards in the left half and the map in the right half, at the same height, inside a form area up to 1400px wide. The hero runs the full width of the page. Below 1024px the cards sit under the map, which is the mobile story. The mobile criteria, saved again at 09:21, still stack the store and the map.

The same 1.8 screen also draws a "Your test ride request" summary beside the contact details, an optional message box, and the intro "Take a spin, see the fold, and get all your questions answered." A control on the prototype can hide the hero. An earlier read found it unchecked, but it was checked when I loaded the file on 5 Nov, so I do not rely on its default. The feature's out-of-scope list still drops remembered requests, cancel, and reschedule, and the prototype still contains a reschedule notice and an "already requested" line.

At 09:21, twelve minutes after this story's criteria were saved, David added the words "standard Bloomreach Hero banner" to BS-3801 only. This story still says "hero image".

Asitha Navaratne wrote on BS-3801 at 10:21 on 21 Oct 2026 that the layout ticket would be split, that desktop designs would follow, and that the page ends after Send Request with nothing after it. BS-3901 is that second ticket. It has no comments. On 13 Oct he had said the design would follow Find a Store unless separate designs were provided. The 1.8 file is that design.

[BS-3802](https://brompton.atlassian.net/browse/BS-3802) owns the model control. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) owns store cards, how the map moves, and the four-card zoom. [BS-3804](https://brompton.atlassian.net/browse/BS-3804) owns the contact fields, the terms, and the marketing tick. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) already keeps the new Test ride bar off this address. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) owns the message for a market with no participating stores. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) owns the config keys and the UK English fallback when a key is missing. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) owns the route and the stacked order used below 1024px.

### 1.2 How the Website Works Today (Codebase Reality)

Vue Storefront, also called Alokai, is the storefront framework. It runs on Nuxt 2, which draws the first HTML on the server and then hands the page to the browser. `/find-a-store/test-ride` is not a page in that app. Find a Store is registered only as `/find-a-store` and `/find-a-store/stores/:id`, and only when the environment variable `NUXT_ENV_STORE_FINDER_ENABLED` is the string `true`. Both of those addresses render the same component. An address the router does not know, including `/find-a-store/test-ride`, falls through to the catch-all page. That catch-all shows a Bloomreach page when one is published at that path, and a 404 when it is not.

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

Find a Store draws the shop list and the map as a column. From 1024px they become one row. That switch is `@include for-desktop`, and the shared breakpoint `$desktop-min` is 1024px. The list column is 25rem at that width and 30rem from 1200px (`$desktop-l-min`). The list inside the map view carries the class `desktop-only`, so it is hidden while the layout is still a column. 768px does not change this page.

```11:37:brompton-vsf/pages/StoreFinder/StoreFinder.scss
.store-finder {
  display: flex;
  flex-direction: column;

  @include for-desktop {
    flex-direction: row;
    height: calc(var(--layout-height) - var(--usp-banner-height, 0px));
    min-height: 40rem;
  }

  &__sidebar {
    @include for-desktop {
      width: 25rem;
      flex: 0 0 25rem;
    }
    @media (min-width: $desktop-l-min) {
      width: 30rem;
      flex: 0 0 30rem;
    }
```

Book a Test Ride on a store page opens an overlay on that same page. The button shows when that shop's Randem record has both `Test_Ride__c` and `Show_Email_on_COM__c` set to true. Randem Retail is the dealer directory. The click handler is `StoreFinderDetails.vue:143-148`. The results list has no test-ride button. Each row links to `/find-a-store/stores/{id}`.

Content pages use PageHero, which keeps a desktop image and a mobile image. The desktop image has the class `desktop-only`, so it shows from 1024px. The mobile image has `smartphone-only`, so it shows below that (`components/brompton/organisms/PageHero/PageHero.vue:12-25`). The CMS wrapper reads each image's `cdn_url` (`components/cms/page/PageHero.vue:41-50` and `:181-182`).

The config document the heading and intro are meant to come from has no test-ride section (`types/bloomreach/VueStorefrontConfigBR.ts:125-135`). The loader reads the current market's document and does not substitute UK English when a key is missing.

The filtered store list lives in a shared `ssrRef` named `sf_results` (`composables/useStoreFinder/index.ts:18`). `ssrRef` is a value Nuxt carries from the server render into the browser. A second page that calls `useStoreFinder()` writes into the same list Find a Store is showing.

There is no bottom booking tray in Find a Store. `StoreFinderBTRF` is mounted only inside the map column (`StoreFinder.vue:80`). The product sticky bar is mounted only on the bike page.

```mermaid
flowchart TD
    URL["/find-a-store/test-ride today"]
    CatchAll["Catch-all pages/_.vue"]
    CMS["Bloomreach page if one is published, otherwise 404"]
    Narrow["Below 1024px: BS-3801 stacks model, store and map, contact, submit"]
    Wide["From 1024px: this story puts shop cards left and the map right"]
    Finder["Find a Store list and map already switch to a row at 1024px"]

    URL --> CatchAll --> CMS
    Narrow --> Wide
    Finder
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Find a Store already places the shop list beside the map from 1024px. The address `/find-a-store/test-ride` is not a Vue page. BS-3801 owns creating that page and the stacked order used on a narrow window.
- **Point 2 (What we are changing surgically)**: From 1024px, this story places the shop cards on the left and the map on the right, in two equal columns, inside a centred form up to 1400px wide. The hero stays full width. The model section, the contact details, and the submit button stay in the vertical order the criteria name.
- **Point 3 (What is blocked or needs PO confirmation)**: No product decision is open. The "Your test ride request" column on the 1.8 prototype has no scenario on this story, so it waits until Product writes one.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: The page shell, the route, and the heading and intro keys come from BS-3801. The wide row uses the same 1024px switch Find a Store and PageHero already use. The hero on a wide window is the desktop image of the Bloomreach Hero banner that BS-3801 named at 09:21 on 27 Oct.
- **Alternative we rejected & why**: Copying Find a Store's 25rem list column would keep a narrow list beside a wide map. The 1.8 prototype uses two equal columns. Asitha said on 21 Oct that desktop designs would be provided, and David linked that file on this story at 09:07. Pointing this address at `StoreFinder.vue` would show today's search page. Calling `useStoreFinder()` would write `sf_results`. Reusing `StoreFinderMap` unchanged would send a pin click to the store page, and that click belongs to BS-3803.
- **System invariants protected**: Find a Store's search, sort, and Book a Test Ride overlay stay on their current callers. `sf_results` stays the Find a Store list. Randem remains the shop directory. The 300-mile search limit stays a BS-3799 question. Header and search stay, because the line that hid them was removed on 9 Oct and was never copied into this story. All 11 storefronts share the unprefixed path. The new page leaves the old overlay's analytics on the store page, including the hashed email and phone.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "Which side is the map, and how wide is each column?"**
   - **Your Answer**: The 1.8 stylesheet places the shop cards in the left half and the map in the right half, and it makes the two columns equal from 1024px. Find a Store switches at the same width, and its list column is 25rem, widening to 30rem at 1200px. That width stays on Find a Store. The mobile criteria, saved at 09:21, still stack the store and the map below 1024px.

2. **Q: "The prototype shows a 'Your test ride request' summary beside the contact details. Do we build it?"**
   - **Your Answer**: We leave it out of this story. David linked the 1.8 prototype at 09:07 and, at 09:09, wrote the side-by-side pair into the criteria. He did not name the summary, the optional message, or the new intro sentence. The reschedule notice and the "already requested" line are already on the feature's out-of-scope list. Contact fields stay with BS-3804. If Product wants the summary, it needs its own scenario.

3. **Q: "Is the hero a Bloomreach banner or a picture from the VSF config?"**
   - **Your Answer**: There is one hero, on the page BS-3801 creates. At 09:21 David called that hero a standard Bloomreach Hero banner on the mobile story. PageHero already swaps a desktop image and a mobile image at 1024px, so this story shows the desktop image at full width. The heading and the intro still come from the VSF config. The prototype control that hides the hero has an unconfirmed default, and both stories require the image.

4. **Q: "Does this story create the route and fill in the model list, the cards, and the contact fields?"**
   - **Your Answer**: BS-3801 creates the route and the stacked shell. This story adds the wide-screen row on that page. BS-3802, BS-3803, and BS-3804 fill the controls. Send Request does not email anyone here. The four-card map height in the prototype is part of BS-3803's zoom scenario.

5. **Q: "The 1.8 intro sentence is different from the sentence quoted in the criteria. Which one do we ship?"**
   - **Your Answer**: The criteria say the heading and the intro come from the VSF config, so editors set the sentence through BS-3812. The quoted sentence is the example still written in the criteria. The 1.8 screen shows a different sentence. When a key is missing, the UK English fallback stays the one already chosen for the page shell, and the missing key is logged.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `origin/dev` @ `5c262cf7`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On `/find-a-store/test-ride`, in a market with participating stores, show the hero image, the heading, and the intro from the VSF config. Prototype examples: "Try a Brompton" / "Submit this form and the store will contact you to schedule an appointment." Sections run in stacked order: model(s), then closest store and map beside each other, then contact details, then the submit button. David Tidy, 27 Oct 2026 09:09. | The path is not a Vue route (`nuxt.config.js:238-250`). Find a Store stacks the list and the map until 1024px, then uses a row with a 25rem list (`StoreFinder.scss:11-37`). PageHero already swaps images at 1024px (`organisms/PageHero/PageHero.vue:12-25`). `VueStorefrontConfigBR` has no test-ride section (`VueStorefrontConfigBR.ts:125-135`). | Feasible as layout on the page BS-3801 creates. The empty-market sentence is BS-3799. The controls are BS-3802, BS-3803, and BS-3804. | Styles on the new page only. Do not edit `StoreFinder.vue`. Do not call `useStoreFinder()`. | From 1024px, shop cards left and map right, equal columns, form centred up to 1400px, hero full width using the PageHero desktop image. Model, contact, and submit stay stacked at the form width. Below 1024px, leave BS-3801's stack alone. | `GREEN` |
| **AC2** | No sticky bar and no booking tray on this page. | `StoreFinderBTRF` is mounted only at `StoreFinder.vue:80`. The product sticky bar is only on the bike page. BS-3808 already keeps the new Test ride bar off this URL. The 1.8 prototype hides its bottom bars on this screen. | Feasible by not mounting those pieces. | New page only. A shared Bloomreach top container can still show a banner that content placed on every page. | Do not mount the Test ride bar, the product sticky bar, or `StoreFinderBTRF`. Leave header, search, and any injected chat in place. | `GREEN` |
| **AC3** | On a store page or Find a Store, a test-ride action continues with the existing UI. | The details button opens the overlay on the same page (`StoreFinderDetails.vue:143-148`). The results list links to the store page and has no test-ride button. | Feasible by leaving those callers alone. | `StoreFinderDetails` locks the button's presence. Do not change that button. | No code change on Find a Store or the store page for this story. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Store and map sit in one row from 1024px**: David Tidy, 27 Oct 2026 09:09, added "aligned beside each other and not stacked" to this story. BS-3801, saved at 09:21 the same morning, still stacks the store and the map. The 1.8 prototype and Find a Store both switch at 1024px. Below that width, the mobile story keeps the stack. 768px does not switch this layout.
- **Cards on the left, map on the right, equal columns**: The 1.8 stylesheet places the cards in the left half with the map beside them, and the rule on `.screen .bk` makes the two columns equal. Find a Store's 25rem column, which becomes 30rem at 1200px, stays on Find a Store. Asitha said on 13 Oct that the page would follow Find a Store unless separate designs were provided, and on 21 Oct that the desktop designs would be provided. David linked the 1.8 file on this story at 09:07.
- **Model, contact details, and submit stay stacked**: The 09:09 criteria name a side-by-side pair only for the closest store and the map. The model section, the contact details, and the submit button keep the vertical order. The form is centred and capped at 1400px because that is the width the 1.8 screen uses. The hero runs the full width.
- **The summary column, the message box, and the new intro sentence stay out**: David linked the prototype at 09:07 and did not put those pieces into the 09:09 criteria. The heading and intro come from the VSF config. Editors publish the sentence, whether they use the example in the criteria or the sentence on the 1.8 screen. The optional message is absent from BS-3804. The reschedule notice and the "already requested" line are on the feature's out-of-scope list from 9 Oct.
- **One hero, the Bloomreach banner named on the mobile story**: At 09:21 David added "standard Bloomreach Hero banner" to BS-3801 and left this story's "hero image" as it was. PageHero already shows `image_desktop` from 1024px and `image_mobile` below that. The prototype control that removes the top image has an unconfirmed default, and both stories require the image. Heading and intro stay in the VSF config.
- **Prototype re-check, 5 Nov 2026**: I opened the 1.8 file in a browser and read its stylesheet. The desktop form layout starts at `min-width:1024px`. At 1023px the cards sit under the map. At 1024px the cards are on the left and the map is on the right, in two equal columns (253px each in the prototype's own scaled units, 291px each at a 1280px window). The form width is `Math.min(1400, window width - 80)`. I could not test windows wider than about 1280px, so the equal columns and the 1400px cap are read from the stylesheet only. The prototype fixes the map's height (`--maph`, "four store cards tall") and aligns it to the top of the row, so the map is shorter than the card column. Our fence uses `align-items: stretch`. The map height belongs to BS-3803, so this story leaves the map's own height alone and the row only has to keep the two columns equal in width. The "Remove the form page's top image" control was already checked when I loaded the file, so the line above saying it starts unchecked is not confirmed for the current file. Either way, both stories require the image.
- **The page ends after the form**: Asitha, 21 Oct 2026 10:21, on BS-3801: the page ends after Send Request with nothing after it. David had deleted the hire, subscription, and FAQ scenario from that story at 09:53 the same morning. This clone never contained that scenario. The site footer still comes from the shared layout.
- **No sticky bar, and today's test-ride actions stay where they are**: The focused-layout scenario is in this story's criteria. BS-3808 keeps the new bar off this URL. The entry-point scenario is the 14:14 edit from 9 Oct, carried into the clone: the store-page button already opens the overlay (`StoreFinderDetails.vue:143-148`). Header and search stay, because the hide-navigation line was removed that same afternoon and was not part of this story.
- **Empty regions, and the route belongs to BS-3801**: BS-3802, BS-3803, and BS-3804 fill the controls. The four-card map height is BS-3803. The empty-market message is BS-3799. BS-3801 registers the route. This story adds the wide row on that page and leaves `useStoreFinder()` uncalled, so `sf_results` stays the Find a Store list. On the epic tree it shares step 4 with BS-3801, and it is built after that shell.
- **BS-3801 now lists this story as a consumer of C1 and C3 (12 Nov 2026)**: C1 fixes the page-root order as the banner, `h1.test-ride__heading`, `div.test-ride__intro`, then the four sections, with the heading and intro outside the banner. C3 says `testRideConfig.heroImage` (`ImageBR`) goes only into `mobileImage` and `mobileImageAlt`, with `desktopImage=""`. This story's wide picture scenario is the reason to fill `desktopImage` and `desktopImageAlt` from that same field, so there is no contradiction and no new question. The spec now names the BS-3801 readers and log key, and puts `test-ride__band` on the heading and intro as well, so the 1400px cap covers them.
- **BS-3801 tightened C1 after its developer grill (18 Nov 2026)**: The page-root order, the heading and intro outside the banner, and Send Request as the last child with `type="button"` are unchanged, and those are the only parts of C1 this story relies on. The new sentences say three things. Send Request shows its normal enabled look with no click handler, and BS-3804 adds the handler and a `disabled` state only while a request is being sent. The model section has no help line under its heading, because BS-3802 adds "Select all that interest you." with its picker. The page shows no "already requested" or rescheduling notice, which this brief already kept out. Adding `test-ride__band` to the button changes its width, not its look, so this story's layout needs no edit.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- No feasibility gap is open. The wide row is CSS on the page the mobile story creates. The 1024px switch, the left-hand card column, and the Bloomreach hero image already exist on the site.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- No customer-facing contradiction is open. The 09:09 criteria name the side-by-side pair, and the 1.8 screen agrees on cards left and map right. The extra summary column is unnamed prototype chrome, recorded in Bucket A.

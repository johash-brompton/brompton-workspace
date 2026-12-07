# BS-3801 — Request page: /find-a-store/test-ride layout and intro Mobile (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_TO_IMPLEMENT` (3 GREEN / 0 RED Requirements, A3 withdrawn on 21 Oct 2026, phone scope confirmed 27 Oct 2026)
> **Sibling sync**: Synced 22 Nov 2026 against BS-3812's rewritten contract C3. BS-3812 is delivered in Bloomreach as the `testRideFormConfig` field group with no website code, so this story now wires the group itself and no longer depends on BS-3812. Jira showed no change for BS-3801 on 22 Nov.
> **Jira sync**: Synced 4 Nov 2026 against David Tidy's comment on this story (4 Nov 08:36 UTC, a link to BS-3901), the parent feature's Feature Descriptions edit (28 Oct 07:33 UTC), and his two replies on the parent feature (4 Nov 08:46 and 08:48 UTC). No requirement for this story changed. The 27 Oct sync covered the title and criteria edits, the clone link, and the sprint move.
> **Jira**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (re-checked 22 Nov 2026; branch `feature/BS-3801-test-ride-page-shell` @ `61bc4263` with the first pass uncommitted). Earlier checks: `5c262cf7` (11 Nov 2026), first verified on `0a068e28` (`2026-10-14`). Sections 1.2 and 3 still quote `0a068e28` lines; the edit targets did not change between the two commits, and `agent-tech-spec.md` carries the current lines.

Bloomreach and Randem Retail were not opened live while writing this brief. The route and layout claims are what the website code does on that commit.

**Developer grill, 18 Nov 2026** (`grill-log.md`): prototype v1.8 was read from its HTML (`.scratch/work/BS-3798/design-inventory-v1.8.md`) and compared with the criteria. The prototype is a guide, and the criteria win where the two differ. The developer settled nine decisions and routed none to Product. The items below marked "Decided by developer in grill, 18 Nov 2026" come from that session. On 18 Nov `brompton-vsf` `origin/dev` was `61bc4263`, and no commit since `5c262cf7` touches the files this brief cites.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story owns the phone layout of the page at `/find-a-store/test-ride`. A customer who wants to try a Brompton should land on one focused page, read a short explanation, and see a single form in one column. The store contacts them afterwards. The form's actual choices, the map behaviour, the wide-screen layout, and the emails belong to the next stories. This one builds the page those stories sit on.

David Tidy saved the acceptance criteria that are live now at **09:21 UTC on 27 Oct 2026**. The three scenarios say:

- In a market that has participating stores, the page shows a hero image, which the criterion names as a standard Bloomreach hero banner, then the heading and the intro sentence from the VSF config. The prototype wording quoted in the story is still "Try a Brompton" and "Submit this form and the store will contact you to schedule an appointment." The form is in stacked order: model(s), closest store and map, contact details, and a submit button. VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system editors use to change copy per market without a code release. Vue Storefront (also called Alokai) is the storefront framework this site runs on Nuxt 2, which draws the first HTML on the server and then hands the page to the browser.
- The page has no sticky bar and no booking tray.
- A test-ride action on a store page or on Find a Store continues with the existing screen, so it keeps the customer where they are instead of sending them to this new page.

The same morning, at 09:01 UTC, David renamed this story so the title ends in Mobile. At 09:02 UTC he replaced "in order: model(s), closest store, contact details" with the stacked line, and Jira recorded that [BS-3901](https://brompton.atlassian.net/browse/BS-3901) clones this story for the desktop layout. At 09:28 UTC he moved this story from the sprint Ready for Dev Refinement to Ready for Sprint Planning.

An earlier edit at 14:14 on 9 Oct removed two lines. The page no longer hides site navigation, search, or the chat button, and the store-page and Find a Store actions no longer "land on `/find-a-store/test-ride`".

The 21 Oct edit deleted the scenario labelled **[A3]**, which had kept the existing hire, subscription, and FAQ content under the form. The parent feature's **Feature Descriptions** field had already taken A3 off its "assumptions to confirm" list at 16:34 on 9 Oct. At 09:19 UTC on 27 Oct David marked the v1.4 prototype "DO NOT USE" and pointed the feature at prototype v1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`). The URL decision is still `/find-a-store/test-ride`, and A3 is still absent from the assumptions list.

Asitha Navaratne commented on this story twice. At **06:34 on 13 Oct 2026** (edited 07:15) he read the work as an empty form plus the map, asked whether desktop and mobile should be two tickets, and pointed out that the prototype ends after the Send Request button. At **10:21 on 21 Oct 2026** he answered both points: "This ticket will be split into two. The designs for desktop will be provided" and "The page will end after the 'Send Request' button, i.e. nothing after it". The desktop story now exists. No design file is attached to either story. His Technical Analysis sentence ("placeholder form and section") was written at 05:22 on 13 Oct and cleared back to TBD at 06:24, so that sentence is not an approved spec.

[BS-3802](https://brompton.atlassian.net/browse/BS-3802) owns which models the customer can pick. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) owns location, store cards, and how the map moves. [BS-3804](https://brompton.atlassian.net/browse/BS-3804) owns contact details, terms, and the marketing tick. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) already says the new Test ride bar is absent on this URL and that chat stays in its usual place. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) owns the "not available in this market" message. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) delivered the Bloomreach field group `testRideFormConfig` that holds the heading, the intro, and the model section heading. This story writes the fallback sentence for each field it shows.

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

The config document the story wants the heading and intro to come from has no test-ride section today (`types/bloomreach/VueStorefrontConfigBR.ts:125-135`). Other sections of that same document can store an image. The loader reads the current market's document and does not substitute UK English when a key is missing (`composables/useBloomreachVsfConfig/index.ts:50-69`). Find a Store headings use translation files, not this document.

The site's standard hero banner is the Bloomreach component `vuestorefront:PageHero` (`components/cms/page/RenderContent.vue:40`). The Vue organism it renders takes a phone image and a wide image as separate props (`components/brompton/organisms/PageHero/PageHero.vue:13-29` and `:110-116`), and it can place a heading and a marketing sentence on the picture (`:33-36`). End-to-end tests call that block the hero banner (`e2e/helpers/page-objects/banner.ts:11-12`). The phone image has the class `smartphone-only`, which Storefront UI hides from 1024px, and the wide image has `desktop-only`, which is hidden below 1024px (`node_modules/@storefront-ui/shared/styles/helpers/_breakpoints.scss:1-29`). The organism does not read the VSF config document. A content page supplies both images from the Bloomreach page component (`components/cms/page/PageHero.vue:181-182`).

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
- **Point 2 (What we are changing surgically)**: Add one new page at that address. On a phone, the existing hero banner shows the config picture once an editor fills it, with the heading and intro directly under it from the market's `testRideFormConfig` group and a code sentence behind each field. Under it, the form is one column: model, closest store with a map region, contact details, and a Send Request button that does not send the email. The page ends after that button. The store-page overlay stays where it is, and the site header and search stay visible.
- **Point 3 (What is blocked or needs PO confirmation)**: No product decision is open. [BS-3901](https://brompton.atlassian.net/browse/BS-3901) owns the wide-screen layout, including the banner's wide picture and the store list beside the map. This story does not build that layout.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: The new page sits inside the default layout, which already supplies the header, search, and footer. The heading and intro come from the config document the layout already loads, wired the way every earlier config group was: type, store field, loader line, and mock, with the fallback sentence in the page. The picture uses the existing hero-banner organism, with the config image passed into its phone and wide slots. The story adds one new page file and one new route inside the existing store-finder feature flag.
- **Alternative we rejected & why**: Pointing `/find-a-store/test-ride` at `StoreFinder.vue` would show today's search page, because any route name other than `store-finder-details` is the finder (`StoreFinder.vue:139-141`). Calling `useStoreFinder()` from the new page would overwrite `sf_results` on Find a Store. Reusing `StoreFinderMap` unchanged would send a popup click to `/find-a-store/stores/:id` (`StoreFinderMap.vue:52-55` and `:117-120`) and would look up the element id `store-finder-map`. Pin selection on the new form is [BS-3803](https://brompton.atlassian.net/browse/BS-3803), so this shell reserves the map region and does not take over that click. Mounting the Bloomreach page container so editors can drop a hero onto the address would also show whatever else is published there, and the 21 Oct edit removed that lower content. A plain image tag would leave the banner the acceptance criteria name unused.
- **System invariants protected**:
  - Find a Store's search, sort, and Book a Test Ride overlay stay on their current callers.
  - `sf_results` stays the Find a Store list. This page does not write it.
  - Randem remains the shop directory. This shell does not add a Salesforce shop read.
  - The 300-mile search limit stays a [BS-3799](https://brompton.atlassian.net/browse/BS-3799) question. This page does not pretend an empty circle means the country has no shop.
  - Header and search stay, because the 14:14 edit removed the hide-navigation line. All 11 storefronts share the unprefixed path.
  - The new page does not copy the old overlay's analytics, which include a hashed email and phone.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "Do hire, subscription, and FAQ still appear under the form?"**
   - **Your Answer**: No. David deleted that scenario from the acceptance criteria at 09:53 on 21 Oct, and Asitha confirmed at 10:21 that the page ends after Send Request with nothing after it. The 27 Oct criteria still end the page on the submit button. The page mounts no Bloomreach content area below the form, and the site footer still comes from the shared layout like on every other page.

2. **Q: "Should Book a Test Ride on the store page open this new form?"**
   - **Your Answer**: No. At 14:14 David replaced "land on `/find-a-store/test-ride`" with "continue with the existing UI". Today that button opens the overlay on the same page (`StoreFinderDetails.vue:142-146`). The new bar, the article card, and the bike page are the entry points that go to this URL, and they are [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811).

3. **Q: "Asitha asked to split desktop and mobile. Do we need two stories?"**
   - **Your Answer**: The split is already in Jira. David renamed this story to the phone layout at 09:01 UTC on 27 Oct, and [BS-3901](https://brompton.atlassian.net/browse/BS-3901) is the wide layout, cloned at 09:02 UTC. Its criteria put the closest store and the map beside each other. No design file is attached. This story keeps the route, the config group, the shell, and the stacked phone layout, including the banner's phone picture. BS-3901 takes the wide picture and the side-by-side layout.

4. **Q: "Does this story fill in the model dropdown, the store cards, and the contact fields?"**
   - **Your Answer**: It places the three sections in stacked order, including a map region in the closest-store section, and it places a Send Request button after them. [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), and [BS-3804](https://brompton.atlassian.net/browse/BS-3804) fill the controls. The button does not email anyone in this story. Its label is the `$t` key "Send Request" (BS-3812 contract C3, 3 Dec 2026).

5. **Q: "Will the new route hide the content page that might already live at that address?"**
   - **Your Answer**: Yes. On 18 Nov a content page answered at this address in UK, US, DE, FR, NL, IT, ES, and JP. The US one shows "Take a test ride", an "Ideal if you:" list, and a FIND A STORE button. The catch-all stops handling the path once we register it, and the new page mounts no content area, so those pages stop showing. The 21 Oct edit intends that, and the developer decided in the 18 Nov grill that it needs no PO question. Before the release that carries the route, the developer tells the content editors in UK, US, DE, FR, NL, IT, ES, and JP that their live page at this address gets replaced. The new page sets its own tab title from the page heading, so it reads "Try a Brompton | Brompton UK". The banner picture comes from the config group, so it does not need a hero component on that content page.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On `/find-a-store/test-ride`, in a market with participating stores, show the hero image (standard Bloomreach Hero banner), the heading, and the intro from the VSF config. Prototype examples: "Try a Brompton" / "Submit this form and the store will contact you to schedule an appointment." Then show the form in stacked order: model(s), closest store/Map, contact details, Submit button. | The path is not a Vue route. The catch-all can show a Bloomreach page or a 404 (`pages/_.vue:1-2`, `nuxt.config.js:232-250`). `VueStorefrontConfigBR` has no test-ride section (`VueStorefrontConfigBR.ts:125-135`). The loader does not fall back to UK English (`useBloomreachVsfConfig/index.ts:50-69`). The standard banner is `vuestorefront:PageHero` (`RenderContent.vue:40`), rendered by `PageHero.vue`, with separate phone and wide images (`:13-29`, `:110-116`). `smartphone-only` is hidden from 1024px (`_breakpoints.scss:22-26`). | Feasible. The page, the route, and the config fields are new. The empty-market sentence is [BS-3799](https://brompton.atlassian.net/browse/BS-3799). The wide image and the side-by-side map are [BS-3901](https://brompton.atlassian.net/browse/BS-3901). | New page and one route inside the existing store-finder flag. Do not edit `StoreFinder.vue`. Do not call `useStoreFinder()`. | Wire `testRideFormConfig` by the house pattern. Mount the existing PageHero organism only when `heroImage` has a picture, with the same image in the phone and wide slots. Render the heading and intro from `inlineCardHeading` and `inlineCardBody` directly under the banner, not on it, with the criteria sentences as fallbacks and no log. Stack the three section shells and a Send Request button that does not submit. Leave the controls to BS-3802, BS-3803, and BS-3804. The picture passes QA only once Asitha adds `heroImage` and an editor fills it (22 Nov 2026). | `GREEN` |
| **AC2** | No sticky bar and no booking tray. The 14:14 edit removed "hide navigation, search, and the chat button". | Header and search come from `layouts/default.vue` and `Header.vue:22-35`. The product sticky bar is only on the bike page. `StoreFinderBTRF` is only inside `StoreFinder.vue:79-80` and is a full-height overlay, not a bottom tray. There is no Vue chat component. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) already keeps the new Test ride bar off this URL. | Feasible by not mounting those pieces. | New page only. A shared Bloomreach top container can still show a banner that content placed on every page. | Do not mount the Test ride bar, the product sticky bar, or `StoreFinderBTRF`. Leave header, search, and any injected chat in place. | `GREEN` |
| ~~**AC3**~~ | **Withdrawn.** David Tidy deleted "Existing content retained [A3]" at 09:53 on 21 Oct 2026. Asitha Navaratne, 21 Oct 10:21: "The page will end after the 'Send Request' button, i.e. nothing after it". | No Vue file under Find a Store renders hire, subscription, or FAQ. The content under Find a Store is `find-a-store-page-container` (`StoreFinder.vue:85`), mounted only there. | Not applicable. | Registering the route stops the catch-all rendering that path, so anything published there stops showing. That is now intended. | Mount no `br-component` under the form. Assert its absence in the page spec. | `WITHDRAWN` |
| **AC4** | On a store page or Find a Store, a test-ride action continues with the existing UI. The 14:14 edit replaced "land on `/find-a-store/test-ride`". | The details button opens `StoreFinderBTRF` on the same page (`StoreFinderDetails.vue:63-72`, `:142-146`). The results list links to the store page and has no test-ride button. | Feasible by leaving those callers alone. | `StoreFinderDetails.spec.ts` locks the button's presence. It does not lock a destination URL. Do not change that button. | No code change on Find a Store or the store page for this story. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **The page ends after the form (A3 withdrawn)**: David Tidy deleted the "Existing content retained [A3]" scenario at 09:53 on 21 Oct 2026, and Asitha Navaratne wrote at 10:21 the same day that the page ends after Send Request with nothing after it. The 27 Oct criteria still end the column on the submit button. The prototype v1.8 note for this address says the page is just the form, ending with Send Request. The page mounts no Bloomreach content area under the form. The site footer comes from the shared layout and is not page content, so it stays.
- **Phone and wide layouts are two tickets**: David renamed this story to the phone layout at 09:01 UTC on 27 Oct 2026 and cloned [BS-3901](https://brompton.atlassian.net/browse/BS-3901) at 09:02 UTC. BS-3901's criteria put the closest store and the map beside each other and say they are not stacked. This replaces the earlier Bucket A item that treated the split as agreed but not yet created. No design file is attached to either story. This story keeps the route, the config group, the shell, the phone banner image, and the stacked column. BS-3901 takes the wide image and the side-by-side layout. David also moved this story to the sprint Ready for Sprint Planning at 09:28 UTC. That sprint field does not change the acceptance criteria.
- **The hero is the existing banner, fed from config** (decided by developer in grill, 18 Nov 2026: build the banner the criteria ask for, even though v1.8 opens with the picture switched off): At 09:21 UTC David added "(standard Bloomreach Hero banner)" to the hero image and left "from the VSF config" on the heading and the intro. The same sentence still lists the picture with those two sentences. BS-3901, which he did not give that parenthetical, still says the hero image comes from the VSF config. The build passes the config picture into the existing banner's phone slot and renders the heading and intro directly under it. It does not mount a Bloomreach page container to obtain the banner. The same picture fills the wide slot too (BS-3901 grill D2, 19 Nov 2026).
- **Prototype v1.8 does not replace the quoted intro**: At 09:19 UTC the feature marked v1.4 "DO NOT USE" and linked v1.8. That file's form page starts with the top image switched off, and its sample intro is "Take a spin, see the fold, and get all your questions answered." Two minutes later the acceptance criteria still required the hero image and still quoted "Submit this form and the store will contact you to schedule an appointment." The criteria are the fallback sentences. Editors can publish the v1.8 sentence in the config group. Decided by developer in grill, 18 Nov 2026: the prototype wording is editor content. The intro fallback stays the criteria's sentence. The model and store headings take v1.8's "Which model(s) do you want to try?" and "Select your closest store", because the criteria name those sections but give no heading text. On 22 Nov the US test channel already carries the v1.8 intro in `inlineCardBody`, which is that editor content at work. The help line "Select all that interest you." goes to BS-3802 with the model picker.
- **4 Nov 2026 delta changes nothing for this story**: David Tidy's 08:36 UTC comment only links [BS-3901](https://brompton.atlassian.net/browse/BS-3901) for Asitha Navaratne. Read live on 4 Nov, BS-3901 is the desktop clone, in Dev Refinement, and its criteria still put the closest store and the map beside each other. Its Technical Analysis field says TBD plus the v1.8 prototype link, so it adds no new rule for the phone page. The 28 Oct Feature Descriptions edit dropped assumptions A2 (BCC mailbox), A3, and A7 (bot protection) from the "to confirm" list. None of the three is a phone-shell concern, and A3 was already settled here. At 08:46 UTC David also wrote on the parent feature that the Junction pinning on Find a Store "has been requested to be removed". That repeats the epic scope line (distance-only, no pin) and the answer Dave gave on 22 Oct that [BS-3800](https://brompton.atlassian.net/browse/BS-3800) already records (`.wiki/decisions/ADR-001-nearest-store-order.md`). This story builds only an empty Closest store section and never sorts a store list, so it is unaffected. The sorting belongs to BS-3800 and BS-3803, and BS-3800's assumption stands. His 08:48 UTC reply says model choice and store choice should reuse the existing calls, which concerns [BS-3802](https://brompton.atlassian.net/browse/BS-3802) and BS-3803, not this shell.
- **Header, search, and chat stay visible**: The same 14:14 edit deleted "site navigation, search and the chat button are hidden". v1.8 still carries that note word for word from v1.4 and hides only the search box. Decided by developer in grill, 18 Nov 2026: keep the header and search as the criteria say. Chat on this page is BS-3808's tray. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) keeps the new Test ride bar off this page and leaves chat in its usual place.
- **Store page and Find a Store keep today's test-ride UI**: The same 14:14 edit. The button already opens the overlay. Do not retarget it.
- **Empty sections, plus the button**: [BS-3802](https://brompton.atlassian.net/browse/BS-3802), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), and [BS-3804](https://brompton.atlassian.net/browse/BS-3804) own the controls. This story fixes the stacked order, includes the map region, and renders a Send Request button that does not submit, labelled by the `$t` key "Send Request". Asitha's "empty form plus the map" matches that split. The Technical Analysis field was cleared to TBD at 06:24 on 13 Oct, so the earlier "placeholder" sentence is not the spec.
- **Hero image is a config field on the standard banner**: The 27 Oct criterion names a standard Bloomreach hero banner and keeps the heading and intro on the VSF config. The picture is the `heroImage` field the developer agreed with Asitha Navaratne on 22 Nov 2026 for the `testRideFormConfig` group. It skips the shared sanitizer, because that sanitizer turns `&` in an image address into `&amp;`. When it is empty the page mounts no banner, because an empty banner is a tall blank block. Do not hardcode the prototype sentence.
- **BS-3812 contract change (22 Nov 2026, `BS-3812#C3`)**: Asitha Navaratne built the Bloomreach group `VueStorefrontTestRideFormConfig` and closed [BS-3812](https://brompton.atlassian.net/browse/BS-3812) on 20 Nov as content-system work. The `testRideConfig` catalogue and the shared copy reader this brief relied on never existed in code and are dropped. The developer settled the rest in the 22 Nov discussion (`.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/notes.md`, Q3, Q4, Q6, Q9). Asitha's group is the contract. This story adds the group's type, store field, loader line, and mock, the way BS-498, BS-1134, BS-1367, and BS-1519 each wired theirs. The page binds `inlineCardHeading` as the heading (fallback "Try a Brompton"), `inlineCardBody` as the intro (fallback the criteria sentence, grill D4), and `heading` as the model section heading. `heroImage`, agreed with Asitha that day, is read now with no picture until an editor fills it. The other three agreed fields (`storeHeading`, `contactHeading`, `sendRequestLabel`) were replaced by `$t` keys on 3 Dec 2026 (next bullet). A blank field shows its fallback and writes no log. The group is present only on the US test channel today, so every other market shows the code sentences.
- **BS-3812 contract change (3 Dec 2026, `BS-3812#C3`, sibling sync 7 Dec 2026)**: BS-3812 grill G1 moved the store heading, contact heading, and Send Request label out of Bloomreach into `$t` keys in `lang/*.js`, because translation sheet v1.9 rows 22, 28, and 37 mark them "Language file/hardcode". The three fields were never created in Bloomreach, so no editor content is lost. Nothing in the acceptance criteria changes. PR 1830 already merged the Bloomreach reads with fallbacks to Dev, so the swap is a small follow-up on a new branch (spec: `agent-tech-spec.md` language-file row). Jira, 4 Dec 2026: Udana Rathnayaka's two comments ("Started testing on DEV" and the AC1 test notes with screenshots, "Tested in DEV. Please merge to UAT") report a pass on Dev and change no requirement.
- **Other prototype differences** (decided by developer in grill, 18 Nov 2026): v1.8 ends the page with a small "© Brompton 2026" line, but the normal site footer stays. v1.8 greys Send Request out until the contact fields and terms are filled; this shell renders the button in its normal style with no action, and BS-3804 decides the greyed-out look with its errors. The v1.8 address bar shows `/schedule-test-ride`, but the only route is `/find-a-store/test-ride`, with no alias. The v1.8 "already requested" and rescheduling notices are not built, because the epic puts both out of scope.
- **What to expect list keeps its list tags** (decided by developer in grill D10, 22 Nov 2026: "Keep list tags"; revised by grill D15, 26 Nov 2026): the shared sanitizer `sanitizeHtmlValue` drops `ul` and `li`, so the `load()` line sanitizes `whatToExpectItems` with its own `sanitizeHtml` call, and BS-3807 receives its three items as a safe list. `sanitizeHtmlValue` itself stays unchanged.
- **Sanitizer defaults for What to expect** (decided by developer, 26 Nov 2026, grill D15, at reviewer SindujanK's request; `BS-3812#C3` and `#C6` updated the same day): Product fills `whatToExpectItems` with the Bloomreach rich text editor, so the `sanitizeHtml` call drops its `allowedTags` and `allowedAttributes` and uses the sanitize-html 2.11.0 defaults. Those still keep `ul`, `li` and links with `href` and `target`, and still strip `<script>`, event attributes and images; they also keep the paragraphs and headings the editor writes. Load test L3 adds a `<p>` and expects it kept, so putting the old list back fails a test. The code change is a later `/implement-ticket BS-3801`.
- **One PR, no wait on BS-3812** (decided by developer, 22 Nov 2026): the 18 Nov plan kept the PR a draft until BS-3812 code reached `dev`. That code will never exist, so the wiring step runs now on the same branch after the first pass, and the developer opens one PR when it is done. The hero image stays in this story's scope, so no PO question.
- **Brand text styles** (decided by developer in grill, 25 Nov 2026, D11 to D14): QA tests against prototype v1.8, which draws a blue Send Request and lighter headings than the site's bold, so the page follows the Brompton brand toolkit instead of the site's defaults. "Try a Brompton" is Brompton Slab at normal weight, the intro is Bilo at 18px, and the section headings are Bilo at normal weight at 22px (24px from 1024px). The gaps tighten by one step of the existing spacer scale. Send Request is Brompton Blue (`#002FA7`) with white uppercase Bilo Medium text and does not change colour on hover. Where the toolkit and the prototype differ (the prototype's Arial), the toolkit wins. Only this page's stylesheet changes, and BS-3804 styles the button's in-flight disabled state.
- **Acceptance risk, not a blocker (22 Nov 2026)**: the picture-from-VSF-config part of AC1 passes QA only once Asitha adds `heroImage` to the group and an editor fills it on the channel QA tests. The store and contact headings and the Send Request label stay on their code sentences until he adds those three fields. The code is complete either way, so the row stays `GREEN`; QA is told in the handover. The developer also confirms with Asitha that his "Inline Card" fields mean this page's heading and intro, as their values suggest. If he meant the article card, only those two bindings move.
- **Empty-market message**: Owned by [BS-3799](https://brompton.atlassian.net/browse/BS-3799). This story's Given is a market that has participating stores.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The content-area dependency went away when A3 was withdrawn on 21 Oct.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The prototype is a guide, not a finished design, so the developer decided each of its differences from the criteria in the 18 Nov 2026 grill. None went to Product.

# BS-3798 — Test ride a Brompton: online test ride request (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Deep` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **⚠️ FRONTIER MODEL ESCALATION RECOMMENDED**: 15 child stories, conflicting acceptance criteria, and a store-search ceiling. Use the largest available model for a second pass before sprint planning.
> **Status**: `BLOCKED_ON_PO` (12 GREEN / 3 RED stories)
> **Jira**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798) | **Type**: Releasable Feature (parent of [BS-3799](https://brompton.atlassian.net/browse/BS-3799) through [BS-3813](https://brompton.atlassian.net/browse/BS-3813))
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

This brief is the epic-level Dev Refinement. Child stories stay the units of work. Two Product Owner questions remain in `po-questions.md`: when the bar appears on an article, and whether the bar and bike-page links hide when a market has no participating shop. David Tidy answered questions 1 and 2 on 4 Nov 2026, and question 5 (where the form starts) was answered on 15 Oct 2026. Everything else below is settled enough to build, or is an engineering fallback if Product does not reply.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A prospective customer should be able to ask for a free test ride at a participating shop from brompton.com, without hunting for a phone number. The shop and the customer then arrange the ride themselves. Brompton does not store a booking, offer a time slot, or remember the request on the next visit.

The feature is phase 1 of [BS-3798](https://brompton.atlassian.net/browse/BS-3798), written by David Tidy on 9 Oct 2026. The actively edited field is **Feature Descriptions** (`customfield_11145`), last saved at **16:34 UK time on 9 Oct 2026**. The **Story Description** field (`customfield_11161`) is the creation snapshot and still lists assumptions A2, A3, and A7, which David removed from Feature Descriptions in that 16:34 edit.

What the customer should get, reading the feature and the child stories together:

- A minimisable sticky **Test ride a Brompton** bar on the home page and on articles, linking to `/find-a-store/test-ride`. Category pages such as Bikes are out of that bar story as of 16:59 the same day.
- An inline card part-way through an article, and a test-ride block plus link on a bike product page.
- A single form: models of interest, a nearby participating shop, contact details, terms, and an optional marketing tick.
- An email to the shop, an acknowledgement email to the customer, and a confirmation panel. The panel does not leave a "Test ride requested" state behind.
- Copy for each of the 11 markets edited in the Bloomreach VSF config file. Bloomreach CMS is the content system. Bloomreach Engage is the system that sends campaign emails and stores consent. Alokai (Vue Storefront) is the website framework this shop runs on.

Success looked for in this phase is a click-through rate on the bar of at least 3%, up from about 1% on today's banner. Submission tracking is for later reporting.

### 1.2 How the Website Works Today (Codebase Reality)

Today the customer cannot submit a request on a page called `/find-a-store/test-ride`. The website registers only `/find-a-store` and `/find-a-store/stores/:id`, and only when store finder is switched on. Any other address under the site, including a content page at `/find-a-store/test-ride`, is rendered by the catch-all content page.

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

The shop product page sends the customer to `/find-a-store` with the words **Find your nearest store**. It does not carry the bike line. Booking starts on a shop's details panel. The **Book a Test Ride** button shows when that shop's record has both the test-ride flag and permission to show its email on brompton.com. The form is an overlay on the same page, and it also requires a non-empty email address before it appears.

Randem Retail is the dealer directory the website searches. Salesforce is where staff maintain shop flags. The website's Salesforce connection only reads knowledge articles. Shop flags arrive already copied onto each Randem shop, inside an `attributes` list. The test-ride flag is `Test_Ride__c`. Permission to show the email is `Show_Email_on_COM__c`. The line a shop is listed as selling is a flag such as `C_Line_Dealer__c`. That flag is a range the shop sells. It is not a count of demo bikes in the shop today.

The search is a circle of 300 miles around one point. The first search uses one city per market (London for the UK, New York for the US, and the same list for the other nine storefronts). There is no lookup that turns the visitor's IP address into a neighbourhood. The control labelled as current location calls the browser's location prompt.

```43:52:brompton-vsf/composables/useStoreFinder/index.ts
      if (locationChanged) {
        findNearestStoresResponse.value = await findNearestStores({
          measure: 'mi',
          radius: 300,
          latitude: params.locationDetails.geometry.location.lat,
          longitude: params.locationDetails.geometry.location.lng
        });
      }

      results.value = getFilteredStores(findNearestStoresResponse.value, params.storeType, params.bikeType, junctionPriorityRadius.value);
```

On the **All Stores** filter, a Brompton Junction inside the priority radius is sorted above other shops, and only then by distance. The radius falls back to `40233` when the market setting is missing, which is larger than the 300-mile search, so every Junction in the result is pinned. The customer-facing Junction label already comes from `Level__c`, through the accreditation helper.

```90:107:brompton-vsf/composables/useStoreFinder/helpers/index.ts
  if (filter && filter.types === '*') {
    stores.sort((storeA, storeB) => {
      const isStoreAPriority =
        getStoreAccreditationLevel(storeA.locationInformation) === StoreAccreditationLevel.JUNCTION &&
        storeA.distance <= junctionPriorityRadius;
      const isStoreBPriority =
        getStoreAccreditationLevel(storeB.locationInformation) === StoreAccreditationLevel.JUNCTION &&
        storeB.distance <= junctionPriorityRadius;
      if (isStoreAPriority !== isStoreBPriority) {
        return isStoreAPriority ? -1 : 1;
      }
      return storeA.distance - storeB.distance;
    });
  }

  if(filter && filter.types !== '*' && filter.types.includes(StoreAccreditationLevel.JUNCTION)) {
    stores.sort((storeA, storeB) => storeA.distance - storeB.distance);
  }
```

Submitting today's overlay asks an AWS counter for the next enquiry number, then emails the shop through the Bloomreach Engage campaign **Try Brompton Test Ride Dealer Email**. There is no customer acknowledgement campaign, no reply-to, and no BCC in that send. The overlay then writes customer and shop events into Bloomreach Engage. The analytics event `book_a_test_ride_form` includes a hashed email, a hashed phone number, and the shop's raw email. New events for this feature must leave personal data out.

```72:93:brompton-vsf/integrations/src/testRide/testRideService.ts
      await triggerTransactionalEmail(context, {
        campaignName: 'Try Brompton Test Ride Dealer Email',
        emailTemplateId: this.configuration.testRideEmailTemplateId,
        emailParams: {
          enquiry_id: enquiryId,
          store: {
            name: params.storeName,
            email: params.storeEmail
          },
          customer: {
            first_name: params.firstName,
            last_name: params.lastName,
            phone: params.phoneNumber,
            email: params.email,
            message: params.customerMessage
          },
          bike_type: params.bikeType,
          test_ride_date: params.testRideDate,
          test_ride_time: params.testRideTime
        },
        recepientEmail: params.storeEmail
      });
```

Home is the catch-all content page (`pages/_.vue`). Category pages are `pages/Category/Category.vue`. Blog posts and Salesforce articles render one HTML string. Guides built in Bloomreach are a list of blocks. There is no Vue component for a black test-ride bar, and no chat-widget component in the repo. Cookie consent is the Cookiebot dialog. The country picker is `CountrySelector` in the header.

```mermaid
flowchart TD
    subgraph today [What the customer can do today]
        PDP["Bike page: Find your nearest store"]
        FAS["Find a store: 300-mile search"]
        Details["Shop details"]
        Overlay["Book a Test Ride overlay"]
        Dealer["Engage email to the shop only"]
        PDP --> FAS --> Details --> Overlay --> Dealer
    end
    subgraph phase1 [What phase 1 adds once the five questions are settled]
        Bar["Sticky bar on Home and articles"]
        Card["Article card and bike-page block"]
        Page["Request page at /find-a-store/test-ride"]
        Ack["Acknowledgement email to the customer"]
        Bar --> Page
        Card --> Page
        Page --> Dealer
        Page --> Ack
    end
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Participating shops, distance search, the Junction label, the dealer email, the enquiry number, and marketing consent in Bloomreach Engage are already live on Find a store. The new page is a focused form on top of that path.
- **Point 2 (What we change surgically)**: Add `/find-a-store/test-ride`, the bar, the article card, and the bike-page block in `brompton-vsf`. Reuse the Randem search and `TestRideService`. Keep Find a store's Book a Test Ride overlay as it is, because [BS-3801](https://brompton.atlassian.net/browse/BS-3801) was edited at 14:14 on 9 Oct to say those entry points continue with the existing UI.
- **Point 3 (What is blocked)**: Two customer outcomes are still open: when the bar appears on an article, and what "no shops in this market" means for the bar and bike-page links when we can only search 300 miles. Fallbacks are written so a sprint can start if Product is silent.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses `useStoreFinder` and `useRandem` for the shop list, `getStoreAccreditationLevel` for the Junction label, `TestRideService.sendBookTestRideEmail` for the shop email, the existing enquiry counter, and `triggerTransactionalEmail` for a second customer campaign. Copy for the new UI goes in the Bloomreach `vue-storefront/config` document, with a UK English fallback added in our reader because the current loader does not supply one.
- **Alternative we rejected**: A new Salesforce shop API, a country-wide shop query, a live demo-bike stock check, and a flag that limits the distance-only sort to the new page. Asitha Navaratne floated that flag on 13 Oct, then set the Technical Analysis field back to TBD. David Tidy's 4 Nov answer makes the flag unnecessary, because [BS-3800](https://brompton.atlassian.net/browse/BS-3800) changes `getFilteredStores` for Find a store directly.
- **System invariants protected**:
  - Shop lists stay on Randem. We log a shop that is flagged for test rides and has no email. We do not write the shop record back to Salesforce.
  - The 300-mile circle stays the search. We do not pretend an empty circle means the whole country has no shop.
  - `Level__c` stays the source of the Junction label.
  - `sf_results` stays the filtered list. The raw nearby response stays untouched.
  - Find a store's locking tests stay green unless Product chooses to change that page's order.
  - New analytics events carry source, page type, storefront, shop id, and model names. They do not carry name, email, phone, or the shop email address.
  - All 11 storefronts get the new copy keys, with UK English when a market key is missing.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "The story says the Salesforce store API. Are we building a Salesforce integration?"**
   - **Your Answer**: The customer outcome is "only shops flagged Test ride, with an email". Those flags already arrive on the Randem shop record. The website's Salesforce client only reads knowledge articles. We filter the Randem list. Asitha wrote the same conclusion on [BS-3799](https://brompton.atlassian.net/browse/BS-3799) on 13 Oct at 05:02, then cleared the field to TBD at 06:16.

2. **Q: "Can we hide the bar for a whole market that has no test-ride shop?"**
   - **Your Answer**: We can hide it when the 300-mile search around that market's usual city is empty. We cannot prove the country is empty. [BS-3799](https://brompton.atlassian.net/browse/BS-3799) dropped its own market rule on 3 Nov, but [BS-3808](https://brompton.atlassian.net/browse/BS-3808) and [BS-3811](https://brompton.atlassian.net/browse/BS-3811) still carry one. That is question 4 for Product. Until they answer, the bar stays up, and the form explains when the local search is empty.

3. **Q: "Should Find a store stop pinning Junction shops?"**
   - **Your Answer**: Yes. David Tidy wrote on 4 Nov 2026 that the pinning has been requested to be removed, and the nearest shop comes first. That matches the acceptance criteria and the feature description edited at 16:34 on 9 Oct, and it replaces the story note that said to leave Find a store alone. The label on a Junction shop stays. The decision is recorded in ADR-001.

4. **Q: "The prototype still shows a remembered request, a cancel sheet, and a time picker."**
   - **Your Answer**: The feature's out-of-scope list, saved in Feature Descriptions, drops remembered state, cancel, reschedule, and time selection. [BS-3807](https://brompton.atlassian.net/browse/BS-3807) repeats that no "Test ride requested" state is shown. We do not build those screens.

5. **Q: "Do we BCC a central mailbox, add Turnstile, or keep hire and FAQ under the form?"**
   - **Your Answer**: David struck the BCC scenario on [BS-3805](https://brompton.atlassian.net/browse/BS-3805) at 14:31 and removed assumption A2 and the Turnstile assumption A7 from Feature Descriptions at 16:34. We do not build those. Hire, subscription, and FAQ stay under the form because that scenario is still live on [BS-3801](https://brompton.atlassian.net/browse/BS-3801) and was not struck. Johash marked that argument closed on the epic comment on 13 Oct.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BS-3799** | Offer only Test ride shops, with name, address, coordinates, phone, email, and store type. Exclude a flagged shop with no email and log it. AC4 (hide every entry point when the market has no flagged shop) was removed by Kamil Stepien on 3 Nov 2026. | Flags arrive on the Randem shop. The button already requires `Test_Ride__c` and `Show_Email_on_COM__c`. The search is a 300-mile circle around one city. Logging to the server console is available. Writing the shop back to Salesforce is not. Implemented locally on `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677`, not pushed. | The shop list and the log are feasible and built. The market-wide empty check no longer belongs to this story. | New page filter only, as one export in `helpers/index.ts`. `helpers.spec.ts` locks the Test Rides filter. | Exclude a shop that lacks an email or is not allowed to show its email, matching today's booking button, and log the shop id. The hide rule on the bar and bike page is question 4. | `GREEN` |
| **BS-3800** | Pre-select the nearest participating shop on the form. On Find a store, list nearest first and stop pinning Junction. Keep a Brompton Junction label. Tie-break equal distance by shop name. The story note says this should not change current store finder behaviour. | All Stores pins Junction inside the priority radius, then sorts by distance (`helpers/index.ts:90-103`). The Junction filter sorts by distance only. The label already comes from `Level__c`. There is no alphabetical tie-break. | Both behaviours are feasible. David Tidy chose nearest-first on 4 Nov 2026. | Changing All Stores sort changes `/find-a-store`, the map, and `helpers.spec.ts:216-227` plus `useStoreFinder.spec.ts:222-289`. | Confirmed by David Tidy, 4 Nov 2026: change both lists to nearest-first, keep the Junction label, and update the locking tests in the same change (see ADR-001). | `GREEN` |
| **BS-3801** | Page at `/find-a-store/test-ride` with hero, intro, then model, shop, contact. No sticky bar or booking tray on that page. Hire, subscription, and FAQ stay below the form. A test-ride action on a shop page or Find a store continues with the existing UI. | The address is not a registered route. The catch-all can still show a Bloomreach page there. The shop-page action opens `StoreFinderBTRF`. At 14:14 David removed "hide navigation, search, and chat" and changed the shop-page outcome from "land on the new form" to "continue with the existing UI". | Feasible. The new route must re-render the existing lower page content or the hire and FAQ blocks disappear. | New route in `nuxt.config.js` beside the store-finder routes. Do not retarget `StoreFinderDetails.vue` Book a Test Ride. | Build the form page and keep the lower content. Leave the existing overlay on Find a store. | `GREEN` |
| **BS-3802** | Default Any model. Pre-select the line when the customer came from that bike page. Multi-select in Pedal and Electric groups. One scenario filters shops to those that stock the chosen models and greys out unavailable models. The Interest only scenario says nothing is filtered or greyed out, and Renewed bikes are not offered. | The overlay builds one bike dropdown from dealer-line flags whose value is exactly `true`, plus Not Sure (`StoreFinderBTRF.vue:158-162`, `ATTRIBUTE_META_CONFIG` in `types/index.ts:39-53`). The product record has a name, SKU, numeric category ids, and free-text `BRAND__Text`. It has no model-line enum. There is no demo-stock endpoint. David added the filter scenarios at 17:39 on 9 Oct and left Interest only in place. Asitha's Technical Analysis, set at 07:05 on 13 Oct, says shops will have to be filtered by exact model. | The multi-select and the email text are feasible. Live "in stock" is not. Filtering by the dealer-line flags is feasible and still contradicts Interest only. | Filtering reuses `hasAttribute` (`helpers/index.ts:109-110`) and must not change the Find a store bike dropdown. | Confirmed by David Tidy, 4 Nov 2026: reuse the existing calls, so a chosen model limits the shops and a chosen shop limits the models, through the dealer-line flags. No stock endpoint. Pre-select a line only when the product name or brand text contains that line name. Otherwise Any model. Renewed stays off the list. | `GREEN` |
| **BS-3803** | On load, take approximate location from the current GeoIP function with no permission prompt, and say "Showing locations near [area]". Postcode search recentres the map and pre-selects the nearest shop. Show four cards, then Load more. Map pans and zooms. Scroll-wheel zoom stays off. Zoom fits the shops currently loaded. | First search uses `storeFinderDefaultLocations` for the storefront. `getCurrentLocation` in `StoreFinderForm.vue:222-238` calls `navigator.geolocation.getCurrentPosition`, which is the permission prompt. Postcode entry today is Google Places autocomplete. The map is already Google Maps. | The card list, postcode geocode, map fit, and the existing permission prompt are feasible. A silent neighbourhood lookup does not exist. Product confirmed the prompt on 15 Oct 2026. | New form page. Shared map component can be reused if we do not change Find a store's search form. Find a Store still prompts only after its location button. | Present the browser prompt when the location section opens. If allowed, search from that point and label the area. If refused or the lookup fails, open on the market's usual city and show the existing message. Postcode search still moves the list. | `GREEN` |
| **BS-3804** | First name, last name, email, phone with country code, required terms, optional marketing tick. Scroll to the first invalid field. Terms open in a sheet from config. Marketing consent is stored in Bloomreach Engage. `bike_type` on the customer profile is a comma-separated list. The browser may autofill the fields. | The overlay already collects name, email, phone, one bike type, and the marketing tick, and Engage receives consent categories. Terms are not a config-driven sheet. Autofill is ordinary browser behaviour on named inputs. | Feasible as an extension of the current submit. | `testRideService.ts` customer event and the form component. Keep the consent category set. Legal copy is a dependency already named on the story. | Build the fields and the sheet. Send the selected lines as one comma-separated `bike_type`. Give inputs autocomplete attributes. | `GREEN` |
| **BS-3805** | Email the selected shop's address with name, email, phone, models or Any model, shop name, and the time the request was submitted. The BCC scenario is struck through. Each repeat request is emailed. | The dealer campaign sends to `storeEmail` with a single `bike_type` plus appointment date and time. The body has no BCC and no reply-to. At 14:31 David also removed the reply-to scenario and the send-failure scenario. | Feasible. The from-address and template live in Engage. The submission time is the time of send, which matches the out-of-scope rule on appointment slots. | `sendBookTestRideEmail`. Take the enquiry number only after validation when this path is touched, so a rejected form stops consuming counter values. | Extend the dealer payload with the model list and submitted time. Do not add BCC. If the send fails, keep the form and the entered details, because the confirmation story only shows after a successful send. | `GREEN` |
| **BS-3806** | After the shop email, email the customer from rides@brompton.com with the configured subject, shop name, address, phone, models, what to expect, Call store, and Directions. | The repository sends one transactional campaign, to the shop. Engage events are written for the customer. They are not this acknowledgement email. | Feasible as a second `triggerTransactionalEmail` call after the shop send succeeds. The from-address is set on the Engage template. | New campaign name and template id in the test-ride middleware config. No change to the enquiry-counter Lambda. | Add the customer campaign. Call and Directions use the shop phone and address. Do not send the acknowledgement if the shop email failed. | `GREEN` |
| **BS-3807** | Return to the page they came from with a confirmation panel: Request sent, shop, models, what to expect, and an availability sentence when specific models were chosen. Call on mobile, Email store on desktop, Directions. Closing it leaves the normal test-ride entry points and no remembered state. | The overlay closes itself and fires analytics. It does not navigate back or open this panel. David added the desktop Email store lines at 16:57 on 9 Oct. The feature out-of-scope list already drops the remembered state. | Feasible. Desktop Email store reveals the shop address, so the shop must already be one we are allowed to contact on the website. | New panel component. Direct visits with no previous page show the panel on the form page. | Build the panel, including the desktop email action. Do not store a requested flag in the session or the browser. | `GREEN` |
| **BS-3808** | On Home and article pages, in a market with participating shops, show a sticky bottom bar with Test ride a Brompton and chat to its left. The bar opens `/find-a-store/test-ride`. Cookie banner and country selector stack above it and block the bar until they close. No bar on a bike page or the form. Keyboard focus must not sit under the bar. The title still says the bar replaces the top banner. | At 16:58–16:59 David removed category pages from the summary, the user story, and the scenario, and put article pages in their place. At 15:37 he had already removed the separate "top banner removed" scenario. No Vue file is a black test-ride bar. Home is `pages/_.vue`. Cookiebot and `CountrySelector` are the overlapping layers. Chat is not a component in this repo. | The Home bar is feasible in `layouts/default.vue`. Article timing conflicts with BS-3810. Replacing a CMS banner is a Bloomreach content change in the same release. | Layout, home, articles. Category pages stay clear of the bar. The product-page sticky bar stays the existing one. | Question 3 for articles. Build the Home bar on load. Leave category pages without it. Ask content to unpublish any CMS test-ride banner as part of the release. | `RED` |
| **BS-3809** | Minimise to a small Test ride tab, leave chat floating, restore on tap, remember the minimised state for the session, and expose the control to a screen reader. | No bar exists yet. Session storage is available in the browser. Assumption A6 remains in Feature Descriptions and matches this story. | Feasible once the bar exists. | The bar component only. | Store the minimised flag in session storage. A new visit shows the full bar. | `GREEN` |
| **BS-3810** | About halfway through an article, show a card from config that opens the form. After the reader passes about 80% of the page, show the sticky bar for the rest of that view. Before that, chat floats alone. A note asks whether the card is automatic or placed by editors. | This scenario was written at 11:44 and has not been edited since. BS-3808 was edited at 16:59 to show the bar when an article loads. Blog and knowledge articles are one HTML string. Bloomreach guides are a block list. | The card is feasible: after the middle block on a guide, or after the nearest paragraph around halfway in an HTML article. The bar timing cannot satisfy both stories. | Article templates and the bar component. | Question 3. If Product is silent, use the article story: card around halfway, bar after 80% scroll. | `RED` |
| **BS-3811** | On a bike page, a Test ride a Brompton link under Add to cart and in the sticky banner scrolls to a test-ride block above Reviews. The block opens the form with that line pre-selected. Hide the link and the block when the market has no participating shops. | The page already has Find your nearest store, including a sticky-bar action when the bike is out of stock. It links to `/find-a-store` and pushes `store_finder_click`. | The block and links are feasible. Pre-selection depends on the BS-3802 name match. The hide rule depends on question 4. | `pages/Product/Product.vue` only. Keep Find your nearest store. | Add the link, the sticky-bar link, and the block. Pass the matched line in the query string. Until question 4 is answered, show the links. Child brief [BS-3811](https://brompton.atlassian.net/browse/BS-3811) marks this row RED because the country-wide hide is the open search ceiling. | `RED` |
| **BS-3812** | Every test-ride string comes from that storefront's VSF config. Missing keys show UK English and are logged. | `useBloomreachVsfConfig` assigns the current channel's document and does not substitute UK English when a key is missing. Vue i18n does fall back to `en-GB` for `$t` keys. Find a store headings use `$t`. The marketing checkbox label is the one test-ride string already read from the config document. | Feasible if the new reader, not the shared loader, applies UK English for these keys. Production logging keeps `error` and drops `info` and `warn`, so the missing-key log has to be an error. | New config keys only. Do not change the shared loader's behaviour for unrelated keys. | Add the keys listed in the story. Fall back to the UK document for a missing test-ride key and log at error. | `GREEN` |
| **BS-3813** | DataLayer events for CTA clicks (with source, page type, storefront), bar impression, minimise and restore, and a successful submission with shop id, models, and storefront. No personal data. | `cta_click`, `store_search`, and `filter_click` already omit personal data. `book_a_test_ride_form` includes hashed email, hashed phone, and the raw shop email. | Feasible. | New event builders in `composables/useGTM/events`. Leave the old overlay event unchanged so its locking behaviour stays put. | New events only, with the fields the story names. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **BCC and Turnstile dropped**: [BS-3805](https://brompton.atlassian.net/browse/BS-3805) acceptance criteria, David Tidy, 9 Oct 2026 14:31, strikes the central-copy scenario and removes the reply-to and send-failure scenarios. Feature Descriptions, 9 Oct 2026 16:34, removes assumptions A2 and A7. The Story Description on the epic still lists them because that field was not edited. Build no BCC and no bot challenge.
- **Hire, subscription, and FAQ stay below the form**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) still has the A3 scenario. It was not struck when A3 left the epic assumption list. Johash struck the matching question on the epic comment on 13 Oct 2026 and said a note was added. The story fields themselves have no newer note, so the live acceptance criterion is the authority: keep the three blocks. A new explicit route has to include that content or the CMS page will be covered over.
- **Shop page and Find a store keep today's test-ride UI**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801), 9 Oct 2026 14:14, replaces "land on `/find-a-store/test-ride`" with "continue with the existing UI", and removes the requirement to hide navigation, search, and chat on the new page.
- **No bar on category pages**: [BS-3808](https://brompton.atlassian.net/browse/BS-3808), 9 Oct 2026 between 16:58 and 16:59, David rewrote the summary and the scenario from Home and PLPs to Home and articles. That edit is later than the feature line that still says Home and PLPs. Johash struck the category-page question on 13 Oct.
- **No remembered request, no cancel, no reschedule, no appointment picker**: Feature Descriptions out-of-scope list, and [BS-3807](https://brompton.atlassian.net/browse/BS-3807) "Close and carry on". The current overlay's date picker stays on the old overlay only.
- **Desktop Email store is in scope**: David added it to [BS-3807](https://brompton.atlassian.net/browse/BS-3807) at 16:57 on 9 Oct. It is an acceptance criterion, so we build it for shops we are allowed to contact.
- **Top banner**: the story title still says the bar replaces it, and the feature scope still says that. There is no Vue banner to delete. Content unpublishes the CMS banner in the same release.
- **Salesforce wording**: the customer outcome is the Test ride flag on the shop feed the website already uses. Log a missing email with the shop id. Do not build a Salesforce write-back.
- **Contactable shops**: a shop is offered when it is flagged for test rides, has an email, and is allowed to show that email, because today's button already requires the last two and the desktop Email store action would show the address.
- **Cache**: Asitha's note on BS-3799, before he cleared it, matches the code. The nearby response lives in `ssrRef` for that page render. We do not add a new time-to-live cache.
- **Article card mechanism**: the acceptance criterion says the card appears around halfway. On a block-built guide, insert it after the middle block. On an HTML article, insert it after the nearest paragraph around halfway. That is the developer confirmation the story note asked for.
- **Model line list**: Pedal T, C, P, G, A and Electric T, C, P, G match `ATTRIBUTE_META_CONFIG`. Renewed is absent from that map, which matches the Interest only line and the feature out-of-scope line.
- **Duplicate requests**: each submission is emailed. [BS-3805](https://brompton.atlassian.net/browse/BS-3805) and the feature out-of-scope list agree.
- **Analytics hygiene and UK copy fallback**: [BS-3813](https://brompton.atlassian.net/browse/BS-3813) and [BS-3812](https://brompton.atlassian.net/browse/BS-3812) are buildable as described in the matrix.
- **Location permission ([BS-3803](https://brompton.atlassian.net/browse/BS-3803))**: Product confirmed on 15 Oct 2026 that the form asks the customer and presents the browser prompt. The written line forbidding the prompt is superseded. A refusal or a failed lookup opens on the market's usual city. This was question 5. Do not ask it again.

- **Find a store order ([BS-3800](https://brompton.atlassian.net/browse/BS-3800)), settled by David Tidy, 4 Nov 2026 08:46 UTC**: Junction pinning on Find a store "has been requested to be removed", so the nearest shop comes first on both lists, with the Junction label kept. This replaces the story note that said to leave Find a store alone, and it matches ADR-001. Former question 1.
- **Model choice ([BS-3802](https://brompton.atlassian.net/browse/BS-3802)), settled by David Tidy, 4 Nov 2026 08:48 UTC**: He believes the existing behaviour already limits shops to those that stock the chosen model, and models to those a chosen shop stocks, with the same calls and a different UX. Build the filter on the existing dealer-line calls. Former question 2.
- **Whole-market rule on the shop list ([BS-3799](https://brompton.atlassian.net/browse/BS-3799))**: Kamil Stepien removed AC4 on 3 Nov 2026, and the story is implemented locally at `0d0c3677` (branch `feature/BS-3799-participating-test-ride-stores`, not pushed). The rule on the bar and bike page stays open as question 4.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- **Whole-market empty check on the entry points ([BS-3808](https://brompton.atlassian.net/browse/BS-3808) and [BS-3811](https://brompton.atlassian.net/browse/BS-3811))**: Randem answers "no flagged shop within 300 miles of this point". It does not answer "this country has no flagged shop". Question 4.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- **Article bar timing ([BS-3808](https://brompton.atlassian.net/browse/BS-3808) vs [BS-3810](https://brompton.atlassian.net/browse/BS-3810))**: From 16:59, the bar story shows the bar when an article loads. The article story, unchanged since 11:44, shows the bar only after 80% scroll and says chat floats alone before that. Question 3.

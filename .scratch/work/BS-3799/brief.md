# BS-3799 — Test ride stores: consume participating stores from Randem Retail (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `DONE` locally, awaiting PR. Built on `brompton-vsf` branch `feature/BS-3799-participating-test-ride-stores` @ `0d0c3677` (one commit on top of `dev` @ `724f0182`, not pushed). The `!!item?.locationInformation &&` guard in the first sketch was dropped because `hasAttribute` (`helpers/index.ts:49-51`) is already null-safe. The spec has 12 tests (9 `it` blocks plus one `it.each` over `null`, `undefined`, `[]`) and the three `useStoreFinder` suites pass (46 tests). Senior review PASSED on 4 Nov 2026. Earlier state: `READY_TO_IMPLEMENT` (3 GREEN / 0 RED active scenarios, 2 scenarios withdrawn in Jira). Kamil Stepien decided on 3 Nov 2026 to remove the whole-market hide, and David Tidy struck scenario 4 the same morning.
> **Jira**: [BS-3799](https://brompton.atlassian.net/browse/BS-3799) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `724f0182` (`HEAD` and `origin/dev` match, fetched 3 Nov 2026). Since `0a068e28` only CI workflows, Dockerfiles, `README.md`, and `package.json` changed, so every cited line still holds.
> **Jira Sync**: 3 Nov 2026. Johash Perera proposed a Bloomreach market switch at 08:24 UTC on 30 Oct. Kamil Stepien commented at 08:55 UTC on 3 Nov to continue with the current approach and remove AC4, and David Tidy struck scenario 4 at 09:44 UTC. Kamil assigned the story to Johash and moved it to Ready for Dev. Story Points is `3`, the story sits in Website dev sprint 42, and Dev Total SPs in Jira is still `1.5`. [BS-3798](https://brompton.atlassian.net/browse/BS-3798) changed colour only.

Randem Retail, Salesforce, and Bloomreach were not called live while writing this brief. The request shape below is what the website code sends.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who asks for a test ride should only be offered shops that can take that request, and each of those shops should carry the contact details the rest of the journey needs. This story owns the shop list that the request page uses to decide when no shop is near enough. The form layout, the emails, and the sticky bar belong to [BS-3801](https://brompton.atlassian.net/browse/BS-3801), [BS-3805](https://brompton.atlassian.net/browse/BS-3805), and [BS-3808](https://brompton.atlassian.net/browse/BS-3808).

David Tidy wrote the acceptance criteria at 11:52 on 9 Oct 2026 and edited them at 16:22 on 22 Oct 2026 and at 09:44 UTC on 3 Nov 2026. After those edits the scenarios say:

- When the test ride form loads its shop list from the Randem Retail store API, only shops flagged Test ride are shown. Randem Retail is the dealer directory the website already reads shops from. The 22 Oct edit replaced "Salesforce store API" with "Randem Retail store API" in this scenario.
- Each of those shops brings its name, street, city and postcode, latitude, longitude, phone, email, and store type.
- The scenario that left a flagged shop with no email off the form, and logged that exclusion for a Salesforce fix, is struck through. It no longer applies.
- The scenario that hid the test ride bar, the article card, the bike-page block, and the bike-page link in a market with no flagged shop is struck through. David struck it on 3 Nov 2026, after Kamil Stepien decided to remove it. Those entry points now show in every market.
- A new scenario says that when no shop flagged Test ride sits within 300 miles of the location the customer submits, the page shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance".

The parent feature's actively edited field is **Feature Descriptions**. David edited it at 09:19 UTC on 27 Oct 2026 to mark prototype 1.4 do not use and to add prototype 1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`). Assumption **[A4]** is still in that field: test ride entry points show in a market only when it has at least one shop flagged Test ride. The 3 Nov strike-through on this story is newer and more specific, so A4 is stale text. The decision line that calls participating shops stores flagged Test ride in the Salesforce data and API was not part of that edit. David removed assumptions A2, A3, and A7 at 16:34 on 9 Oct 2026. The epic **Story Description** is the older snapshot and still lists those removed assumptions. A4 remains in both fields.

The story notes still say the Salesforce Test ride flag and the shop email must be populated, and that caching should be agreed with developers. At 14:10 on 9 Oct David added "Email sent from Bloomreach?" and at 14:11 he removed it. Sending the email belongs to [BS-3805](https://brompton.atlassian.net/browse/BS-3805).

On 21 Oct 2026 David Tidy replied on the ticket that the UI should tell the customer when no test ride shops are available and invite them to try again with different search parameters. The new 300-mile scenario puts that message into the acceptance criteria. Asitha Navaratne commented the same morning that the shop list will come from Randem Retail, and the 22 Oct edit to the first scenario records that. At 09:22 UTC on 27 Oct 2026 David renamed the story itself from Salesforce to Randem Retail. Acceptance criteria and story notes were not edited that morning, and no new comment arrived. He also moved the story from Ready for Dev Refinement to Ready for Sprint Planning at 09:28 UTC and wrote `1.5` into Dev Total SPs at 09:51 UTC, which matches this brief. Udana Rathnayaka wrote `1` into QA Total SPs at 10:00 UTC.

At 08:24 UTC on 30 Oct 2026 Johash Perera commented that Randem Retail has no lookup for a whole market, and proposed a per-market Bloomreach setting so scenario 4 could still be built. Kamil Stepien answered at 08:55 UTC on 3 Nov 2026, with David copied, that the team continues with the current approach and removes AC4. David struck scenario 4 at 09:44 UTC. Whichever approach "current" refers to, the customer gets the same site: the entry points show in every market, and a location search with no participating shop shows the 300-mile message.

An engineering note saved at 13:17 India time on 22 Oct 2026 (`.scratch/work/BS-3799-3803-expanded-empty-state-requirements.md`) described a second search out to 600 miles when the 300-mile search finds nothing. David's edit landed about seven and a half hours later and asks for the 300-mile message only, so this brief follows the edit and treats the 600-mile note as superseded.

### 1.2 How the Website Works Today (Codebase Reality)

The website does not ask Salesforce for a list of shops. **Salesforce** in `brompton-vsf` is a knowledge-article client: it logs in and reads one article. **Randem Retail** is the dealer directory. Each Randem shop already carries Salesforce field names inside an `attributes` list, including the Test ride flag and the flag that says the email may be shown on brompton.com.

Find a Store searches a circle of 300 miles around one point. The first search uses one city per market, such as London for the UK and New York for the US. The filtered list for that page is stored for the page render. There is no separate time-to-live cache.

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

The Find a Store "Test Rides" dropdown keeps shops whose Test ride flag is true. It also drops a shop with an unknown accreditation label, and a shop whose dealer-locator flag is false. It does not look at the email address, and it does not require permission to show the email.

```67:77:brompton-vsf/composables/useStoreFinder/helpers/index.ts
  const stores = findNearestStoresResponse.filter(store => {
    const { locationInformation } = store;
    const storeAccreditationLevel = getStoreAccreditationLevel(locationInformation);

    if (!storeAccreditationLevel || hasAttribute(locationInformation, StoreAttributeName.SHOW_ON_STORE_FINDER, 'false')) {
      return false;
    }

    else if (isFilterType(filter, StoreAccreditationLevel.TEST_RIDES)) {
      return hasAttribute(locationInformation, StoreAttributeName.TEST_RIDES, 'true');
    }
```

On a shop's details panel, **Book a Test Ride** appears only when both the Test ride flag and the show-email flag are true. That check is exported, and the details panel is its only caller (`StoreFinderDetails.vue:105` and `:127`). The flag comparison ignores case and returns false when a shop has no attributes (`helpers/index.ts:49-51`). The overlay itself also requires a non-empty email address before it renders. `ssrRef` is the Nuxt value that carries the server search into the browser so the first load is not fetched twice. The raw nearby array uses the key `sf_findNearestStoresResponse`. The filtered Find a Store list uses `sf_results`.

```116:119:brompton-vsf/composables/useStoreFinder/helpers/index.ts
export const checkTestRidesAvailableAtStore = (selectedStore: RandemLocationInformation) => {
  return hasAttribute(selectedStore, StoreAttributeName.TEST_RIDES, 'true')
    && hasAttribute(selectedStore, StoreAttributeName.CONTACTABLE, 'true');
};
```

```157:157:brompton-vsf/components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue
    const showTestRideForm = computed(() => Boolean(isBookTestRideFormOpen.value && props.selectedStore?.emailAddress));
```

The Randem shop record already has the fields this story names: `storeName`, `street`, `city`, `zipCode`, `latitude`, `longitude`, `phone`, `emailAddress`, a numeric `storeType`, and the accreditation label in `Level__c`. The label the customer sees today (Brompton Junction Store, Gold Retailer, Retailer, and the rest) comes from `Level__c`. The numeric `storeType` is unused by Find a Store.

There is no route at `/find-a-store/test-ride`. Store Finder registers `/find-a-store` and `/find-a-store/stores/:id` only. A content page can still appear at the test-ride address through the catch-all page.

```mermaid
flowchart TD
    subgraph today [What happens today]
        Search["300-mile search around one point"]
        Randem["Randem GET /distance/nearby"]
        Filter["Find a Store filter writes sf_results"]
        Button["Book a Test Ride when Test ride and show-email are both true"]
        Overlay["Overlay also needs a non-empty email"]
        Search --> Randem --> Filter --> Button --> Overlay
    end
    subgraph thisStory [What this story adds for the request form list]
        OwnList["A list kept for the request form only"]
        Rules["Existing check: Test ride flag and show-email flag"]
        Shops["One or more shops: the form offers them"]
        Empty["No shop within 300 miles: the 300-mile message"]
        Randem --> OwnList --> Rules
        Rules --> Shops
        Rules --> Empty
    end
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Participating shops already arrive on the Randem record, with the Test ride flag, the show-email flag, the address, the coordinates, the phone, and the email. Find a Store already searches 300 miles around one city per market. Asitha Navaratne wrote on 13 Oct 2026 at 06:16 that we keep that feed and that page-session memory. David's 22 Oct edit names Randem Retail in the first scenario, and his 27 Oct rename puts Randem Retail in the story title.
- **Point 2 (What we change surgically)**: We add a list builder for the request form that keeps a shop when the live Book a Test Ride check passes, so the Test ride flag and the show-email flag must both be true. It writes its own list and leaves `sf_results`, `getFilteredStores`, and `checkTestRidesAvailableAtStore` as they are, so Find a Store and its locking tests do not move.
- **Point 3 (One empty outcome)**: A successful 300-mile search with no participating shop shows the 300-mile message on the request page. The market-wide hide is gone: Kamil Stepien removed it on 3 Nov 2026 and David struck the scenario, so the bar, the article card, and the bike-page links show in every market.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story calls `checkTestRidesAvailableAtStore` without editing it, uses `getStoreAccreditationLevel` for the customer-facing store type, and filters the 300-mile `useRandem.findNearestStores` response that the request page already holds. The nearby response stays in memory for that page render, which is the caching agreement Asitha recorded.
- **Alternative we rejected**: Calling `useStoreFinder.search` with the Test Rides dropdown would write `sf_results`, so a later visit to Find a Store in the same session would inherit the test-ride list, and it would also drop shops with an unknown accreditation label or a false dealer-locator flag. A second search out to 600 miles was rejected because the 22 Oct criteria ask for a message at 300 miles. A per-market Bloomreach switch for the market hide, proposed on 30 Oct, fell away when scenario 4 was removed on 3 Nov.
- **System invariants protected**:
  - Shop lists stay on Randem, Salesforce stays a knowledge-article client, and the website does not update Salesforce.
  - The 300-mile circle stays the location search, so an empty circle means no participating shop near that point. Nothing reads it as proof that a whole market is empty.
  - `Level__c` stays the customer-facing store type, and the numeric `storeType` stays on the record unused for labels.
  - `sf_findNearestStoresResponse` and `sf_results` stay the Find a Store state, and the form list lives separately.
  - `helpers.spec.ts` still locks the Find a Store Test Rides dropdown as "Test ride flag only", and `StoreFinderDetails.spec.ts` still locks the two-flag button. The new list gets its own spec.
  - All 11 storefronts use the same rule, and each one starts from its existing default city.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "The epic decision still says the Salesforce data and API. Are we building a Salesforce shop API?"**
   - **Your Answer**: No. David renamed this story to Randem Retail at 09:22 UTC on 27 Oct 2026, and the 22 Oct scenario already names the Randem Retail store API. The epic decision line was left as it stood on 9 Oct, and it still says Salesforce. The Test ride flag and the show-email flag already sit on the Randem shop. `SalesforceAPI` only logs in and reads a knowledge article (`integrations/src/salesforce/salesforceService.ts:61-81`, exposed at `integrations/src/salesforce/index.ts:6-9`). We filter the Randem list.

2. **Q: "The email scenario is struck through. Do we still drop a shop with a blank email?"**
   - **Your Answer**: We add no email rule of our own. The form uses the same check as the live Book a Test Ride button, which needs the Test ride flag and the show-email flag (`helpers/index.ts:116-119`). Asitha's Technical Analysis on 13 Oct named those two flags, and the story note makes a populated email a Salesforce data dependency. A flagged shop with a blank email would still be offered, so the email send on BS-3805 has to cope with a shop it cannot reach.

3. **Q: "Do we still hide the bar for a market that has no test-ride shop?"**
   - **Your Answer**: No. Randem Retail has no lookup for a whole market, and Kamil Stepien decided on 3 Nov 2026 to remove AC4. David struck the scenario at 09:44 UTC that day. The bar, the card, and the bike-page links show in every market. A customer whose location has no participating shop within 300 miles sees the 300-mile message instead. Epic assumption A4 still says otherwise, but the story edit is newer.

4. **Q: "Should a shop hidden from Find a Store still appear on the request form?"**
   - **Your Answer**: Yes, when both flags are true. The feature decision is "participating stores are shops flagged Test ride". The dealer-locator flag is a Find a Store rule inside `getFilteredStores`, and reusing that function would also change Find a Store. We leave it untouched.

5. **Q: "What cache do we add?"**
   - **Your Answer**: None. The story note asked developers to agree a refresh frequency. Asitha agreed on 13 Oct at 06:16 to keep the current page-session memory: the nearby response lives in `ssrRef` for that render, with no HTTP cache, no browser storage, and no extra time-to-live. A new search runs when the customer changes the place.

6. **Q: "Why not widen the search to 600 miles when 300 miles finds nothing?"**
   - **Your Answer**: An engineering note on the morning of 22 Oct proposed that, and David's edit later the same day asked for the 300-mile message, which points the customer to another location or a local dealer. Widening would add a second Randem call, a loading state, and extra copy that no scenario asks for. If Product wants a wider search later, it can be its own story.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`, unchanged at `724f0182`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | **Only test ride stores are offered.** Given the Randem Retail store API returns stores for my market, when the test ride request form loads its store list, then only stores flagged "Test ride" are shown. *(Source changed from Salesforce to Randem Retail by David Tidy, 22 Oct 2026 16:22.)* | `findNearestStores` requests `GET /distance/nearby` with `measure: 'mi'` and `radius: 300` (`useStoreFinder/index.ts:44-48`, `useRandem/index.ts:81-87`). `Test_Ride__c` and `Show_Email_on_COM__c` arrive on `attributes`. `checkTestRidesAvailableAtStore` requires both, case-insensitively, and returns false when attributes are missing (`helpers/index.ts:49-51`, `:116-119`). Its only caller is `StoreFinderDetails.vue:127`. The Find a Store dropdown applies the Test ride flag after the accreditation and dealer-locator gates (`helpers/index.ts:71-77`), locked by `helpers.spec.ts:236-267`. | Feasible on the Randem record. A query for every flagged shop in a country is not available, so the list is the flagged shops inside the circle. | A new helper, called by the request page. Do not pass the Test Rides filter through `useStoreFinder.search`, because that writes `sf_results`. Leave `getFilteredStores`, `checkTestRidesAvailableAtStore`, and their specs unchanged. | Build `getParticipatingTestRideStores` that filters the nearby array with `checkTestRidesAvailableAtStore`. Keep shops that Find a Store would drop for an unknown `Level__c` or a false dealer-locator flag. | `GREEN` |
| **AC2** | **Store data needed for the journey.** Given a store is flagged "Test ride", when it is loaded into the journey, then its name, street address, city/postcode, latitude, longitude, phone number, email address and store type are available. | `RandemLocationInformation` already has `storeName`, `street`, `city`, `zipCode`, `latitude`, `longitude`, `phone`, `emailAddress`, numeric `storeType`, and `attributes` (`useRandem/types/index.ts:46-68`). Customer labels come from `Level__c` through `getStoreAccreditationLevel` (`helpers/index.ts:20-27`). Phone and email are strings and can be empty. Johash posted a matching example payload on this ticket at 07:56 on 14 Oct 2026. That comment is an illustration, not a live response captured for this brief. | Feasible. Every named field is already on the shop record. | Read-only use of the existing type. No change to the Randem client. | Pass the Randem shop through unchanged. Show the accreditation label as the store type. When `Level__c` is missing or unknown, the shop stays on the list and the label is empty. | `GREEN` |
| **AC3** | ~~**Store without an email address.** Given a store is flagged "Test ride" but has no email address, when the store list is built, then that store is excluded from the request form, and the exclusion is logged so the data can be fixed in Salesforce.~~ *(Struck through by David Tidy, 22 Oct 2026 16:22.)* | The overlay on Find a Store requires `emailAddress` (`StoreFinderBTRF.vue:157`). The two-flag check does not look at the email (`helpers/index.ts:116-119`). | Not required. | None. No exclusion log and no email check are built. | Rely on the story note's data dependency that participating shops have an email. BS-3805 handles a send to a shop with a blank email. | `WITHDRAWN` |
| **AC4** | ~~**Market with no participating stores [A4].** Given my storefront's market has no stores flagged "Test ride", when I browse the site, then no test ride bar, inline card, PDP block or PDP link is shown, and `/find-a-store/test-ride` shows the "not available in this market" copy from the VSF config with a link to Find a store.~~ *(Struck through by David Tidy, 3 Nov 2026 09:44 UTC, after Kamil Stepien's comment at 08:55 UTC.)* | The nearby search answers "nothing matched inside this 300-mile circle". It sends no country, and `getFilteredStores` does not read `locationInformation.country`. `useRandem` has no market-wide operation (`brompton-vsf` @ `724f0182`). | Not required. | None. [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811) no longer read a market result from this story. | No `getMarketTestRideAvailability`, no Randem market query, and no Bloomreach switch. Entry points show in every market. | `WITHDRAWN` |
| **AC5** | **No participating stores within 300 miles.** Given my storefront's market has no stores flagged "Test ride" within 300 miles of the entered location, when I Submit the location data, then a message is shown stating "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". *(Added by David Tidy, 22 Oct 2026 16:22.)* | The nearby search already uses a 300-mile radius in miles (`useStoreFinder/index.ts:44-48`, locked by `useStoreFinder.spec.ts:73-88`). A failed Randem call logs an error and returns `undefined` (`useRandem/index.ts:88-90`). BS-3812 currently stores `notAvailableMessage` with the default "Test rides are not available in this market." and leaves the timing to this story. | Feasible. An empty filtered list for the submitted location is exactly the 300-mile condition. | The Closest store section on [BS-3803](https://brompton.atlassian.net/browse/BS-3803) renders the message. The copy lives in VSF config on [BS-3812](https://brompton.atlassian.net/browse/BS-3812). | `getParticipatingTestRideStores` returns `[]` for an empty or failed search, and the request page shows the message whenever that list is empty after a location is submitted. The quoted sentence becomes the UK English default of that config line. The scenario asks for no Find a Store link. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Shop feed**: David Tidy's edit at 16:22 on 22 Oct 2026 changed the first scenario to the Randem Retail store API, and at 09:22 UTC on 27 Oct 2026 he renamed the story to match. Asitha Navaratne said the same on this ticket at 06:16 on 13 Oct and at 10:17 on 21 Oct. `SalesforceAPI` has no shop read (`salesforceService.ts:61-81`). The epic decision line still says the Salesforce data and API. David left that line in place on 9 Oct 2026, and this story's scenario overrides it.
- **Participating shops**: The form uses `checkTestRidesAvailableAtStore`, which requires the Test ride flag and the show-email flag (`helpers/index.ts:116-119`). That is the live Book a Test Ride rule and the rule Asitha named in his Technical Analysis on 13 Oct 2026. We call it as it stands and do not edit it.
- **Blank email**: David struck the email scenario through at 16:22 on 22 Oct 2026, so we build no email check and no exclusion log. The story note still lists a populated shop email as a Salesforce data dependency. A flagged shop with a blank email can still reach the form, and [BS-3805](https://brompton.atlassian.net/browse/BS-3805) owns what happens when the send has no address.
- **Store type label**: `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) is the customer-facing type. Numeric `storeType` (`useRandem/types/index.ts:51`) stays on the payload and is not the label.
- **Shops hidden from Find a Store**: Feature Descriptions, 9 Oct 2026 16:34, defines participating shops as shops flagged Test ride. The dealer-locator flag stays a Find a Store concern inside `getFilteredStores`, and the form list does not reuse that gate.
- **Unknown accreditation**: `getFilteredStores` drops a shop with no known `Level__c` before it looks at the Test ride flag (`helpers/index.ts:71-73`). The form list keeps that shop when both flags are true, because dropping it would hide a participating shop over a label.
- **No country filter**: The current search does not filter on the shop's country, so a shop across a border can appear when it sits inside the 300-mile circle. No child story adds a country gate, and we keep the current circle.
- **Cache**: The story note says "Caching/refresh frequency to be agreed with developers." Asitha agreed at 06:16 on 13 Oct 2026 to continue the `ssrRef` page-session memory and to add no HTTP cache, local storage, or time-to-live.
- **Email platform**: David added "Email sent from Bloomreach?" to the story notes at 14:10 on 9 Oct and removed it at 14:11. The send is [BS-3805](https://brompton.atlassian.net/browse/BS-3805).
- **Page sequencing**: Asitha said at 06:16 on 13 Oct 2026 that this list work follows the form on the test ride page. The page route is [BS-3801](https://brompton.atlassian.net/browse/BS-3801). The helper and its unit test can land before that page exists.
- **Empty search message (AC5)**: David's 21 Oct comment asked for a message and a try-again prompt, and his 22 Oct scenario gives the exact sentence for an empty 300-mile search. The request page shows it whenever the filtered list is empty after the customer submits a location. That covers a typed place, an allowed location prompt, and a failed Randem call, because the customer sees the same empty list in each case. The quoted sentence becomes the UK English default of the config line on [BS-3812](https://brompton.atlassian.net/browse/BS-3812), and each market can override it in Bloomreach.
- **Find a Store link**: Scenario 5 asks for no link on the 300-mile message. The market-empty page that carried the link left with scenario 4.
- **600-mile wider search**: The engineering note saved at 13:17 India time on 22 Oct 2026 proposed a second search to 600 miles with extra loading copy. David's edit about seven and a half hours later asks for the 300-mile message only. This story builds the message, and the note is marked superseded. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) and [BS-3812](https://brompton.atlassian.net/browse/BS-3812) still cite that note and need their own sync.
- **Scenario 4 removed**: Kamil Stepien commented at 08:55 UTC on 3 Nov 2026, with David copied, "The decision here is to continue with the current approach and remove the AC4 from the list." David struck scenario 4 at 09:44 UTC (changelog `1195263`). "Current approach" can mean the site as it is today or the scenario 1 and scenario 5 approach in this brief. Under both readings the entry points show in every market, so no question is needed.
- **Entry points**: [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811) show in every market and read nothing from this story. Their own artifacts still plan to hide on an `empty` market result, and [BS-3801](https://brompton.atlassian.net/browse/BS-3801) still plans the market-empty page copy, so each needs its own sync.
- **Epic assumption A4**: A4 is still in [BS-3798](https://brompton.atlassian.net/browse/BS-3798) Feature Descriptions from the 27 Oct edit. The 3 Nov story edit is newer, so the story wins. David can tidy A4 at his next epic edit, which is housekeeping and not a Product question.
- **Bloomreach market switch**: Johash Perera proposed a per-market Bloomreach setting at 08:24 UTC on 30 Oct 2026 (comment `471227`) because Randem Retail has no lookup for a whole market. It existed only to deliver scenario 4, so nothing builds it. The "not available in this market" default on [BS-3812](https://brompton.atlassian.net/browse/BS-3812) loses its only reader.
- **Story Points and Dev Total SPs**: David set Story Points to `3` at 15:32 UTC on 27 Oct 2026. That field is separate from Dev Total SPs (`1.5`) and QA Total SPs (`1`). With the market function gone, this brief sizes the dev work at `1.0`, and the developer updates Dev Total SPs in Jira by hand.
- **Status and owner**: Kamil assigned the story to Johash Perera at 08:55 UTC and moved it to 30. Ready for Dev at 08:58 UTC on 3 Nov 2026. It sits in Website dev sprint 42.
- **Prototype pointer**: David edited Feature Descriptions at 09:19 UTC on 27 Oct 2026. Prototype 1.4 is marked do not use, and prototype 1.8 is the new link. Assumptions A1, A4, A5, and A6 were not edited. This story's shop list and 300-mile message stay on the acceptance criteria.
- **Jira estimates and sprint**: David moved the story from Ready for Dev Refinement to Ready for Sprint Planning at 09:28 UTC on 27 Oct 2026. He wrote Dev Total SPs `1.5` at 09:51 UTC, which matches this brief. Udana Rathnayaka wrote QA Total SPs `1` at 10:00 UTC. Those fields do not change the shop rule.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The 300-mile search cannot prove a market is empty, and Randem Retail has no market-wide lookup. Scenario 4 needed that proof, and it was removed on 3 Nov 2026.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None on this story. The Find a Store sort conflict lives on [BS-3800](https://brompton.atlassian.net/browse/BS-3800). The model-filter conflict lives on [BS-3802](https://brompton.atlassian.net/browse/BS-3802). Neither changes the shop-eligibility rule in this brief.

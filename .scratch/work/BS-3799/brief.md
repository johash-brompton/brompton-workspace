# BS-3799 — Test ride stores: consume participating stores from Salesforce (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (3 GREEN / 1 RED Requirements)
> **Jira**: [BS-3799](https://brompton.atlassian.net/browse/BS-3799) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

Randem Retail, Salesforce, and Bloomreach were not called live while writing this brief. The request shape below is what the website code sends.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who asks for a test ride should only be offered shops that can take that request, and each of those shops should carry the contact details the rest of the journey needs. This story owns the shop list. It does not own the form layout, the emails, or the sticky bar. Those sit on [BS-3801](https://brompton.atlassian.net/browse/BS-3801), [BS-3805](https://brompton.atlassian.net/browse/BS-3805), and [BS-3808](https://brompton.atlassian.net/browse/BS-3808).

David Tidy wrote the acceptance criteria once, at 11:52 on 9 Oct 2026, and has not edited them since. The four scenarios say:

- When the test ride form loads its shop list, only shops flagged Test ride are shown.
- Each of those shops brings its name, street, city and postcode, latitude, longitude, phone, email, and store type.
- A flagged shop with no email is left off the form, and that exclusion is logged so someone can fix the shop in Salesforce.
- If the customer's market has no flagged shop, the test ride bar, the article card, the bike-page block, and the bike-page link stay hidden, and `/find-a-store/test-ride` shows the "not available in this market" sentence from the VSF config, with a link to Find a store. VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system that stores that copy per market.

The parent feature's actively edited field is **Feature Descriptions**, last saved at 16:34 on 9 Oct 2026. Assumption **[A4]** is still in that field: test ride entry points show in a market only when it has at least one shop flagged Test ride. David removed assumptions A2, A3, and A7 in that same edit. The epic **Story Description** is the older snapshot and still lists those removed assumptions. A4 was kept in both fields.

The story notes still say the Salesforce Test ride flag and the shop email must be populated, and that caching should be agreed with developers. At 14:10 the same day David added "Email sent from Bloomreach?" and at 14:11 he removed it. Sending the email belongs to [BS-3805](https://brompton.atlassian.net/browse/BS-3805).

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

On a shop's details panel, **Book a Test Ride** appears only when both the Test ride flag and the show-email flag are true. The overlay itself also requires a non-empty email address before it renders. `ssrRef` is the Nuxt value that carries the server search into the browser so the first load is not fetched twice. The raw nearby array uses the key `sf_findNearestStoresResponse`. The filtered Find a Store list uses `sf_results`.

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

There is no route at `/find-a-store/test-ride`. Store Finder registers `/find-a-store` and `/find-a-store/stores/:id` only. A content page can still appear at the test-ride address through the catch-all page. Production logging keeps errors and drops info and warnings, so an exclusion log has to be an error if staff are to see it.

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
    subgraph thisStory [What this story adds once the empty-market question is settled]
        OwnList["A list kept for the request form only"]
        Rules["Test ride flag, publishable email, and a non-empty email"]
        Log["Error log with shop id and reason"]
        Empty["Empty local search shows the not-available message"]
        Randem --> OwnList --> Rules --> Log
        Rules --> Empty
    end
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: Participating shops already arrive on the Randem record, with the Test ride flag, the show-email flag, the address, the coordinates, the phone, and the email. Find a Store already searches 300 miles around one city per market. Asitha Navaratne wrote on 13 Oct 2026 at 06:16 that we keep that feed and that page-session memory.
- **Point 2 (What we change surgically)**: Add a list builder for the request form. It keeps a shop when the Test ride flag is true, the show-email flag is true, and the email is non-empty. It logs every flagged shop it drops. It writes its own list. It leaves `sf_results` and `getFilteredStores` alone, so Find a Store and its locking tests stay as they are.
- **Point 3 (What is blocked)**: The story asks us to hide every test ride entry point when a whole market has no flagged shop. A 300-mile circle around one city cannot prove that, so this is the open Product question. Until Product answers, the entry points stay visible, and the form explains when the local search is empty.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: This story reuses `useRandem.findNearestStores` for the circle, `hasAttribute` for the case-insensitive flag check, `getStoreAccreditationLevel` for the customer-facing store type, and `Logger.error` so the exclusion survives production log filtering. The nearby response stays in memory for that page render, which is the caching agreement Asitha recorded.
- **Alternative we rejected**: Calling `useStoreFinder.search` with the Test Rides dropdown. That writes `sf_results`, so a later visit to Find a Store in the same session would inherit the test-ride list. It also drops shops with an unknown accreditation label and shops hidden from the dealer locator, and it does not require an email. A new Salesforce shop API, and a query that lists every shop in a country, are also rejected. The website has neither.
- **System invariants protected**:
  - Shop lists stay on Randem. Salesforce stays a knowledge-article client. The log names the shop so a person can fix the record. The website does not update Salesforce.
  - The 300-mile circle stays the search. An empty circle means no participating shop near that point.
  - `Level__c` stays the customer-facing store type. The numeric `storeType` stays on the record and stays unused for labels.
  - `sf_findNearestStoresResponse` and `sf_results` stay the Find a Store state. The form list is separate.
  - `helpers.spec.ts` still locks the Find a Store Test Rides dropdown as "Test ride flag only". The new rule gets its own spec.
  - All 11 storefronts use the same rule. Each one starts from its existing default city.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: "The title says consume stores from Salesforce. Are we building a Salesforce shop API?"**
   - **Your Answer**: The customer outcome is a list of shops flagged Test ride, with a usable email. Those flags already sit on the Randem shop. `SalesforceAPI` only logs in and reads a knowledge article (`integrations/src/salesforce/salesforceService.ts:61-81`, exposed at `integrations/src/salesforce/index.ts:6-9`). Asitha wrote the same conclusion on this ticket at 06:16 on 13 Oct, then set Technical Analysis back to TBD in the same minute. We filter the Randem list.

2. **Q: "The acceptance criteria exclude a shop with no email. Asitha said to use the show-email flag instead. Which one is it?"**
   - **Your Answer**: A shop is offered when the Test ride flag is true, the show-email flag is true, and the email is non-empty. The acceptance criteria cover the blank email. The show-email flag is how the live Book a Test Ride button already decides (`helpers/index.ts:116-119`), and the overlay also refuses a blank email (`StoreFinderBTRF.vue:157`). A shop we are not allowed to contact cannot receive the request. We log the shop id and which check failed.

3. **Q: "Can we hide the bar for a market that has no test-ride shop?"**
   - **Your Answer**: We can hide it when the 300-mile search around that market's usual city is empty. We cannot prove the country is empty. A shop in California does not appear in a search centred on New York. That is the Product question. Until they answer, the bar, the card, and the bike-page links stay up, and the form says a test ride is not available near the place we searched.

4. **Q: "Should a shop hidden from Find a Store still appear on the request form?"**
   - **Your Answer**: Yes, when it is flagged Test ride and has a publishable email. The feature decision is "participating stores are shops flagged Test ride". The dealer-locator flag is a Find a Store rule inside `getFilteredStores`. Reusing that function would also change Find a Store. We leave it untouched.

5. **Q: "What cache do we add?"**
   - **Your Answer**: None. The story note asked developers to agree a refresh frequency. Asitha agreed on 13 Oct at 06:16 to keep the current page-session memory: the nearby response lives in `ssrRef` for that render, with no HTTP cache, no browser storage, and no extra time-to-live. A new search runs when the customer changes the place.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | **Only test ride stores are offered.** Given the Salesforce store API returns stores for my market, when the test ride request form loads its store list, then only stores flagged "Test ride" are shown. | The website has no Salesforce shop-list call. `findNearestStores` requests `GET /distance/nearby` with `measure: 'mi'` and `radius: 300` (`useStoreFinder/index.ts:44-48`, `useRandem/index.ts:81-87`). `Test_Ride__c` arrives on `attributes`. The Find a Store Test Rides dropdown keeps that flag and also applies the accreditation and dealer-locator gates (`helpers/index.ts:71-77`). `useStoreFinder.spec.ts:79-80` locks the 300-mile mile request. `helpers.spec.ts:236-267` locks the dropdown as the Test ride flag alone. | Feasible on the Randem record. A query that returns every flagged shop in the country is not available. The form list is the flagged shops inside the circle. | A new helper, called by the request page. Do not pass the Test Rides filter through `useStoreFinder.search`, because that writes `sf_results` and would change the next Find a Store view in the same session. Leave `getFilteredStores` and `helpers.spec.ts` unchanged. | Build `getParticipatingTestRideStores` beside the existing helper. Keep case-insensitive `Test_Ride__c === 'true'`. Keep shops that Find a Store would drop for an unknown `Level__c` or a false dealer-locator flag. The country-wide reading of "my market" is the AC4 question. | `GREEN` |
| **AC2** | **Store data needed for the journey.** Given a store is flagged "Test ride", when it is loaded into the journey, then its name, street address, city/postcode, latitude, longitude, phone number, email address and store type are available. | `RandemLocationInformation` already has `storeName`, `street`, `city`, `zipCode`, `latitude`, `longitude`, `phone`, `emailAddress`, numeric `storeType`, and `attributes` (`useRandem/types/index.ts:46-68`). Customer labels come from `Level__c` through `getStoreAccreditationLevel` (`helpers/index.ts:20-27`). Phone and email are strings and can be empty. Johash posted a matching example payload on this ticket at 07:56 on 14 Oct 2026. That comment is an illustration. It is not a live response captured for this brief. | Feasible. Every named field is already on the shop record. | Read-only use of the existing type. No change to the Randem client. | Pass the Randem shop through. Show the accreditation label as the store type. When `Level__c` is missing or unknown, the shop stays on the list and the label is empty. A missing phone does not remove the shop. | `GREEN` |
| **AC3** | **Store without an email address.** Given a store is flagged "Test ride" but has no email address, when the store list is built, then that store is excluded from the request form, and the exclusion is logged so the data can be fixed in Salesforce. | The Book a Test Ride button requires `Test_Ride__c` and `Show_Email_on_COM__c` (`helpers/index.ts:116-119`). The overlay also requires `emailAddress` (`StoreFinderBTRF.vue:157`). The two flags can disagree with each other and with a blank email. `SalesforceAPI` has `login` and `getArticle` only. `useLogger` drops info and warn in production (`useLogger/index.ts:21-23` and `56-63`). The first search logs on the Node server. A later search from the browser logs in the visitor's console (`useRandem/index.ts:89` is the same split for Randem errors). | Leaving the shop off the form and logging it is feasible. Updating the Salesforce record from the website is not, and the scenario asks for a log. | New helper only. The Find a Store button and overlay stay as they are. | Exclude a flagged shop when the email is blank or the show-email flag is not true. Log at error with the shop id, shop name, and reason. Do not log a customer, and do not write Salesforce. | `GREEN` |
| **AC4** | **Market with no participating stores [A4].** Given my storefront's market has no stores flagged "Test ride", when I browse the site, then no test ride bar, inline card, PDP block or PDP link is shown, and `/find-a-store/test-ride` shows the "not available in this market" copy from the VSF config with a link to Find a store. | The search answers "nothing matched inside this 300-mile circle". It sends no country, and `getFilteredStores` does not read `locationInformation.country`. Default centres are one city per storefront (`useStoreFinder/assets`). The route `/find-a-store/test-ride` is not registered. The bar, card, and bike-page block do not exist yet. Assumption A4 is still active in Feature Descriptions at 16:34 on 9 Oct 2026. | The not-available message on an empty local search is feasible. Hiding a whole market because that market has zero flagged shops is not feasible from this search. | The predicate is ours. The bar is [BS-3808](https://brompton.atlassian.net/browse/BS-3808), the article card is [BS-3810](https://brompton.atlassian.net/browse/BS-3810), the bike-page block is [BS-3811](https://brompton.atlassian.net/browse/BS-3811), the page is [BS-3801](https://brompton.atlassian.net/browse/BS-3801), and the sentence is [BS-3812](https://brompton.atlassian.net/browse/BS-3812). This story should not build those components. | Question 1 in `po-questions.md`. If Product is silent, keep every entry point visible. When the circle around the place being searched has no participating shop, the form shows the not-available sentence and a link to Find a store. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Shop feed**: Acceptance criteria, 9 Oct 2026 11:52, name a Salesforce store API. Asitha Navaratne, comment on BS-3799 at 13 Oct 2026 06:16, says the list comes from Randem and that we keep filtering on the website. `SalesforceAPI` has no shop read (`salesforceService.ts:61-81`). The flags on the Randem shop are the Salesforce values this story is asking for.
- **Contactable shops**: The blank-email scenario stays. We also require `Show_Email_on_COM__c`, because that is the live Book a Test Ride rule (`helpers/index.ts:116-119`) and Asitha's 06:16 comment. The overlay's non-empty email check (`StoreFinderBTRF.vue:157`) stays in the same rule so the form cannot offer a shop the email send cannot reach.
- **Log, then a person fixes Salesforce**: The scenario says the exclusion is logged so the data can be fixed. It does not ask the website to update the shop. `Logger.error` is the level production keeps. The shop id and the reason are enough.
- **Store type label**: `getStoreAccreditationLevel` (`helpers/index.ts:20-27`) is the customer-facing type. Numeric `storeType` (`useRandem/types/index.ts:51`) stays on the payload and is not the label.
- **Shops hidden from Find a Store**: Feature Descriptions, 9 Oct 2026 16:34, defines participating shops as shops flagged Test ride. The dealer-locator flag stays a Find a Store concern inside `getFilteredStores`. The form list does not reuse that gate.
- **Unknown accreditation**: `getFilteredStores` drops a shop with no known `Level__c` before it looks at the Test ride flag (`helpers/index.ts:71-73`). The form list keeps that shop when the Test ride flag and the email checks pass. Dropping it would hide a participating shop because of a label.
- **No country filter**: The current search does not filter on the shop's country. A shop across a border can appear when it sits inside the 300-mile circle. No child story adds a country gate. We keep the current circle.
- **Cache**: Story note, "Caching/refresh frequency to be agreed with developers." Asitha, 13 Oct 2026 06:16, says continue the `ssrRef` page-session memory and add no HTTP cache, local storage, or time-to-live. That agreement is the developer decision the note asked for.
- **Email platform**: David added "Email sent from Bloomreach?" to the story notes at 14:10 on 9 Oct and removed it at 14:11. The send is [BS-3805](https://brompton.atlassian.net/browse/BS-3805).
- **Page sequencing**: Asitha, 13 Oct 2026 06:16, says this list work follows the form on the test ride page. The page route is [BS-3801](https://brompton.atlassian.net/browse/BS-3801). The helper and its unit test can be written with that page. They do not need a new cache or a Salesforce client.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- **Whole-market empty check (AC4, assumption A4)**: Feature Descriptions still says entry points show only when the market has at least one flagged shop. Randem answers "no flagged shop within 300 miles of this point". It does not answer "this country has no flagged shop". Question 1. This is the same decision as question 4 on [BS-3798](https://brompton.atlassian.net/browse/BS-3798).

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None on this story. The Find a Store sort conflict lives on [BS-3800](https://brompton.atlassian.net/browse/BS-3800). The model-filter conflict lives on [BS-3802](https://brompton.atlassian.net/browse/BS-3802). Neither changes the shop-eligibility rule in this brief.

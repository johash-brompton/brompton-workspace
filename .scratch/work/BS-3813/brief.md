# BS-3813 — Analytics: track test ride CTA clicks and request submissions (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`4` GREEN / `0` RED Requirements)
> **Jira**: [BS-3813](https://brompton.atlassian.net/browse/BS-3813) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

David Tidy wants the Digital Product Manager to see test ride interactions in Google Tag Manager. That is the tool which reads a list of events in the visitor's browser, called the dataLayer. The user story, saved in Story Description at 11:45 UK time on 9 Oct 2026, says the point is the banner click-through rate: the baseline is about 1%, and the target is at least 3%.

The parent feature, [BS-3798](https://brompton.atlassian.net/browse/BS-3798), says the same thing in Feature Descriptions. Request submissions are tracked as a Google Tag Manager event for later reporting. They are not the success measure for this phase. The storefront in these events is one of the eleven country websites, such as United Kingdom or United States. Alokai (Vue Storefront) is the Nuxt 2 website that will push the events.

The acceptance criteria, moved into their own field in the same minute, ask for four moments:

1. A tap on a test ride call to action sends an event with the source, the page type, and the storefront. The sources named in the story are the sticky bar, the article card, the link on a bike page, the block on a bike page, and Find a store.
2. When the sticky bar is shown, the first time it becomes visible on a page, an impression event fires so the click-through rate can be calculated.
3. When the visitor minimises or restores the bar, an event fires with that action.
4. When a request is sent successfully and the confirmation is on screen, an event fires with the shop id, the model or models, and the storefront. That scenario also says no personal data is included.

Asitha Navaratne replaced the Technical Analysis field at 06:54 UK time on 15 Oct 2026, and set Dev Total SPs to 1 in the same minute. The note says the existing store-page form can be reused, or a push can be added on `pages/TestRide/TestRide.vue`. The sample object is the event name `book_a_test_ride_form`, with a hashed phone number, a hashed email, the shop email, a bike type, a preferred date, a preferred time, and a marketing tick. The ticket has no comments. The acceptance criteria remain the product text for what the new event contains.

### 1.2 How the Website Works Today (Codebase Reality)

On `brompton-vsf` `dev` at `0a068e28`, the only test ride screens are the shop-details button and the overlay form. There is no sticky test ride bar, no article card, no bike-page test ride block, and no file at `pages/TestRide/TestRide.vue`. Google Tag Manager on this site is the Nuxt module `@nuxtjs/gtm`. It sends a `page_view` event, and the module is enabled only when `NODE_ENV` is `production`, so a local debug session does not prove the live container. The container's tags and triggers are not in this repository.

```277:283:brompton-vsf/nuxt.config.js
  gtm: {
    id: process.env.GOOGLE_TAG_MANAGER_ID,
    enabled: process.env.NODE_ENV === 'production',
    debug: process.env.NODE_ENV !== 'production',
    pageTracking: true,
    pageViewEventName: 'page_view',
  },
```

Every push goes through `useGTM`. The payload type allows any extra keys. Nothing in the Vue or TypeScript on this commit sets `page_type`, `impression`, or `minimise`.

```4:14:brompton-vsf/composables/useGTM/index.ts
export const useGTM = () => {
  const { $gtm } = useContext();

  const dataLayerPush = (data: DataLayerGTM) => {
    $gtm.push(data);
  };

  return {
    dataLayerPush
  };
};
```

A tap on Book a test ride on the shop panel pushes `cta_click` with the click name only. The helper can also attach a component title. This call does not pass one, so the event has no page and no market.

```142:146:brompton-vsf/components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue
    const bookTestRideClickHandler = () => {
      showBookTestRideForm();
      hideStoreContactForm();
      dataLayerPush(buildCtaClickEvent('book test ride'));
    };
```

```304:309:brompton-vsf/composables/useGTM/events/index.ts
export const buildCtaClickEvent = (clickName: string, componentTitle?: string) => {
  return {
    event: 'cta_click',
    click_name: clickName?.toLowerCase() || '',
    ...(componentTitle ? { component_title: componentTitle.toLowerCase() } : {})
  };
};
```

Submit on the overlay emails the shop through the Vue Storefront server API. Bloomreach Engage (the email and customer-event tool) runs only when that call returns `is_valid`. The dataLayer push does not use that flag. It runs when the email call did not throw, including a response of `is_valid: false` that did not throw, and then the overlay closes. The push includes a SHA-256 hash of the phone, a SHA-256 hash of the email, and the shop's raw email address. Phone is optional, so the phone hash can be null. If the marketing box is ticked, Northbeam also receives the hashed email. No unit test asserts this object. `StoreFinderBTRF.spec.ts` mocks `dataLayerPush` and never checks the call.

```231:255:brompton-vsf/components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue
      if (!randemError.value.sendBookTestRideEmail) {
        const [ hashedPhoneNo, hashedEmail ] = await Promise.all([
          getSHA256Hash(testRideForm.value.phoneNumber),
          getSHA256Hash(testRideForm.value.emailAddress)
        ]);
        
        if (testRideForm.value.signUp) {
          fireEmailCaptureEvent(hashedEmail, 'book_test_ride');
        }

        dataLayerPush({
          event: 'book_a_test_ride_form',
          click_name: 'send message',
          dealer_name: props.selectedStore.storeName,
          hashed_phone_no: hashedPhoneNo,
          hashed_em: hashedEmail,
          dealer_email: props.selectedStore.emailAddress,
          bike_type: testRideForm.value.bikeType,
          preferred_date: testRideDate,
          preferred_time: testRideTime,
          marketing_optin: testRideForm.value.signUp
        });

        closeHandler();
      }
```

The active market name is already on the page. `useStoreFinder` reads `storefrontConfig.name` from the BigCommerce channel config. That name is one of Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). Randem Retail is the shop system behind Find a store. Each shop record has `locationId` and `storeExternalId` (`composables/useRandem/types/index.ts:46-48`). The results list links to `/find-a-store/stores/` plus `locationInformation.locationId` (`StoreFinderResults.vue:3-6`). A separate stock payload has its own `storeId`. That field is not on the shop record the finder renders.

```mermaid
flowchart LR
    A["Shop panel: Book a test ride"] --> B["dataLayer cta_click with click name only"]
    C["Overlay submit"] --> D{"Email call threw?"}
    D -->|No| E["dataLayer book_a_test_ride_form with hashed email, hashed phone, and shop email"]
    E --> F["Overlay closes"]
    D -->|Yes| G["No dataLayer event and the overlay stays open"]
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The shop page already sends two analytics events. A tap on Book a test ride pushes `cta_click` with the click name only. A submit that does not throw pushes `book_a_test_ride_form`, and that payload includes a hashed email, a hashed phone number, and the shop's email address.
- **Point 2 (What we are changing surgically)**: This story adds four new events through the same `dataLayerPush` helper. The click event names the source, the page, and the market. The bar sends one impression the first time the full bar is visible on that page view. Minimise and restore send the action. The Request sent panel sends the shop's `locationId`, the models on the panel, and the market.
- **Point 3 (What is blocked or needs PO confirmation)**: The acceptance criteria already fix the submission payload as the shop id, the models, the storefront, and no personal data. The 15 Oct technical note pastes the live overlay event, including the hashed email, the hashed phone, the shop email, a preferred date, and a preferred time. The current shop-page form keeps that event, and the new panel uses the smaller payload, so this story can go to technical analysis without a Product decision.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses `useGTM`'s `dataLayerPush`, plus a new builder beside `buildCtaClickEvent` in `composables/useGTM/events/index.ts`. The market string is `storefrontConfig.name`, which `useStoreFinder` already reads.
- **Alternative we rejected & why**: Folding the new fields into `cta_click` or into `book_a_test_ride_form` would change events the shop page already sends, and any container trigger aimed at those names. A second push on the shop-page button keeps the old click and adds `test_ride_cta_click`.
- **System invariants protected**: The new events carry source, page type, storefront, action, `locationId`, and model names. They omit the visitor's name, email, phone, message, marketing tick, hashed email, hashed phone, and the shop email. `buildCtaClickEvent` and the `store_search` push stay as they are. The impression flag lives on the bar component in the browser. `ssrRef`, Nuxt's bag for passing server-rendered state to the browser, is the wrong place for that flag, because the server could mark the impression as already sent before the visitor sees the bar.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"The 15 Oct technical note pastes hashed email and hashed phone. Why is that not the new event?"***
   - **Your Answer**: That sample is the object at `StoreFinderBTRF.vue:242-253`. The acceptance criteria, saved at 11:45 on 9 Oct, limit the submission event to the shop id, the models, and the storefront, and they exclude personal data. A hashed email and a hashed phone are still personal data. Feature Descriptions at 16:34 the same day leave date and time selection out of this phase, so preferred date and preferred time stay on the old overlay. The new event fires when the Request sent panel from [BS-3807](https://brompton.atlassian.net/browse/BS-3807) is shown, after the shop email has succeeded.
2. **Q: *"How does this measure the move from 1% to 3%?"***
   - **Your Answer**: Divide sticky-bar clicks by sticky-bar impressions, and split the result by page and by market. The click event's source is `sticky_bar`. The impression fires once per page view, the first time the full bar is actually visible. A cookie notice, the country selector, or an article that shows the bar only after scrolling delays that impression until the bar is on screen. The article card and the bike-page clicks carry their own sources, so the banner rate uses only `sticky_bar`. The container that turns these names into a report sits outside this repository. Someone still maps the four new names there, the same way the current events are mapped.
3. **Q: *"Which value is the store ID?"***
   - **Your Answer**: `locationId` on the Randem shop record. The Find a store list already links to `/find-a-store/stores/` plus that id (`StoreFinderResults.vue:3-6`). `storeExternalId` is a second field on the same record. The website addresses the shop by `locationId`, so that is `store_id`.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | A tap on a test ride call to action fires a dataLayer event with the source (sticky bar, article card, PDP link, PDP block, store finder), the page type, and the storefront. Saved 9 Oct 2026 11:45 in Story Acceptance Criteria. | The shop-panel tap pushes `cta_click` with `click_name: 'book test ride'` only (`StoreFinderDetails.vue:142-146`, helper at `events/index.ts:304-309`). The bar, the article card, and the bike-page link and block do not exist on this commit. | Feasible. `DataLayerGTM` already allows extra keys (`types/index.ts:44-47`). The market name is `storefrontConfig.name`. | Add builders in `composables/useGTM/events/index.ts`. Add one push at each call site when [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811) land. On the shop panel, keep the existing `cta_click` and push the new event beside it. Do not edit `buildCtaClickEvent`. | Event `test_ride_cta_click` with `source` (`sticky_bar`, `article_card`, `pdp_link`, `pdp_block`, `store_finder`), `page_type` (`home`, `article`, `product`, `store_finder`), and `storefront` set to `storefrontConfig.name`. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) replaced category pages with articles at 16:58–16:59 on 9 Oct, so there is no `plp` page type. The form page is not a click source. | `GREEN` |
| **AC2** | When the sticky bar is shown, the first time it becomes visible on a page, an impression event fires so click-through can be calculated. | No test ride bar exists. No impression key exists. `@nuxtjs/gtm` already sends `page_view` (`nuxt.config.js:277-283`). | Feasible once the bar from [BS-3808](https://brompton.atlassian.net/browse/BS-3808) exists. The impression waits until the full bar is actually visible, including after a cookie banner, the country selector, or a scroll gate from [BS-3810](https://brompton.atlassian.net/browse/BS-3810). | The bar component only. Keep the "already impressed" flag in that component on the client. Do not put it in `ssrRef`. The article card and the bike-page block do not get an impression. | Event `test_ride_bar_impression` with `page_type` and `storefront`, once per page view. A page that opens as the minimised tab has not impressed yet. The impression fires when the full bar first becomes visible, which may be a restore. Further toggles on that view do not send another impression. Banner click-through is `source: sticky_bar` clicks divided by this impression. | `GREEN` |
| **AC3** | When the visitor minimises or restores the bar, an event fires with the action. | No minimise control exists. [BS-3809](https://brompton.atlassian.net/browse/BS-3809) will add the tab and remember it for the session. | Feasible on that control. | The bar component only. | Event `test_ride_bar_action` with `action` of `minimise` or `restore`, plus `page_type` and `storefront`. The tab is the restore control, so it does not also fire `test_ride_cta_click`. | `GREEN` |
| **AC4** | When a request is sent successfully and the confirmation shows, an event fires with the shop id, the model or models, and the storefront, and no personal data is included. | The overlay closes and pushes `book_a_test_ride_form` whenever the email call did not throw, including `is_valid: false` (`StoreFinderBTRF.vue:231-255`). That payload has hashed email, hashed phone, and the raw shop email. There is no confirmation panel. | Feasible on the new panel. [BS-3807](https://brompton.atlassian.net/browse/BS-3807) shows Request sent after a successful shop email. [BS-3801](https://brompton.atlassian.net/browse/BS-3801), edited at 14:14 on 9 Oct, keeps the existing overlay on Find a store and on the shop page. That overlay has no confirmation, so this scenario does not retarget it. | New push when the confirmation panel opens. Do not edit the overlay push, and do not add a Northbeam capture. No spec locks `book_a_test_ride_form`, so the protection is leaving that push untouched. | Event `test_ride_request_submitted` with `store_id` = `locationId`, `models` = the names the confirmation shows (named models, or Any model, from [BS-3802](https://brompton.atlassian.net/browse/BS-3802) and [BS-3807](https://brompton.atlassian.net/browse/BS-3807)), and `storefront`. Omit name, email, phone, message, marketing tick, hashes, shop email, date, and time. `page_type` may be `test_ride_form` when a direct visit shows the panel on the form page. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **No personal data on the new submission event**: Story Acceptance Criteria, David Tidy, 9 Oct 2026 11:45, say the event carries the shop id, the models, and the storefront, and no personal data. The 15 Oct 06:54 Technical Analysis sample matches the live overlay at `StoreFinderBTRF.vue:242-253`, which includes `hashed_em`, `hashed_phone_no`, and `dealer_email`. Hashed email and hashed phone are still personal data. The new event omits them. The old overlay event stays, because [BS-3801](https://brompton.atlassian.net/browse/BS-3801) keeps that screen.
- **Preferred date and time stay off the new event**: Feature Descriptions out-of-scope list leaves date and time selection out of this phase. The Story Description on the epic is the older snapshot and is not the edited field. The overlay may keep `preferred_date` and `preferred_time` on its existing event.
- **Event names and the second push**: The story asks for a dataLayer event with named fields. It does not name the event. `cta_click` and `book_a_test_ride_form` stay unchanged so current triggers keep working. The new names are `test_ride_cta_click`, `test_ride_bar_impression`, `test_ride_bar_action`, and `test_ride_request_submitted`.
- **Impression once per page view**: The criterion says the first time the bar becomes visible on a page. That is once per page view, when the full bar is actually visible. It does not reopen the [BS-3808](https://brompton.atlassian.net/browse/BS-3808) versus [BS-3810](https://brompton.atlassian.net/browse/BS-3810) question about when the bar appears.
- **Page types follow the surfaces that will ship**: `home`, `article`, `product`, `store_finder`, and `test_ride_form` on the confirmation. [BS-3808](https://brompton.atlassian.net/browse/BS-3808) between 16:58 and 16:59 on 9 Oct replaced category pages with articles. That child edit overrides the epic line that still says Home and PLPs.
- **Shop id is `locationId`**: The finder already addresses a shop that way (`StoreFinderResults.vue:3-6`). `storeExternalId` stays off the event.
- **Find a store click is a source, and the old submit is not retrofitted**: [BS-3801](https://brompton.atlassian.net/browse/BS-3801) at 14:14 on 9 Oct keeps the existing shop-page and Find a store UI. AC1 still lists store finder as a click source, so the button gains the new click event beside `cta_click`. AC4 waits for the confirmation panel, which that overlay does not have.
- **Dev Total SPs of 1**: Asitha Navaratne, 15 Oct 2026 06:54. The work is four builders and the call sites. `/tech-spec` can confirm the number. This refinement does not reopen it.
- **Container mapping is outside the repo**: The same ceiling as every current event. This story ends at `dataLayer`. A local run with `NODE_ENV` other than `production` will not show the live container (`nuxt.config.js:277-280`).

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- None. The website can push the four events with the fields the acceptance criteria name. The Google Tag Manager container is outside the repository, which is the same limit as the events the site already sends.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- None. The 15 Oct sample and the acceptance criteria describe different payloads. The acceptance criteria are the product text, and the sample is the live overlay event. Sibling edits already say which screen keeps that overlay.

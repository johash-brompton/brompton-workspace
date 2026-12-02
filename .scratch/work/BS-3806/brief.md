# `BS-3806` — Send acknowledgement email to the customer (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`2` GREEN / `1` RED Requirements). Q1 in `po-questions.md`, raised `2026-11-10`.
> **Jira**: [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806) | **Parent Epic**: [`BS-3798`](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`, HEAD confirmed `2026-10-21`). Re-read on `origin/dev` @ `dfd7c6d8` on `2026-11-10`: `testRideService.ts`, `bloomreachEngagementService.ts`, `useRandem` and `StoreFinderBTRF` are unchanged.
> **Verified Engage**: Bloomreach Engage `brompton-b2c-prod` and `brompton-b2c-dev` scenario lists and the UK test ride enquiry scenarios, read-only browse on `2026-11-10`. Nothing in Engage was changed.

> ⚠️ **Correction (10 Nov 2026)**: This brief was first written on the premise that customers get no acknowledgement today. That premise is wrong. Bloomreach Engage scenarios already email a test ride confirmation in nine markets (section 1.2). `jira-tech-analysis.md`, `agent-tech-spec.md` and `implementation-plan.json` still describe the Option B website send, and they are on hold until Q1 is answered.

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A customer who has just asked a shop for a test ride receives their own email, so they can see who will contact them and what to bring. The shop's copy of the request is [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805). The on-screen panel is [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807). This story owns the message in the customer's inbox.

The active acceptance criteria, saved by David Tidy at 15:33 UK time on 9 Oct 2026, say the email comes from rides@brompton.com once the request has been sent to the shop. The subject comes from config. The prototype's example subject is "Your test ride request". The body says "Request sent!" and that the shop will contact them shortly. It includes the shop name, address, and phone, the models they chose or the words "Any model", and a What to expect note: the shop will contact them, they should bring photo ID and a card, and some shops require a security hold. Call store dials the shop. Directions opens Google Maps for that shop.

The same edit removed a scenario which had said the email contains no date, no time, no QR code, and no cancel or reschedule link. It also changed "When it succeeds" to "When it is sent". The story notes, saved at 15:30 the same day, say the card and security-hold wording follows Question F and is editable per storefront, and that the email is sent from Bloomreach as per current functionality. Bloomreach Engage is the system that sends campaign emails and stores a customer profile.

On the parent feature, the scope line in Feature Descriptions says the request is emailed to the shop and an acknowledgement is emailed to the customer. Assumption A1, still in that field, says those emails use Bloomreach Engage templates. The out-of-scope list in the same field drops date and time selection, cancel and reschedule, and follow-up emails from Brompton. The acknowledgement named in the scope line is this story. A later chase email is the item that list drops. David Tidy saved that field again at 09:19 UK on 27 Oct 2026, changelog `1189218`. The scope line, assumption A1, and the out-of-scope list are the same words as the 16:34 save on 9 Oct. The edit marks the prototype 1.4 link "DO NOT USE" and adds prototype 1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`). The reference line at the bottom of the field still names prototype v1.4.

Prototype 1.8's email screen, read on 27 Oct 2026, shows From `Brompton <rides@brompton.com>`, the subject "Your test ride request", "Request sent!", the shop name with street and city, the phone, the bikes, and the three longer What to expect lines. Call store and Directions are on that screen. `pageEmail` builds a date string named `when` and leaves it out of the markup. `qrSVG` sits in the file, and the email markup does not call it. The note on that screen says there is no date, time, or check-in code until the store confirms. Directions toasts "Opening Google Maps".

Asitha Navaratne set Technical Analysis at 05:33 on 13 Oct 2026 to "Currently an acknowledgment email is not sent to the customer". The field gives no source. David Tidy commented at 09:50 UTC on 4 Nov 2026 that he will look into whether this email can be sent through an event in Bloomreach. Section 1.2 shows the Technical Analysis sentence holds for the website code and not for what customers receive.

### 1.2 How the Website Works Today (Codebase Reality)

The website the customer uses is Alokai, also called Vue Storefront. Booking today happens in an overlay on the shop page, `StoreFinderBTRF.vue`. Randem Retail is the dealer directory that search uses. Submitting the overlay asks an AWS counter for the next enquiry number, then asks Bloomreach Engage to send one campaign, **Try Brompton Test Ride Dealer Email**, to the shop's email address (`testRideService.ts:72-93`). The template id is `TEST_RIDE_EMAIL_TEMPLATE_ID` (`middleware.config.js:279`).

The request body that reaches Engage has a campaign name, a recipient, and template fields. It has no sender and no subject (`integrations/src/service/types.ts:163-180`). The recipient's language comes from the storefront the visitor is on, and it falls back to `en` (`bloomreachEngagementService.ts:13-27`). After a returned success, the overlay writes customer and shop events into Bloomreach Engage (`testRideService.ts:115-236`). One of them is a `test_ride_enquiry` event on the customer's profile, keyed by their email and carrying the store name, store email, date, time, bike type and message (`testRideService.ts:135-155`). The website code never emails the customer itself. The event it writes is what Engage uses to send the confirmation described next.

#### What Bloomreach Engage already sends (System Reality, read 10 Nov 2026)

Engage scenarios are automations configured in Bloomreach, outside every repository. A scenario waits for an event on a profile, checks some conditions, and sends emails. In the production project, `brompton-b2c-prod`, filtering the scenario list for "testRideEnquiry" returns active scenarios for the UK, Germany, Spain, France, Italy, the Netherlands, Belgium, Japan and the United States. The Singapore scenario exists and is not active. Richard Koncol owns most of them.

The UK scenario, `Nov25_Automation_TestRideEnquiry_UK`, starts on the `Test_Ride_Enquiry` event, waits three minutes, and checks that the customer is in the UK. It then sends `Email1_TestRideEnquiryConfirmationJunction_UK` when the store is a Junction store and `Email1_TestRideEnquiryConfirmationDealer_UK` otherwise. Those two emails have reached customers 458 and 395 times. After three days the scenario splits on bike type and sends follow-up and reminder emails. A note on its canvas sets the subject per store country, falling back to "Your Brompton test ride request", and says the translated subjects are not finished. Richard Koncol last changed it on 6 Nov 2026.

The dev project has the same UK scenario. Its preview showed the sender `mail@e.brompton.com` and a body that opens "Your test ride request is in" and lists the store, bike type, date and time. It ends with the line about photo ID, a debit or credit card, and the ride being free. The prod sender and body were not previewed, so they are unconfirmed. The eight non-UK scenarios were listed but not opened.

So customers in nine markets already get an acknowledgement. Building this story's second email without touching those scenarios sends them two. Q1 in `po-questions.md` asks Product which of the two to keep.

The shop record already carries the fields this email needs. `phone` is on the location (`composables/useRandem/types/index.ts:62`). The shop page shows that phone as a `tel:` link with the spaces removed, and it hides the row when the phone is empty (`StoreFinderDetails.vue:28-31`). The address line on that page is street, city, zip code, and country (`StoreFinderDetails.vue:9-11`). Directions on that page open `https://www.google.com/maps/dir/?api=1&destination={latitude},{longitude}` (`StoreFinderDetails.vue:132-134`).

A failed Engage call sets the status to 500 and returns a failure without throwing (`bloomreachEngagementService.ts:47-50`). The shop-email method does not read that result. It returns success (`testRideService.ts:72-95`). [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) returns that failure instead, and this email starts only after that success. A live send was not made for this refinement.

The only caller of the shop send is the overlay (`StoreFinderBTRF.vue:199`, wired in `composables/useRandem/index.ts:127-141`). [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801), edited at 14:14 on 9 Oct 2026, keeps that overlay on the shop page. There is no second template id in `middleware.config.js`, the API Dockerfile, or the deploy workflow.

```mermaid
flowchart LR
    subgraph today [Shop page form today]
        A["Overlay submit"] --> B["Enquiry counter"]
        B --> C["Engage campaign to the shop"]
        C --> D["Profile events incl. test_ride_enquiry"]
    end
    subgraph engage [Engage scenarios, live in 9 markets]
        D --> S["Test_Ride_Enquiry trigger"]
        S --> T["Customer confirmation email"]
        T --> U["Follow-ups and reminders"]
    end
    subgraph next [Option B as refined: new request page]
        E["Shop email accepted"] --> F["Second customer email from the website"]
        F --> G["Confirmation panel"]
    end
    F -. "duplicate unless scenarios are switched off" .- T
```

#### Key Existing Code Snippets

The only transactional send. The recipient is the shop.

```typescript
// brompton-vsf/integrations/src/testRide/testRideService.ts:72-93 on dev @ 0a068e28
await triggerTransactionalEmail(context, {
  campaignName: 'Try Brompton Test Ride Dealer Email',
  emailTemplateId: this.configuration.testRideEmailTemplateId,
  emailParams: {
    enquiry_id: enquiryId,
    store: { name: params.storeName, email: params.storeEmail },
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

The Engage body has no sender and no subject. Language comes from the storefront.

```typescript
// brompton-vsf/integrations/src/service/types.ts:163-180
export interface BRETransactionEmailRequestBody {
  campaign_name: string;
  email_content: BREEmailContent;
  recipient: BRERecipient;
}
```

The shop page already knows how to dial the shop and how to open maps.

```typescript
// brompton-vsf/components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.vue:28-31 and :132-134
:link="`tel:${selectedStore.phone.replaceAll(' ', '')}`"
return encodeURI(`https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`);
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The shop email is already live. Bloomreach Engage, the system that sends campaign emails, delivers Try Brompton Test Ride Dealer Email to the address on the shop record. The website then writes the enquiry onto the customer's profile in that same system. That profile write fires Engage scenarios, which already email the customer a test ride confirmation in nine markets. The UK one has sent 853. The Jira sentence saying no acknowledgement goes out only describes the website code.
- **Point 2 (What we are changing surgically)**: That depends on Q1. Under Option A we change the existing Engage email to match this story and add any missing fields to the event the website already posts. Under Option B, refined on 27 Oct 2026, after the shop email is accepted the new request page sends a second campaign to the address the customer typed, and the scenario confirmations are switched off on release day. The message carries that market's subject, "Request sent!", the shop name, the address line the shop page already shows, the phone when the shop has one, the models or the words Any model, and the three What to expect sentences from that market's config. Call store dials the shop. Directions uses the maps link the shop page already builds. The form on the shop page keeps sending only the shop campaign.
- **Point 3 (What is blocked or needs PO confirmation)**: Product has to choose between the existing Engage email and a new website email before anyone builds. Our recommendation is to keep the Engage email. Whichever path we take, the From address rides@brompton.com is set on the Engage campaign, which is where the shop email's sender is set today. The card and security-hold sentence starts from the words in this story, and an editor can replace it for one market.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: We reuse `triggerTransactionalEmail`, the shop name, phone, and address on the Randem record, and the subject and What to expect sentences [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) already stores in the Bloomreach config. Randem Retail is the dealer directory. That config is the per-market copy file editors already change.
- **Alternative we rejected & why**: We rejected adding the customer send inside `sendBookTestRideEmail`. The shop-page form calls that method today, and [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) keeps that form on its current path. A separate method, called by the new page only after the shop send returns success, leaves the shop-page form on one campaign.
- **System invariants protected**: The shop email still goes first, and this campaign starts only when that send is accepted. The enquiry counter is not called again. Salesforce stays out of the send. The customer's address is the recipient of this campaign, and it is not added to a Google Tag Manager event. All 11 markets share the campaign. Each market supplies its own subject and sentences.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Can the website set the From address to rides@brompton.com?"***
   - **Your Answer**: The request our code posts has a campaign name, a recipient, and template fields. It has no From field (`integrations/src/service/types.ts:163-180`). The shop campaign already takes its sender from Engage. The new campaign's sender has to be rides@brompton.com. Prototype 1.8, read on 27 Oct 2026, shows the display name Brompton in front of that address. David Tidy marked prototype 1.4 "DO NOT USE" at 09:19 UK the same day, changelog `1189218`. The From address and that display name sit on the Engage template, under assumption A1.
2. **Q: *"Prototype 1.8 still has a date picker, a cancel booking control, and an unused check-in graphic. Should this email include them?"***
   - **Your Answer**: Feature Descriptions, re-saved at 09:19 UK on 27 Oct 2026, changelog `1189218`, lists date and time selection, cancel, and reschedule as out of scope for this phase. This story's content list is the shop, the models, what to bring, Call store, and Directions. At 15:33 on 9 Oct 2026 David Tidy removed a scenario that repeated that exclusion, and he did not add a date or a check-in code to the content list. Prototype 1.8's email screen, read the same day, builds a date string named `when` and leaves it out of the markup. `qrSVG` is in the file, and the email markup does not call it. The note on that screen says there is no date, time, or check-in code until the store confirms.
3. **Q: *"Prototype 1.8 says credit card and a security hold for high value bikes. The story says a card and a security hold. Which sentence do we ship?"***
   - **Your Answer**: The acceptance criteria name photo ID and a card, and they say some stores require a security hold. The story note says that wording is editable per storefront. A Jira text search for Question F returns only that note. [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) stores the acceptance-criteria sentences as the defaults. Prototype 1.8's email, read on 27 Oct 2026, says "Bring a photo ID and credit card" and "Some stores require a security hold for high value bikes. Call for details." David Tidy marked prototype 1.4 "DO NOT USE" at 09:19 UK the same day, changelog `1189218`. An editor who wants the longer lines pastes them into that market's config.
4. **Q: *"What if the shop has no phone number?"***
   - **Your Answer**: The shop page hides the phone row when `phone` is empty (`StoreFinderDetails.vue:28`). The email does the same. The customer still sees the shop name, the address, and Directions.
5. **Q: *"The Technical Analysis says no acknowledgement is sent today. Why are we not just building it?"***
   - **Your Answer**: Because one is already sent, by Bloomreach rather than by our code. The website posts a `test_ride_enquiry` event onto the customer's profile (`testRideService.ts:135-155`). Active Engage scenarios in nine markets trigger on that event and send a confirmation. In production the UK scenario has sent 458 Junction and 395 dealer confirmations with the subject "Your Brompton test ride request". A second email from the website would reach the same customers. Product decides in Q1 whether to keep and adjust the Engage email or replace it.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | Given the request has been sent to the shop, when it is sent, the customer receives an email from rides@brompton.com with the subject from config. The prototype example is "Your test ride request". | One campaign is sent, to `storeEmail` (`testRideService.ts:72-93`). The Engage body has no sender and no subject (`types.ts:163-180`). Recipient language comes from the storefront and falls back to `en` (`bloomreachEngagementService.ts:13-27`). A failed Engage call can still return `is_valid: true` (`testRideService.ts:95`). There is one template id, `TEST_RIDE_EMAIL_TEMPLATE_ID` (`middleware.config.js:279`). | Feasible as a second `triggerTransactionalEmail` call to the customer's address, after the shop send returns success. The From line is set on the Engage campaign. The subject is a template parameter. | New method and a new template-id env var. `StoreFinderBTRF.vue` must keep calling only the shop campaign. `StoreFinderBTRF.spec.ts` does not call the submit handler. The enquiry-counter Lambda is not in this send. | Add `sendTestRideAcknowledgementEmail`. Campaign name `Try Brompton Test Ride Customer Email`. New env var `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID`, passed the same way as the dealer template id: `middleware.config.js`, `api.Dockerfile`, the deploy workflow, and `README.md`. Do not map it in `nuxt.config.js`. The server config already reads `process.env` for the dealer id. Call it only when [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) returns `is_valid: true`. Pass `acknowledgementSubject` from [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812). If this send fails, log it, still write the profile event [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) requires, and still open [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807). The request has already reached the shop. **10 Nov 2026**: Engage scenarios already send a customer confirmation on `Test_Ride_Enquiry` in nine markets (UK prod: 458 + 395 sent). The dev sender is `mail@e.brompton.com`. That recommendation is now Option B only. Option A, recommended in Q1, adjusts the existing Engage email instead. | `RED` (Q1) |
| **AC2** | The email shows "Request sent!" and that the shop will contact the customer shortly, plus the shop name, address, and phone, the selected models or "Any model", and What to expect: the shop will contact you, bring photo ID and a card, some stores require a security hold. | The shop payload has one `bike_type` and required `test_ride_date` and `test_ride_time` (`testRideService.ts:89-90` and `:257-258`). It does not include the shop address or phone. The shop page address is street, city, zip code, and country (`StoreFinderDetails.vue:9-11`). The phone is `RandemLocationInformation.phone` (`useRandem/types/index.ts:62`). | Feasible. Pass those fields as template parameters. The sentences already have keys on [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812): `confirmationHeading`, `confirmationBody`, `whatToExpectStoreWillContact`, `whatToExpectIdAndCard`, `whatToExpectSecurityHold`. | The dealer Joi schema still requires a date and a time. This method needs its own schema so an empty slot does not reject the customer email. The overlay keeps its schema. | Print the model string [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) and [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) already produce: `Any model`, or labels joined with a comma and a space. Substitute the shop name into the lead sentence before send. Format the address from street, city, zip code, and country, and skip a blank part. Omit the phone line when `phone` is empty. Do not send a date, a time, an enquiry number, or the customer's free-text message. | `GREEN` |
| **AC3** | Call store dials the shop. Directions opens Google Maps with the shop's address. | The shop page dials `tel:` plus the phone with spaces removed, and only when `phone` is set (`StoreFinderDetails.vue:28-31`). Directions open Google Maps at the shop's latitude and longitude (`StoreFinderDetails.vue:132-134`). Prototype 1.8's email screen, read on 27 Oct 2026, uses the same two actions and only toasts "Opening Google Maps". | Feasible. The email template receives the `tel:` URL and the maps URL. The website cannot open the dialler itself. The customer's mail app follows the link. | No change to `getDirectionsLink`. [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) swaps Call store for Email store on the desktop panel. This email keeps Call store and Directions on every device, which is what this story's scenario says. | Pass `callStoreLabel` and `directionsLabel` from the [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) config. Hide Call store when the phone is empty. The maps link is the shop page's directions URL. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Bloomreach, not a new mail system**: Story note added by David Tidy at 15:30 on 9 Oct 2026, changelog `1180064`. Assumption A1 is still in Feature Descriptions. The send reuses `triggerTransactionalEmail`.
- **From address**: The acceptance criteria name rides@brompton.com. The Engage body cannot set it (`types.ts:163-180`). The template owner sets the sender, which is how the shop campaign already works. Prototype 1.8, read on 27 Oct 2026, shows the display name Brompton in front of that address. The display name stays on the Engage template with the From address.
- **Subject and What to expect copy**: The acceptance criteria say the subject comes from config. [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) already names `acknowledgementSubject` as "Your test ride request", plus `confirmationHeading`, `confirmationBody`, and the three What to expect keys. The website passes those strings. The template prints them.
- **Proposed answer from Jira, awaiting developer confirmation (Q1, keep or replace the existing Bloomreach confirmation email)**: David Tidy, 2 Dec 2026 14:36 UTC, comment `476635`, replying to Asitha Navaratne's question (`476486`): Bloomreach Engage already receives the event "Test_Ride_Enquiry" on a test ride enquiry, and that event triggers an email scenario per storefront, so this story only needs the website to pass the same event and nothing else is required. This matches Option A in `po-questions.md`. The RED row, the Working Fallback, the copy fence and the tech specs are unchanged until the developer confirms with `/sync-ticket BS-3806`. Comment `476637` (same day) is only an image with no text. The acceptance criteria text also changed in Jira since the last sync (hash `9fbaf156cdeb` to `2cf4e7a68bdd`, story notes and epic Feature Descriptions hashes too), and the developer should compare it at confirmation.
- **Question F and the card sentence**: The note says the card and security-hold wording follows Question F and is editable per storefront. A Jira text search for "Question F" on 21 Oct 2026 returns only this story. The acceptance criteria state the shorter sentences. Prototype 1.8's email, read on 27 Oct 2026, says "Bring a photo ID and credit card" and "Some stores require a security hold for high value bikes. Call for details." The defaults are the acceptance-criteria sentences. An editor pastes the longer lines into a market's config when that market wants them.
- **No date, time, QR, cancel, or reschedule**: Feature Descriptions out-of-scope list, re-saved with the same words at 09:19 UK on 27 Oct 2026, changelog `1189218`. David Tidy removed the matching scenario from this story at 15:33 on 9 Oct 2026, changelog `1180067`, and the content scenario he left does not add those items. Prototype 1.8's `pageEmail`, read on 27 Oct 2026, builds a date string named `when` and leaves it out of the markup. `qrSVG` is in the file, and the email markup does not call it. The note on that screen says there is no date, time, or check-in code until the store confirms. "Follow-up emails" in the out-of-scope list are later emails. The scope line names this acknowledgement.
- **When it is sent**: The same 15:33 edit changed "When it succeeds" to "When it is sent". The given is that the request has been sent to the shop. This campaign runs after [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) returns `is_valid: true`. A failure of this second send is logged. The panel still opens, because the shop has the request and the feature drops status tracking and escalation.
- **Models**: "Any model", or the chosen labels joined with a comma and a space, from [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) and [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804). The open shop-filter question on BS-3802 does not change the words in this email.
- **Address, phone, and maps**: Use the shop page's address fields (`StoreFinderDetails.vue:9-11`), hide the phone and Call store when `phone` is empty (`:28`), and reuse the maps URL (`:132-134`). Prototype 1.8's email, read on 27 Oct 2026, prints street and city, dials `tel:` with the spaces removed, and its Directions control toasts "Opening Google Maps". The live shop page builds the maps URL this email sends.
- **Desktop Email store**: [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) changes the panel's primary action to Email store on desktop. This story's scenario keeps Call store and Directions in the email. Prototype 1.8's email screen, read on 27 Oct 2026, shows those two actions.
- **Shop-page form**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) at 14:14 on 9 Oct 2026 keeps the existing overlay. This story does not call the new method from `StoreFinderBTRF.vue`.
- **Eleven markets**: The From address stays rides@brompton.com on every storefront, because the acceptance criteria name one mailbox. The subject and the sentences come from that market's config. The helper already sets the recipient language from the storefront (`bloomreachEngagementService.ts:27`).
- **Bloomreach event comment (synced 5 Nov 2026)**: David Tidy commented at 09:50 UTC on 4 Nov 2026 that he will investigate whether this email can be sent through an event in Bloomreach. It is his own action and gives no decision. The acceptance criteria and story notes still read as on 27 Oct 2026: "Email to be sent from Bloomreach as per current functionality", and the changelog shows no story edit since 9 Oct. The parent Feature Descriptions have not changed since 09:19 UK on 27 Oct 2026, changelog `1189218`. The 3 and 4 Nov epic and rank entries are colour and rank changes only. On 10 Nov 2026 the Engage scenarios showed that an event-triggered send already exists, so this comment moved into Q1 under Bucket C.
- **Prototype 1.8 agrees with the 9 Oct email**: David Tidy, 09:19 UK on 27 Oct 2026, changelog `1189218`, marked the prototype 1.4 link "DO NOT USE" in [`BS-3798`](https://brompton.atlassian.net/browse/BS-3798) Feature Descriptions and added prototype 1.8 (`https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`). The scope sentence, assumption A1, and the out-of-scope list are the same words as the 9 Oct 16:34 save, changelog `1180106`. The reference line at the bottom of that field still names prototype v1.4. This story's acceptance criteria and story notes match the 9 Oct wording. The email screen in prototype 1.8 shows the inbox the 9 Oct content list describes, including the longer card sentences.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The website can pass the fields. The From line and the button layout live on the Engage template, which assumption A1 and the story note already assign to Bloomreach. That template was not opened during this refinement. Before release it has to send as rides@brompton.com, print the subject parameter, hide Call store when the phone is empty, and leave out any date.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- **Q1, an existing Engage confirmation versus this story's new email**: The Technical Analysis says no acknowledgement is sent. The story note says the email is "sent from Bloomreach as per current functionality". Production Engage already sends one through active `TestRideEnquiry` scenarios in nine markets, which Richard Koncol last changed on 6 Nov 2026. That email differs from this story. In dev it comes from `mail@e.brompton.com` rather than rides@brompton.com, it shows a date and time, and the scenario goes on to send follow-ups the feature's out-of-scope list drops. Building the refined website email on top would send customers two confirmations. We recommend Option A: keep the Engage email and bring it in line with this story.
- Prototype conflicts: none. Prototype 1.8's longer card sentences, read on 27 Oct 2026, and its booking screens lose to the acceptance criteria and to the feature out-of-scope list. David Tidy re-saved that list with the same words at 09:19 UK on 27 Oct 2026, changelog `1189218`, and marked prototype 1.4 "DO NOT USE". The removed "no booking details" scenario was not replaced with a date, a QR code, or a cancel link.

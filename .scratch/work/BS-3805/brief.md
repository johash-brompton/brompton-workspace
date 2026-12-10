# `BS-3805` — Send test ride request email to the store (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`3` GREEN / `0` RED Requirements; one developer decision pending in `grill-log.md`, no Product question)
> **Jira**: [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) | **Parent Epic**: [`BS-3798`](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A store colleague who can open the shop's registered email address receives each test ride request in that inbox, with enough detail to contact the customer and arrange the ride. The customer has already chosen a shop, one or more models (or "Any model"), and their contact details on the new request page at `/find-a-store/test-ride`. This story owns the email that shop receives. The customer's own acknowledgement is [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806). The on-screen confirmation is [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807).

The active acceptance criteria, saved by David Tidy at 14:31 UK time on 9 Oct 2026, say the email goes to the selected shop's address and includes the customer's name, email, phone with country code, the models of interest or the words "Any model", the shop name, and the date and time the request was submitted. The same person can submit again, and each submission is emailed with no check for an earlier one. The central-copy scenario, which would have blind-copied a Brompton mailbox, is struck through in that same edit. The reply-to scenario and the send-failure scenario were in the field at 11:43 and are absent from the 14:31 text.

The story notes say the sending platform is assumed to be Bloomreach Engage, and that Brompton does not keep a copy of the request beyond the email. Bloomreach Engage is the system that sends campaign emails and stores a customer profile. On the parent feature, assumption A1 in Feature Descriptions (saved 16:34 the same day) says the same thing: transactional emails go out through Bloomreach Engage templates. Assumptions A2 (the central mailbox) and A7 (a bot challenge) were removed from that field. The feature's out-of-scope list drops preferred-time selection, any repository of requests, and duplicate-request detection. David Tidy saved Feature Descriptions again at 09:19 UK time on 27 Oct 2026. He marked prototype v1.4 DO NOT USE and linked prototype v1.8, and the email assumptions and the out-of-scope list above stayed as written in this paragraph. At 09:28 the same morning he moved this story from "Ready for Dev Refinement" to "Ready for Sprint Planning!".

Asitha Navaratne commented at 06:43 on 13 Oct 2026 that the current Bloomreach Engage send can be reused if nothing new is incorporated. In the same minute he set Technical Analysis back to "TBD".

### 1.2 How the Website Works Today (Codebase Reality)

The website the customer uses is Alokai, also called Vue Storefront. Booking today happens in an overlay on the shop page, `StoreFinderBTRF.vue`, after the customer opens a shop from Find a Store. Randem Retail is the dealer directory that search uses. The overlay sends to `selectedStore.emailAddress` on that Randem record (`StoreFinderBTRF.vue:207`). The website's Salesforce client only logs in and fetches help articles. It does not look up the shop email.

Submitting the overlay asks an AWS counter for the next enquiry number, then asks Bloomreach Engage to send the campaign **Try Brompton Test Ride Dealer Email**. The enquiry number comes from the `testride` Lambda in `brompton-integrations`. That Lambda only increments a counter, and the email itself is sent from the Engage template, which receives its fields from the website. The template id is `TEST_RIDE_EMAIL_TEMPLATE_ID` (`middleware.config.js:279`).

The fields passed today are the enquiry number, the shop name and email, the customer's first name, last name, phone, email, and message, one bike label, and a preferred date and time (`testRideService.ts:75-91`). The phone must match `+` and digits only, or be blank (`testRideService.ts:253`). The preferred date and time are required non-empty strings (`testRideService.ts:257-258`). The overlay fills them from the date picker, including the phrase "As soon as possible" (`StoreFinderBTRF.vue:186-209`). The request body that reaches Engage has a campaign name, a recipient, and those content fields. It has no reply-to and no blind-copy list (`integrations/src/service/types.ts:163-180`).

The counter runs before the field check (`testRideService.ts:64-70`). A rejected body has already used an enquiry number. If Engage itself rejects the send, the helper sets the response status to 500 and returns a failure without throwing (`bloomreachEngagementService.ts:47-50`). The email method does not read that result. It returns success (`testRideService.ts:72-95`) and leaves the status code at 500. A live send was not made for this refinement, so the browser's view of those two signals is unverified.

After a returned success, the overlay writes customer and shop events into Bloomreach Engage, including marketing consent (`testRideService.ts:115-236`). Those events are a profile update. They are not a second email to the customer. [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) still requires the consent write and a comma-separated `bike_type` on that profile. The event check also requires a non-empty preferred date and time (`testRideService.ts:281-282`).

Find a Store's overlay stays on the current form. [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801), edited at 14:14 on 9 Oct 2026, says a test-ride action on a shop page continues with the existing UI. That overlay still collects a preferred slot and one bike label. The new page does not collect a slot.

```mermaid
flowchart LR
    subgraph today [Find a Store overlay today]
        A["Shop page form"] --> B["Enquiry counter"]
        B --> C["Engage campaign Try Brompton Test Ride Dealer Email"]
        C --> D["Profile events, including consent"]
    end
    subgraph next [New request page]
        E["Valid request: models or Any model, contact, shop"] --> F["Same counter, after the field check"]
        F --> G["Same campaign, plus submitted_at"]
        G --> H["Confirmation and customer email only if the shop send succeeds"]
    end
```

#### Key Existing Code Snippets

The campaign payload today. Preferred date and time are required. Submission time is not a field.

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

The Engage request has no reply-to and no blind copy.

```typescript
// brompton-vsf/integrations/src/service/types.ts:163-180
export interface BRETransactionEmailRequestBody {
  campaign_name: string;
  email_content: BREEmailContent;
  recipient: BRERecipient;
}
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The shop email is already live. Bloomreach Engage, the system that sends campaign emails, delivers Try Brompton Test Ride Dealer Email to the address on the shop record. That message already contains the customer's name, email, phone, a single bike label, the shop name, and an enquiry number.
- **Point 2 (What we are changing surgically)**: The new request page passes the models the customer chose, or the words Any model, and it adds the time the request was sent. Find a Store's existing form keeps sending its preferred date and its one bike label on the same campaign.
- **Point 3 (What is blocked or needs PO confirmation)**: Product has nothing left to choose on this story. The extra copy to a Brompton mailbox was withdrawn on 9 Oct 2026. The campaign template in Engage has to print the submission time before the shop will see that line, and that edit sits outside the website repository.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: We reuse `sendBookTestRideEmail`, the campaign Try Brompton Test Ride Dealer Email, the enquiry-number counter, and the shop email already stored on the Randem record. Randem Retail is the dealer directory the website searches.
- **Alternative we rejected & why**: We rejected writing the submission time into the preferred-date fields. Find a Store's form fills those fields with the slot the customer picked. The feature out-of-scope list drops preferred-time selection on the new page. A second campaign would make today's shop emails and the new emails diverge for the same kind of request. Extra fields on the current campaign keep one email.
- **System invariants protected**: The shop address comes from the Randem record. The Salesforce client in this repository fetches help articles. The send has no blind copy. We do not add a database of requests. Find a Store's form keeps its current fields. The enquiry number stays a counter.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Asitha said we can reuse Engage if nothing new is incorporated. What is actually new?"***
   - **Your Answer**: He named the current campaign on 13 Oct 2026. The acceptance criteria ask for the time the request was submitted, and the feature drops preferred-time selection. The profile event already stamps UTC at `testRideService.ts:111-113`. We pass that same instant as `submitted_at`, and the Engage template prints it. Find a Store's form keeps sending its date and time fields.
2. **Q: *"Does the shop's reply go to the customer, and does Brompton get a copy?"***
   - **Your Answer**: On 9 Oct 2026 at 14:31 David Tidy removed the reply-to scenario and struck the central-copy scenario. The shop email includes the customer's email address, so the shop can write to that address. We do not add a Brompton mailbox to the send.
3. **Q: *"The story says the address comes from Salesforce. Are we reading Salesforce?"***
   - **Your Answer**: The address on the email is `emailAddress` on the shop record the page already loaded from Randem (`composables/useRandem/types/index.ts:61`). The Salesforce client in this repository fetches help articles. We send to that shop email. We do not add a Salesforce read for this story.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | When a customer submits a valid request, an email goes to the selected store's email address from Salesforce. It includes the customer's name, email, phone with country code, model(s) of interest or "Any model", the store name. The "date/time submitted" clause is struck through in the acceptance criteria (edit seen 8 Dec 2026). | `sendBookTestRideEmail` sends campaign `Try Brompton Test Ride Dealer Email` to `storeEmail` (`testRideService.ts:72-93`). The shop address is Randem `emailAddress`. The payload has one `bike_type`, `test_ride_date`, and `test_ride_time`. Joi requires those two date fields (`testRideService.ts:257-258`) and a phone of optional `+` plus digits (`testRideService.ts:253`). There is no submission-time field. A failed Engage call can still return `is_valid: true` while the status code stays 500 (`bloomreachEngagementService.ts:47-50`, `testRideService.ts:95`). | The website can pass the listed fields on the current campaign. The dealer sees the submission time only after the Engage template prints `submitted_at`. That template is not in this repository. | `sendBookTestRideEmail` and `sendTestRideEvent` are shared with `StoreFinderBTRF.vue`. That overlay must keep sending a preferred date, a preferred time, one bike label, and the optional message. There is no unit test on this service. `StoreFinderBTRF.spec.ts` does not call `submitHandler`. | Pending developer grill (D1, `grill-log.md`): the criteria no longer ask for a submission time, so the earlier plan to add `submitted_at` and an Engage template edit is under review. Everything else below is unchanged. The earlier text: add `submitted_at` as an ISO-8601 UTC string from `dayjs.utc()`, the clock at `testRideService.ts:111-113`. Put "Any model" or the comma-space model list from [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) in `bike_type`. Allow an empty preferred date and time on both Joi schemas so the new page can send. Keep the enquiry number. Take the number after the field check. Return the Engage helper's failure instead of success. The new page continues to [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806) and [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) only when `is_valid` is true. Leave `StoreFinderBTRF.vue` close logic as it is. Ask the Engage owner to print `submitted_at` and to show the appointment lines only when those fields are filled, before release. | `GREEN` |
| **AC2** | Struck through at 14:31 on 9 Oct 2026: a copy is BCC'd to the central Brompton mailbox. | `BRETransactionEmailRequestBody` has no blind-copy field (`integrations/src/service/types.ts:163-167`). | Nothing to build. | No caller. | Do not add a blind copy. Feature Descriptions at 16:34 the same day also dropped assumption A2. | `GREEN` |
| **AC3** | If the same customer submits more than once, each request is emailed to the store with no checking. | Each call takes a new enquiry number and sends again (`testRideService.ts:64` and `:72-93`). There is no lookup of a previous request. | Feasible. The feature out-of-scope list also drops duplicate detection. | The counter Lambda stays an increment. It does not gain a request table. | Send every submission. Do not add a dedupe key. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Central mailbox**: David Tidy struck the central-copy scenario on [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) at 14:31 on 9 Oct 2026. Feature Descriptions at 16:34 the same day removed assumption A2. The epic Story Description still lists A2 because that field was not edited. The Engage request type has no blind-copy field (`integrations/src/service/types.ts:163-167`).
- **Reply goes to the customer**: That scenario was present at 11:43 on 9 Oct 2026 and removed at 14:31. The current request has no reply-to (`integrations/src/service/types.ts:174-180`). The shop uses the customer email printed in the message.
- **Send-failure panel with the shop phone**: That scenario was removed in the same 14:31 edit. [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) shows the confirmation after a successful send. On a failed send, the new page stays on the form with the entered details. It does not show the shop phone number, because that sentence left with the removed scenario. A short sentence can live in the storefront config owned by [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812).
- **Salesforce wording**: The user story, edited at 14:30 on 9 Oct 2026, says the shop colleague has access to the registered address in Salesforce. The address the send uses is Randem `emailAddress` (`composables/useRandem/types/index.ts:61`). Asitha wrote on 13 Oct 2026 that the current Engage send can be reused. The same conclusion is already recorded for [`BS-3799`](https://brompton.atlassian.net/browse/BS-3799).
- **No request stored beyond the email**: The story note and the feature out-of-scope line both reject a repository of requests. The counter stores the next integer only. The profile events, including consent, stay, because [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) requires the consent write and the current send already writes `test_ride_enquiry`. We do not add a request table or a Salesforce case.
- **Acceptance criteria edit (8 Dec 2026, 05:57 UTC)**: Jira now strikes "and the date/time submitted" from the email scenario. The central-copy scenario stays struck, and the duplicate-requests scenario is unchanged. Udana Rathnayaka tested on DEV on 7 Dec 2026 and asked for a merge to UAT, with screenshots of the email and of two requests from one customer. Asitha Navaratne's PR 1839 was merged to dev on 4 Dec 2026, and `origin/dev` @ `4ba14bd7` has no `submitted_at` in `testRideService.ts`. The story is in "70. Dev Completed". The "Submission clock" and "Reuse confirmed" notes below describe the superseded plan. Whether to drop `submitted_at` from the spec is a developer decision, recorded as pending D1 in `grill-log.md`, with "drop it, the criteria win" as the recommendation. No Product question is opened.
- **Sibling contract `BS-1461#C1` (7 Dec 2026)**: BS-1461 now lists this story as a consumer of the "As soon as possible" value. The overlay still passes that text as the preferred date and time, and no code here parses it. No scenario or spec row changes.
- **Submission clock (superseded by the 8 Dec edit above)**: The acceptance criteria name the date and time submitted and do not name a zone. The shop `timezone` field is null in the nearby mock (`tests/__mocks__/randem/nearest-stores.mock.ts:13`). The profile event already stamps `dayjs.utc()` (`testRideService.ts:111-113`). `submitted_at` uses that same UTC instant, as an ISO-8601 string, so the Engage template can format it in the recipient language. The helper already sets that language from the storefront (`bloomreachEngagementService.ts:27`).
- **Phone shape**: The email includes the phone the form collected. The overlay and the email check both allow an optional leading `+` and digits (`StoreFinderBTRF.vue:31`, `testRideService.ts:253`). [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) owns the country-code default. The value it submits has to match that shape, with the country code and the number joined and no spaces.
- **Models string**: This email prints the selection. "Any model" is the default on [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802). Several models use the comma-space list [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) already requires on the profile, for example `A Line, C Line`. The open question on [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) is whether the shop list is filtered. It does not change the words in this email.
- **Enquiry number and message**: The enquiry number stays in the payload because the current template already prints it. The new page has no message field in [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804), so that page sends an empty message. The overlay still sends the message the customer typed.
- **Reuse confirmed (4 Nov 2026)**: David Tidy replied to Asitha Navaratne's 13 Oct comment at 09:47 UTC: "ok to reuse existing functionality". This matches the plan. We keep `sendBookTestRideEmail` and the same campaign, and add only `submitted_at` because the acceptance criteria ask for the submission time. No new send, campaign, or service is added.
- **Chatter, no requirement change (3 and 4 Nov 2026)**: Jira's changelog shows only a rank change on 3 Nov and an assignee removal on 4 Nov. The acceptance criteria, story description, and notes are identical to the 9 Oct 14:31 text. The parent Epic changelog since 27 Oct holds only colour changes. The dashboard's AC, notes, and Epic flags came from the issue's updated timestamp, not from a text edit.
- **Sibling contract `BS-3803#C5` (4 Dec 2026)**: BS-3803 now lists this story as a consumer of `getStoreAddressWithPostcode(location)`, a helper that prints the shop address as street, city and postcode. This story's send builds no address text and has no `TestRideSummary`, so it changes no scenario or spec row here. The row's wording looks like it belongs to BS-3804's request summary, so the developer may want BS-3803 to correct the consumer. Jira comments from 2 to 4 Dec 2026 (work started, on hold, PR 1839 opened, merged to dev) are status chatter. Story Notes and acceptance criteria hashes did not change.
- **Sibling contract `BS-3803#C3` (5 Nov 2026)**: BS-3803 now lists this story as a consumer of `selectedStore` from `useTestRideLocation()`. It is `null` with no selected shop, may carry a blank `emailAddress`, and a sender must never render, log, or push that email to `dataLayer`. It changes no scenario here. The send already reads the shop email from the selected shop and validates it.
- **Delivery order (25 Nov 2026)**: Kamil Stepien commented "same as for BS-3802". On BS-3802 he wrote at 07:45 UTC that the work can start once BS-3901 and BS-3801 are delivered. This is a sequencing note for this story, so it starts only after those two ship. It changes no scenario, and the acceptance criteria and story notes read the same as the 9 Oct 14:31 text. The Epic was not edited since 4 Nov. No PO question is opened.
- **Find a Store overlay**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) at 14:14 on 9 Oct 2026 keeps the existing shop-page UI. This story does not edit `StoreFinderBTRF.vue`.
- **Prototype reference**: David Tidy's 27 Oct 2026 save of Feature Descriptions, at 09:19 UK time, marks prototype v1.4 DO NOT USE and links prototype v1.8 at `https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride`. Section 1.1 records the email assumptions this save left in the field.
- **Sprint move**: David Tidy moved this story from "Ready for Dev Refinement" to "Ready for Sprint Planning!" at 09:28 UK time on 27 Oct 2026. The acceptance criteria and the notes in section 1.1 are the text after that move.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The Engage template update is a release dependency on assumption A1, not a missing send API. The website can already pass template parameters.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The central-copy scenario is struck. The reply-to and send-failure scenarios were removed. The parent Story Description still mentions the mailbox assumption, and Feature Descriptions does not.

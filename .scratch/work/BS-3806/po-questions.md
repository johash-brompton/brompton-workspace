# `BS-3806` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
**Q1. Customers already get a test ride confirmation email from Bloomreach. Do we keep that email, or does this story replace it?**

The Technical Analysis on this story says the customer gets no acknowledgement today. That is true of the website code, but not of what customers receive. When someone requests a test ride, the website records the request against their Bloomreach profile, and Bloomreach automations then email them. On 10 Nov 2026 the production Bloomreach project had an active test ride enquiry automation for the UK, Germany, Spain, France, Italy, the Netherlands, Belgium, Japan and the United States. The Singapore one exists but is switched off. The UK automation alone has sent 853 confirmation emails (458 for Junction stores and 395 for dealers) with the subject "Your Brompton test ride request". Richard Koncol last changed it on 6 Nov 2026.

This story, as refined, would add a second confirmation email sent by the website. If we build it and leave the automations running, a customer in any of those nine markets gets two confirmation emails for one request.

The existing email also differs from this story in a few places. In the test project it comes from mail@e.brompton.com, not rides@brompton.com, and it shows the requested date and time. The automation goes on to send follow-up and reminder emails, which the feature's out-of-scope list drops for this phase. A note inside the UK automation says the translated subject lines are not finished.

- **Option A (recommended): keep the Bloomreach automation and bring it in line with this story.** Whoever owns the automations updates the sender, the content and the follow-ups to match these acceptance criteria. The website sends no new email. This story becomes mostly Bloomreach configuration, plus any data the email still needs that the website does not yet send, such as the store address and phone.
- **Option B: replace the automation with the website email in this story.** We build the email as refined, and the confirmation emails in the nine automations are switched off on release day so nobody gets two.
- **Option C: keep both emails.** We would advise against this. Customers would get two confirmation emails that may not agree with each other.

**Why we need a decision:** Option A and Option B are different pieces of work for different people, and the estimate depends on which one we take. Option A is mostly Bloomreach work with little or no website code. Option B is the 2.5 point website change, plus switching off the automations in step with the release. While this is open we will not start building.

**Fallback if there is no answer before sprint planning:** Option A. It needs the least new code, it keeps the email that is already working, and it avoids sending customers two emails.

**Also needed for either option:** someone with Bloomreach access to confirm which sender address production uses, and whether Singapore and the other storefronts should get the email.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Evidence for Q1 (Bloomreach Engage, read-only browse on 10 Nov 2026)

- **Jira text**: Asitha Navaratne set Technical Analysis to "Currently an acknowledgment email is not sent to the customer" at 05:33 on 13 Oct 2026, changelog `1181061`. The field cites no source. David Tidy commented at 09:50 UTC on 4 Nov 2026 that he will investigate sending this email via an event in Bloomreach (comment `472025`).
- **Codebase reality** (`brompton-vsf` `origin/dev` @ `dfd7c6d8`; the test-ride, Engage and `useRandem` files are unchanged since `0a068e28`): the only transactional send is to `params.storeEmail` (`integrations/src/testRide/testRideService.ts:72-93`). `sendTestRideEvent` posts a `test_ride_enquiry` event keyed by the customer's `email_id`, carrying store name, store email, date, time, bike type and message (`testRideService.ts:135-155`). The code does not email the customer directly, but the event it posts is what the automations trigger on.
- **Engage prod** (`app.uk.exponea.com/p/brompton-b2c-prod`, list filter "testRideEnquiry", 12 results): active scenarios `Nov25_Automation_TestRideEnquiry_UK`, `Mar26_Automation_TestRideEnquiry_DE`, `_ES`, `_FR`, `_IT`, `_NL`, `Apr26_Automation_TestRideEnquiry_BE`, `May26_Automation_TestRideEnquiry_JP`, `_US`. Inactive: `May26_Automation_TestRideEnquiry_SG`, plus test copies `TEST Rich - Mar26_Automation_TestRideEnquiry_DE` and `TestRideEnquiry_UK - Rich`. Most are owned by Richard Koncol. The UK scenario is owned by Priyani Webster and was last changed by Richard Koncol on 6 Nov 2026.
- **UK prod scenario** (`campaign-designs/6900cabff0385c055e8a9690`, view mode, read without clicking the canvas): trigger event `Test_Ride_Enquiry`, wait 3 minutes, `Location = UK`, then `Email1_TestRideEnquiryConfirmationJunction_UK` (458 sent) or `Email1_TestRideEnquiryConfirmationDealer_UK` (395 sent). Later branches wait 3 days, split on bike type (electric, non-electric, combo) and send `Email2A`/`Email2B` (7 and 3 sent) and `Email3` reminders. The scenario's email total is 863. An on-canvas note gives the subject logic: per `event.store_country` for DE, FR, ES, IT, NL and JP, else "Your Brompton test ride request". The same note says subjects and pre-headers cannot be updated until `store.country` is changed to `event.store_country` in every email.
- **UK dev scenario** (`brompton-b2c-dev`, `campaign-designs/6926d0e13bff4656dab4b764`, last changed 27 Nov 2025): same shape, trigger `Test_Ride_Enquiry`, 1-minute wait. Preview of `Email1_TestRideEnquiryConfirmationJunction_UK`: subject "Your Brompton test ride request", sender "Priyani Webster (mail@e.brompton.com)", body "Your test ride request is in. Here are your details:" with store name, bike type, date and time, then "Bring a photo ID and a debit or credit card for security. The ride itself is completely free."
- **Not verified**: the prod sender and body (no preview opened in prod), the contents of the eight non-UK prod scenarios, the dealer variant's body, and that the Engage event `Test_Ride_Enquiry` is the code's `test_ride_enquiry`. The send counts make that last one very likely. Nothing in Bloomreach was changed. The only input was the scenario list's filter box.
- **Who to ask**: David Tidy (PO, owns the comment), Richard Koncol and Priyani Webster (scenario owners).

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Sender**: Acceptance criteria name rides@brompton.com. Story note at 15:30 on 9 Oct 2026, changelog `1180064`, says Bloomreach as per current functionality. `BRETransactionEmailRequestBody` has no sender (`integrations/src/service/types.ts:163-180`). The Engage template sets it. Prototype 1.8, read on 27 Oct 2026, shows the display name Brompton in front of rides@brompton.com. David Tidy marked prototype 1.4 "DO NOT USE" the same day, changelog `1189218`.
- **Subject and sentences**: [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812) keys `acknowledgementSubject`, `confirmationHeading`, `confirmationBody`, `whatToExpectStoreWillContact`, `whatToExpectIdAndCard`, `whatToExpectSecurityHold`, `callStoreLabel`, `directionsLabel`.
- **Question F**: Jira text search on 21 Oct 2026 returns only the note on this story. Defaults are the acceptance-criteria sentences. Prototype 1.8's longer lines ("photo ID and credit card", "security hold for high value bikes"), read on 27 Oct 2026, can be pasted into a market's config.
- **No slot, QR, or cancel**: Feature Descriptions out-of-scope list, re-saved with the same words at 09:19 UK on 27 Oct 2026, changelog `1189218`. Changelog `1180067` at 15:33 on 9 Oct 2026 deleted the negative scenario and did not add those items to the content list. Prototype 1.8's email note says there is no date, time, or check-in code until the store confirms. `pageEmail` computes `when` and leaves it out of the markup. `qrSVG` is in the file, and the email markup does not call it.
- **Trigger**: "When it is sent" in that same edit. Start this campaign only after [`BS-3805`](https://brompton.atlassian.net/browse/BS-3805) returns `is_valid: true`. A failure here is logged. [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) still opens. The feature drops status tracking and escalation.
- **Empty phone**: `StoreFinderDetails.vue:28` hides the phone. Omit the phone line and Call store. Keep the name, the address, and Directions.
- **Maps**: `StoreFinderDetails.vue:132-134` is `https://www.google.com/maps/dir/?api=1&destination={latitude},{longitude}`. The address text is the body line. Prototype 1.8 prints street and city and only toasts "Opening Google Maps".
- **Prototype link**: David Tidy, 27 Oct 2026 09:19 UK, changelog `1189218`, marked prototype 1.4 "DO NOT USE" on BS-3798 Feature Descriptions and linked prototype 1.8. Scope, assumption A1, and the out-of-scope list match the 9 Oct 16:34 save, changelog `1180106`. The bottom reference line names v1.4. This story's criteria match the 9 Oct wording. Prototype 1.8's `pageEmail`, read on 27 Oct 2026, shows the inbox that content list describes.
- **Models**: [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) and [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804). `Any model`, or labels joined with `, `.
- **Overlay**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) at 14:14 on 9 Oct 2026. Do not call the new method from `StoreFinderBTRF.vue`.
- **Desktop Email store**: That swap is [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807). This email keeps Call store and Directions.

### Technical Mapping for Each Open Question

- **Q1 decides which of these paths runs.**
  - **Option A (Engage automation)**: no new `TestRideService` method, template id or env var. Compare the AC content with what `test_ride_enquiry` carries today (`testRideService.ts:142-151`): store address, store phone, coordinates and the multi-model string are missing. Adding them to the event properties is the likely website change. It touches the payload `BS-3804` writes, so it needs a `### Cross-story contracts` row. Sender, follow-ups and the `event.store_country` subject fix are Engage work for the scenario owners. Re-run `/technical-analysis BS-3806` once the PO picks this.
  - **Option B (website send)**: the plan below stands, plus a release step to switch off the `Email1_…Confirmation…` nodes in the nine active scenarios on the same day.
- **Option B plan as refined on 27 Oct 2026** (held until Q1 is answered):
  - **New send**: `sendTestRideAcknowledgementEmail` on `TestRideService`, with its own Joi schema. Do not reuse `validateBookTestRideEmailParams`, which requires `testRideDate` and `testRideTime` (`testRideService.ts:257-258`). Campaign name `Try Brompton Test Ride Customer Email`. Recipient is the customer's email. Leave language to `getLanguage` (`bloomreachEngagementService.ts:27`).
  - **Parameters**: finished subject, finished lead with the shop name already substituted, heading, three What to expect strings, call label, directions label, shop name, address, phone, `tel:` URL, maps URL, and the model string. No date, no enquiry number, no customer message.
  - **Env var**: `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` in `middleware.config.js` beside line 279, `.vuestorefrontcloud/docker/api.Dockerfile` beside the dealer `ARG`/`ENV` (lines 59 and 119), `.github/workflows/deploy-vue-storefront-cloud.yml` beside lines 327 and 395, and `README.md` beside line 141. Server middleware reads `process.env` directly, so `nuxt.config.js` `env` does not need this key. The variable does not exist today. A deploy that omits it sends with an empty template id.
  - **Caller**: The new request page, after the shop send returns `is_valid: true`. On failure of this second send, log with `Logger.error`, continue the profile event from [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804), and continue [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807). Use a separate error key from `error.sendBookTestRideEmail` so the overlay's close check (`StoreFinderBTRF.vue:231`) stays on the shop send.
  - **Tests**: A service spec for the customer payload, the customer recipient, and the absence of date fields. `StoreFinderBTRF.spec.ts` stays green.
  - **Release dependency**: The Engage template must send as rides@brompton.com, print the subject parameter, hide Call store when the phone URL is empty, and must not render a date. That template was not opened in this refinement. Assumption A1. Correction on 10 Nov 2026: Asitha Navaratne's Technical Analysis from 13 Oct 2026 is accurate only for the website code. Engage scenarios already send a customer confirmation (see Evidence for Q1).

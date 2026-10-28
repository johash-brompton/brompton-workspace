# `BS-3806` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3806. The sender address and the subject line are set on the Engage template, so someone with Engage access has to configure them before release.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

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

- **No open question.** Implementation when `/implement` or `/tech-spec` runs:
  - **New send**: `sendTestRideAcknowledgementEmail` on `TestRideService`, with its own Joi schema. Do not reuse `validateBookTestRideEmailParams`, which requires `testRideDate` and `testRideTime` (`testRideService.ts:257-258`). Campaign name `Try Brompton Test Ride Customer Email`. Recipient is the customer's email. Leave language to `getLanguage` (`bloomreachEngagementService.ts:27`).
  - **Parameters**: finished subject, finished lead with the shop name already substituted, heading, three What to expect strings, call label, directions label, shop name, address, phone, `tel:` URL, maps URL, and the model string. No date, no enquiry number, no customer message.
  - **Env var**: `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` in `middleware.config.js` beside line 279, `.vuestorefrontcloud/docker/api.Dockerfile` beside the dealer `ARG`/`ENV` (lines 59 and 119), `.github/workflows/deploy-vue-storefront-cloud.yml` beside lines 327 and 395, and `README.md` beside line 141. Server middleware reads `process.env` directly, so `nuxt.config.js` `env` does not need this key. The variable does not exist today. A deploy that omits it sends with an empty template id.
  - **Caller**: The new request page, after the shop send returns `is_valid: true`. On failure of this second send, log with `Logger.error`, continue the profile event from [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804), and continue [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807). Use a separate error key from `error.sendBookTestRideEmail` so the overlay's close check (`StoreFinderBTRF.vue:231`) stays on the shop send.
  - **Tests**: A service spec for the customer payload, the customer recipient, and the absence of date fields. `StoreFinderBTRF.spec.ts` stays green.
  - **Release dependency**: The Engage template must send as rides@brompton.com, print the subject parameter, hide Call store when the phone URL is empty, and must not render a date. That template was not opened in this refinement. Assumption A1. Asitha Navaratne's Technical Analysis on 13 Oct 2026 confirms the customer email does not exist yet.

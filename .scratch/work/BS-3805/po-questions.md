# `BS-3805` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3805. The Engage email template has to print the submission time before shops see it, and that edit happens outside the website code.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Central mailbox**: Struck on the acceptance criteria by David Tidy at 14:31 on 9 Oct 2026. Assumption A2 removed from Feature Descriptions at 16:34 the same day. Epic Story Description still lists A2 and is the stale snapshot. `BRETransactionEmailRequestBody` has no BCC field (`integrations/src/service/types.ts:163-167`).
- **Reply-to the customer**: Present at 11:43 on 9 Oct 2026, removed at 14:31. The recipient object is email, `email_id`, and language (`integrations/src/service/types.ts:174-180`). The customer's address is already inside the message body.
- **Error panel that shows the shop phone**: Removed in that same 14:31 edit. [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) is the success panel. On failure the new page stays put, keeps the typed details, and does not dial the shop from the error. Copy for that sentence belongs to [`BS-3812`](https://brompton.atlassian.net/browse/BS-3812).
- **Salesforce as the address source**: User story edited 14:30 on 9 Oct 2026. The send uses Randem `emailAddress` (`composables/useRandem/types/index.ts:61`). Asitha's comment at 06:43 on 13 Oct 2026 says the current Engage send can be reused. Technical Analysis was cleared to TBD in that same minute.
- **Nothing stored beyond the email**: Story note, plus the feature out-of-scope line against a repository of requests. The `testride` Lambda increments `testRideEnquiryId` only. Consent and `test_ride_enquiry` stay because [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) requires the consent write (`testRideService.ts:196-216`).
- **Which clock (superseded)**: The 8 Dec 2026 acceptance-criteria edit struck "date/time submitted", so this clock question may fall away. The developer decision is pending as D1 in `grill-log.md`. Earlier text: AC says "date/time submitted" and names no zone. `RandemLocationInformation.timezone` is null in `tests/__mocks__/randem/nearest-stores.mock.ts:13`. Pass `submitted_at` from `dayjs.utc().toISOString()`, matching `testRideService.ts:111-113`. The template formats it. Recipient language already comes from the storefront (`bloomreachEngagementService.ts:27`).
- **Phone characters**: Shared rule `/^\+?\d*$/` on `StoreFinderBTRF.vue:31` and `testRideService.ts:253`. [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) must submit country code and number with no spaces.
- **Model words**: Print the submitted string. [`BS-3802`](https://brompton.atlassian.net/browse/BS-3802) supplies "Any model" or the chosen labels. [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) requires the profile value `A Line, C Line` with a comma and a space. The open filter question on BS-3802 is not this email.
- **Overlay stays**: [`BS-3801`](https://brompton.atlassian.net/browse/BS-3801) at 14:14 on 9 Oct 2026. Do not edit `StoreFinderBTRF.vue` in this story.
- **Prototype v1.8**: David Tidy saved Feature Descriptions at 09:19 UK time on 27 Oct 2026. Prototype v1.4 is marked DO NOT USE, and v1.8 is the linked visual reference. The email assumptions and the out-of-scope lines already listed above were the same after that save.
- **Sprint**: David Tidy moved this story to "Ready for Sprint Planning!" at 09:28 UK time on 27 Oct 2026. The acceptance criteria and the notes are the same text as before that move.

### Technical Mapping for Each Open Question

- **No open question.** Implementation when `/implement` or `/tech-spec` runs:
  - **Shop send**: In `sendBookTestRideEmail`, validate first, then call `getNextEnquiryId`. Add `submitted_at`. Allow empty `testRideDate` and `testRideTime` on the email schema and on `validateTestRideEventParams`, because the new page has no slot and [`BS-3804`](https://brompton.atlassian.net/browse/BS-3804) still writes the profile event through that second schema (`testRideService.ts:281-282`).
  - **Failed Engage call**: Return the object from `triggerTransactionalEmail` when `is_valid` is false, and leave the status at 500. Today the method ignores that object and returns `is_valid: true` (`testRideService.ts:72-95`, `bloomreachEngagementService.ts:47-50`). The new page must not start [`BS-3806`](https://brompton.atlassian.net/browse/BS-3806) or [`BS-3807`](https://brompton.atlassian.net/browse/BS-3807) in that case.
  - **Overlay**: `StoreFinderBTRF.vue:186-256` keeps sending preferred date, preferred time, one bike label, and the message. Its close still depends on `error.sendBookTestRideEmail` (`StoreFinderBTRF.vue:231`). A new service spec covers the payload and the failed-send result. `StoreFinderBTRF.spec.ts` stays green.
  - **Release dependency**: The campaign `Try Brompton Test Ride Dealer Email` (`TEST_RIDE_EMAIL_TEMPLATE_ID` in `middleware.config.js:279`) must print `submitted_at` and must show `test_ride_date` / `test_ride_time` only when they are non-empty. That edit is in Bloomreach Engage, under assumption A1. Asitha, David Tidy, Kamil Stepien, and Nicolas Duhem are already on the 13 Oct comment.
  - **Out of this story**: Customer acknowledgement ([`BS-3806`](https://brompton.atlassian.net/browse/BS-3806)), the confirmation panel ([`BS-3807`](https://brompton.atlassian.net/browse/BS-3807)), and the PII-free analytics event ([`BS-3813`](https://brompton.atlassian.net/browse/BS-3813)). The old overlay event `book_a_test_ride_form` stays as it is.

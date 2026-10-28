# `BS-3805` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.0` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
The test-ride request page should email the selected shop on the campaign the shop page already uses, and the message should include the time the customer submitted. The acknowledgement and the confirmation start only after that send succeeds.

---

### Bloomreach Engage
- Bloomreach Engage, the email system that sends the shop's dealer campaign, already uses the template `Try Brompton Test Ride Dealer Email`.
- An Engage editor publishes `submitted_at` on that template, and that publish is a release dependency.
  - The website pull request can merge before the template is published, and the shop inbox shows the submission time after the template prints `submitted_at`.
  - The template shows `test_ride_date` and `test_ride_time` only when those values are non-empty.

### `integrations/src/testRide/testRideService.ts`
- `sendBookTestRideEmail` at lines 61-100 calls `getNextEnquiryId` before `validateBookTestRideEmailParams`. Line 95 returns success and ignores the helper result.
- `validateBookTestRideEmailParams` runs before `getNextEnquiryId`, so an invalid body never takes an enquiry number.
- Add `submitted_at` on `emailParams` from `dayjs.utc().toISOString()`. `dayjs` is already extended with the UTC plugin, and the request page does not pass a clock.
  - `submitted_at` is not a new field on `BookTestRideEmailParams` (`integrations/src/testRide/types.ts` lines 1-12). The phone field on this call is `phoneNumber`.
- When `triggerTransactionalEmail` returns `is_valid: false`, the method returns that object and leaves `context.res.statusCode` at 500.
- The campaign name, `enquiry_id`, `bike_type`, the customer block, and the preferred date and time fields stay on the email. Keep the `recepientEmail` spelling the helper already reads.
  - `bike_type` stays the string the caller sends: `Any model`, or the comma-space list BS-3804 already requires, such as `A Line, C Line`.
- `validateTestRideEventParams` at lines 281-282 still requires `testRideDate` and `testRideTime`. Replace those two rules with `Joi.string().allow('').optional()`, so a request with no preferred time can update the profile after the shop email succeeds.
  - The shop-email date rules at lines 257-258 stay as BS-3804 left them. If those email fields are still `Joi.string().required()`, stop and land BS-3804 first.
  - `sendTestRideEvent` keeps its command list. The shop-page form still sends a non-empty slot, so that form passes the looser event check.
- `BRETransactionEmailRequestBody` (`integrations/src/service/types.ts` lines 163-167) does not gain a blind-copy field or a reply-to field.
- The server reads `TEST_RIDE_EMAIL_TEMPLATE_ID` from `process.env` at `middleware.config.js` line 279, and `nuxt.config.js` `env` stays unchanged because the browser does not read that id.

### `integrations/test/testRide/testRideService.spec.ts`
- Create this Jest spec for the campaign payload, the enquiry-number order, a rejected Engage call, and a second submission.
- Run `yarn test testRide/testRideService.spec.ts` from `brompton-vsf/integrations`.

### `.scratch/work/BS-3805/postman-collection.json`
- Create an importable request for the dealer-email payload, including `submitted_at`.
- This request stays off a production URL.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One existing send method plus a new unit spec. The method checks the request before it takes an enquiry number, adds the submission time on the current campaign, returns a rejected send as a failure, and lets the following profile update accept an empty preferred slot. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen. The request page, the acknowledgement, and the confirmation sheet belong to other stories. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | The dealer template has to print the submission time and show the appointment lines only when a slot was sent. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | The same send serves Book a Test Ride on the shop page, so that form's fields and its successful booking have to stay as they are. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The method and its tests are the base point. The template the shop reads, and the shared shop-page booking, are the two half points.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` is the same total for a contained logic change and its tests. `BS-1461 (1.5 SP — booking option label and English value)` is the smaller booking-path change this sits above. `BS-3429 (5.5 SP — Store Finder Google Maps and marker slice)` is a larger finished map slice. `BS-3804 (4.0 SP — contact section that calls this shop email)` builds the form that calls this send. It has not shipped, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3805/agent-tech-spec.md`

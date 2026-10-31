# `BS-3805` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: shop email (**sendBookTestRideEmail**), dealer campaign (`Try Brompton Test Ride Dealer Email`), submission time (`submitted_at`), enquiry number (**getNextEnquiryId**), profile event (**sendTestRideEvent**), preferred slot (`testRideDate` and `testRideTime`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach Engage
- These changes land once BS-3802, BS-3803, and BS-3804 are merged.
- `submitted_at` will have to be published on the `Try Brompton Test Ride Dealer Email` template by an Engage editor before release
  - `test_ride_date` and `test_ride_time` should show only when they are non-empty
- **Assumption**: The website pull request can merge before the template is published, and the shop inbox shows the submission time once the template prints `submitted_at`.

### integrations\src\testRide\testRideService.ts
- Currently **sendBookTestRideEmail** calls **getNextEnquiryId** before **validateBookTestRideEmailParams** between lines 61 and 100, so the validation should move above it and an invalid body takes no enquiry number
- `submitted_at` should be added to `emailParams` from `dayjs.utc().toISOString()`, because the page passes no clock
  - `dayjs` is already extended with the UTC plugin, and **BookTestRideEmailParams** gets no new field
- Currently line 95 returns success and ignores the helper result, so a **triggerTransactionalEmail** result with `is_valid: false` should be returned with `context.res.statusCode` left at 500
- In lines 281 and 282 of **validateTestRideEventParams**, the `testRideDate` and `testRideTime` rules should become `Joi.string().allow('').optional()`, so a request with no preferred time can update the profile
  - The shop-page form still sends a non-empty slot, so it passes the looser check
- These will have to be maintained as-is:
  - The campaign name, `enquiry_id`, `bike_type` as the caller sends it, the customer block, the preferred date and time fields, and the `recepientEmail` spelling
  - The BS-3804 shop-email date rules and the **sendTestRideEvent** command list
  - **BRETransactionEmailRequestBody** with no blind-copy or reply-to field, and `TEST_RIDE_EMAIL_TEMPLATE_ID` read only on the server

### integrations\test\testRide\testRideService.spec.ts
- This new spec should run with `yarn test testRide/testRideService.spec.ts` from `brompton-vsf/integrations`
- A test can be added that checks one valid `Any model` booking calls the dealer campaign once with the customer fields, the shop name, the enquiry id, and `submitted_at` as an ISO-8601 UTC string
- A test can be added that checks `bikeType` `A Line, C Line` is sent as `bike_type`
- A test can be added that checks a `storeEmail` of `not-an-email` returns status 400 without calling the enquiry counter
- A test can be added that checks a rejected campaign returns `is_valid` false and status 500, with `context.res.statusCode` still 500
- A test can be added that checks the same customer submitted twice sends two emails
- A test can be added that checks **sendTestRideEvent** with empty `testRideDate` and `testRideTime` calls the event helper and returns `is_valid` true

### .scratch\work\BS-3805\postman-collection.json
- A new file can be created with an importable request for the dealer-email payload, including `submitted_at`, aimed at a non-production URL only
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

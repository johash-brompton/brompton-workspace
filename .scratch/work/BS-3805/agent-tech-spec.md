# `BS-3805` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Model Fit**: Tier Standard. Single repository. The dealer email stays inside `brompton-vsf`. Checkout and payment are not in this story.

---

## 1. Executive Summary

- **Ticket**: `BS-3805` — Send test ride request email to the store
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 2026-10-14). The checkout at write time is `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`. `integrations/src/testRide/testRideService.ts` last changed in `5799512f` on both that branch and `0a068e28`.
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements
- **One-sentence outcome**: A valid test-ride request emails the selected shop with the customer's name, email, phone, models or the words Any model, the shop name, and the time the customer submitted, and a rejected send does not start the acknowledgement or the confirmation.

---

## 2. System Invariants & Cross-System Contracts

1. **Shop address comes from the shop record, not from a Salesforce read**: Randem Retail is the dealer directory the website searches. The send uses `emailAddress` on that record. The Salesforce client in this repository, class `SalesforceAPI`, logs in and fetches help articles.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useRandem/types/index.ts:61`; `integrations/src/salesforce/salesforceService.ts:6` and `:61-81`
2. **The dealer email is one Bloomreach Engage campaign, with no blind copy and no reply-to**: Bloomreach Engage is the system that sends the campaign and stores the profile. The request body has `campaign_name`, `email_content`, and `recipient`.
   - Evidence: `brompton-vsf` @ `0a068e28` — `integrations/src/service/types.ts:163-180`; `integrations/src/testRide/testRideService.ts:72-93`
3. **The enquiry number is a counter, not a stored request**: The `testride` Lambda increments `testRideEnquiryId` and returns `value`. This story does not add a table.
   - Evidence: `brompton-integrations` — `testride/functions/test-ride/src/functions/testRideEnquiryIdHandler.ts:21-35`. The website reads `response.data.value` and pads it at `integrations/src/testRide/testRideService.ts:41-54`.
4. **A rejected Engage call sets HTTP 500 and returns a failure object. The dealer-email method currently ignores that object.** The helper sets `context.res.statusCode = 500` and returns `{ status: 500, is_valid: false }` without throwing. The dealer-email method then returns `{ status: 200, is_valid: true }` and leaves the status code at 500.

```typescript
  } catch (error) {
    console.error('BloomreachEngagementService/triggerTransactionalEmail failed:', error);
    context.res.statusCode = 500;
    return { status: 500, is_valid: false };
  }
```

   - Evidence: `brompton-vsf` @ `0a068e28` — `integrations/src/service/bloomreachEngagementService.ts:47-51` and `integrations/src/testRide/testRideService.ts:72-95`. The storefront middleware sends that response with `res.send` and does not replace the status (`node_modules/@vue-storefront/middleware/lib/index.es.js:203-207`). The browser client posts with axios and reads `r.data` only when the promise resolves (`node_modules/@vue-storefront/core/lib/index.es.js:2412-2414`). Axios rejects a non-2xx status, so the form's catch runs and the success JSON is not applied. A live Engage rejection was not sent during this analysis.
5. **Book a Test Ride on the shop page is a shared caller**: The form sends the profile event only when the resolved email result has `is_valid`, and it closes only when `error.sendBookTestRideEmail` is still null. The composable sets that error only when the call throws.
   - Evidence: `brompton-vsf` @ `0a068e28` — `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:212-231`; `composables/useRandem/index.ts:127-141`
6. **No new Google Tag Manager event**: The shop-page event `book_a_test_ride_form` stays on that form. BS-3813 owns any event on the request page, and that event must not carry a raw or hashed email, phone, or name.

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy saved the acceptance criteria at 14:31 UK on 9 Oct 2026. The central-copy scenario is struck. The reply-to scenario and the send-failure scenario are absent from that text. Feature Descriptions, saved again at 09:19 UTC on 27 Oct 2026, keeps assumption A1 (Engage templates) and leaves a request repository and duplicate detection out of scope. Asitha Navaratne wrote on 13 Oct 2026 that the current Engage send can be reused, and David Tidy replied on 4 Nov 2026 "ok to reuse existing functionality". BS-3804 allows an empty preferred date and time on the shop-email check only (`testRideService.ts:257-258`) and leaves the enquiry-number order to this story. The profile-event check at `:281-282` stays required in that spec, so this story allows an empty slot there. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` and `.wiki/invariants/cross-system-contracts.md` invariant 8 cite this send. The live method, the helper, the shop-page form, and the middleware client were read at the lines in section 2. |
| 3. Existing Composable / Service | Reuse `sendBookTestRideEmail`, campaign `Try Brompton Test Ride Dealer Email`, `getNextEnquiryId`, and `dayjs.utc()`, which the profile event already uses at `testRideService.ts:111-113`. |
| 4. Platform Native | The submission time is an ISO-8601 UTC string from the clock already in the file. No new Nuxt state key. |
| 5. Installed Package | `dayjs` and the UTC plugin are already imported at `testRideService.ts:1-5`. Joi is already the validator. No new package. |
| 6. Minimal Extension | Add `submitted_at` on the existing campaign payload. Check the body before taking an enquiry number. Return the helper's failure object so the body matches the HTTP 500 the helper already sets. |
| 7. New Logic (only if needed) | No second campaign, no blind-copy field, no Salesforce read, and no request table. |

**Chosen approach**: The shop page already emails the shop through one Engage campaign. The test-ride request page uses that same send. The method stamps the submission time, takes the enquiry number only after the body passes the check, and returns Engage's failure when the campaign is rejected. The shop-page form keeps sending the slot the customer picked. The Engage template has to print the new time before the shop sees it.

---

## 4. Exact Files to Modify & Create

### Modify

| File | Change | Preserve |
| :--- | :--- | :--- |
| `integrations/src/testRide/testRideService.ts` | In `sendBookTestRideEmail` (`:61-100`), run `validateBookTestRideEmailParams` before `getNextEnquiryId`. Add `submitted_at` from `dayjs.utc().toISOString()` on `emailParams`. When `triggerTransactionalEmail` returns `is_valid: false`, return that object and leave `context.res.statusCode` at 500. The current method ignores the helper and returns success at `:95`. In `validateTestRideEventParams` (`:281-282`), allow an empty `testRideDate` and `testRideTime`. | Keep the campaign name, the enquiry id, `bike_type`, the customer block, and the preferred date and time fields on the email. Keep the `recepientEmail` spelling the helper already reads. Do not edit the shop-email date rules at `:257-258` when BS-3804 has already allowed an empty string there. If those email fields are still `Joi.string().required()`, stop and land BS-3804 first. Do not change the event command list inside `sendTestRideEvent`. The shop-page form still sends a non-empty slot, so it still passes the looser event check. |

### Create

| File | Purpose |
| :--- | :--- |
| `integrations/test/testRide/testRideService.spec.ts` | Jest spec for the campaign payload, the enquiry-number order, a rejected Engage call, and a second submission. Run it with `yarn test testRide/testRideService.spec.ts` from `brompton-vsf/integrations`. |
| `.scratch/work/BS-3805/postman-collection.json` | Importable request for the dealer-email payload, including `submitted_at`. Do not send it to a production URL. |

### Current method, which ignores the helper result

The counter runs before the check. The return after the campaign call is always success.

```typescript
      // Get unique enquiry ID from key-value store
      const enquiryId = await this.getNextEnquiryId(context);

      if(!this.validateBookTestRideEmailParams(params)) {
        console.error('TestRideService/sendBookTestRideEmail: Failed due to invalid input.');
        context.res.statusCode = 400;
        return { status: 400, is_valid: false };
      }

      await triggerTransactionalEmail(context, {
        campaignName: 'Try Brompton Test Ride Dealer Email',
        emailTemplateId: this.configuration.testRideEmailTemplateId,
        emailParams: {
          enquiry_id: enquiryId,
          store: {
            name: params.storeName,
            email: params.storeEmail
          },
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

      return { status: 200, data: { enquiryId }, is_valid: true };
```

### Proposed `sendBookTestRideEmail`

`dayjs` is already extended with the UTC plugin. `submitted_at` is not a new field on `BookTestRideEmailParams` (`integrations/src/testRide/types.ts:1-12`). The page does not pass a clock. `bike_type` stays the string the caller sends: `Any model`, or the comma-space list BS-3804 already requires, such as `A Line, C Line`.

```typescript
async sendBookTestRideEmail(context, params: BookTestRideEmailParams) {
  try {
    if (!this.validateBookTestRideEmailParams(params)) {
      console.error('TestRideService/sendBookTestRideEmail: Failed due to invalid input.');
      context.res.statusCode = 400;
      return { status: 400, is_valid: false };
    }

    const enquiryId = await this.getNextEnquiryId(context);
    const submittedAt = dayjs.utc().toISOString();
    const emailResult = await triggerTransactionalEmail(context, {
      campaignName: 'Try Brompton Test Ride Dealer Email',
      emailTemplateId: this.configuration.testRideEmailTemplateId,
      emailParams: {
        enquiry_id: enquiryId,
        store: {
          name: params.storeName,
          email: params.storeEmail
        },
        customer: {
          first_name: params.firstName,
          last_name: params.lastName,
          phone: params.phoneNumber,
          email: params.email,
          message: params.customerMessage
        },
        bike_type: params.bikeType,
        test_ride_date: params.testRideDate,
        test_ride_time: params.testRideTime,
        submitted_at: submittedAt
      },
      recepientEmail: params.storeEmail
    });

    if (!emailResult.is_valid) {
      return emailResult;
    }

    return { status: 200, data: { enquiryId }, is_valid: true };
  } catch (error) {
    console.error('TestRideService/sendBookTestRideEmail failed:', error);
    context.res.statusCode = 500;
    return { status: 500, is_valid: false };
  }
}
```

### Proposed event check

BS-3804 relaxes the shop-email date rules only. `validateTestRideEventParams` still requires both strings at `:281-282`. A request with no preferred time can email the shop and then fail the profile update. Replace those two rules with:

```typescript
      testRideDate: Joi.string().allow('').optional(),
      testRideTime: Joi.string().allow('').optional(),
```

`submitted_at` and the profile event's `timestamp` are two calls to `dayjs.utc()`, one in each request. Each request reads the clock on its own.

### Key contracts (interfaces, `ssrRef` keys, env mappings)

- `BookTestRideEmailParams` — `integrations/src/testRide/types.ts:1-12`. No new property. The phone field on this call is `phoneNumber`.
- `submitted_at` — new key inside `emailParams`, ISO-8601 UTC from `dayjs.utc().toISOString()`.
- `BRETransactionEmailRequestBody` — `integrations/src/service/types.ts:163-167`. Do not add a blind-copy or reply-to field.
- `TEST_RIDE_EMAIL_TEMPLATE_ID` — `middleware.config.js:279`, read from `process.env` on the server. This story adds no client read, so `nuxt.config.js` `env` does not need a new mapping.
- No `ssrRef` key. The send runs when the customer presses the button.

---

## 5. Technical Blockers & Story Dependencies

| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-3802 model string | Resolved as a prerequisite | The email prints the string that story supplies. `Any model`, or names such as `A Line, C Line`. This story does not build the model control. |
| BS-3803 selected shop (`BS-3803#C3`) | Resolved as a prerequisite | The shop name and `emailAddress` come from `selectedStore` in `useTestRideLocation()`, a record that is `null` when no shop is selected. BS-3803 lists this story as a consumer of `C3` and says a sender reads the email from that record and never renders, logs, or pushes it to `dataLayer`. `emailAddress` may be blank, so BS-3804 must not call this send without a shop email. This story keeps its own `storeEmail` check (an invalid or blank address returns 400). |
| BS-3804 contact section and shop-email date check | Open as a prerequisite, not a product question | The request page calls this send. BS-3804 allows an empty `testRideDate` and `testRideTime` on the shop-email check only. If those email fields are still `required()` on the implementation branch, stop. This story allows the empty slot on the profile-event check. |
| Implementation branch | Open as a checkout gate | Cut the branch from `dev` @ `0a068e28`. The checkout at spec time is `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6`. The dealer-email files match `dev`. That branch also changes how the shop-page bike option is rendered. This pull request must not include that file. |
| Engage template `Try Brompton Test Ride Dealer Email` | Release dependency, not a website blocker | The template prints `submitted_at` and shows `test_ride_date` and `test_ride_time` only when they are non-empty. Assumption A1 already names Engage templates. The website PR can merge before the template is published. Shops see the time after that publish. |
| BS-3806 customer acknowledgement and BS-3807 confirmation sheet | Resolved as downstream | Both start only when this send resolves with `is_valid: true`. A thrown HTTP 500 also leaves them unstarted, because the caller does not receive a success body. |
| Central mailbox, reply-to, request database | Resolved | Struck or removed on 9 Oct 2026, and Feature Descriptions drops the mailbox assumption. Do not build them. |

---

## 6. Blast Radius & 11 Storefronts

- **Shared callers**: `sendBookTestRideEmail` is called from `integrations/src/testRide/index.ts:7-9`, `composables/useRandem/index.ts:127-141`, and Book a Test Ride on the shop page (`components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:199-210`). The test-ride request page will call the same composable when BS-3804 lands. No other page calls it. `triggerTransactionalEmail` has this one caller. `sendEvent` is also used by the back-in-stock flow, and this story does not change that helper.
- **Shop-page consequence of the return change**: On a rejected Engage call the helper already sets HTTP 500, and the browser client throws before it reads the body (`node_modules/@vue-storefront/core/lib/index.es.js:2412-2414`). `useRandem` records that throw on `error.sendBookTestRideEmail`. The shop-page form therefore already stays open on that rejection, and it already skips the profile event, because `emailResponse` is undefined. Returning `is_valid: false` makes the method body match the status the helper already set. Leave `context.res.statusCode` at 500 on that path. Setting it back to 200 would let the shop-page form close and fire `book_a_test_ride_form` if the client delivered the failure body. Do not edit `StoreFinderBTRF.vue`. The form still sends `testRideDate`, `testRideTime`, one `bikeType`, and `customerMessage` (`StoreFinderBTRF.vue:186-210`). The looser profile-event check still accepts that non-empty slot.
- **Request-page consequence**: When the contact section exists, it may start BS-3806 and BS-3807 only when the resolved result has `is_valid: true`. A thrown error leaves the typed details on the form. If BS-3804 already does that, this story does not edit the section.
- **Locking tests**: `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` covers visibility, the cancel and close buttons, and the date and time split. It does not call `submitHandler`. `components/brompton/molecules/StoreFinderDetails/StoreFinderDetails.spec.ts` locks the Book a Test Ride button on `Test_Ride__c` and `Show_Email_on_COM__c`. Run both from the storefront root and keep them green. There is no `testRideService` spec on this commit.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). Every storefront sends the same campaign fields. The recipient language comes from that storefront's locale metafield through `getLanguage` (`bloomreachEngagementService.ts:13-22`), using the map in `integrations/src/utils/constants.ts:17-101`. An unmapped locale uses `en`. The submission time is one UTC instant, and the template formats it in the recipient language. Global uses the same send. Its language follows its own locale, with the same English fallback when the locale is missing from the map.
- **Env mapping trap**: `TEST_RIDE_EMAIL_TEMPLATE_ID`, `TEST_RIDE_API_URL`, and `TEST_RIDE_API_KEY` are read in `middleware.config.js:276-289` from `process.env` on the server. The API image injects them in `.vuestorefrontcloud/docker/api.Dockerfile:59-61` and `:119-121`. The storefront image does not. They are not listed in the Nuxt client `env` block, and this story must not start reading them in the browser. No new variable.

---

## 7. CMS / Env / Config Dependencies

| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Bloomreach Engage template `Try Brompton Test Ride Dealer Email` (`TEST_RIDE_EMAIL_TEMPLATE_ID`) | The Engage owner prints `submitted_at` and shows the appointment lines only when `test_ride_date` and `test_ride_time` are non-empty. | The website still sends the campaign. The shop inbox does not show the submission time until the template prints that key. Extra keys the template ignores do not remove the lines it already prints. |
| Shop email on the selected shop record | No admin change. The request page passes the address it already holds. | A shop with no email never reaches this send. The shop-page form already refuses to render without an email (`StoreFinderBTRF.spec.ts` asserts that). |
| BS-3812 failure sentence | Only if the request page shows a sentence when the send is rejected. | The page stays on the form with the typed details even when that sentence is empty. |

---

## 8. Security / PII / GDPR

- **PII touched?** Yes. The dealer email already carries the customer's first name, last name, email, and phone, because the shop uses them to arrange the ride. This story adds the submission time. It does not add a new store of those fields.
- **GTM / analytics**: No new `dataLayer` event. No raw or hashed email, phone, or name is added. The shop-page event `book_a_test_ride_form` stays on that form, including the hashed values it already pushes. BS-3813 owns the request-page event.
- **Cookies / consent**: This story does not change consent. `sendTestRideEvent` still writes consent after a successful shop email, which BS-3804 requires. A rejected shop email does not reach that write when the caller waits for `is_valid`.
- **Secrets**: The Engage token and the enquiry API key stay in server configuration. Do not put them in the Postman file that is committed, and do not log the customer email or phone.
- **Who can trigger the send**: The public booking send already exists, and the parent feature dropped the bot-challenge assumption. This story does not add an endpoint. It does not add a rate limit.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)

1. **Baseline Green**: From `brompton-vsf`, run `yarn test StoreFinderBTRF.spec.ts`. From `brompton-vsf/integrations`, confirm there is no existing `testRideService` spec to break.
2. **Red**: Add `integrations/test/testRide/testRideService.spec.ts` with one behavior per test. Run `yarn test testRide/testRideService.spec.ts` from `integrations` and confirm the three new assertions fail on the current method.
3. **Green**: Change only `sendBookTestRideEmail` until those tests pass. Do not edit the shop-page form. Do not relax the date schema in this diff when BS-3804 has already done it.
4. **Regression**: Re-run `StoreFinderBTRF.spec.ts`. On the changed lines, confirm the submission-time test fails if `submitted_at` is removed, the invalid-email test fails if `getNextEnquiryId` moves back above the check, and the rejected-send test fails if the method returns `is_valid: true` after the helper returns false.

> The service spec lives in the integrations Jest project (`integrations/package.json` script `test`). The shop-page spec lives in the storefront Jest project.

### Unit test cases to add or update

Each row is one behavior. The oracle comes from the acceptance criteria or the approved fallback in the refinement brief. The phone value in the valid cases is a leading `+` and digits with no spaces, which is the shape `phoneNumber` already allows (`testRideService.ts:253`). Do not put a real customer address in the spec.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `integrations/test/testRide/testRideService.spec.ts` | One valid shop booking. `bikeType` is `Any model`. Preferred date and time are non-empty. The message is empty. The phone is a leading plus and digits with no spaces. Mock the enquiry counter to return a value and mock the campaign helper to resolve success. | The campaign `Try Brompton Test Ride Dealer Email` is called once. Its content includes the customer first name, last name, email, and phone, `bike_type` `Any model`, the shop name, the enquiry id, and `submitted_at` as an ISO-8601 UTC string from the send. The method result has `is_valid` true and includes that enquiry id. | Deleting `submitted_at` from `emailParams` |
| `integrations/test/testRide/testRideService.spec.ts` | The same shape, with `bikeType` set to `A Line, C Line`. | `bike_type` on the campaign is the string `A Line, C Line`, and `submitted_at` is an ISO-8601 UTC string. | Replacing `bike_type` with a constant. The assertion is also red before the change because `submitted_at` is absent. |
| `integrations/test/testRide/testRideService.spec.ts` | `storeEmail` is the text `not-an-email`. The other required strings are present. | The result is status 400 and `is_valid` false. The enquiry counter is not called. | Moving `getNextEnquiryId` back above the validation return |
| `integrations/test/testRide/testRideService.spec.ts` | A valid body. The campaign helper resolves `{ status: 500, is_valid: false }` and the test sets `context.res.statusCode` to 500 before the method inspects the result, matching the helper. | The method result has `is_valid` false and status 500. `context.res.statusCode` is still 500. | Returning `{ status: 200, is_valid: true }` after the helper returns false |
| `integrations/test/testRide/testRideService.spec.ts` | The same valid customer is submitted twice, with the counter returning a new value each time. | The campaign helper is called twice. The method does not look up an earlier request. | A guard that returns before the second send |
| `integrations/test/testRide/testRideService.spec.ts` | `sendTestRideEvent` with `testRideDate` and `testRideTime` as empty strings, `marketingOptin` false, and the other required strings present. Mock the event helper to resolve success. | The event helper is called, and the result has `is_valid` true. | Leaving `testRideDate` and `testRideTime` as `Joi.string().required()` in `validateTestRideEventParams` |

The duplicate-send test already passes on today's method. Keep it as the lock for the acceptance criterion that each submission is emailed. The empty-slot profile test fails today because the event check still requires a date and a time. The other four email tests fail because `submitted_at` is absent, the enquiry counter still runs before the check, or a rejected campaign is still returned as success. Those five are the Red set.

### QA smoke (human)

- [ ] On the UK shop, submit a valid request with Any model and confirm the selected shop receives one email with the customer's name, email, phone including the country code, the words Any model, the shop name, and the time the request was sent.
- [ ] Submit again with the same details and confirm a second email arrives.
- [ ] Choose A Line and C Line and confirm the email names both.
- [ ] Reject the dealer email and confirm the request page keeps the typed details, the confirmation sheet stays closed, and the acknowledgement email is not sent.
- [ ] On a shop page, complete Book a Test Ride with a preferred date and confirm that email still contains the date and time the customer picked.
- [ ] Confirm a central Brompton mailbox does not receive a copy.

### Postman (if API/payload changes)

- Add `.scratch/work/BS-3805/postman-collection.json` with the dealer-email body the method sends after this change, including `submitted_at`, `bike_type`, and empty or filled appointment fields.
- Do not fire that request at a production Engage URL. Use placeholders for the shop address and the customer address.

---

## How to Defend This in Refinement

- **Why this approach**: The shop already receives Try Brompton Test Ride Dealer Email. This story stamps the submission time on that send, takes the enquiry number after the request passes the check, and returns Engage's failure when the campaign is rejected. The profile update after that email still accepts a request with no preferred time. The shop-page form still sends the slot the customer picked.
- **Alternatives rejected**: Putting the submission time into the preferred-date fields would overwrite the slot that shop-page form still collects. A second campaign would make the shop-page booking and the request page use different templates for the same kind of email.
- **Invariants protected**: The shop address stays the address on the shop record. The send has no blind copy and no reply-to. The enquiry number stays a counter. The shop-page form is left unchanged, and no new analytics event is added.

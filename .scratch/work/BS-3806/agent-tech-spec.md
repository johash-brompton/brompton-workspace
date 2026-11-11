# BS-3806 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Model Fit**: Tier Standard (single repository `brompton-vsf`). No cross-repo change and no checkout state machine, so no frontier escalation.

> ⛔ **ON HOLD (10 Nov 2026). Do not run `/implement-ticket BS-3806` from this spec.** This spec was written on the premise that customers get no acknowledgement today, and that premise is wrong. Active Bloomreach Engage `TestRideEnquiry` scenarios already email a customer confirmation on the `Test_Ride_Enquiry` event in nine markets. In production the UK scenario has sent 458 Junction and 395 dealer confirmations. Everything below is **Option B**, a second customer email from the website. Building it as written sends customers two confirmations. Q1 in `po-questions.md` asks Product to choose. The recommended fallback is Option A, which keeps and adjusts the Engage email and needs a new spec. Re-run `/technical-analysis BS-3806` once Q1 is answered. Evidence is in `brief.md` section 1.2.

---

## 1. Executive Summary
- **Ticket**: BS-3806 — Send acknowledgement email to the customer
- **Target Repository**: `brompton-vsf` (storefront wrapper plus `integrations/src/` server middleware in the same repo)
- **Verified Against**: branch `dev` @ `0a068e28`. The test-ride files below were re-read on `feature/BS-1461-find-a-store-translations` @ `b2a1d1b6` and match that commit. `.scratch/graphify/` was not present, so the line numbers come from those files.
- **Dev Total SPs**: `2.5` · **Complexity Tier**: `M`
- **Specification Basis**: Superseded on 10 Nov 2026. The requirements now stand at 2 GREEN / 1 RED, with AC1 waiting on Q1. The original basis follows: Final Agreed Requirements (3 GREEN / 0 RED). Live Jira on 27 Oct 2026: acceptance criteria and story notes match the 9 Oct 15:33 text. Changelog `1189250` at 09:28 UTC only moved the sprint from Ready for Dev Refinement to Ready for Sprint Planning. Parent `BS-3798` Feature Descriptions at 09:19 UTC the same day still name this acknowledgement and assumption A1. Comment count is 0. Asitha Navaratne's Technical Analysis from 13 Oct 2026 remains "Currently an acknowledgment email is not sent to the customer".
- **One-sentence outcome**: After the shop email is accepted, the customer receives a second Engage campaign at the address they typed, with the market's subject, the shop details, the models, and the preparation notes.

---

## 2. System Invariants & Cross-System Contracts
This story must not violate the following. Each citation is `brompton-vsf` @ `0a068e28`.

1. **The shop email stays first, and this send does not pretend a failure succeeded.** `sendBookTestRideEmail` posts Try Brompton Test Ride Dealer Email and then returns `is_valid: true` without reading the Engage result. BS-3805 changes that shop method so a failed Engage call returns `is_valid: false`. This story starts only when that result is `is_valid: true`, and the new method returns the Engage failure object instead of copying today's shop return.
   - Evidence: `` `brompton-vsf` @ `0a068e28` — `integrations/src/testRide/testRideService.ts:72-95` `` and `` `integrations/src/service/bloomreachEngagementService.ts:47-50` ``
2. **The website request cannot set the sender or the subject header.** The Engage body is a campaign name, a recipient, and template params. The From address rides@brompton.com, and the display name Brompton, are set on the Engage campaign. The subject string travels as a template param, and the campaign prints it.
   - Evidence: `` `integrations/src/service/types.ts:163-180` ``

```typescript
export interface BRETransactionEmailRequestBody {
  campaign_name: string;
  email_content: BREEmailContent;
  recipient: BRERecipient;
}
```

3. **This send does not take another enquiry number.** `getNextEnquiryId` posts to the `testride` counter before the shop email is validated. The acknowledgement must not call it. Salesforce stays out of the send. Randem Retail already supplied the shop name, address, phone, and coordinates on the location the page loaded.
   - Evidence: `` `integrations/src/testRide/testRideService.ts:41-54` `` and `` `composables/useRandem/types/index.ts:46-68` ``
4. **The store-page form keeps a single campaign.** `StoreFinderBTRF.vue` is the only caller of `sendBookTestRideEmail`. BS-3801 keeps that overlay. This story adds a new method and does not call it from that overlay.
   - Evidence: `` `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:199-231` `` and `` `composables/useRandem/index.ts:127-141` ``
5. **No new Google Tag Manager event, and the log line does not carry the customer address.** The overlay's `book_a_test_ride_form` payload stays where it is. BS-3813 owns the request-page event.
   - Evidence: `` `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:242-253` ``
6. **Recipient language is the channel map, and `en` is only the miss.** `getLanguage` maps the channel metafield `locale` through the dev and prod lists in `integrations/src/utils/constants.ts:17-101`. Those lists match: `en-GB` becomes `en_UK`, `en-US` becomes `en_US`, `de-DE` becomes `de_DE`, `fr-FR` becomes `fr`, `es-ES` becomes `es`, `it-IT` becomes `it`, `nl-NL` becomes `nl`, `en-BE` becomes `en_BE`, `en-SG` becomes `en_SG`, and `ja-JP` becomes `ja`. An unmatched locale, or a thrown metafield read, returns `en`. This method does not pass `language`, so that helper keeps the decision. This code does not substitute `en_UK` when the mapped language has no template version.
   - Evidence: `` `integrations/src/service/bloomreachEngagementService.ts:13-27` `` and `` `integrations/src/utils/constants.ts:17-101` ``

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | David Tidy's 9 Oct 15:33 criteria are still live. The removed "no booking details" scenario was not replaced with a date or a cancel link. Story notes assign the send to Bloomreach and leave the card sentence editable per storefront. BS-3812 already names the subject and the preparation keys. BS-3805 owns the shop send's real failure result. BS-3807 owns the on-screen panel. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` already records one Engage campaign, to the shop, and the missing sender field. `.scratch/graphify/` was absent, so `testRideService.ts`, `bloomreachEngagementService.ts`, `types.ts`, `middleware.config.js`, the API Dockerfile, and the deploy workflow were read directly. |
| 3. Existing Composable / Service | Reuse `triggerTransactionalEmail` and the shop page's phone and maps formulas. Do not reuse `validateBookTestRideEmailParams`, because that schema requires `testRideDate` and `testRideTime` (`testRideService.ts:257-258`). |
| 4. Platform Native | The server middleware already reads `process.env` inside `middleware.config.js`. No new Nuxt primitive is required. |
| 5. Installed Package | Joi is already the validator in this service. No new package. |
| 6. Minimal Extension | Add `testRideCustomerEmailTemplateId` beside `testRideEmailTemplateId` on `TestRideCoonfiguration`, and thread `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` through the same four places as the shop template id. |
| 7. New Logic (only if needed) | `sendTestRideAcknowledgementEmail` builds a fresh params object, posts Try Brompton Test Ride Customer Email to the customer, and returns the Engage result. A dedicated integrations spec locks that payload. |

**Chosen approach**: The shop campaign already reaches Engage, and the request body has no sender field, so a second campaign to the customer's address is the smallest way to fill the inbox. The new method runs only after the shop method returns `is_valid: true`. It substitutes the shop name into the lead sentence, formats the address, and builds the dial and maps links. A failure is logged without the customer address, and the caller still writes the profile event and opens the confirmation. The store-page overlay never calls this method, so that form still sends one email.

```mermaid
flowchart LR
  shopSend[Shop email accepted] --> ack[Customer campaign]
  ack --> inbox[Customer inbox]
  ack -->|send fails or template id missing| panel[Confirmation still opens]
```

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `integrations/src/testRide/types.ts` `` | Add `testRideCustomerEmailTemplateId: string` on `TestRideCoonfiguration` (`31-36`). Add `TestRideAcknowledgementParams` with `customerEmail`, `storeName`, `street`, `city`, `zipCode`, `country`, `phone`, `latitude`, `longitude`, `models`, `subject`, `heading`, `confirmationBody`, `whatToExpectContact`, `whatToExpectIdAndCard`, `whatToExpectSecurityHold`, `callStoreLabel`, and `directionsLabel`. | Leave `BookTestRideEmailParams` (`1-12`) unchanged. |
| `` `integrations/src/testRide/testRideService.ts` `` | Add `sendTestRideAcknowledgementEmail` and `validateTestRideAcknowledgementParams`. Do not call `getNextEnquiryId`. Build a fresh `emailParams` object. Return the object from `triggerTransactionalEmail` when `is_valid` is false. | Do not edit `sendBookTestRideEmail` (`61-101`) or `validateBookTestRideEmailParams` (`247-268`). The existing argument name on the helper is `recepientEmail`. Keep that spelling. |
| `` `integrations/src/testRide/index.ts` `` | Add `sendTestRideAcknowledgementEmail` beside `sendTestRideEvent` (`11-13`), awaiting `context.client` the same way. | Leave `sendBookTestRideEmail` (`7-9`) and `onCreate` (`21-61`) unchanged. |
| `` `composables/useRandem/types/index.ts` `` | Add `sendTestRideAcknowledgementEmail: Error` on `UseRandemErrors` (`30-34`), add `TestRideAcknowledgementParams` with the same fields as the integration interface, and add the function on `UseRandemInterface` (`167-172`). Duplicate the field list here, the way `BookTestRideParams` already duplicates the integration email params. | Leave `BookTestRideParams` (`95-106`) and `phone` (`62`) unchanged. Do not import from `integrations/src`. |
| `` `composables/useRandem/index.ts` `` | Initialise the new error key to `null` (`23-31`). Add `sendTestRideAcknowledgementEmail` beside `sendBookTestRideEmail` (`127-141`) and return it (`170-180`). On a thrown error, or when `is_valid` is false, call `Logger.error('useRandem/sendTestRideAcknowledgementEmail')` with no second argument and set only the new error key. | Do not point a failure at `error.sendBookTestRideEmail`. The overlay close check (`StoreFinderBTRF.vue:231`) must keep reading the shop key. |
| `` `middleware.config.js` `` | Set `testRideCustomerEmailTemplateId: process.env.TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` beside line `279`. | Leave the shop template id line as it is. |
| `` `.vuestorefrontcloud/docker/api.Dockerfile` `` | Add `ARG TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` after line `59` and `ENV TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID=${TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID}` after line `119`. | Do not rename the shop `ARG` or `ENV`. |
| `` `.github/workflows/deploy-vue-storefront-cloud.yml` `` | Add the variable to the build-arg list at line `327` and to the env block at line `395`, using `vars[format('{0}_TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID', needs.setup.outputs.instance)]`. | Leave the shop variable's secret-or-var choice as it is. The shop id is a `vars` entry, so this id is a `vars` entry too. |
| `` `README.md` `` | List `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` beside line `141`. | Do not document a client `NUXT_ENV_` alias. |

### Create
| File | Purpose |
| :--- | :--- |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | Locks the customer recipient, the payload, the missing template id, the failed Engage result, and the absence of a counter call. Construct the service with `new TestRideService(config)`. Do not use `getInstance`, because that caches the first configuration for the process. |

### Call site, not a file this story creates
At implement time, if the request-page submit handler from BS-3804 exists, call `sendTestRideAcknowledgementEmail` only after `sendBookTestRideEmail` returns `is_valid: true`. Ignore the acknowledgement result when deciding whether to call `sendTestRideEvent` and whether to open the BS-3807 panel. Do not create the request page in this story. Do not call the new method from `StoreFinderBTRF.vue`.

### Key contracts
The validator and the send below are the behaviour the tests lock. `console.error` in both paths takes one fixed string, so a rejected address is not written to the log.

```typescript
private validateTestRideAcknowledgementParams(params: TestRideAcknowledgementParams): boolean {
  const schema = Joi.object({
    customerEmail: Joi.string().email().required(),
    storeName: Joi.string().required(),
    street: Joi.string().allow('').required(),
    city: Joi.string().allow('').required(),
    zipCode: Joi.string().allow('').required(),
    country: Joi.string().allow('').required(),
    phone: Joi.string().allow('').required(),
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
    models: Joi.string().required(),
    subject: Joi.string().required(),
    heading: Joi.string().required(),
    confirmationBody: Joi.string().required(),
    whatToExpectContact: Joi.string().required(),
    whatToExpectIdAndCard: Joi.string().required(),
    whatToExpectSecurityHold: Joi.string().required(),
    callStoreLabel: Joi.string().required(),
    directionsLabel: Joi.string().required()
  }).unknown(true);
  const { error } = schema.validate(params);
  if (error) {
    console.error('TestRideService/validateTestRideAcknowledgementParams validation error');
    return false;
  }
  return true;
}
```

```typescript
if (!this.configuration.testRideCustomerEmailTemplateId) {
  console.error('TestRideService/sendTestRideAcknowledgementEmail: missing template id');
  context.res.statusCode = 500;
  return { status: 500, is_valid: false };
}

const phone = (params.phone ?? '').trim();
const sent = await triggerTransactionalEmail(context, {
  campaignName: 'Try Brompton Test Ride Customer Email',
  emailTemplateId: this.configuration.testRideCustomerEmailTemplateId,
  emailParams: {
    subject: params.subject,
    heading: params.heading,
    lead: params.confirmationBody.replaceAll('[store]', params.storeName),
    what_to_expect_contact: params.whatToExpectContact,
    what_to_expect_id_and_card: params.whatToExpectIdAndCard,
    what_to_expect_security_hold: params.whatToExpectSecurityHold,
    call_store_label: params.callStoreLabel,
    directions_label: params.directionsLabel,
    store: {
      name: params.storeName,
      address: [params.street, params.city, params.zipCode, params.country]
        .map((part) => (part ?? '').trim())
        .filter((part) => part.length > 0)
        .join(', '),
      phone
    },
    call_store_url: phone ? `tel:${phone.replaceAll(' ', '')}` : '',
    directions_url: encodeURI(
      `https://www.google.com/maps/dir/?api=1&destination=${params.latitude},${params.longitude}`
    ),
    models: params.models
  },
  recepientEmail: params.customerEmail
});
if (!sent.is_valid) return sent;
return { status: 200, is_valid: true };
```

- `` `testRideCustomerEmailTemplateId` `` — new field on `` `TestRideCoonfiguration` ``, filled from `process.env.TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` in `middleware.config.js`. An empty string returns `{ status: 500, is_valid: false }` and does not call Engage.
- `` `recepientEmail` `` — existing spelling on `` `TransactionalEmailParams` `` (`integrations/src/service/types.ts:159`). The value is the customer address.
- `` `sf_results` `` — not used. Do not read or write Find a Store's nearby response.
- No new `ssrRef` key. Do not add this variable to `nuxt.config.js` `env`.

The page passes finished BS-3812 strings. `confirmationBody` may still contain the token `[store]`. The send replaces every `[store]` with `storeName` before Engage sees it. `subject` is already the finished subject, including the reader fallback `Your test ride request` when the market value is blank. `models` is `Any model`, or the chosen labels joined with a comma and a space, which BS-3802 and BS-3804 already produce. This service does not look up bikes.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 9 Oct criteria are the build. The 27 Oct sprint move did not change them. |
| BS-3805 shop-send failure result | Prerequisite for the page call | The page must start this method only when `sendBookTestRideEmail` returns `is_valid: true`. On `dev` today that method can still return `is_valid: true` after Engage fails. Do not call the acknowledgement from the store-page overlay to paper over that. |
| BS-3801 and BS-3804 request page | Call site, does not block the service | Export the method and the wrapper now. Wire the call when the submit handler exists. Do not invent the page. |
| BS-3812 copy keys | Reader, does not block the service | The page passes `acknowledgementSubject`, `confirmationHeading`, `confirmationBody`, the three `whatToExpect` strings, `callStoreLabel`, and `directionsLabel`. This service does not import the reader. |
| BS-3807 confirmation panel | Continues after this send | A failed acknowledgement must not hide the panel. This story does not draw the panel. |
| Engage campaign | Release task, not a code blocker | Assumption A1. The campaign sends as rides@brompton.com, prints the `subject` param, hides Call store when `call_store_url` is empty, and does not render a date. The template was not opened in this analysis. |
| Enquiry counter and Salesforce | Out of this send | Do not post to `test-ride/enquiry`. Do not call `SalesforceService`. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `sendBookTestRideEmail` is called from `StoreFinderBTRF.vue:199` via `useRandem` (`composables/useRandem/index.ts:131`). `triggerTransactionalEmail` is called from `testRideService.ts:72` only. Adding a method on `TestRideService` and a key on the error ref does not change Find a Store, `StoreFinderDetails.vue`, or the counter Lambda in `brompton-integrations`.
- **Locking tests**: `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts` covers visibility and close handlers. It does not submit the form. `tests/unit/composables/useRandem/useRandem.spec.ts` covers stock and the store-contact email. Neither spec should be edited. Both stay green.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`).
  - Every shop uses the same campaign and the same rides mailbox. The subject and the preparation sentences come from that shop's BS-3812 settings. A blank key shows the shipped UK English sentence for that key, which is the reader fallback, not a second fetch of the United Kingdom document. Global has its own settings document. The United Kingdom and Global both send Engage language `en_UK`. France sends `fr` and Japan sends `ja`. The other shops send the matching code from `constants.ts:17-101`. An unmatched locale returns `en`. A campaign that only contains the UK English version is left as a miss.
- **Env mapping trap**: `middleware.config.js:279` reads `process.env.TEST_RIDE_EMAIL_TEMPLATE_ID` on the server. The new id follows that path through `api.Dockerfile` and `deploy-vue-storefront-cloud.yml`. It does not belong in `nuxt.config.js` `env`. A deploy that omits the variable leaves the string empty, the method returns `is_valid: false`, and the log line says the template id is missing.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| Bloomreach Engage campaign Try Brompton Test Ride Customer Email | The person who owns the shop campaign creates this campaign, sets the sender to rides@brompton.com with display name Brompton, prints `subject`, and hides Call store when `call_store_url` is empty. They publish a template version for each mapped language, including `fr` and `ja`. | The website cannot invent the sender, and it does not substitute `en_UK` for a missing language version. Until the campaign exists, this method can post and Bloomreach Engage will reject it. The page still opens the confirmation. |
| `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` | Add the variable beside the shop template id in server config, the API image, the deploy workflow, and the GitHub `vars` entry for each instance. | Empty id: do not call Engage, return `{ status: 500, is_valid: false }`, log the fixed missing-id line. |
| BS-3812 `acknowledgementSubject` and the preparation keys | Editors fill them per market. The page passes the reader result, which is the stored sentence or the shipped UK English sentence. | Subject becomes `Your test ride request`. Preparation notes become the acceptance-criteria sentences. The reader logs the key name once, with no customer address. |
| Shop phone, address, and coordinates | Already on the Randem Retail location. Directions opens Google Maps at those coordinates. | Empty phone: `store.phone` and `call_store_url` are empty strings, and `directions_url` is still set. Blank address parts are dropped before the comma join. |

---

## 8. Security / PII / GDPR
- **PII touched?** Yes. `customerEmail` is the Engage recipient and the `email_id` on that recipient, which `triggerTransactionalEmail` already sets from `recepientEmail`. The shop phone is the public number already shown on the shop page. The payload has no shop email, no customer name, no free-text message, and no enquiry id.
- **GTM / analytics**: No new Google Tag Manager event. Do not copy `book_a_test_ride_form`, `hashed_em`, `hashed_phone_no`, or `dealer_email`.
- **Cookies / consent**: No new cookie. This method does not write the marketing consent. `sendTestRideEvent` still owns that, and the page still calls it after a successful shop send.
- **Logs**: `console.error` and `Logger.error` receive a fixed string only. Do not pass the error object, the params, or `error.details`, because those can echo the address.
- **Secrets**: The template id is a server variable. Do not map it into the client bundle. Do not log the Engage token.
- **Exposure**: The parent feature dropped the bot-protection assumption. This send adds no new public entry of its own, because it runs only after the shop send has been accepted. Do not add a captcha in this story.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: From `brompton-vsf`, run `yarn test components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts tests/unit/composables/useRandem/useRandem.spec.ts`. From `brompton-vsf/integrations`, run `yarn test` once so the existing service specs are green before the new file exists.
2. **Red**: Add `integrations/test/testRide/testRideService.spec.ts` with the rows below. Mock `axios` so `create` returns `{ post: jest.fn() }`, and mock `triggerTransactionalEmail`. Run the spec and confirm the new cases fail because the method does not exist.
3. **Green**: Add the types, the method, the API entry, the wrapper, and the template id wiring until this spec and the linter pass.
4. **Regression**: Re-run the two storefront specs from step 1. `StoreFinderBTRF.spec.ts` does not run `submitHandler`, so a green result does not show whether the overlay calls the new method. Search `StoreFinderBTRF.vue` and expect no `sendTestRideAcknowledgementEmail`. Do not add a test that `sendBookTestRideEmail` rejects an empty date. BS-3805 owns that schema.

### Unit test cases to add or update
Each oracle comes from the acceptance criteria or from the approved fallback in the refinement brief. The expected value is not taken from the method this spec asks for.

| Spec file | Scenario and exact input | Oracle | Target mutant killed |
| :--- | :--- | :--- | :--- |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | Config template id `customer-template`. `models` is `Any model`. `subject` is `Your test ride request`. `heading` is `Request sent!`. `confirmationBody` is `[store] will contact you shortly.` `storeName` is `Covent Garden`. Phone is `020 7946 0958`. Latitude `51.5`, longitude `-0.12`. Street `1 Long Acre`, city `London`, zip `WC2E 9LX`, country `United Kingdom`. The three preparation strings and both labels are non-empty. The customer address is the string the test passes in. | `triggerTransactionalEmail` receives campaign `Try Brompton Test Ride Customer Email`, template id `customer-template`, `recepientEmail` equal to that customer address, and no `language` property. `lead` is `Covent Garden will contact you shortly.` `models` is `Any model`. `call_store_url` is `tel:02079460958`. `directions_url` equals `encodeURI('https://www.google.com/maps/dir/?api=1&destination=51.5,-0.12')`. Result is `{ status: 200, is_valid: true }`. | Flipping the campaign to the dealer name, pointing `recepientEmail` at a shop field, leaving `[store]` in the lead, or keeping the spaces in the phone link. |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | Same payload, with `zipCode` `''` and `models` `C Line, P Line`. | `store.address` is `1 Long Acre, London, United Kingdom`. `models` is `C Line, P Line`. | Joining the empty zip so the address contains a double comma, or replacing the model list with `Any model`. |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | `phone` is `''`. Latitude and longitude are still `51.5` and `-0.12`. Input also has `testRideDate` `tomorrow` and `storeEmail` `shop-inbox`. | `store.phone` and `call_store_url` are `''`. `directions_url` is still the coordinate link. `emailParams` has no `test_ride_date`, no `test_ride_time`, no `enquiry_id`, and `store` has no `email`. The string `tomorrow` does not appear in the posted params. `axios` `post` is not called. | Building `tel:` from an empty phone, dropping the maps link, spreading the input into `emailParams`, or calling `getNextEnquiryId`. |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | `triggerTransactionalEmail` resolves `{ status: 500, is_valid: false }`. | The method returns that same object. `axios` `post` is not called. | Returning `{ status: 200, is_valid: true }` after the await, which is what the shop method does today. |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | `testRideCustomerEmailTemplateId` is `''`. | `triggerTransactionalEmail` is not called. The result is `{ status: 500, is_valid: false }`. `console.error` is called with the fixed missing-id string and no other argument. | Still posting with an empty template id. |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | `customerEmail` is `not-an-email`. | The result is `{ status: 400, is_valid: false }`. `triggerTransactionalEmail` is not called. `console.error` receives the fixed validation string only, and no argument contains the rejected address. | Skipping validation, or logging `error.details`. |

### QA smoke (human)
- [ ] After the request page and the customer campaign are in the test environment, submit a UK request for one model at a shop with a phone. The inbox shows the rides mailbox, the market subject, "Request sent!", the shop name in the opening sentence, the address, the phone, that model, and the three preparation notes. Call store opens the dialler. Directions opens Google Maps at the shop's coordinates.
- [ ] Submit with "Any model" and a shop whose phone is empty. The message names the shop and the address, Call store is absent, and Directions still opens the map.
- [ ] Let the shop email succeed, then remove the customer template id and submit again. The confirmation still opens, the log says the template id is missing, and the log line has no customer address.
- [ ] On a store page, send Book a Test Ride. The shop receives today's email. The customer acknowledgement is not sent from that form.
- [ ] On the French shop, clear the subject in that market's settings and submit from the request page. The subject is "Your test ride request", Engage is asked for French, and the error log names the missing setting without the customer's address.

### Postman
- Import `.scratch/work/BS-3806/engage-acknowledgement.request.json` into a local Postman workspace when someone needs to inspect the Engage body. The recipient and the token are collection variables. Do not send it to a production Engage URL from this work.

---

## How to Defend This in Refinement
- **Why this approach**: The shop email already reaches Bloomreach Engage, and the posted request has no sender field, so a second campaign to the address the customer typed is what puts this acknowledgement in the inbox. It starts only after the shop send is accepted, and the store-page form never calls it.
- **Alternatives rejected**: Folding the customer send into the existing shop-email method would also email people who use the store-page form, and that form stays on its current path. Asking the website to set rides@brompton.com would need a sender field the request does not have, so the campaign keeps that address the way the shop campaign already does.
- **Invariants protected**: The shop email still goes first. This message does not take another enquiry number, and it does not write to Salesforce. The customer's address is the recipient of this campaign and is not added to a Google Tag Manager event. Every shop shares the campaign, and each shop supplies its own subject and preparation sentences. The recipient language stays on the channel map the shop email already uses, so a missing French or Japanese campaign version stays missing even when the subject has fallen back to the shipped English sentence.

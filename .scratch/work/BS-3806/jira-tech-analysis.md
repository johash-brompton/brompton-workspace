# `BS-3806` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.5` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
After the shop email is accepted, send the customer an acknowledgement at the address they typed, with the market subject, the heading, the shop details, the models, and the preparation notes. The store-page Book a Test Ride form sends the same shop email it sends today.

---

### Bloomreach Engage
- Bloomreach Engage is the email system that already sends the shop its copy of a test-ride request.
- The person who owns that shop campaign creates `Try Brompton Test Ride Customer Email` before release, with sender rides@brompton.com and display name Brompton.
- The template prints the `subject` parameter, hides Call store when the phone URL is empty (`call_store_url`), and shows no date.
- The same person publishes a version for every language the shop email already sends, including `fr` for France, `ja` for Japan, and `en_UK` for the United Kingdom and Global.
- When a version is missing, the website still sends the mapped language code and does not substitute `en_UK`.
- The template was not opened for this analysis.

### `integrations/src/testRide/types.ts`
- `TestRideCoonfiguration` at lines 31-36 gains `testRideCustomerEmailTemplateId` as a string.
- Add `TestRideAcknowledgementParams` with these fields.
  - `customerEmail`, `storeName`, `street`, `city`, `zipCode`, `country`, `phone`
  - `latitude`, `longitude`, `models`
  - `subject`, `heading`, `confirmationBody`
  - `whatToExpectContact`, `whatToExpectIdAndCard`, `whatToExpectSecurityHold`
  - `callStoreLabel`, `directionsLabel`
- `BookTestRideEmailParams` at lines 1-12 keeps its current fields.

### `integrations/src/testRide/testRideService.ts`
- Add `sendTestRideAcknowledgementEmail` and `validateTestRideAcknowledgementParams`.
- `sendBookTestRideEmail` at lines 61-101 and `validateBookTestRideEmailParams` at lines 247-268 stay as they are.
- `recepientEmail` keeps its spelling on `TransactionalEmailParams` at `integrations/src/service/types.ts` line 159. The value is the customer address.
- When `testRideCustomerEmailTemplateId` is empty, the method logs only `TestRideService/sendTestRideAcknowledgementEmail: missing template id`, sets the response status to 500, and returns `{ status: 500, is_valid: false }` without calling Engage.
- The post uses campaign name `Try Brompton Test Ride Customer Email`, the customer template id, a fresh `emailParams` object, and `recepientEmail`.
  - `subject`, `heading`, `models`
  - `lead`
  - `what_to_expect_contact`, `what_to_expect_id_and_card`, `what_to_expect_security_hold`
  - `call_store_label`, `directions_label`
  - `store` (`name`, `address`, `phone`)
  - `call_store_url`, `directions_url`
- The `triggerTransactionalEmail` call omits `language`, and `getLanguage` supplies the mapped code.
- `lead` replaces every `[store]` in `confirmationBody` with `storeName`.
- `subject` is the finished string from the page. That includes `Your test ride request` when the market value is blank.
- `models` is the string the page passed: `Any model`, or the chosen labels joined with a comma and a space. This service does not look up bikes.
- `store.address` trims `street`, `city`, `zipCode`, and `country`, drops a blank part, and joins the rest with a comma and a space.
- The method trims `phone` into `store.phone` and builds `call_store_url` as `tel:` plus that phone with the spaces removed.
- When `phone` is empty, both of those strings are empty, and `directions_url` still uses the coordinates.
- `directions_url` is `encodeURI` applied to `https://www.google.com/maps/dir/?api=1&destination=` plus `latitude`, a comma, and `longitude`.
- When `triggerTransactionalEmail` returns `is_valid` false, the method returns that object. A valid send returns `{ status: 200, is_valid: true }`.
- `validateTestRideAcknowledgementParams` uses Joi. It requires `customerEmail` to be an email and requires the other acknowledgement fields. `street`, `city`, `zipCode`, `country`, and `phone` may be empty strings. `.unknown(true)` allows an extra key.
- When validation fails, the method logs only `TestRideService/validateTestRideAcknowledgementParams validation error` and returns false.
- `getNextEnquiryId` stays uncalled, and the posted params have no enquiry id.
- This method uses the shop fields it was given and leaves `sf_results` on Find a Store.

### `integrations/src/testRide/index.ts`
- Export `sendTestRideAcknowledgementEmail` beside `sendTestRideEvent` at lines 11-13, awaiting `context.client` as that handler already does.
- `sendBookTestRideEmail` at lines 7-9 and `onCreate` at lines 21-61 keep their current handlers.

### `composables/useRandem/types/index.ts`
- `UseRandemErrors` at lines 30-34 gains `sendTestRideAcknowledgementEmail: Error`.
- `TestRideAcknowledgementParams` is repeated here with the same fields, the way `BookTestRideParams` already copies the shop email params.
- `UseRandemInterface` at lines 167-172 gains `sendTestRideAcknowledgementEmail`.
- `BookTestRideParams` at lines 95-106 and `phone` at line 62 keep their current definitions.
- The file keeps that local field list and does not import `integrations/src`.

### `composables/useRandem/index.ts`
- The new error key starts as `null` at lines 23-31.
- `sendTestRideAcknowledgementEmail` goes beside `sendBookTestRideEmail` at lines 127-141, and the return block at lines 170-180 includes it.
- When the call throws, or when `is_valid` is false, the catch calls `Logger.error` with `useRandem/sendTestRideAcknowledgementEmail` and no second argument, then sets only the new error key.
- The close check at `StoreFinderBTRF.vue` line 231 keeps reading `error.sendBookTestRideEmail`.
- When the BS-3804 submit handler exists, it calls this method after `sendBookTestRideEmail` returns `is_valid: true`.
- After that shop send has succeeded, a failed acknowledgement still lets the caller run `sendTestRideEvent` and open the BS-3807 panel.
- The request page stays on BS-3804. `StoreFinderBTRF.vue` keeps calling `sendBookTestRideEmail` and does not call `sendTestRideAcknowledgementEmail`.

### `middleware.config.js`
- `testRideCustomerEmailTemplateId` is set from `process.env.TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` beside line 279.
- The shop template id line keeps its current expression.
- The client `env` map in `nuxt.config.js` does not receive this variable, because this file reads `process.env` on the server.

### `.vuestorefrontcloud/docker/api.Dockerfile`
- `ARG TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` goes after line 59.
- `ENV TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID=${TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID}` goes after line 119.
- The shop `ARG` and `ENV` keep their current names.

### `.github/workflows/deploy-vue-storefront-cloud.yml`
- The build-arg list at line 327 and the env block at line 395 both gain the customer template id.
- The expression is `vars[format('{0}_TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID', needs.setup.outputs.instance)]`.
- The shop id is a `vars` entry, so this id is a `vars` entry too.

### `README.md`
- Name `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` beside line 141.
- That line names the server variable, with no client `NUXT_ENV_` alias beside it.

### `integrations/test/testRide/testRideService.spec.ts`
- This new file locks the customer recipient, the posted payload, a missing template id, a failed Engage result, and the absence of a counter call.
- Construct the service with `new TestRideService(config)`, because `getInstance` caches the first configuration for the process.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | One new send method with its own validation, the API method, the storefront wrapper, and unit tests. This is not a new page. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No screen and no Maps SDK. Directions reuses the coordinate link the shop page already builds. The email layout stays in Engage. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | A new template id beside the shop template id in the server config, the API image, and the deploy workflow, plus the Engage campaign parameters. The sentences themselves belong to BS-3812 (3.5 SP — per-market test-ride wording). |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | No shared store-list state. The existing shop-email method stays as it is, so the store-page form does not need a second isolation pass. |
| **Total → Tier** | **`2.5` → M** | |

- **Why this size**: The customer-visible change is one inbox message. The code is a second campaign on the send path the shop email already uses, with its own checks so a missing template id or a failed send is visible, and with deploy wiring so the API image actually receives that template id. A new page would be a larger story.
- **Sizing comparisons**: `BS-3662 (2.5 SP — Convert Login from popup to dedicated page: new page, new route, header change)` is the same total for a new page. This story matches that total because the send, the validation, the template id, and the tests travel together, while the request page that calls the send stays on `BS-3804 (4.0 SP — contact details and Send Request on the test-ride request page)`.
- **AI Agent Spec**: `.scratch/work/BS-3806/agent-tech-spec.md`

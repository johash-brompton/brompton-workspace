# `BS-3806` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: shop email (**sendBookTestRideEmail**), acknowledgement (**sendTestRideAcknowledgementEmail**), customer template id (**testRideCustomerEmailTemplateId**), shop template id, Engage campaign (`Try Brompton Test Ride Customer Email`), BS-3807 panel.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

> ⛔ **ON HOLD (10 Nov 2026). Do not paste the block below into Jira yet.** It describes Option B, a second customer email from the website. Bloomreach Engage scenarios already send customers a test ride confirmation in nine markets, so this block would add a duplicate. Product chooses between keeping that email (Option A, recommended) and replacing it (Option B) in Q1 of `po-questions.md`. Rewrite this block with `/technical-analysis BS-3806` once Q1 is answered.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach Engage
- These changes land once BS-3805 is merged.
- A `Try Brompton Test Ride Customer Email` campaign will have to be created before release by the person who owns the shop campaign, with sender rides@brompton.com and display name Brompton
  - The template should print the `subject` parameter and show no date
  - Call store should be hidden when `call_store_url` is empty
- A template version should be published for every language the shop email already sends, including `fr` for France, `ja` for Japan, and `en_UK` for the United Kingdom and Global
- **Assumption**: The template was not opened for this analysis. A missing language version stays a miss, because the website sends the mapped language code and does not substitute `en_UK`.

### integrations\src\testRide\types.ts
- **testRideCustomerEmailTemplateId** should be added as a string to **TestRideCoonfiguration** between lines 31 and 36
- A **TestRideAcknowledgementParams** interface should be added with these fields:
  - `customerEmail`, `storeName`, `street`, `city`, `zipCode`, `country`, `phone`, `latitude`, `longitude`
  - `models`, `subject`, `heading`, `confirmationBody`
  - `whatToExpectContact`, `whatToExpectIdAndCard`, `whatToExpectSecurityHold`, `callStoreLabel`, `directionsLabel`
- **BookTestRideEmailParams** will have to be maintained as-is

### integrations\src\testRide\testRideService.ts
- **sendTestRideAcknowledgementEmail** and **validateTestRideAcknowledgementParams** should be added
- When the customer template id is empty, the acknowledgement should log only `TestRideService/sendTestRideAcknowledgementEmail: missing template id`, set the response status to 500, and return `{ status: 500, is_valid: false }` without calling Engage
- **triggerTransactionalEmail** should be called with the campaign name `Try Brompton Test Ride Customer Email`, the customer template id, and no `language`, so **getLanguage** supplies the mapped code
  - The customer address should be passed as `recepientEmail`, the spelling from line 159 of `integrations/src/service/types.ts`
- A fresh `emailParams` object should be posted with these keys:
  - `subject`, `heading`, `models`, `lead`
  - `what_to_expect_contact`, `what_to_expect_id_and_card`, `what_to_expect_security_hold`, `call_store_label`, `directions_label`
  - `store` (`name`, `address`, `phone`), `call_store_url`, `directions_url`
- `lead` should replace every `[store]` in **confirmationBody** with **storeName**
- `subject` and `models` should be passed as the finished strings from the page
  - `subject` is `Your test ride request` when the market value is blank
  - `models` is `Any model`, or the chosen labels joined with a comma and a space
- `store.address` should trim `street`, `city`, `zipCode`, and `country`, drop a blank part, and join the rest with a comma and a space
- `phone` should be trimmed into `store.phone`, and `call_store_url` should be `tel:` plus that phone with the spaces removed
  - When `phone` is empty, both strings are empty and `directions_url` still uses the coordinates
- `directions_url` should be `encodeURI` applied to `https://www.google.com/maps/dir/?api=1&destination=` plus `latitude`, a comma, and `longitude`
- When **triggerTransactionalEmail** returns `is_valid` false, that object should be returned, and a valid send should return `{ status: 200, is_valid: true }`
- **validateTestRideAcknowledgementParams** should use Joi to require `customerEmail` as an email and every other acknowledgement field
  - `street`, `city`, `zipCode`, `country`, and `phone` may be empty strings, and `.unknown(true)` allows an extra key
  - On failure it should log only `TestRideService/validateTestRideAcknowledgementParams validation error` and return false
- **getNextEnquiryId** should not be called from the acknowledgement, so the posted params carry no enquiry id
- **sendBookTestRideEmail**, **validateBookTestRideEmailParams**, and `sf_results` on Find a Store will have to be maintained as-is

### integrations\src\testRide\index.ts
- **sendTestRideAcknowledgementEmail** should be exported beside **sendTestRideEvent** in lines 11 to 13, awaiting `context.client` the way that handler does
- **sendBookTestRideEmail** and **onCreate** will have to be maintained as-is

### composables\useRandem\types\index.ts
- `sendTestRideAcknowledgementEmail: Error` should be added to **UseRandemErrors** between lines 30 and 34
- **TestRideAcknowledgementParams** should be repeated here with the same fields, the way **BookTestRideParams** copies the shop email params, with no import from `integrations/src`
- **sendTestRideAcknowledgementEmail** should be added to **UseRandemInterface** between lines 167 and 172
- **BookTestRideParams** and the `phone` field will have to be maintained as-is

### composables\useRandem\index.ts
- The new error key should start as `null` between lines 23 and 31
- **sendTestRideAcknowledgementEmail** should be added beside **sendBookTestRideEmail** between lines 127 and 141, and returned from the block between lines 170 and 180
- When the call throws, or `is_valid` is false, the catch should call **Logger.error** with `useRandem/sendTestRideAcknowledgementEmail` and no second argument, then set only the new error key
- **Assumption**: The BS-3804 submit handler calls the acknowledgement only after the shop email returns `is_valid: true`, and a failed acknowledgement still lets it run **sendTestRideEvent** and open the BS-3807 panel. If this story merges first, the acknowledgement is exported and no page calls it yet.
- **StoreFinderBTRF.vue**, its close check on `error.sendBookTestRideEmail`, and its single call to the shop email will have to be maintained as-is

### middleware.config.js
- **testRideCustomerEmailTemplateId** should be set from `process.env.TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` beside line 279
- The shop template id line and the client `env` map in **nuxt.config.js** will have to be maintained as-is

### .vuestorefrontcloud\docker\api.Dockerfile
- `ARG TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` should be added after line 59
- `ENV TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID=${TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID}` should be added after line 119
- The shop `ARG` and `ENV` names will have to be maintained as-is

### .github\workflows\deploy-vue-storefront-cloud.yml
- The customer template id should be added as a `vars` entry, like the shop id, to the build-arg list in line 327 and the env block in line 395
  - The expression is `vars[format('{0}_TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID', needs.setup.outputs.instance)]`
- The shop template id expression will have to be maintained as-is

### README.md
- `TEST_RIDE_CUSTOMER_EMAIL_TEMPLATE_ID` should be listed beside line 141 as a server variable, with no client `NUXT_ENV_` alias

### integrations\test\testRide\testRideService.spec.ts
- This new file should construct the service with `new TestRideService(config)`, because **getInstance** caches the first configuration for the process
- A test can be added that checks a full UK request posts the campaign name, the customer template id, the customer address as `recepientEmail`, and no `language`
  - `lead` is `Covent Garden will contact you shortly.` and `call_store_url` is `tel:02079460958`
- A test can be added that checks a blank `zipCode` is dropped from `store.address` and `models` `C Line, P Line` is posted as given
- A test can be added that checks an empty `phone` empties `store.phone` and `call_store_url`, keeps `directions_url`, and posts no date, enquiry id, or shop email
- A test can be added that checks a failed Engage result is returned to the caller
- A test can be added that checks an empty customer template id skips Engage and returns `{ status: 500, is_valid: false }`
- A test can be added that checks an invalid `customerEmail` skips Engage and logs only the fixed validation string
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

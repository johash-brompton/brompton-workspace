# `BS-3807` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: sheet (**TestRideConfirmation**), shop email, payload (**TestRideConfirmationPayload**), return path, Call store, Email store, Directions, availability sentence, contact section (**TestRideRequestContact**), form path (`/find-a-store/test-ride`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### composables\useUiState\index.ts
- These changes land once BS-3805 is merged and BS-3801 has wired `testRideFormConfig` into the loader.
- **isTestRideConfirmationOpen**, **testRideConfirmation**, and **testRideConfirmationReturnPath** should be added to the `reactive` object between lines 4 and 21, with the sheet starting closed
- **rememberTestRideConfirmationReturn**, **presentTestRideConfirmation**, and **hideTestRideConfirmation** should be added and returned beside lines 155 to 157
  - **rememberTestRideConfirmationReturn** should store `from.fullPath` only when `from.name` is set and `from.path` is not the form path, and `null` otherwise
  - **presentTestRideConfirmation** should store the payload, open the sheet, return the saved path, and clear it so the next call returns `null`
  - **hideTestRideConfirmation** should set the flag false and the payload to `null` without writing storage, so a reload starts with the sheet closed
- **Assumption**: If this story merges before BS-3801 and BS-3804, the sheet and these functions ship and nothing opens the sheet yet. The return hook and the emit land with those files.
- **showBookTestRideForm**, **hideBookTestRideForm**, and every function already returned will have to be maintained as-is

### composables\useUiState\types\index.ts
- **TestRideConfirmationPayload** should be added, together with the three methods on **UseUiStateInterface**
  - `storeName`, `street`, `city`, `zipCode`, `country`, `phone`, and `emailAddress`
  - `latitude`, `longitude`, and `models`
  - The customer's name, email, and phone should not be on the payload
- The existing members will have to be maintained as-is

### layouts\default.vue
- The sheet should be imported, mounted next to **ViewCartDetailsModal** in line 11, and registered in `components` between lines 74 and 81
- The other modals, the `customer` dataLayer push, and *useAsync* will have to be maintained as-is

### pages\TestRide\TestRide.vue
- This file is created by BS-3801, so these changes land once that story is merged.
- **beforeRouteEnter** should call **rememberTestRideConfirmationReturn** only when `process.client` is true, so server render leaves the return path unset
- On `request-sent`, a payload should be built from the shop and the model string on the page and passed to **presentTestRideConfirmation**, and **router.push** should be called when it returns a path
- The hero, the three sections, and Find a Store search on its own page will have to be maintained as-is

### components\brompton\molecules\TestRideRequestContact\TestRideRequestContact.vue
- This file is created by BS-3804, so these changes land once that story is merged.
- Inside `if (emailResponse?.is_valid)`, after **sendTestRideEvent**, `request-sent` should be emitted
  - When `is_valid` is false, the customer stays on the form with the typed details and the sheet stays closed
- **Assumption**: BS-3804 names this file **TestRideRequestContact.vue**. If it uses another filename, the emit goes on that file and no second contact component is created.
- Validation, the terms, the phone rules, the **sendTestRideEvent** arguments, and the **StoreFinderBTRF.vue** submit path will have to be maintained as-is

### components\brompton\organisms\TestRideConfirmation\links.ts
- This new file should export **showAvailabilityMessage**, which returns true when the trimmed model string has text and is not exactly `Any model`, the BS-3802 **ANY_MODEL_LABEL**
- **testRidePhoneLink** should return `tel:` with the spaces removed, and `null` for a blank phone
- **testRideEmailLink** should return `mailto:` and the shop email with no query string, and `null` for a blank email
- **testRideDirectionsUrl** should build `https://www.google.com/maps/dir/?api=1&destination=` from `latitude,longitude` when both are finite
  - Otherwise the destination should be street, city, zip code, and country, in the order **StoreFinderDetails.vue** uses
  - `0` is a finite coordinate and is sent
- **confirmationBody** should replace the first `[store]` with the shop name, and return the sentence as stored when the marker is absent
- **CONFIRMATION_MAX_HEIGHT** should be the string `80vh`

### components\brompton\organisms\TestRideConfirmation\TestRideConfirmation.vue
- A new component should render **SfBottomModal** with class `test-ride-confirmation`, open while **isTestRideConfirmationOpen** is true
- `--confirmation-max-height` should be bound to **CONFIRMATION_MAX_HEIGHT**, so the container caps at that height, the close control stays pinned, and `test-ride-confirmation__body` scrolls
- `z-index: 4` should be set on `test-ride-confirmation` alone, so the country picker keeps its own stacking
- The close cross should sit at the top right on every width, with the mobile close slot left empty, and close should call **hideTestRideConfirmation**
- Call store should be a **BrLink** with `test-ride-confirmation__call` and `smartphone-only`, shown when the phone link exists
  - Email store uses `test-ride-confirmation__email` and `desktop-only` from 1024 pixels
  - Directions uses `test-ride-confirmation__directions` at both widths and opens in a new tab
- The three links should call **buildCtaClickEvent** with `call store`, `email store`, or `directions` as the only argument, and close should push no click event
- `no-scroll` should be added on `document.body` while the sheet is open, and removed on close only when **isCountrySelectorModalOpen** is false
- The shop name, the address line, and the models should be shown, with the title, the contact line, and the button labels printed as text and no `v-html`, and the What to expect list the one place `v-html` is used
- Currently `testRideFormConfig` is not in the loader on `0a068e28`, so the heading and list should be read from it with optional chaining once BS-3801 adds it:
  - `confirmBodyHeading` should be the What to expect heading, with `What to expect` as the inline fallback
  - `whatToExpectItems` should be the sanitized HTML the loader already cleaned with the package defaults (BS-3801 D15, so `<p>` and headings can arrive besides `ul` and `li`), bound with `v-html`, with the three code lines as the inline fallback
- `availabilityMessage`, `callStoreLabel`, `emailStoreLabel`, and `directionsLabel` have no sheet row, so they should stay code text. `confirmationHeading`, `confirmationBody` and the summary lines are `$t` keys with the sheet v1.9 values (BS-3812 C6, 3 Dec 2026), and the helper shape awaits the developer (grill-log P1)
- `availabilityMessage` should show when **showAvailabilityMessage** is true

### components\brompton\organisms\TestRideConfirmation\links.spec.ts
- A test can be added to this new spec that checks **showAvailabilityMessage** is true for `C Line, Electric C Line` and false for `Any model`, a blank string, and an empty string
- A test can be added that checks **testRidePhoneLink** returns `tel:02079460958` for `020 7946 0958` and `null` for a blank phone
- A test can be added that checks **testRideEmailLink** returns `mailto:` with no `?`, and `null` for a blank email
- A test can be added that checks **testRideDirectionsUrl** contains `destination=51.5,-0.12`, and that null coordinates fall back to `High, London, E1, UK` with no `null`
- A test can be added that checks **confirmationBody** returns `Covent Garden will contact you shortly.` and **CONFIRMATION_MAX_HEIGHT** is `80vh`

### tests\unit\composables\useUiState\confirmation.spec.ts
- This new spec should call **hideTestRideConfirmation** and reset the return path before each test, because the module-level `reactive` state survives between tests
- A test can be added that checks a previous route with no name returns `null` and opens the sheet
- A test can be added that checks `/find-a-store?view=map` is returned on the first present and `null` on the second
- A test can be added that checks the form path itself returns `null`
- A test can be added that checks **hideTestRideConfirmation** closes the sheet and clears the payload

### components\brompton\organisms\TestRideConfirmation\TestRideConfirmation.spec.ts
- A test can be added to this new spec that checks a `C Line` payload for Covent Garden shows the availability sentence and `Covent Garden will contact you shortly.`
  - The call link has `smartphone-only` and `tel:02079460958`, and the email link has `desktop-only` and no `?`
- A test can be added that checks an `Any model` payload hides the availability sentence and still shows `Any model`
- A test can be added that checks an empty `phone` renders no `test-ride-confirmation__call`
- A test can be added that checks the open sheet has `80vh` in its root style, no `Cancel` text, and a `.sf-bottom-modal__close` that closes the sheet
- A test can be added that checks a call link click pushes `{ event: 'cta_click', click_name: 'call store' }` with no `dealer_email`, `hashed_em`, or `hashed_phone_no`
- A manual check is needed in a browser below and from 1024 pixels that Call store and Email store swap
  - The close control should stay pinned while the sheet scrolls, and a refresh should leave the sheet closed

### pages\TestRide\TestRide.spec.ts
- This file is created by BS-3801, so these changes land once that story is merged.
- A test can be added that checks **beforeRouteEnter** with `process.client` false leaves **presentTestRideConfirmation** returning `null`
- A test can be added that checks a `store-finder` previous route and a `request-sent` emit call **router.push** with `/find-a-store` and open the sheet
- A test can be added that checks a previous route with no name opens the sheet without calling **router.push**

### components\brompton\molecules\TestRideRequestContact\TestRideRequestContact.spec.ts
- A test can be added that checks the component emits `request-sent` when the shop email resolves `{ is_valid: true }`
- A test can be added that checks the component does not emit `request-sent` when the shop email resolves `{ is_valid: false }`
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | One confirmation sheet, an in-memory flag on the existing UI state, and a short return hook on the request page. That is a few files of moderate logic. The page shell is BS-3801, and the shop email is BS-3805. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | The sheet height, the scrolling body, the pinned close control, and the 1024px swap between Call store and Email store. Directions reuse a link. There is no new map SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | The sheet reads two fields of the `testRideFormConfig` group (`confirmBodyHeading` and `whatToExpectItems`) that BS-3812 delivered and BS-3801 wires. This story does not add a settings group. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The flag lives in the existing in-memory UI state, which a full load rebuilds. The shop-card panel's open and close functions stay as they are. |
| **Total → Tier** | **`3.0` → `M`** | |

- **Why this size**: The customer-facing work is one sheet on the page they return to, with a phone button below 1024 pixels and an email button from that width, plus the sentences each shop can edit. The form page and the shop email are already sized on their own stories.
- **Sizing comparisons**: `BS-3662 (2.5 SP — converting Login from a popup into its own page)` is the finished story nearest this shape, a customer layer on an existing journey. This sheet is half a point higher because of the two contact buttons and the market sentences. `BS-3431 (2.0 SP — logic for list page component display)` is the smaller finished logic anchor. `BS-3801 (3.0 SP — test-ride request page shell)` is the page this sheet returns to. It has not shipped, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3807/agent-tech-spec.md`

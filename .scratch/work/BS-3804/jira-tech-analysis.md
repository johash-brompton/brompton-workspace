# BS-3804 — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: `L` — Dev Total SPs `4.0` (new form section, a shared server-validation change, and an Engage profile field).
> **Names**: contact section (**TestRideRequestContact**), request page (`pages/TestRide/TestRide.vue`), Send Request button (`#test-ride-submit`), terms box, terms panel (**SfModal** with `termsSheetBody`), marketing box, dialling code (**diallingCodes.ts**), shop email (**sendBookTestRideEmail**), profile event (**sendTestRideEvent**), store-page overlay (**StoreFinderBTRF.vue**).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### pages\TestRide\TestRide.vue
- This file is created by BS-3801, so these changes land once that story, BS-3802, BS-3803, and BS-3812 are merged.
- **TestRideRequestContact** should be mounted inside `#test-ride-contact`, under the section heading the page already renders
- The `#test-ride-submit` click should call the contact section's submit handler through a component ref, because BS-3801 keeps that button as the last child of the page root
- `#test-ride-submit` should be disabled only while a request is being sent, because the customer has to be able to press it on an incomplete form to see the highlighted fields
- The BS-3802 model field, the BS-3803 shop selection, and `#test-ride-submit` as the last child of the page root will have to be maintained as-is

### integrations\src\testRide\testRideService.ts
- Currently `testRideDate` and `testRideTime` are `Joi.string().required()` in lines 257 and 258 of **validateBookTestRideEmailParams**, so both should become `Joi.string().allow('').optional()`
  - The store-page overlay still sends both values, so it passes the looser check
- `bike_type: params.bikeType` should be added to the `update-customer-properties` properties between lines 124 and 129
- The **getNextEnquiryId** order, the optional `phoneNumber` rule, the consent categories and country, and `bike_type` on the enquiry event will have to be maintained as-is

### components\brompton\molecules\TestRideRequestContact\TestRideRequestContact.vue
- A new component should render First name, Last name, Email, and Phone, a required terms checkbox, and an optional marketing checkbox
- The inputs should carry `autocomplete` values `given-name`, `family-name`, `email`, and `tel`, with no `autocomplete="off"` on the form
- The phone should start with the dialling code from **diallingCodes.ts** for the storefront's default-centre country, and the customer can change it
- The labels, the field errors, and the terms checkbox label should be read with *useTestRideCopy*, with no second fallback in this component
- The marketing checkbox should reuse **marketingSignUpCheckboxLabel**, not **termsAndConditionsCheckboxLabel**
- The terms link should open an **SfModal** with `termsSheetBody`
  - An empty `termsSheetBody` opens an empty panel and still lets the customer tick the box
- The submit handler should mark every empty or invalid field and an unticked terms box, scroll to the first with **getElementScrollPosition**, and send nothing
- The submit handler should read the shop from `selectedStore` (BS-3803 contract `C3`) and send nothing when it is `null`, and the shop's `emailAddress` should reach **sendBookTestRideEmail** without being rendered, logged, or pushed to `dataLayer`
- A valid submit should call **sendBookTestRideEmail**, then **sendTestRideEvent** only when the result has `is_valid: true`, with the BS-3802 model string as `bikeType`
- No analytics event should be pushed from this section, because BS-3813 owns the page event
- **StoreFinderBTRF.vue**, its date and time fields, its disabled Send button, and account registration's terms label will have to be maintained as-is

### components\brompton\molecules\TestRideRequestContact\diallingCodes.ts
- A new file should map each storefront's default-centre ISO country, read from **storeFinderDefaultLocations**, to a dialling code
  - `BE` +32, `FR` +33, `DE` +49, `IT` +39, `JP` +81, and `NL` +31
  - `SG` +65, `ES` +34, `US` +1, and `GB` +44, which covers the United Kingdom and Global

### integrations\test\testRide\testRideService.spec.ts
- A test can be added to this new spec that checks empty `testRideDate` and `testRideTime` pass **validateBookTestRideEmailParams**, and non-empty values still pass
- A test can be added that checks the customer-properties command includes `bike_type`, and the enquiry event still does

### components\brompton\molecules\TestRideRequestContact\TestRideRequestContact.spec.ts
- A test can be added to this new spec that checks the phone starts with `+44` on the United Kingdom and Global, `+49` on Germany, `+81` on Japan, and `+1` on the United States
- A test can be added that checks an unticked terms box is marked invalid and no send call fires
- A test can be added that checks every invalid field is marked, **getElementScrollPosition** targets the first, and the API is not called
- A test can be added that checks the four `autocomplete` values and no `autocomplete="off"` on the form
- A test can be added that checks the terms link opens **SfModal** with `termsSheetBody`, and an empty body opens an empty panel with *useLogger* mocked
- A test can be added that checks a valid send passes `C Line, Electric C Line` as `bikeType`
- A manual check is needed in a browser that the store-page test-ride overlay still sends with its date and time fields

### pages\TestRide\TestRide.spec.ts
- A test can be added to the page spec BS-3801 creates that checks `#test-ride-submit` has no `disabled` attribute on an empty form and gets it only while a request is being sent
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | New "Your contact details" section component on the BS-3801 page, plus a small Joi schema change and a profile-property addition in `integrations/src/testRide/testRideService.ts`, plus a fixed dialling-code map. Three to five files with moderate validation and send logic. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | Terms panel via the existing `SfModal`, scroll-to-first-error via `getElementScrollPosition` (`helpers/ui-helpers.ts:31-38`), validation states, and the phone field with a dialling-code prefix. No Maps/Places SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | Reads the BS-3812 Bloomreach config keys (labels, phone error, `termsSheetBody`) and adds `bike_type` to the Engage customer-profile command (`testRideService.ts:124-129`). |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | The shared `testRideService.ts` Joi schema and profile command also serve the shop-page overlay; the Joi change (`testRideDate`/`testRideTime` allow empty) must leave the overlay's success path unchanged. |
| **Total → Tier** | **`4.0` → `L`** | |

- **Why this size**: This is a full contact section with required and optional fields, a dialling-code default per market, a terms panel, send-time validation that scrolls to the first error, and two shared-service changes (a relaxed server check and a new profile field). The work spans a new component, the page it lives on, the market-copy config, and the shared test-ride send service, which pushes it to the 4.0 band and Tier L even though it is a single repository.
- **Sizing comparisons**: `BS-3813 (1.0 SP — single new analytics event, no form)` is deliberately smaller and shows how much the contact fields, validation, and server change add on top. `BS-3801 (2.5-class SP — builds the request page shell this section drops into)` is the sibling page shell this story fills, named only to place the work, not as the size anchor. `BS-3429 (5.5 SP — Store Finder Google Maps and marker vertical slice)` sits above this one because it added a browser mapping SDK, which this story does not.
- **AI Agent Spec**: `.scratch/work/BS-3804/agent-tech-spec.md`

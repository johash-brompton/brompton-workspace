# `BS-3812` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: `testRideConfig` group, blank-key sentence (UK English value in **TEST_RIDE_COPY_DEFAULTS**), reader (*useTestRideCopy*), loader (*useBloomreachVsfConfig*), Pinia store (**BloomreachVsfConfigStoreState**), terms body (`termsSheetBody`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach
- An optional `testRideConfig` group will have to be added to the `vue-storefront/config` channel document each shop loads, and each value below is the blank-key sentence the website ships in UK English
  - Every key is a string, stored as HTML (like `termsAndConditionsCheckboxLabel`) or as a rich-text object with a string `value`
- `ctaLabel`, `barCopy`, and `inlineCardHeading` share "Test ride a Brompton". `minimisedTabLabel` is "Test ride". `sendRequestLabel` is "Send Request".
- `inlineCardBody` and `formIntro` share "Submit this form and the store will contact you to schedule an appointment."
- `formHeading` is "Try a Brompton". `modelSectionHeading` is "Which model(s) do you want to try?". `storeSectionHeading` is "Select your closest store". `contactSectionHeading` is "Your contact details".
- `modelFieldLabel` is "Model", and `anyModelLabel` is "Any model".
- `firstNameLabel` is "First name", and `firstNameError` is "Enter your first name". `lastNameLabel` is "Last name", and `lastNameError` is "Enter your last name".
- `emailLabel` is "Email", and `emailError` is "Enter a valid email address". `phoneLabel` is "Phone", and `phoneError` is "Enter your phone number".
- `termsCheckboxLabel` is "I agree to the test ride terms and conditions".
- `showingLocationsNear` is "Showing locations near [area]", and `confirmationBody` is "[store] will contact you shortly."
- `locationNotFoundMessage` is "We could not find that location. Check it and try again."
- `loadMoreStoresLabel` is "Load more stores". `findAStoreLinkLabel` is "Find a store". `notAvailableMessage` is "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". BS-3803 shows it when the BS-3799 shop helper returns an empty list after a successful nearby search.
- `whatToExpectStoreWillContact` is "The store will contact you." `whatToExpectIdAndCard` is "Bring photo ID and a card." `whatToExpectSecurityHold` is "Some stores require a security hold."
- `confirmationHeading` is "Request sent!"
- `availabilityMessage` is "Availability may vary. Please call to confirm for specific models."
- `callStoreLabel` is "Call store". `emailStoreLabel` is "Email store". `directionsLabel` is "Directions".
- `acknowledgementSubject` is "Your test ride request". BS-3806 reads that subject when it sends the customer email.
- **Assumption**: The key names and sentences above are the working set until David Tidy supplies the final field names, wording, and translations (his comment of 4 Nov 2026). A rename touches the type, the defaults, and the reader spec only. Translations are Bloomreach content on each shop's channel.
- **Assumption**: `termsSheetBody` ships as an empty string, because Legal has not published the security-hold clause and the privacy policy link. The reader returns it and logs `testRideConfig.termsSheetBody`.

### types\bloomreach\VueStorefrontConfigBR.ts
- **VueStorefrontTestRideConfigBR** should be added with every catalogue key typed as `string`
- An optional **testRideConfig** should be added to **VueStorefrontConfigBR** between lines 125 and 135
- The nine required sections, the re-export in `types/bloomreach/index.ts`, and the **heroImage** and **heroImageAltText** fields BS-3801 adds will have to be maintained as-is

### stores\bloomreachVsfConfig.ts
- **testRideConfig** should be added to **BloomreachVsfConfigStoreState** between lines 14 and 24, typed as `VueStorefrontTestRideConfigBR | null`, and set to `null` between lines 27 and 36
- The getters, including **marketingSignUpCheckboxLabel** and **termsAndConditionsCheckboxLabel**, will have to be maintained as-is, with no getter for the test-ride keys

### composables\useBloomreachVsfConfig\index.ts
- **testRideConfig** should be added to the **storeToRefs** list between lines 24 and 34
- After line 69, a sanitized object should be stored when `document.testRideConfig` is a non-null object, and `null` when the group is absent
  - A key missing from a present group should be stored as `''`, without throwing
- Each key should pass through **sanitizeHtmlValue**, so a `<script>` is removed from the terms body and an allowed link is kept
  - A string should be sanitized as written, and an object with a string `value` should contribute that string
  - Any other shape should be stored as `''`
- **Assumption**: Bloomreach was not called live, so the loader accepts both a string and a rich-text `value`.
- These will have to be maintained as-is:
  - The single **axios.get** for the current channel, including `GLOBAL_BR_CHANNEL` on Global, and the assignments for header, product, registration, and checkout login
  - **sanitizeHtmlValue** as a private helper, with its allow-list of `b`, `i`, `em`, `strong`, and `a` with `href` and `target`
  - The 502 and 503 **Logger.warn** path, and the mock in `tests/__mocks__/bloomreachVsfConfig.mock.ts`

### composables\index.ts
- *useTestRideCopy* should be re-exported beside the export in line 30
- The existing exports will have to be maintained as-is

### composables\useTestRideCopy\index.ts
- This new composable should export **TEST_RIDE_COPY_DEFAULTS**, **resolveTestRideCopy**, *useTestRideCopy*, and **resetLoggedTestRideCopyKeys**
- **TEST_RIDE_COPY_DEFAULTS** should hold the blank-key sentences listed under Bloomreach
- **text(key)** should read **testRideConfig** from **useBloomreachVsfConfigStore** and return the stored value when it has non-whitespace text, without calling **Logger.error**
- A blank string, whitespace, a missing key, or a null group should return the blank-key sentence and call **Logger.error** with `testRideConfig.` plus the key name and no other argument
  - A module-level `Set` should record the key, so a later call in the same JavaScript context skips the log
  - Server render and the browser each keep their own set
  - **Logger.error** is used because production prints it and drops **Logger.warn**
- `[area]` in `showingLocationsNear` and `[store]` in `confirmationBody` should be returned in the sentence for BS-3803 and BS-3807 to replace
- **StoreFinderBTRF.vue** and its `$t` labels will have to be maintained as-is, so the French shop still shows French field labels and the marketing tick reads **marketingSignUpCheckboxLabel**

### tests\unit\composables\useBloomreachVsfConfig\load.spec.ts
- A test can be added that checks a document without **testRideConfig** stores `null`, calls **axios.get** once, and keeps the existing assertions passing
- A test can be added that checks a `<script>` is removed from `termsSheetBody`, the anchor is kept, and a rich-text `formIntro` is stored as `<b>Hello</b>`
- A test can be added that checks a rejected request sets `error.value.load` and leaves the store sections `null`

### tests\unit\composables\useTestRideCopy\read.spec.ts
- This new spec should mock `~/composables/useLogger`, because `NODE_ENV=test` maps the logger to `none`, and call **resetLoggedTestRideCopyKeys** before each case
- A test can be added that checks a filled `ctaLabel` such as `Ride this week` is returned as stored and **Logger.error** is not called
- A test can be added that checks a blank `formHeading` returns "Try a Brompton" and logs `testRideConfig.formHeading` once, with no second log on a later read
- A test can be added that checks an empty `termsSheetBody` returns `''` and logs `testRideConfig.termsSheetBody` once
- A test can be added that checks a blank `notAvailableMessage` returns the 300-mile sentence from the BS-3799 acceptance criteria and logs `testRideConfig.notAvailableMessage` once
- A test can be added that checks blank `showingLocationsNear` and `confirmationBody` return their sentences with `[area]` and `[store]` still in place
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | Settings type, Pinia field, guarded assignment inside the existing loader, one reader with UK English constants, and two Jest specs. That is a few files of moderate logic, short of a new page shell. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. Sibling stories draw the bar, card, form, and confirmation. |
| CMS / External (`cmsAndExternalSp`) | `1.0` | One large sentence catalogue on the existing Bloomreach document `vue-storefront/config`. No new API and no Engage template edit. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | `load()` runs inside `useAsync` on the default layout for every normal page. A missing group must not disturb header, product, registration, or checkout login. |
| **Total → Tier** | **`3.5` → `M`** | |

- **Why this size**: The work is the sentence catalogue and a reader in front of the settings the site already loads. The screens that display the sentences belong to the sibling stories. The extra half point is the shared loader, which leaves the header and checkout sentences in place when the document omits the group.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` is the nearer finished shape for a contained logic change, and this story is larger because of the sentence catalogue and the shared loader. `BS-3801 (3.0 SP — test-ride request page shell)` is the page that reads this group, and it is named only to show which screen consumes the heading, the intro, and the section headings.
- **AI Agent Spec**: `.scratch/work/BS-3812/agent-tech-spec.md`

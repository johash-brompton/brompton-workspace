# `BS-3812` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.5` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
Add `testRideConfig` to each shop's `vue-storefront/config` document in Bloomreach, the content system that holds that shop's sentences, so an editor can change the new test-ride wording without a website release. A blank key shows the UK English sentence shipped with the website, and `useTestRideCopy` logs that key.

---

### Bloomreach
- Editors add an optional `testRideConfig` group on the channel document that shop already loads.
- Every key is a string. A long sentence may arrive as HTML, which is how `termsAndConditionsCheckboxLabel` is stored, or as a rich-text object with a string `value`.
- The blank-key sentence for `ctaLabel`, `barCopy`, and `inlineCardHeading` is "Test ride a Brompton". `minimisedTabLabel` is "Test ride". `sendRequestLabel` is "Send Request".
- `inlineCardBody` and `formIntro` share "Submit this form and the store will contact you to schedule an appointment."
- `formHeading` is "Try a Brompton". `modelSectionHeading` is "Models". `storeSectionHeading` is "Closest store". `contactSectionHeading` is "Your contact details".
- `modelFieldLabel` is "Model", and `anyModelLabel` is "Any model".
- `firstNameLabel` is "First name", and `firstNameError` is "Enter your first name". `lastNameLabel` is "Last name", and `lastNameError` is "Enter your last name".
- `emailLabel` is "Email", and `emailError` is "Enter a valid email address". `phoneLabel` is "Phone", and `phoneError` is "Enter your phone number".
- `termsCheckboxLabel` is "I agree to the test ride terms and conditions".
- `termsSheetBody` stays an empty string until Legal publishes the security-hold clause and the privacy policy link. That empty value is the specified state: the reader returns it and logs `testRideConfig.termsSheetBody`.
- `showingLocationsNear` is "Showing locations near [area]", and `confirmationBody` is "[store] will contact you shortly."
- `locationNotFoundMessage` is "We could not find that location. Check it and try again."
- `loadMoreStoresLabel` is "Load more stores". `findAStoreLinkLabel` is "Find a store". `notAvailableMessage` is "Test rides are not available in this market." BS-3799 chooses when the customer sees that sentence.
- `whatToExpectStoreWillContact` is "The store will contact you." `whatToExpectIdAndCard` is "Bring photo ID and a card." `whatToExpectSecurityHold` is "Some stores require a security hold."
- `confirmationHeading` is "Request sent!"
- `availabilityMessage` is "Availability may vary. Please call to confirm for specific models."
- `callStoreLabel` is "Call store". `emailStoreLabel` is "Email store". `directionsLabel` is "Directions".
- `acknowledgementSubject` is "Your test ride request". BS-3806 reads that subject when it sends the customer email. Bloomreach Engage, the system that sends that email, keeps its template.

### `types/bloomreach/VueStorefrontConfigBR.ts`
- The nine existing sections on `VueStorefrontConfigBR` stay required at lines 125-135.
- Add `VueStorefrontTestRideConfigBR` with every catalogue key typed as `string`, and add optional `testRideConfig` on that interface.
- `types/bloomreach/index.ts` already re-exports this file at line 12. `VueStorefrontHeaderConfigBR` ends at line 123.
- BS-3801 adds `heroImage` and `heroImageAltText` on this interface in that story.

### `stores/bloomreachVsfConfig.ts`
- Pinia, the in-memory store the pages read, gains `testRideConfig` on `BloomreachVsfConfigStoreState` at lines 14-24, typed as `VueStorefrontTestRideConfigBR | null`.
- Lines 27-36 set that field to `null`.
- Getters at lines 38-49 stay on their current fields. `marketingSignUpCheckboxLabel` remains at line 39, and `termsAndConditionsCheckboxLabel` remains at line 40. The test-ride keys have no getter here, because `useTestRideCopy` reads them.

### `composables/useBloomreachVsfConfig/index.ts`
- One `axios.get` at lines 45-47 still requests `vue-storefront/config` for the current channel, including `GLOBAL_BR_CHANNEL` on Global. The reader fills a blank key from the UK English constants, so `load()` makes no second document request.
- The `storeToRefs` list at lines 24-34 gains `testRideConfig`.
- After line 69, store a sanitized object when `document.testRideConfig` is a non-null object, and store `null` when the group is absent.
- The assignments at lines 53-69 stay byte-for-byte, so header, product, registration, and checkout login keep the sentences they read today.
- `sanitizeHtmlValue` stays private at lines 10-18. The allow-list remains `b`, `i`, `em`, `strong`, and `a` with `href` and `target`. That helper removes a `<script>` from the terms body and keeps an allowed link.
- The loader sanitizes a string as written. An object with a string `value` contributes that string, matching `types/bloomreach/RichTextEditorBR.ts` lines 1-4 and the `.value` read at `pages/BikeRegistration/BikeRegistration.vue` line 265. The loader stores `''` for any other shape.
- Bloomreach was not called live, so the loader accepts a string and a rich-text `value`.
- The loader stores `''` when the group is present and a key is missing. It stores `null` when the group is absent, and it does not throw.
- `Logger.warn` at lines 70-76 stays on the 502 and 503 path. The reader logs a missing key when a screen asks for it.
- `tests/__mocks__/bloomreachVsfConfig.mock.ts` lines 188-213 have no test-ride group, and the checkbox labels at lines 188-191 are plain strings. Leave that mock unchanged so the existing success test still passes.

### `composables/index.ts`
- Re-export `useTestRideCopy` beside the export at line 30.
- The exports already in this file stay on the list.

### `composables/useTestRideCopy/index.ts`
- Export `TEST_RIDE_COPY_DEFAULTS`, `resolveTestRideCopy(section, key)`, `useTestRideCopy()`, and `resetLoggedTestRideCopyKeys()`.
- `TEST_RIDE_COPY_DEFAULTS` holds the blank-key sentences named on `testRideConfig`.
- `useTestRideCopy().text(key)` reads `testRideConfig` from `useBloomreachVsfConfigStore`.
- When the stored value still has non-whitespace text, `text(key)` returns that value and skips `Logger.error`.
- A blank string, whitespace, a missing key, or a null group returns the constant and calls `Logger.error` with `testRideConfig.` plus the key name and no other argument. A module-level `Set` records the key so a later call in the same JavaScript context skips the log. Server render and the browser each keep their own set, and the line carries no customer name, email, or phone.
- Production still prints `Logger.error` and drops `Logger.warn`, so the missing-key call uses `Logger.error`.
- `showingLocationsNear` and `confirmationBody` keep `[area]` and `[store]` in the returned sentence. BS-3803 replaces the area marker. BS-3807 replaces the store marker.
- The spec calls `resetLoggedTestRideCopyKeys()` before each case to clear that set.
- The store-page Book a Test Ride panel in `StoreFinderBTRF.vue` keeps its `$t` labels, so the French shop still shows French field labels there, and the marketing tick reads `marketingSignUpCheckboxLabel`.

### `tests/unit/composables/useTestRideCopy/read.spec.ts`
- A filled `ctaLabel` such as "Ride this week" is returned unchanged, and `Logger.error` is not called.
- A blank `formHeading` returns "Try a Brompton", and `Logger.error` runs once with `testRideConfig.formHeading`. A second read in that case does not log again.
- An empty `termsSheetBody` returns `''` and logs `testRideConfig.termsSheetBody` once.
- Blank `showingLocationsNear` and `confirmationBody` return "Showing locations near [area]" and "[store] will contact you shortly." The markers stay in the string.
- The spec mocks `~/composables/useLogger`, because `NODE_ENV=test` maps the logger to `none`.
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

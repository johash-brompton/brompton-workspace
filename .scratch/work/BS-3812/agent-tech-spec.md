# `BS-3812` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier M).
> **Model Fit**: Tier Standard | Operating Mode: Scout (Read-Only Product Code)
> **Verified Against**: `brompton-vsf` branch `dev` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`, 14 Oct 2026)

---

## 1. Executive Summary
- **Ticket**: `BS-3812` — Test ride copy controlled in the VSF config file in Bloomreach
- **Target Repository**: `brompton-vsf`
- **Verified Against**: branch `dev` @ commit `0a068e28`
- **Dev Total SPs**: `3.5` · **Complexity Tier**: `M`
- **Specification Basis**: Final Agreed Requirements. `openPoQuestionsCount` is 0. Legal still publishes `termsSheetBody` before the form goes live. That empty value is the specified state until then. Synced 4 Nov 2026: David Tidy will supply final field names, wording, and translations, so the catalogue is the working set. The `notAvailableMessage` default now follows BS-3799 scenario 5.
- **One-sentence outcome**: Each market's `vue-storefront/config` document can hold the new test ride sentences, and a reader shows the shipped UK English sentence when a key is blank, logging the key name with `Logger.error`.

Bloomreach is the content system. The VSF config is the document `vue-storefront/config`. Vue Storefront, also called Alokai, is the website. The reader does not draw the bar, the card, the request page, or the confirmation panel.

---

## 2. System Invariants & Cross-System Contracts
1. **One channel per load.** The loader requests `vue-storefront/config` for the current storefront `brChannel` only. A UK-document fetch inside `load()` would run from the default layout on every normal page.
   - Evidence: `brompton-vsf` @ `0a068e28` — `composables/useBloomreachVsfConfig/index.ts:35-48` and `layouts/default.vue:98` and `:121-125`
2. **UK English lives in the reader, not in the loader.** On this commit the loader assigns the current document and stores an empty string for a missing marketing label. It does not read another channel. Vue i18n falls back to `en-GB` for `$t` only.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:10-18` and `:63-66`; `i18n.config.ts:57` and `:63`; `.wiki/invariants/cross-system-contracts.md` invariant 7
3. **Production logging keeps `error`.** `Logger.warn` and `Logger.info` are empty functions when `NODE_ENV` is `production` or `prod`. The 502 and 503 path already calls `Logger.warn` and that line is dropped in production. A missing-key log uses `Logger.error`. Under `NODE_ENV=test` the level is `none`, so a Jest assertion on the log mocks `~/composables/useLogger`.
   - Evidence: `composables/useLogger/index.ts:13-27` and `:56-71`
4. **The nine existing sections stay on their current assignment.** Header, product, registration, checkout login, and the marketing tick read their own fields. `termsAndConditionsCheckboxLabel` stays the account terms label.
   - Evidence: `stores/bloomreachVsfConfig.ts:14-40`; `pages/Register/Register.vue:97-112`; `components/brompton/organisms/RegistrationForm/RegistrationForm.vue:77-92`; `pages/Checkout/Login/CheckoutLogin.vue:98` and `:690-700`
5. **The store-page panel stays on Vue i18n.** `StoreFinderBTRF.vue` reads `marketingSignUpCheckboxLabel` from the store and translates every other label with `$t`. Its `book_a_test_ride_form` payload, including hashed email and phone, stays in that file.
   - Evidence: `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:28-89` and `:242-248`; invariant 7
6. **Global has its own Bloomreach channel.** Global reuses the `en-GB` translation locale and uses `GLOBAL_BR_CHANNEL`. A blank test ride key on Global is the code constant, not the United Kingdom document.
   - Evidence: `storefronts.config.ts:178-192`; United Kingdom channel at `storefronts.config.ts:52-68`; `types/storefront/index.ts:1-13`
7. **No new `dataLayer` event and no new `NUXT_ENV_*` variable.** `nuxt.config.js` has no `env` block. The document request already reads `process.env.NUXT_ENV_BLOOMREACH_URL`.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:47`; invariant 6

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Acceptance criteria saved 9 Oct 2026 name the catalogue. Feature Descriptions at 16:34 the same day drops date and time and keeps Engage templates for the email body. BS-3801 keeps the store-page panel on its current screen and depends on this story for the sentences. BS-3806 puts the acknowledgement subject in config. BS-3804 names the contact section and leaves the terms body to Legal. |
| 2. Wiki → Graph → Code | `.wiki/invariants/cross-system-contracts.md` invariant 7 and `.wiki/domain/book-a-test-ride.md` already cite the loader and the overlay checkbox. Live read on `0a068e28` matches. `VueStorefrontConfigBR` (`125-135`) has no test ride section. |
| 3. Existing Composable / Service | Reuse `useBloomreachVsfConfig().load()` and Pinia `useBloomreachVsfConfigStore`. Pinia is the in-memory store the pages read. Reuse `sanitizeHtmlValue` (`index.ts:10-18`) and `Logger.error`. |
| 4. Platform Native | The layout already calls `load()` inside `useAsync` (`layouts/default.vue:121-125`). `useAsync` is the Nuxt 2 helper that runs during the first server render. The new field is ordinary Pinia state filled in that same call. It is not an `ssrRef`. |
| 5. Installed Package | `sanitize-html` is already used by `sanitizeHtmlValue`. No new dependency. |
| 6. Minimal Extension | Add optional `testRideConfig` on `VueStorefrontConfigBR`, a `\| null` store field, one `storeToRefs` entry, and one guarded assignment after line 69. |
| 7. New Logic | `useTestRideCopy` returns the market string when it has text, otherwise the UK English constant, and calls `Logger.error` with the key name. `termsSheetBody` stays empty and still logs. |

**Chosen approach**: The site already loads one Bloomreach document per market into Pinia. This story adds `testRideConfig` to that load and a reader in front of it. A screen that asks for a key receives the market sentence when the value has text. A blank value shows the UK English constant from the table below, and the reader logs `testRideConfig.<key>` once in that running JavaScript context. The store-page panel is not a caller.

### Catalogue (`VueStorefrontTestRideConfigBR`)

Quoted defaults are sentences a sibling acceptance criterion already prints. Where a sibling names the element and does not print the sentence, the constant is the UK English line from the refinement brief. Editors replace either kind in Bloomreach.

| Key | UK English constant | Owner of the words |
| :--- | :--- | :--- |
| `ctaLabel` | Test ride a Brompton | BS-3812 default. Button on BS-3808, BS-3810, and BS-3811 |
| `minimisedTabLabel` | Test ride | BS-3809 tab |
| `barCopy` | Test ride a Brompton | BS-3812 bar copy. No sibling quotes a second bar sentence |
| `inlineCardHeading` | Test ride a Brompton | BS-3810 heading |
| `inlineCardBody` | Submit this form and the store will contact you to schedule an appointment. | BS-3810 body, using the intro BS-3801 quotes |
| `formHeading` | Try a Brompton | BS-3801 |
| `formIntro` | Submit this form and the store will contact you to schedule an appointment. | BS-3801 |
| `modelSectionHeading` | Which model(s) do you want to try? | BS-3801 section order; wording from prototype v1.8, decided by developer in BS-3801 grill, 2026-11-18 |
| `storeSectionHeading` | Select your closest store | BS-3801 section order; wording from prototype v1.8, decided by developer in BS-3801 grill, 2026-11-18 |
| `contactSectionHeading` | Your contact details | BS-3804 section name |
| `modelFieldLabel` | Model | BS-3802 |
| `anyModelLabel` | Any model | BS-3802 |
| `firstNameLabel` | First name | BS-3804 |
| `firstNameError` | Enter your first name | Error sentence is not quoted on BS-3804 |
| `lastNameLabel` | Last name | BS-3804 |
| `lastNameError` | Enter your last name | Error sentence is not quoted on BS-3804 |
| `emailLabel` | Email | BS-3804 |
| `emailError` | Enter a valid email address | Error sentence is not quoted on BS-3804 |
| `phoneLabel` | Phone | BS-3804 |
| `phoneError` | Enter your phone number | Error sentence is not quoted on BS-3804 |
| `termsCheckboxLabel` | I agree to the test ride terms and conditions | BS-3804 checkbox. The legal sentence is not quoted |
| `termsSheetBody` | Empty string | BS-3804 sheet. Legal publishes the security-hold clause and the privacy link. An empty value stays empty and is logged |
| `sendRequestLabel` | Send Request | BS-3804 and BS-3812 |
| `showingLocationsNear` | Showing locations near [area] | BS-3803 substitutes the place name. This reader returns the template |
| `locationNotFoundMessage` | We could not find that location. Check it and try again. | BS-3803. The sentence is not quoted |
| `loadMoreStoresLabel` | Load more stores | BS-3803 |
| `notAvailableMessage` | No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance | BS-3799 scenario 5, as edited by David Tidy on 3 Nov 2026. BS-3803 shows it when the participating-shop helper returns an empty list after a successful nearby search. The earlier default, "Test rides are not available in this market.", belonged to the whole-market hide that Kamil Stepien removed on 3 Nov, so it is retired |
| `findAStoreLinkLabel` | Find a store | BS-3799 link |
| `whatToExpectStoreWillContact` | The store will contact you. | BS-3806 and BS-3807 |
| `whatToExpectIdAndCard` | Bring photo ID and a card. | BS-3806 |
| `whatToExpectSecurityHold` | Some stores require a security hold. | BS-3806. Editable per storefront |
| `confirmationHeading` | Request sent! | BS-3807 |
| `confirmationBody` | [store] will contact you shortly. | BS-3807 substitutes the shop name. This reader returns the template |
| `availabilityMessage` | Availability may vary. Please call to confirm for specific models. | BS-3807 |
| `callStoreLabel` | Call store | BS-3807 mobile |
| `emailStoreLabel` | Email store | BS-3807 desktop |
| `directionsLabel` | Directions | BS-3807 |
| `acknowledgementSubject` | Your test ride request | BS-3806 subject. The Engage template body stays in Engage |

Do not add `heroImage` or `heroImageAltText`. BS-3801 adds those two fields on this same interface. Do not add Preferred Date and Time, Message, or a separate bike-type error. Do not add a second marketing sentence. Callers keep using the getter `marketingSignUpCheckboxLabel` (`stores/bloomreachVsfConfig.ts:39`).

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `types/bloomreach/VueStorefrontConfigBR.ts` | Add `VueStorefrontTestRideConfigBR` with every key in the catalogue as `string`. Add optional `testRideConfig?: VueStorefrontTestRideConfigBR \| null` on `VueStorefrontConfigBR` (`125-135`). | The nine required sections stay required. `types/bloomreach/index.ts:12` already re-exports this file. `VueStorefrontHeaderConfigBR` ends at line 123. |
| `stores/bloomreachVsfConfig.ts` | Add `testRideConfig: VueStorefrontTestRideConfigBR \| null` to the state interface (`14-24`) and initialise it to `null` (`27-36`). | Getters at `38-49`, including both checkbox getters. No getter wraps test ride keys. The reader does that. |
| `composables/useBloomreachVsfConfig/index.ts` | Add `testRideConfig` to the `storeToRefs` list (`24-34`). After line 69, assign a sanitized object when `document.testRideConfig` is a non-null object, otherwise `null`. | Assignments at `53-69` stay byte-for-byte. `sanitizeHtmlValue` (`10-18`) stays private and keeps the allow-list `b`, `i`, `em`, `strong`, and `a` with `href` and `target`. The 502/503 `Logger.warn` at `70-76` stays. One `axios.get` at `45-47`. |
| `composables/index.ts` | Re-export `useTestRideCopy` next to line 30. | Existing exports stay. |

### Create
| File | Purpose |
| :--- | :--- |
| `composables/useTestRideCopy/index.ts` | Exports `TEST_RIDE_COPY_DEFAULTS`, `resolveTestRideCopy(section, key)`, `useTestRideCopy()`, and `resetLoggedTestRideCopyKeys()` for tests. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` | Filled key, blank key, empty terms body, log-once, and the logger mock. |

### Loader rules
- Unwrap a rich-text object before sanitize. Other settings store long copy as `{ contentType, value }` (`RichTextEditorBR`, `types/bloomreach/RichTextEditorBR.ts:1-4`) and bike registration reads `.value` (`pages/BikeRegistration/BikeRegistration.vue:265`). Checkbox labels on `formConfig` are plain strings (`tests/__mocks__/bloomreachVsfConfig.mock.ts:188-191`). Bloomreach was not called live, so the test ride widget shape is not verified. If the value is a string, sanitize that string. If it is an object with a string `value`, sanitize `value`. Otherwise store `''`.
- Run every catalogue key through `sanitizeHtmlValue` so a `<script>` in the terms body is stripped and an allowed `<a href>` remains. The Pinia field is always `VueStorefrontTestRideConfigBR` (all strings) or `null`. The reader never sees a rich-text object.
- A missing key inside a present group is stored as `''`. The whole group absent is stored as `null`. Do not throw. The success test `should save API response to bloomreachVsfConfig store` feeds `createBloomreachVsfConfigMock()`, which has no test ride section (`tests/__mocks__/bloomreachVsfConfig.mock.ts:188-213`). Leave that mock unchanged.
- Do not log missing keys inside `load()`. The acceptance criterion logs when the element renders. The reader logs when a screen asks for the key. A page that never asks writes nothing.
- Do not substitute `[area]` or `[store]`. BS-3803 and BS-3807 own those replacements.

### Reader rules
- `useTestRideCopy().text(key)` reads `store.testRideConfig` from `useBloomreachVsfConfigStore`.
- A value that still has non-whitespace text is returned as stored. `Logger.error` is not called.
- Any other key: return `TEST_RIDE_COPY_DEFAULTS[key]` and call `Logger.error('testRideConfig.<key>')` with no second argument. A module-level `Set` records the key and skips a later call for the same key in that JavaScript context. Server render and the browser are separate contexts, so each can log the key once. That matches invariant 5.
- `termsSheetBody`: the constant is `''`. An empty value returns `''` and still logs `testRideConfig.termsSheetBody` once. Do not invent a legal sentence.
- `resetLoggedTestRideCopyKeys()` clears the set. Tests call it. Production callers do not.

### Key contracts
- `testRideConfig` — optional on `VueStorefrontConfigBR`. After a successful `load()`, Pinia holds `null` or a full string object.
- `marketingSignUpCheckboxLabel` — unchanged getter at `stores/bloomreachVsfConfig.ts:39`.
- `termsAndConditionsCheckboxLabel` — unchanged getter at `stores/bloomreachVsfConfig.ts:40`. The test ride sheet is `termsSheetBody`.
- `DOCUMENT_IDENTIFIER` — `'vue-storefront/config'` at `composables/useBloomreachVsfConfig/index.ts:35`. Not exported.
- No new `ssrRef` key. No new `process.env` read.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | `useTestRideCopy().text(key)` in `composables/useTestRideCopy/index.ts`, exported from `composables/index.ts`, with the keys `showingLocationsNear`, `locationNotFoundMessage`, `loadMoreStoresLabel`, and `notAvailableMessage` | BS-3803 | Returns the current market's sanitized string when it has non-whitespace text. Otherwise returns the UK English constant in the catalogue and calls `Logger.error('testRideConfig.<key>')` once per JavaScript context. `showingLocationsNear` is returned as a template containing `[area]`, and the caller substitutes it. A renamed key or a changed constant is a change to this row. |
| C3 | `useTestRideCopy().text(key)` for `formHeading`, `formIntro`, `modelSectionHeading`, `storeSectionHeading`, `contactSectionHeading`, and `sendRequestLabel`, plus the catalogue-only shape of `VueStorefrontTestRideConfigBR` | BS-3801 | Returns the current market's sanitized string when it has non-whitespace text. Otherwise returns the UK English constant in the catalogue (`Try a Brompton`, the intro sentence, `Which model(s) do you want to try?`, `Select your closest store`, `Your contact details`, `Send Request`) and calls `Logger.error('testRideConfig.<key>')` once per JavaScript context. The key type of `text()` and the loader's sanitize loop come from the keys of `TEST_RIDE_COPY_DEFAULTS`, not from the interface, so a non-catalogue field BS-3801 adds to the interface (`heroImage`) is neither sanitized nor readable through `text()`. A renamed key or a changed constant is a change to this row. |
| C2 | `useTestRideCopy().text('ctaLabel')` in `composables/useTestRideCopy/index.ts` | BS-3811 | Returns the current market's sanitized `ctaLabel` when it has non-whitespace text. Otherwise returns the UK English constant `Test ride a Brompton` and calls `Logger.error('testRideConfig.ctaLabel')` once per JavaScript context. The value is plain text for a link label, never HTML. A renamed key or a changed constant is a change to this row. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. The 9 Oct 2026 acceptance criteria are the build. |
| Field names, wording, and translations | Owned by David Tidy, does not block | Asitha Navaratne's 15 Oct list asked the team to verify the fields. Kamil Stepien commented on 3 Nov that the story needs fields, and David Tidy replied on 4 Nov that he will provide field names, wording, and translations. The catalogue in section 3 is the working set until David's list arrives. If he renames a key or changes a sentence, the change lands in `VueStorefrontTestRideConfigBR`, `TEST_RIDE_COPY_DEFAULTS`, and `read.spec.ts` only, and sibling stories that call `useTestRideCopy().text(key)` update the key name. Translations are Bloomreach content on each market's channel, never code constants. Re-run `/sync-ticket BS-3812` when David posts. |
| Legal terms | Open as content, not as a code blocker | `termsSheetBody` ships empty. The form story can open an empty panel. Do not hard-code a privacy URL. |
| BS-3801 group name | Resolved 11 Nov 2026 | BS-3801 now reads the six keys in C3 through `text()` and adds only `heroImage` (an `ImageBR`) to `VueStorefrontTestRideConfigBR`, copied unsanitized in `load()` after this story's assignment. There is one group, `testRideConfig`. |
| BS-3799 and BS-3803 not-available sentence | Does not block | This story stores `notAvailableMessage` and `findAStoreLinkLabel`. BS-3799 scenario 5 sets the sentence, and BS-3803 shows it when `getParticipatingTestRideStores` returns an empty list after a successful nearby search. A failed request is not that case. The whole-market hide is gone, so the bar, card, and links show in every market and read no availability from this story. |
| BS-3805 and BS-3806 sends | Do not block | `acknowledgementSubject` is the config string. The Engage template body stays in Engage. This story does not call `TestRideService`. |
| BS-3808, BS-3809, BS-3810, BS-3811 | Do not block | Those stories call `useTestRideCopy().text(...)` for the bar, the tab, the card, and the button. This story does not mount them. |
| Store-page overlay | Resolved, leave it | `StoreFinderBTRF.vue` stays on `$t` plus the shared marketing getter. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `useBloomreachVsfConfig()` is called from `layouts/default.vue:98` only, and `load()` runs inside `useAsync` at `layouts/default.vue:121-125`. `composables/index.ts:30` re-exports it. Header reads `headerConfig` (`components/brompton/organisms/Header/Header.vue:130-133`, `components/cms/layout/HeaderMenu/HeaderMenu.vue:222-226`). Product pages read `pdpConfig` (`pages/Product/Product.vue:604`, `components/brompton/molecules/ProductDelivery/ProductDelivery.vue:73`). Registration reads both form getters (`pages/Register/Register.vue:97-112`, `RegistrationForm.vue:77-92`). Checkout login reads `marketingSignUpCheckboxLabel` and `checkoutLoginPageConfig` (`pages/Checkout/Login/CheckoutLogin.vue:98` and `:690-700`). The test ride and contact overlays read the marketing getter only (`StoreFinderBTRF.vue:72`, `StoreFinderCF.vue:54`). None of those templates mention `testRideConfig`. A new assignment that writes only `testRideConfig` leaves them as they are, provided a missing group does not throw.
- **Locking tests**: `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` (`should save API response to bloomreachVsfConfig store`, `should set up error if API request fails`). `components/brompton/organisms/RegistrationForm/RegistrationForm.spec.ts`. `pages/Register/Register.spec.ts`. `components/brompton/molecules/ProductDelivery/ProductDelivery.spec.ts`. `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts`. Do not edit those component specs.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`).
  - Every shop runs the same `load()` and the same reader. The channel string differs (`storefronts.config.ts`). A blank key shows the code constant until that channel's document is filled, including on a shop whose translation file is French, German, or Japanese. The store-page panel still uses `$t`, so those languages stay on that panel. Global uses `GLOBAL_BR_CHANNEL` and `i18nLocaleCode` `en-GB` with commerce switched off (`storefronts.config.ts:178-192`). Its blank test ride key is the code constant, not a read of the United Kingdom document.
- **Env mapping trap**: No new variable. Keep reading `process.env.NUXT_ENV_BLOOMREACH_URL` at `index.ts:47`. Do not add `process.env.BLOOMREACH_URL`. Do not touch `DEFAULT_JUNCTION_PRIORITY_RADIUS`.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `vue-storefront/config` group `testRideConfig` | Editors add the optional group on each channel. Keys are the catalogue in section 3. Long text may be a plain HTML string, the way `termsAndConditionsCheckboxLabel` is stored, or a rich-text object with `value`. The loader stores a sanitized string either way. Publish the United Kingdom sentences on the United Kingdom channel so the error log is reserved for channels that have not been filled. | The reader shows the UK English constant and logs the key. |
| `termsSheetBody` | Legal publishes the security-hold clause and the privacy policy link as HTML in this key. | Empty string, logged. The panel opens empty. |
| `marketingSignUpCheckboxLabel` | Editors keep editing the existing field. | Unchanged. Empty string after sanitize, as today. |
| `acknowledgementSubject` | Editors set the subject per market. BS-3806 reads it when that story sends the email. | `Your test ride request`, logged when blank. |
| `NUXT_ENV_BLOOMREACH_URL` | Already set in CI (`.github/workflows/deploy-vue-storefront-cloud.yml`). | No new mapping. A missing base URL fails `load()` the way it does today. |
| `lang/*.json` | No new keys. | The store-page panel keeps `$t`. The new screens do not. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The reader logs a key name such as `testRideConfig.emailLabel`. That is a field name, not an address. Do not pass the document, the HTML value, or any customer field to `Logger.error`.
- **GTM / analytics**: No new `dataLayer` event. Leave `book_a_test_ride_form` in `StoreFinderBTRF.vue:242-248`, including `hashed_em`, `hashed_phone_no`, and `dealer_email`. BS-3813 owns the new submission event.
- **Cookies / consent**: No new cookie. The marketing tick stays the shared getter. Terms HTML is sanitized with the existing allow-list before it is stored.
- **Secrets**: No credentials in the client bundle. No new token.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` and `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.spec.ts`. Both pass on `dev` before the edit.
2. **Red**: Extend `load.spec.ts` with the cases below and add `tests/unit/composables/useTestRideCopy/read.spec.ts`. Confirm the new assertions fail.
3. **Green**: Add the type, the store field, the guarded assignment, and `useTestRideCopy` until the new assertions and the linter pass.
4. **Regression**: Re-run the locking specs in section 6. `RegistrationForm.spec.ts` and `Register.spec.ts` must still see the two checkbox labels.

### Unit test cases to add or update
| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Existing mock omits `testRideConfig` | `error.value.load` is `null`. The five existing strict-equal assertions still pass. `testRideConfig` is `null`. `axios.get` was called once, and the URL contains `en-gb_dev` and `vue-storefront/config`. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | Document includes the group. `termsSheetBody` is `<script>alert(1)</script><a href="/legal/privacy-policy">Privacy</a>`. `formIntro` is `{ contentType: '', value: '<b>Hello</b>' }` | Stored `termsSheetBody` keeps the anchor and drops the script. Stored `formIntro` is `<b>Hello</b>`. `formConfig` and `headerConfig` still strict-equal the mock. |
| `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` | API rejects | `error.value.load` equals the rejected error. Store sections stay `null`. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` | `ctaLabel` is `Ride this week` | Returns `Ride this week`. `Logger.error` is not called. Mock `~/composables/useLogger`. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` | `formHeading` is `''`, missing, or whitespace. Section `null` counts as missing | Returns `Try a Brompton`. `Logger.error` is called once with `testRideConfig.formHeading` and no other argument. A second read in the same test does not call it again. `resetLoggedTestRideCopyKeys()` runs in `beforeEach`. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` | `termsSheetBody` is `''` | Returns `''`. `Logger.error` is called once with `testRideConfig.termsSheetBody`. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` | `notAvailableMessage` is blank | Returns "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance" and logs `testRideConfig.notAvailableMessage` once. The expected sentence is copied from the BS-3799 acceptance criteria, not from the constant. |
| `tests/unit/composables/useTestRideCopy/read.spec.ts` | `showingLocationsNear` and `confirmationBody` are blank | Returns `Showing locations near [area]` and `[store] will contact you shortly.` The reader does not replace the brackets. |

### QA smoke (human)
- [ ] On a United Kingdom store page, open Book a Test Ride. The labels are still First Name, Last Name, Phone Number, Email Address, Bike Type, Preferred Date and Time, and Message. The button is still Send Message. The marketing tick still matches the existing settings sentence.
- [ ] On the French shop, open that panel. The field labels are still French. The marketing tick still matches the French settings sentence.
- [ ] In the reader spec, a filled button label is returned unchanged, a blank form heading becomes "Try a Brompton", and the error log names `testRideConfig.formHeading` with no customer name, email, or phone.
- [ ] With `termsSheetBody` empty, the reader returns an empty string and logs that key. A blank `termsCheckboxLabel` returns "I agree to the test ride terms and conditions".
- [ ] With `notAvailableMessage` blank, the reader returns the 300-mile sentence above, not "Test rides are not available in this market." Check on the United Kingdom, United States, and Global storefronts, and confirm no `useBloomreachVsfConfig` change falls back to the UK document.
- [ ] Header, a product page, checkout login, and registration still show their current Bloomreach sentences after a document that omits the new group.

### Postman
- No Postman change. The existing GET of `vue-storefront/config` is unchanged. Do not fire a request at a production Bloomreach URL from this work.

---

## How to Defend This in Refinement
- **Why this approach**: Editors change one market's test ride sentences in the Bloomreach document the site already loads for that market. The reader shows the UK English sentence shipped in the website when that market's value is blank, and it writes the key name with `Logger.error`, which is the level production still prints.
- **Alternatives rejected**: A second request for the United Kingdom document inside the shared load would run for the header and for checkout as well as for test ride. Pointing the store-page Book a Test Ride panel at the new group would show UK English on that panel whenever the market key is blank, and that panel already shows French, German, and Japanese from the translation files.
- **Invariants protected**: Each market still loads its own channel document. The other nine settings sections stay on their current assignment. Production logging stays at error, and the log line carries the key name only. Global keeps its own channel. The store-page panel keeps its current analytics payload.

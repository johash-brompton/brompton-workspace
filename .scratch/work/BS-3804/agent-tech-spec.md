# BS-3804 — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) and developers who need exact file paths, line ranges, interfaces, and Red-Green verifier steps.
> **Not for Jira paste**: Human-facing Three-Amigos copy lives in `jira-tech-analysis.md` (Tier L).
> **Model Fit**: Tier Standard (single repository `brompton-vsf`, including its `integrations/` server middleware). No cross-repo change, no checkout/payment state machine, so no frontier escalation.

---

## 1. Executive Summary
- **Ticket**: BS-3804 — Request form: contact details, T&Cs, opt-in and validation
- **Target Repository**: `brompton-vsf` (storefront app plus `integrations/src/` server middleware in the same repo)
- **Verified Against**: branch `dev` @ `724f0182` (first written at `0a068e28`)
- **Verified Codebase**: `brompton-vsf` HEAD `724f0182`, `origin/dev` `724f0182` (fetched 28 Oct 2026). The five commits after `0a068e28` change CI workflows, the Dockerfiles, `README.md`, and the Node version only. Every line cited below was re-read at `origin/dev` and is unchanged.
- **Dev Total SPs**: `4.0` · **Complexity Tier**: `L`
- **Specification Basis**: Final Agreed Requirements (6 GREEN / 0 RED). AC3 was settled on 2 Dec 2026 (David Tidy, comment `476528`) and confirmed by the developer on 10 Dec 2026: the terms link opens the T&Cs page
- **One-sentence outcome**: The test-ride request page built by BS-3801 gains a "Your contact details" section with name, email, a plain required phone (no pre-filled dialling code since the 18 Nov AC edit), a required terms tick whose link opens the T&Cs page (the merged build uses an interim modal, see AC3), an optional marketing tick, Send-Request validation that scrolls to the first error, browser autofill, and a profile write of the chosen bikes.

---

## 2. System Invariants & Cross-System Contracts
This story must not violate the following. Each is cited at `brompton-vsf` @ `0a068e28`.

1. **Shared send service isolation (Invariant 4 — shared caller isolation)**: The new form reuses `sendBookTestRideEmail` and `sendTestRideEvent`; the Joi relaxation and the new `bike_type` property must leave the shop-page overlay's success path unchanged.
   - Evidence: `` `brompton-vsf` @ `0a068e28` — `integrations/src/testRide/testRideService.ts:63-70,124-129,196-216,253-258` `` and the overlay caller `` `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:87,212-228` ``
2. **Enquiry counter ceiling (Invariant 8)**: `getNextEnquiryId` runs before Joi validation, so a rejected body still consumes a counter value. This story must NOT reorder `getNextEnquiryId`; BS-3805 owns that move.
   - Evidence: `` `integrations/src/testRide/testRideService.ts:61-70,41-54` ``
3. **Consent country prefers the storefront (Invariant 7 — multi-market)**: Marketing consent country stays `storeCountryName`, and the category set stays the constant. An unticked box still sends `critical_updates` only.
   - Evidence: `` `composables/useRandem/index.ts:149-160` ``, `` `integrations/src/utils/constants.ts:13` ``, `` `testRideService.ts:196-216` ``
4. **GTM/PII hygiene (Invariant 7 — GDPR)**: This story adds NO analytics event. The overlay's `book_a_test_ride_form` with `hashed_em`/`hashed_phone_no` stays on the overlay; BS-3813 owns the new page's event.
   - Evidence: `` `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue:242-253` ``
5. **No UK missing-key fallback in config loader (Invariant 7 — Bloomreach config)**: `useBloomreachVsfConfig` does not fall back to UK English. The new section supplies its own UK-English fallback for each BS-3812 key and logs the missing key.
   - Evidence: `` `composables/useBloomreachVsfConfig/index.ts:35-48,70-77` ``
6. **Store data source unchanged (Invariant 1)**: This story reads no Salesforce store API and writes nothing back to Salesforce. The chosen shop comes from BS-3803's selection.
   - Evidence: `` `integrations/src/salesforce/salesforceService.ts:61-128` ``

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Settled. David Tidy's AC @ 16:53 UK 9 Oct 2026; removed scenarios (typo hint, blur errors, bot protection) struck @ 14:22; parent Feature Descriptions @ 16:34 drop appointment + Turnstile. Asitha's reuse comment (13 Oct 06:42) satisfied by reusing the send methods, not the overlay UI. |
| 2. Wiki → Graph → Code | `.wiki/domain/book-a-test-ride.md` (profile omits `bike_type`; enquiry event includes it; phone optional, no dialling default, no autocomplete). The 18 Nov AC edit (changelog `1204124`) struck the storefront dialling-code default. `.wiki/invariants/cross-system-contracts.md` invariants 4, 7, 8. |
| 3. Existing Composable / Service | Reuse `sendBookTestRideEmail`, `sendTestRideEvent` (`StoreFinderBTRF.vue:212-228`), the marketing label `marketingSignUpCheckboxLabel` (`stores/bloomreachVsfConfig.ts:39`), and `getElementScrollPosition` (`helpers/ui-helpers.ts:31-38`). |
| 4. Platform Native | Vue 2 / `vee-validate` for field rules; `SfModal` (Storefront UI dialog, used by `components/vue-storefront/NewsletterModal.vue:2`) for the terms panel; standard HTML `autocomplete` tokens. |
| 5. Installed Package | No phone-number package in `package.json`, and none is needed: the 18 Nov AC edit struck the storefront dialling-code default, so there is no country→code map. |
| 6. Minimal Extension | Add `bike_type` to the existing customer-properties command; relax `testRideDate`/`testRideTime` Joi rules to allow an empty string. |
| 7. New Logic (only if needed) | A new contact-section component on the BS-3801 page, and a Send-Request handler that validates, scrolls to the first invalid field, and calls the existing send methods. Each backed by a dedicated unit test. |

**Chosen approach**: Because BS-3801 keeps the shop-page overlay as it is and builds a separate request page, the contact fields become a new section on that page rather than an edit to `StoreFinderBTRF`. The section reuses the overlay's proven send path, so a valid Send Request calls `sendBookTestRideEmail` and then `sendTestRideEvent` only on `is_valid`, exactly as today, while the new behaviour (a required terms tick, a required phone, a scroll-to-first-error button, browser autofill, and a `bike_type` profile write) lives entirely in the new section and a two-line Joi relaxation. The customer therefore gets the richer request form without any change to the shop-page overlay or account registration.

---

## 4. Exact Files to Modify & Create

### Modify
| File | Change | Preserve |
| :--- | :--- | :--- |
| `` `integrations/src/testRide/testRideService.ts` `` | At the Joi schema (`:253-258`), change `testRideDate`/`testRideTime` from `Joi.string().required()` to `Joi.string().allow('').optional()`. At the customer-properties command (`:124-129`), add `bike_type: params.bikeType` so the profile stores the chosen bikes. Keep `bike_type` on the enquiry event (`:149`). | Do NOT reorder `getNextEnquiryId` (`:61-70`) — BS-3805 owns that. Keep `phoneNumber` optional (`:253`). Keep consent categories/country (`:196-216`). The overlay still sends non-empty date/time, so its success path is unchanged. |
| `` `pages/TestRide/TestRide.vue` `` | BS-3801 creates this file to the shell in `BS-3801#C1`: `section#test-ride-contact` opens with the heading from BS-3801's `contactHeading` (`BS-3812#C3`), and `button#test-ride-submit` (`type="button"`, label from `sendRequestLabel`) is the last child of the page root. Mount `TestRideRequestContact` inside `#test-ride-contact`, after that heading. Make the `#test-ride-submit` click call the section's submit handler through a component ref (O1). Bind the button's `disabled` to the section's loading flag only, so it is disabled while a request is in flight and at no other time (grill D1, 18 Nov 2026). Style that disabled state with an `&:disabled` rule in the `&__submit` block of `.test-ride__submit`, placed after BS-3801's `&:active` rule (the press rule sets the `background` shorthand, so a rule that sets only `background-color` would lose to it while pressed). The rule reads `--test-ride-submit-blue` and does not repeat `#002FA7` (`BS-3801#C1`, 26 Nov 2026). | Do not alter BS-3802's model control or BS-3803's shop selection. Keep the button's position, its `type="button"`, its label, and its normal enabled style as BS-3801 sets them. Add no greyed-out look and no `disabled` state while fields are missing or the terms are unticked, because AC2 needs the tap to highlight and scroll. The page itself still imports nothing from `useStoreFinder`,. |

### Create
| File | Purpose |
| :--- | :--- |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.vue` `` | The contact fields inside the page's `#test-ride-contact`: first/last name, email, a required phone with no dialling-code default, required terms checkbox whose link opens the T&Cs page (interim: `SfModal` with a Bloomreach RTE body, as merged in PR 1837), and optional marketing checkbox. Exposes the submit handler the page's `#test-ride-submit` calls. That handler validates, marks every invalid field, scrolls to the first with `getElementScrollPosition`, and calls `sendBookTestRideEmail`, then `sendTestRideEvent` only on `is_valid`. Mounts inside the page's `#test-ride-contact` section and renders no heading of its own, because the page already heads that section (`BS-3801#C1`). A second heading would print "Your contact details" twice. |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Locks the required phone, the required terms tick, scroll-without-submit on invalid, the four `autocomplete` tokens, and the terms link opening the T&Cs page (or the interim modal). |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | The first `testRideService` spec. `origin/dev` @ `724f0182` has no spec for this service; `integrations/test/` holds the integration Jest project (`integrations/package.json` script `test` is `jest`). Locks the relaxed email date and time rules and the profile `bike_type`. |

**O1 (Send Request wiring), settled 11 Nov 2026**: `BS-3801#C1` fixes `#test-ride-submit` as the last child of the page root, so moving the button into this section would break that contract and BS-3801's page tests. The page button therefore calls the section's submit handler through a component ref. BS-3807 still emits `request-sent` from this section inside the `is_valid` branch. Whether the ref is a template `ref` returned from `setup()` or a `$refs` lookup is the developer's choice.

**D1 (Send Request look), decided by developer in grill, 18 Nov 2026**: BS-3801's C1 row hands this story the button's state. Neither story's acceptance criteria describe a look, and AC2 needs a tap on an incomplete form to highlight each field and scroll to the first. The button therefore keeps BS-3801's normal enabled style and is disabled only while a request is in flight. The prototype v1.8 greyed-out look is not built (`grill-log.md`).

### Key contracts (interfaces, `ssrRef` keys, env mappings)
- `` `getElementScrollPosition` `` — `` `helpers/ui-helpers.ts:31-38` `` (header-aware scroll target)
- `` `marketingSignUpCheckboxLabel` `` — `` `stores/bloomreachVsfConfig.ts:39` `` (reuse; do NOT reuse `termsAndConditionsCheckboxLabel` at `:40`)
- `` `testRideFormConfig.crmSignup` `` — the terms checkbox sentence, read with an inline code fallback ("I have read and agree to the test ride terms and conditions.") after BS-3801's wiring (`BS-3812#C5`, 22 Nov 2026). Field labels and field errors have no Bloomreach field and stay code text in this section. This story does not call `useTestRideCopy`, which will not exist (`BS-3812#C5`). AC3 no longer asks for sheet copy from config, so no terms-body field is needed from BS-3812
- No new `NUXT_ENV_*` mapping is required.

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| BS-3801 (request page shell + page route) | Open (sibling, Wave 2) | This section needs the page to mount on. BS-3801 creates `pages/TestRide/TestRide.vue`, `#test-ride-contact`, and `#test-ride-submit`; none of them is on `origin/dev` @ `724f0182`. Consumes `BS-3801#C1`: the page shell order, the section heading the page renders, and the last-child `type="button"` Send Request button that calls this section through a ref (O1). Since 18 Nov the row also gives this story the button's state: it stays in its normal enabled style and this story disables it only while a request is in flight (D1). |
| BS-3802 (bike control + comma-separated string) | Open (sibling) | Supplies the `bike_type` string this section writes to the profile. This story consumes the string; it does not build the control. |
| BS-3803 (selected shop) | Open (sibling) | Supplies the chosen shop the request is sent to. Consumes `BS-3803#C3`: `selectedStore` from `useTestRideLocation()`, a `ComputedRef` that is `null` when no shop is selected or the list is empty. The record carries `locationInformation.storeName` and `locationInformation.emailAddress`, and `emailAddress` may be blank (BS-3799). A `null` value means there is no shop to send to, so the submit handler sends nothing. The handler reads the email from this record for `sendBookTestRideEmail` and never renders it, logs it, or pushes it to `dataLayer`. |
| BS-3901 (desktop layout; field arrangement) | Open (sibling), not a blocker | Decided by the developer in the BS-3901 grill, 19 Nov 2026 (D3). The acceptance criteria are silent on arrangement, so the prototype (indicative, `design-inventory-v1.8.md:178`) is the guide. `TestRideRequestContact` puts First Name and Last Name side by side at every width, and Email and Phone side by side from 1024px (`@include for-desktop`), one per row below that. BS-3901 now sets `#test-ride-contact` to `test-ride__band test-ride__band--narrow` from 1024px: 45rem of content, BS-3801's gutter padding outside it, centred, and Send Request capped at 45rem so it lines up (`BS-3901#C2`, 26 Nov 2026). `TestRideRequestContact` lays out its own field rows inside that width and sets no width of its own. Below 1024px both are full width less the gutter. Needs a row in section 4 and a structure test when `/technical-analysis BS-3804` next runs. |
| BS-3812 (`crmSignup` only) | Open (sibling) | `BS-3812#C5` (22 Nov 2026): only `crmSignup` is a Bloomreach field for this section. Labels and errors stay code text here. AC3 no longer asks for sheet copy from VSF config (amended 2 Dec 2026), so no field is needed and the row is `GREEN`. |
| BS-3805 (submission time + enquiry-counter reorder) | Open, NOT a blocker | Date/time merge tags in the dealer email stay blank for this form until BS-3805. A rejected server call still consumes an enquiry number until then. |
| BS-3813 (new analytics event) | Open, NOT a blocker | This story adds no analytics event. |
| Legal terms wording | External, not a blocker | The terms and privacy wording is Legal's. The criteria now only open the T&Cs page, so this story needs no new Bloomreach field. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: `integrations/src/testRide/testRideService.ts` is called by the overlay `StoreFinderBTRF.vue` (`:212-228`) and will be called by the new section. The Joi relaxation and the new `bike_type` property are the only shared-service edits.
- **Locking tests**: `StoreFinderBTRF.spec.ts` does not lock the disabled Send state and does not snapshot the customer-properties command (per brief recon). Run the test-ride service tests and overlay tests as the regression baseline; confirm no spec asserts `testRideDate`/`testRideTime` as required before relaxing them.
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts`). Every storefront renders the same section and validation; each shows the same empty phone box. Labels and the phone error are code text, the same in every market. Only the terms checkbox sentence (`crmSignup`) reads market copy, with a code fallback. Every market opens the same T&Cs link target.
- **Env mapping trap**: None. No new `process.env`/`NUXT_ENV_*` value is read, so no `nuxt.config.js` `env: {}` entry is needed.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `testRideFormConfig.crmSignup` (Bloomreach `vue-storefront/config`) | Market editors publish per channel | Inline code sentence |
| Terms link target (the T&Cs page) | None new. The interim merged modal reads Bloomreach RTE `testRideFormConfig.termsAndConditionsModalContent` (Jira comments `476558`, `476679`; not re-read in code) | The link opens the T&Cs page |
| `marketingSignUpCheckboxLabel` (`bloomreachVsfConfig.ts:39`) | Already populated | Existing default |

---

## 8. Security / PII / GDPR
- **PII touched?** Yes — first name, last name, email, phone are collected by the new section and sent through the existing send path. No new storage or new sink is introduced.
- **GTM / analytics**: No new `dataLayer` event. No raw or hashed email/phone/name is added anywhere. The overlay's hashed-PII event stays on the overlay; BS-3813 owns the new page's event.
- **Cookies / consent**: Marketing consent is recorded through the existing `sendTestRideEvent` path only when the box is ticked, with category and country unchanged. An unticked box records `critical_updates` only.
- **Secrets**: None. No credentials enter the client bundle.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop (`/implement-ticket`)
1. **Baseline Green**: Run `StoreFinderBTRF.spec.ts` and confirm it is green. No `testRideService` spec exists yet, so no spec asserts `testRideDate`/`testRideTime` as required.
2. **Red**: Add the new contact-section spec cases below and confirm they fail.
3. **Green**: Implement the section, the Joi relaxation, and the `bike_type` property until tests and linters pass.
4. **Regression**: Re-run the overlay and service specs listed in §6.

> Test file naming: `.spec.ts` in `brompton-vsf`. The `integrations/` middleware tests live under `integrations/test/`; `origin/dev` @ `724f0182` has no `testRideService` spec, so this story creates `integrations/test/testRide/testRideService.spec.ts`.

### Unit test cases to add or update
| Spec file | Case | Expected |
| :--- | :--- | :--- |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Phone is required and starts empty | The phone input has no pre-filled value on any storefront; an empty phone is marked invalid on Send |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Required terms unticked on Send | Terms field marked invalid; no send call fires |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Invalid form on Send | Every invalid field marked; `getElementScrollPosition` targets the first; API not called |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Autofill tokens | Inputs carry `given-name`, `family-name`, `email`, `tel`; no `autocomplete="off"` on the form |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | No section heading | The mounted component contains no `h1`–`h6` element, because the page heads `#test-ride-contact` (`BS-3801#C1`) |
| `` `pages/TestRide/TestRide.spec.ts` `` | Send Request on an incomplete form | With every field empty, `#test-ride-submit` has no `disabled` attribute, and a click calls the section's submit handler, which scrolls and sends nothing (D1) |
| `` `pages/TestRide/TestRide.spec.ts` `` | Send Request while sending | With the section's loading flag true, `#test-ride-submit` has the `disabled` attribute (D1) |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Terms panel | Link opens the T&Cs page (AC3, amended 2 Dec 2026); if the interim `SfModal` is still in place, it opens and the tick still works |
| `` `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.spec.ts` `` | Valid send writes bikes | Profile receives `bike_type` as the BS-3802 comma-space string; a two-line value such as `C Line, Electric C Line` is passed |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | Empty date/time accepted | `testRideDate`/`testRideTime` empty strings pass Joi; non-empty still passes (overlay unchanged) |
| `` `integrations/test/testRide/testRideService.spec.ts` `` | `bike_type` on profile | Customer-properties command now includes `bike_type`; enquiry event still includes it |

### QA smoke (human)
- [ ] Happy path: UK shop, fill all fields, tick terms, Send Request with no date entered → request goes through; the phone box started empty.
- [ ] Negative / edge: before anything is filled, Send Request looks like a normal button. Send with terms unticked and a blank email → both marked, page scrolls to the first problem, nothing sent.
- [ ] Market check: Germany shop → phone box is empty; open terms link → the T&Cs page opens (or the interim modal, until the link replaces it).
- [ ] Profile check: choose two bike lines, send → profile records both as one comma-space value.
- [ ] Untouched regression: open the shop-page test-ride pop-up → still works with its date and time fields and greyed-out Send.

### Postman (if API/payload changes)
- The request body to the test-ride middleware now permits empty `testRideDate`/`testRideTime` and the profile command carries `bike_type`. Update the local test-ride collection request (or ship importable request JSON under `.scratch/work/BS-3804/`) to include an empty-date variant. Do not fire mutating requests against production.

---

## How to Defend This in Refinement
- **Why this approach**: The new form reuses the shop pop-up's proven send path, so a valid Send Request still emails the dealer and then updates Engage only on `is_valid`, while everything new (terms tick, required phone, scroll-to-first-error, autofill, and the chosen-bikes profile write) stays in a new section plus a two-line server change. That keeps the risky parts small and leaves the existing pop-up and account registration untouched.
- **Alternatives rejected**: Putting these fields onto the shop-page overlay would change a screen BS-3801 deliberately keeps as it is, and keeping the fixed country-to-code map was dropped when David struck the dialling-code default from the criteria on 18 Nov (pending developer confirmation, `grill-log.md` P1).
- **Invariants protected**: The shared send service stays isolated so the overlay's success path is unchanged (Invariant 4); the enquiry counter order is left for BS-3805 (Invariant 8); marketing consent keeps its category set and storefront country (Invariant 7); no new event carries PII (Invariant 7 GDPR); and no Salesforce store read or write-back is introduced (Invariant 1).

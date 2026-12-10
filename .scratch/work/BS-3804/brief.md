# BS-3804 — Request form: contact details, T&Cs, opt-in and validation (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`6` GREEN / `0` RED Requirements)
> **Jira**: [BS-3804](https://brompton.atlassian.net/browse/BS-3804) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-21`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

This story is the contact section on the new test-ride request page, under [BS-3798](https://brompton.atlassian.net/browse/BS-3798). Vue Storefront, the headless shop front also called Alokai, will host that page. The customer has already chosen bikes and a shop. Here they leave a name, an email, and a phone number so the shop can reach them.

David Tidy saved the acceptance criteria that are live at 11:35 UTC on 18 Nov 2026. The customer sees first name, last name, email, and phone number. On 18 Nov David struck through the words "(with country code, default from storefront)", so the phone no longer has to start with the code for the storefront they are on. A storefront is one of the eleven regional shops, such as the United Kingdom or Japan. The terms checkbox is required. The marketing checkbox is optional. If they press Send Request with a gap or a bad value, or with the terms unticked, each problem is highlighted, the page moves to the first problem, and the request is not sent.

The terms link opens the terms and conditions page. David Tidy amended this scenario on 2 Dec 2026, because the earlier wording (a sheet with copy from the VSF config, the security-hold clause, and a privacy-policy link) was wrong. If they tick marketing, Bloomreach Engage records that consent for the market they are on. Bloomreach Engage is the customer-profile and campaign-email system. The profile is what this story calls the SCV, the single customer view. The bikes they picked are written there as one `bike_type` value, with a comma and a space between names.

The last scenario says the browser fills the fields from details it already remembers once the customer clicks into a field.

The story notes say Legal must update the terms and the privacy policy, and that phase 1 does not check whether this person already sent a request.

[BS-3801](https://brompton.atlassian.net/browse/BS-3801) builds the page and leaves the form on a store page as it is. [BS-3802](https://brompton.atlassian.net/browse/BS-3802) owns the model control and the string this section sends. [BS-3803](https://brompton.atlassian.net/browse/BS-3803) owns the chosen shop. [BS-3805](https://brompton.atlassian.net/browse/BS-3805) owns the shop email body and the submission time. [BS-3812](https://brompton.atlassian.net/browse/BS-3812) owns the copy keys, including an empty terms body until Legal publishes it. [BS-3813](https://brompton.atlassian.net/browse/BS-3813) owns the new analytics event. This section does not add one.

### 1.2 How the Website Works Today (Codebase Reality)

There is no request page on `dev` @ `0a068e28`. Booking still happens in an overlay on the store page, `StoreFinderBTRF`. That overlay collects first name, last name, an optional phone, email, one bike from a dropdown, a preferred date and time, an optional message, and a marketing tick. It has no terms checkbox and no terms panel.

The phone rule allows a blank value. The error sentence talks about a country code, and the input does not start with one. The shared field component renders a plain input with no `autocomplete` attribute. The registration form turns autofill off for the whole form.

Send on that overlay is disabled while the form checker, vee-validate, says the form is invalid, and also while a request is in flight. A customer cannot press Send on a bad overlay, so that screen never scrolls to the first error.

A valid overlay calls the test-ride middleware. The server check, Joi, still requires a non-empty date and a non-empty time, and it still allows a blank phone. The enquiry number is taken before that check. Bloomreach Engage then receives a customer-profile update with email, first name, last name, phone, and country. That profile update does not include `bike_type`. The enquiry event does include `bike_type`, as the single label from the dropdown. Consent uses three categories when marketing is ticked, and only critical updates when it is not. The country on that consent prefers the storefront's country name.

```mermaid
flowchart LR
    A["Store page overlay"] --> B["vee-validate"]
    B -->|"invalid: Send stays disabled"| C["No request"]
    B -->|"valid Send"| D["Test-ride middleware"]
    D --> E["Dealer email"]
    E -->|"is_valid"| F["Profile, enquiry event, consent"]
```

#### Key Existing Code Snippets

Phone is optional, and Send cannot be pressed while the form is invalid. `brompton-vsf` @ `0a068e28`, `components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue`.

```vue
<StoreFinderContactFormField
  :rules="{required: false, regex:/^\+?\d*$/}"
  label="Caps Phone Number"
  v-model="testRideForm.phoneNumber"
  name="phone-number"
/>
<!-- line 87 -->
:disabled="invalid || randemLoading"
```

The profile update omits `bike_type`. The server still requires a date and a time. `integrations/src/testRide/testRideService.ts`.

```typescript
properties: {
  email: params.email,
  first_name: params.firstName,
  last_name: params.lastName,
  phone: params.phone,
  country: params.country
}
// Joi, lines 253-258
phoneNumber: Joi.string().regex(/^\+?\d*$/).allow('').optional(),
bikeType: Joi.string().required(),
testRideDate: Joi.string().required(),
testRideTime: Joi.string().required()
```

The consent country prefers the storefront. `composables/useRandem/index.ts:149-160`. The category list is `integrations/src/utils/constants.ts:13`. The marketing label already comes from config (`stores/bloomreachVsfConfig.ts:39`). Account terms are a different label on the same store (`:40`) and point at `/legal/privacy-policy` only inside registration copy.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: The store-page overlay already collects a name, an email, an optional phone, one bike, and a marketing tick. Bloomreach Engage already stores the consent against the storefront's country. BS-3801 adds the request page and leaves that overlay on the store page.
- **Point 2 (What we are changing surgically)**: The new page gets its own contact section. First name, last name, email, phone, and the terms tick are required. The phone is a plain field with no pre-filled dialling code, because David struck that wording on 18 Nov. The marketing tick stays optional and keeps today's label. Send Request stays pressable when something is wrong, marks every problem, and scrolls to the first one. A valid send writes the chosen bikes onto the customer profile as one comma-separated value, and records marketing consent the way the overlay already does.
- **Point 3 (What is blocked or needs PO confirmation)**: Product can leave this story as written. David removed the email-typo hint, the blur-only errors, and bot protection on 9 Oct. David amended the terms scenario on 2 Dec so the link opens the T&Cs page, and no product decision is open. Legal still owns the final terms and privacy wording.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses the existing send methods, the marketing label, the three consent categories, and the storefront country those consents already prefer. The model string is the one BS-3802 formats with a comma and a space. The merged interim terms modal uses `SfModal`, the dialog the site already opens for this kind of copy. The scroll helper that already clears the header is `getElementScrollPosition`.
- **Alternative we rejected & why**: Putting these fields onto the store-page overlay would change a screen BS-3801, edited at 14:14 on 9 Oct, keeps as it is. The phone needs no storefront dialling-code map any more, so the section adds no `diallingCodes.ts` and no phone package.
- **System invariants protected**: Shop search and Salesforce stay on their current path. The overlay's `book_a_test_ride_form` event, including hashed email and phone, stays on the overlay. BS-3813 owns the submission event for the new page. Consent categories stay `products_and_offers`, `surveys_and_research`, and `critical_updates` when the box is ticked, and `critical_updates` alone when it is not. The country on that consent stays the storefront country. All 11 storefronts get the same plain phone field. The overlay still sends a date and a time, so an empty appointment is only possible from the new form. The terms link opens the T&Cs page, and the interim modal stays only until that link replaces it.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Asitha said we can reuse the current form if nothing new is added. Why is this a new section?"***
   - **Your Answer**: David Tidy confirmed on 4 Nov at 09:46 UTC that reusing existing functionality is fine. The comment on 13 Oct at 06:42 says to reuse the current form when the new screen adds nothing. David's acceptance criteria, last saved at 11:35 UTC on 18 Nov, add a required terms tick, a terms link, a scroll to the first problem, browser autofill, and a profile value for more than one bike. The store-page overlay keeps the fields it has today, including the date, because BS-3801 at 14:14 says that screen continues with the existing UI. Its Send button stays disabled while the form is invalid. `StoreFinderBTRF.spec.ts` does not lock that disabled state.
2. **Q: *"The scenario says Multiples. Is that a choice on the model list?"***
   - **Your Answer**: BS-3802 stores Any model, or the chosen line names in group order, joined with a comma and a space. Multiples in this scenario is that second case. The profile property `bike_type` receives the same string. One line is sent as that one name, for example `C Line`. Two lines are sent as `C Line, Electric C Line`. Any model is sent as the words Any model. The live overlay still sends one dropdown label, including Not Sure, and the same profile property will receive that label when someone uses the overlay.
3. **Q: *"Do we still suggest a Gmail typo, show an error on blur, collect a date, or add Turnstile?"***
   - **Your Answer**: David removed three scenarios from this story at 14:22 on 9 Oct: the email typo suggestion, the error that appears when the customer leaves an invalid email or phone, and bot protection. Feature Descriptions on the parent, saved at 16:34 the same day, drops appointment selection and the Turnstile assumption. The story note says phase 1 does not look for a duplicate request. Invalid email and phone still fail when the customer presses Send Request, which is the scenario that remains. The dealer email's date and time tags are empty on this new form until BS-3805 writes the submission time. The enquiry number is still taken before the server check. Client validation stops an ordinary invalid form from calling the server.
4. **Q: *"Legal has not written the terms. Can we build the form?"***
   - **Your Answer**: BS-3812 has no field for the panel body (`BS-3812#C5`, 22 Nov 2026), and David's amended scenario no longer asks for one: the link opens the T&Cs page. The story note still names Legal as the owner of the terms and privacy wording. The merged build opens a Bloomreach RTE modal as an interim (`grill-log.md` D3). Account registration keeps its own terms label.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | On Your contact details, the customer sees First name, Last name, Email, Phone number (the words "with country code, default from storefront" were struck through on 18 Nov 2026), a required T&Cs checkbox, and an optional marketing opt-in checkbox. | The overlay has first name, last name, optional phone, email, one bike, date and time, optional message, and a marketing tick (`StoreFinderBTRF.vue:28-82`). Phone has no dialling-code default (`:30-36`). There is no terms checkbox. The marketing label is `marketingSignUpCheckboxLabel` (`bloomreachVsfConfig.ts:39`). | Feasible on the new page section. A plain phone input needs no map. | New section on the page BS-3801 creates. Do not add a terms checkbox to `StoreFinderBTRF` or `StoreFinderContactFormField`. Registration keeps `termsAndConditionsCheckboxLabel`. | Require first name, last name, email, phone, and the terms tick. Marketing stays optional. The phone starts empty with no dialling code. Labels and the one phone error are code text, because BS-3812 has no field for them (`BS-3812#C5`); only the terms checkbox sentence reads `crmSignup`. The earlier fixed dialling-code map is dropped (`grill-log.md` pending P1). | `GREEN` |
| **AC2** | If a required field is empty or invalid, or the terms are unticked, Send Request highlights each problem, scrolls to the first problem, and does not send the request. | Send is disabled while vee-validate reports the form invalid (`StoreFinderBTRF.vue:87`), so the overlay never scrolls. `getElementScrollPosition` (`helpers/ui-helpers.ts:31-38`) already clears the header height. Joi still rejects a missing date or time (`testRideService.ts:257-258`) and consumes an enquiry number before that check (`:63-70`). | Feasible. The new button stays enabled when the form is invalid, and it stays disabled only while the shared loading flag is true. | New section and a small Joi change: `testRideDate` and `testRideTime` allow an empty string. The overlay still sends both, so its success path is unchanged. Do not reorder `getNextEnquiryId` here. BS-3805 owns that, and it owns the submission time in the shop email. | On Send Request, validate, mark every invalid field, scroll to the first with `getElementScrollPosition`, and skip the API. A valid send calls the existing methods with an empty date and an empty time. Until BS-3805, those two merge tags in the dealer template are blank. A hand-built request that fails the server check still consumes an enquiry number. | `GREEN` |
| **AC3** | _Live AC since 2 Dec 2026 (David Tidy):_ the terms link is clicked and the terms and conditions page opens. The earlier wording (sheet with VSF-config copy, security-hold clause, Privacy Policy link) is struck. | There is no terms sheet in `dev` @ `0a068e28`. `SfModal` is the dialog used elsewhere, for example `components/vue-storefront/NewsletterModal.vue:2`. Per Jira comments `476558` and `476679` (not re-read in code in this sync), PR 1837 merged to dev on 3 Dec 2026 with a `TestRideTermsModal` that renders Bloomreach RTE `testRideFormConfig.termsAndConditionsModalContent`. QA passed the link on DEV on 7 Dec (comment `477078`). | Feasible. A link or an interim modal both fit the new section. | New control on the contact section only. Do not point this checkbox at `termsAndConditionsCheckboxLabel`. | Criteria win (developer, 10 Dec 2026): the terms link opens the T&Cs page. The merged RTE modal stays as an accepted interim and is named in the QA notes. No stand-in legal sentence goes into code, and Q1 is closed (`grill-log.md` D3). | `GREEN` |
| **AC4** | If the customer ticks marketing, the request records marketing consent in Bloomreach Engage for that storefront's market. | A ticked box sends `products_and_offers`, `surveys_and_research`, and `critical_updates`. An unticked box sends only `critical_updates` (`constants.ts:13`, `testRideService.ts:196-216`). `useRandem` sets the consent country from the channel metafield `storeCountryName`, and uses the shop country only when that metafield is empty (`useRandem/index.ts:149-160`). | Feasible with the current consent commands. The storefront market is already the country those commands prefer. | Shared `sendTestRideEvent`. The new section passes `marketingOptin` the same way the overlay does. An unticked box still sends `critical_updates`, which this scenario does not withdraw. | Call `sendTestRideEvent` only after the shop email returns `is_valid`, as the overlay does. Keep the category set and the placement `book test ride`. Do not add a second marketing label. | `GREEN` |
| **AC5** | When the customer selects a bike, or Multiples, the request updates `bike_type` on the customer SCV as a comma-separated value that includes a space, for example `A Line, C Line, P Line`. | The profile command writes email, name, phone, and country, and omits `bike_type` (`testRideService.ts:124-129`). The enquiry event stores one `bike_type` string (`:149`). Joi accepts any non-empty string (`:256`), so `C Line, Electric C Line` already passes. The overlay dropdown cannot select two lines. | Feasible. Engage customer properties accept another field on the command that already runs. | Shared profile command. The overlay's single label, including Not Sure, will also land on `bike_type`. No unit test snapshots that command. The event property stays, so the enquiry history keeps the same string. | Write `bike_type` on the customer properties and keep it on the enquiry event. The value is the BS-3802 string: `Any model`, or the chosen labels joined with `, `. This story does not build the model control. | `GREEN` |
| **AC6** | When the customer clicks into a field, the browser autofills it from previous data. | `StoreFinderContactFormField.vue:11-19` sets no `autocomplete` attribute. Registration sets `autocomplete="off"` on the form (`pages/Register/Register.vue:15-19`). | Feasible with standard autocomplete tokens on the new inputs. | New inputs only. Leave the shared field component and the registration form unchanged, so the overlay and account creation keep their current autofill behaviour. | Set `given-name`, `family-name`, `email`, and `tel` on the four inputs. Do not set `autocomplete="off"` on this form. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Field rows on wide screens (decided by developer in the BS-3901 grill, 19 Nov 2026, D3)**: The criteria list the four fields but not how they sit, so prototype 1.8 is the guide (indicative). This section puts First Name and Last Name side by side at every width, and Email and Phone side by side from 1024px. The rows live in this story's own contact component, because BS-3901 leaves the contact section as one full-width block, and a later summary-box story can then add its column without moving these fields.

- **Email typo suggestion, blur-only errors, and bot protection**: David Tidy removed those three scenarios from Story Acceptance Criteria at 14:22 UK time on 9 Oct 2026 (`customfield_11163`, changelog `1180004`). Feature Descriptions on BS-3798, saved at 16:34 the same day, removes assumption A7, the Turnstile assumption. The epic Story Description still lists A7 and is the creation snapshot. We do not build a typo hint, a blur-only error, or bot protection. Invalid email and phone still fail on Send Request, because that scenario stayed.
- **No appointment on this form**: Feature Descriptions at 16:34 drops date and time selection for this phase. This story's contact list has no date and no message. The overlay keeps both, because BS-3801 at 14:14 says a test ride from a store page or from Find a Store continues with the existing UI. Joi learns to allow an empty date and time so this form's send can return `is_valid`. The overlay still passes both values. BS-3805 writes the submission time into the shop email and moves the enquiry counter to after the server check. Until that story, the dealer template's date and time tags are blank for this form, and a rejected server call still consumes a number.
- **No duplicate check**: Story Description note, present since the field was split at 11:42 on 9 Oct and never edited away. Phase 1 sends every valid request. Each send overwrites `bike_type` on the profile with the latest string.
- **Phone is required on the new section**: The live scenario is titled Required fields. The only control it calls optional is the marketing tick. The terms tick is called required. First name, last name, email, and phone sit in that required set. The phone error BS-3812 catalogued is "Enter your phone number". The overlay phone stays optional (`StoreFinderBTRF.vue:31`), and the server rule stays optional (`testRideService.ts:253`), so the existing form can still send a blank phone.
- **Country code default removed (18 Nov 2026 11:35 UTC, changelog `1204124`)**: David Tidy struck "(with country code, default from storefront)" from the Required fields scenario. Story Notes in Jira carry no new text; the hash moved with the same edit. The acceptance criteria are the requirement, so the phone is a plain required field with no pre-filled code. The fixed ISO-country-to-code map (`diallingCodes.ts`) and its tests leave the plan. Whether to keep the map anyway is the developer's call and sits in `grill-log.md` as pending P1, recommended answer: drop it. No Product question, and no sibling cites the map, so no contract row moves.
- **Dev Total SPs after the strike**: The map was a fixed 11-entry constant and one test, so the 4.0 total and tier L stay. The phone prefix wording leaves the UI row. Revisit if the developer wants 3.5.
- **Multiples and Any model**: David added the SCV scenario at 14:27 on 9 Oct (`changelog 1180011`). "Multiples" is more than one line, and the example is `A Line, C Line, P Line` with a space after each comma. BS-3802's string is that format, or the words Any model. This story sends that string. It does not add a choice labelled Multiples.
- **Marketing consent for the market**: `storeCountryName` is already the country on the consent (`useRandem/index.ts:149-160`). The categories stay the constant at `constants.ts:13`. An unticked box still records `critical_updates` only. The scenario describes the ticked case and does not withdraw the unticked one. The label stays `marketingSignUpCheckboxLabel`.
- **Terms panel and Legal**: The story note names the Legal dependency. BS-3812 has no field for the sheet body, and Legal has not published the security-hold clause or the privacy link. `SfModal` is the existing dialog. An empty body opens an empty panel. We do not hardcode `/legal/privacy-policy` into this panel, because the link belongs in the Legal HTML. Registration keeps its own terms label (`bloomreachVsfConfig.ts:40`).
- **Autofill**: David added this scenario at 16:53 on 9 Oct (`changelog 1180120`). The new inputs use `given-name`, `family-name`, `email`, and `tel`. We do not copy `autocomplete="off"` from `Register.vue:19`.
- **Reuse comment**: Asitha Navaratne, 13 Oct 2026 06:42, comment `468387`: "If nothing new is added, the current form functionality can be reused here." The criteria above are new, so the contact section is new. The send methods, the consent categories, and the marketing label are the reuse.
- **David Tidy reply on reuse (4 Nov 2026 09:46 UTC, comment `472022`)**: "Good to reuse existing functionality", replying to Asitha's comment `468387`. The acceptance criteria were next edited on 18 Nov (`changelog 1204124`, country-code wording struck), which does not change the need for a new section. The reply confirms reuse of the send methods, consent categories, and marketing label, which is what this brief already reuses. No row changes. The 3 Nov and 4 Nov changelog entries (rank, assignee) and the 3 Nov Epic colour edits change no requirement.
- **BS-3803 contract `C3` (5 Nov 2026)**: BS-3803 now names this story a consumer of `selectedStore` from `useTestRideLocation()`. It is `null` with no selected shop, and its `emailAddress` may be blank. This story sends nothing when it is `null` and never renders, logs, or pushes the email. Recorded in the spec's Section 5 and the Jira fence.
- **BS-3801 contract `C1` (11 Nov 2026)**: BS-3801 now names this story a consumer of its page shell. The page heads `#test-ride-contact` with BS-3812's `contactHeading` ("Your contact details"), so the contact section adds no heading of its own. The Send Request button stays the last child of the page with `type="button"`, which settles the wiring question: the button calls the section's submit handler through a component ref. The page also imports nothing from `useStoreFinder`, so the dialling-code lookup stays inside the section. No acceptance criterion moves, and every row stays `GREEN`. Recorded in the spec's Sections 4, 5, and 9, the plan, and the Jira fence.
- **BS-3801 contract `C1` revised (18 Nov 2026), Send Request look decided by developer in grill**: BS-3801's grill (D5) left Send Request in its normal enabled style and handed this story the greyed-out look that prototype v1.8 shows until the contact fields and terms are filled. Neither story's acceptance criteria describe the button's look. This story's "Submit with missing information" scenario needs a tap on an incomplete form to highlight each field and scroll to the first, so the button keeps its normal style and is disabled only while a request is in flight, as the AC2 row already says. The greyed-out look is not built (`grill-log.md` D1). The C1 row now says this, and the spec gains two page-test rows. BS-3801's Jira Technical Analysis field still says the button "stays inactive until name, email, phone, and terms are valid", which no longer matches. Every row stays `GREEN`.
- **Sibling contract changes (26 Nov 2026 sync)**: `BS-3812#C5` (22 Nov): only `crmSignup` is a Bloomreach field for this section; labels, errors, and the sheet body are code text, and `useTestRideCopy` will not exist. `BS-3812#C3` names the heading and button keys `contactHeading` and `sendRequestLabel`. `BS-3801#C1` (26 Nov): this story styles `&:disabled` on `.test-ride__submit` after `&:active`, reading `--test-ride-submit-blue`; the page is a 600px column below 1024px. `BS-3901#C2` (26 Nov): `#test-ride-contact` is a 45rem centred band from 1024px, and Send Request is capped at 45rem; this component sets no width. Specs, plan, and Jira fence updated. No acceptance criterion moves except AC3.
- **Analytics**: This story does not push `book_a_test_ride_form`. That event carries hashed email, hashed phone, and the shop email (`StoreFinderBTRF.vue:242-253`). BS-3813 owns the new submission event, without those fields.
- **Sheet versus a new component**: The site has `SfModal` and no separate bottom-sheet component. The terms open in `SfModal`.

- **Q1 answered by Jira and confirmed by the developer (10 Dec 2026)**: David Tidy, comment `476528`, 2 Dec 2026 09:22 UTC: "I have amended the AC, that one was clearly wrong, it should just open the T&Cs page." AC3 now ends "The terms and conditions page opens", and the config-sheet wording is struck (AC edits 2 Dec 11:23, 3 Dec 05:03, 7 Dec 12:01, 8 Dec 05:56 and 10:16 UTC). Asitha Navaratne continued with a Bloomreach RTE modal (`476558`) and merged it to dev on 3 Dec (`476679`, PR 1837). The developer confirmed David's answer and decided the criteria win, with the modal recorded as an interim (`grill-log.md` D3). The AC3 row is `GREEN`, and the Q1 fence is replaced by the closed sentence.
- **Dialling-code map dropped (developer, 10 Dec 2026)**: confirmed in `grill-log.md` D2. The phone stays a plain required field.
- **Delivery status (Jira, 10 Dec 2026)**: Jira shows `80. UAT`. Udana Rathnayaka's DEV test (comment `477078`, 7 Dec) covers all six scenarios and asks Asitha and David to merge to UAT. The tech spec below was written before the build, so its code citations are not re-verified against the merged branch.
- **Other Jira changes**: Story Notes and the parent Epic were edited too (7 Dec 12:01 and 13:27, 8 Dec). The live notes still hold the Legal dependency and no duplicate check, and the epic Feature Descriptions hash is unchanged, so no row moves. `BS-3812#C5` (`crmSignup`, 3 Dec) is a wording change the contract ack covers. The epic links prototype v1.8, and this story's design inventory has not been re-read for it (prototype heads-up in the bell, no requirement moves).

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None open. The AC3 terms-sheet question (26 Nov 2026) closed on 10 Dec 2026 when the amended AC3 dropped the sheet copy. The profile command can carry `bike_type`. The consent country is already the storefront. The dialling codes follow countries the website already stores. Empty appointment fields are a sequencing note for BS-3805, and Feature Descriptions already dropped appointment selection.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The removed scenarios are struck in the changelog. "Multiples" matches the comma-separated example and the BS-3802 string. The store-page overlay and the new section are split by BS-3801's 14:14 edit.

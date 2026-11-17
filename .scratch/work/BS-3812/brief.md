# BS-3812 — Test ride copy controlled in the VSF config file in Bloomreach (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`3` GREEN / `0` RED Requirements)
> **Jira**: [BS-3812](https://brompton.atlassian.net/browse/BS-3812) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` branch `dev` @ `0a068e28` (`2026-10-14`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A content editor should be able to change the words of the new test ride journey for one market without a code release. The story was written by David Tidy. The acceptance criteria were saved at 11:45 on 9 Oct 2026 and have not been edited since. The story note, edited at 15:42 the same day, says the wording lives in config and is not hard-coded. David removed the earlier phrase "Answers A, F and H" in that edit and left the rule itself.

Vue Storefront, also called Alokai, is the website framework. The VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system editors already use to change per-market copy. Each of the 11 storefronts has its own copy of that document. The 11 storefronts are Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, the United Kingdom, and the United States.

The acceptance criteria ask for three things. When a test ride element renders, its words come from that storefront's config. The editor can change the call-to-action labels (the default quoted in the story is "Test ride a Brompton"), the bar copy, the inline card heading and body, the form heading, intro, and section headings, the field labels and errors, the Send Request label, the terms text, the What to expect items (photo ID, a card, and a security hold), the confirmation copy, the availability message, the "not available in this market" copy, and email copy where that copy is held in config. If a key is missing, the customer sees the UK English default and the missing key is logged.

This story owns the catalogue and the fallback. It does not draw the bar, the card, the form, or the confirmation panel. Those screens are [BS-3801](https://brompton.atlassian.net/browse/BS-3801), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), [BS-3804](https://brompton.atlassian.net/browse/BS-3804), [BS-3807](https://brompton.atlassian.net/browse/BS-3807), [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3809](https://brompton.atlassian.net/browse/BS-3809), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811). The hero image on the request page is [BS-3801](https://brompton.atlassian.net/browse/BS-3801). The moment the not-available sentence appears is [BS-3799](https://brompton.atlassian.net/browse/BS-3799).

The parent feature's actively edited field is Feature Descriptions, last saved at 16:34 on 9 Oct 2026. That edit kept the scope line "All customer-facing copy controlled per storefront in the VSF config file in Bloomreach." It also kept assumption A1, that the emails go out through Bloomreach Engage templates. Bloomreach Engage is the system that sends campaign and transactional email. The same edit removed assumptions A2, A3, and A7. The epic Story Description is the older snapshot and still lists those three. The out-of-scope list in Feature Descriptions still drops date and time selection.

Asitha Navaratne wrote a Technical Analysis at 07:56 on 15 Oct 2026 and, at 07:43 the same morning, asked David Tidy, Kamil Stepien, and Nicolas Duhem to verify the field list. Kamil Stepien added "just a note here that we need fields" at 09:00 UTC on 3 Nov 2026, and David Tidy replied at 09:41 UTC on 4 Nov that he will provide field names, wording, and translations. The list Asitha posted matches the current Book a Test Ride overlay more closely than the new form. The verification against the sibling stories is in section 4.

### 1.2 How the Website Works Today (Codebase Reality)

The default layout loads the current market's Bloomreach document once, during the first server render. Nuxt 2 is the framework that draws that first HTML on the server and then hands the page to the browser. The load uses the market's `brChannel` and requests `vue-storefront/config`. It copies nine sections into a Pinia store. Pinia is the in-memory store the pages read. A missing marketing label becomes an empty string. Nothing in that load looks at the UK document when a key is blank.

```45:69:brompton-vsf/composables/useBloomreachVsfConfig/index.ts
      const { data } = await axios.get<VueStorefrontConfigResponseBR>(
        `/delivery/site/v1/channels/${brChannel}/documents/${DOCUMENT_IDENTIFIER}`,
        { baseURL: process.env.NUXT_ENV_BLOOMREACH_URL }
      );
      // ...
      formConfig.value = {
        marketingSignUpCheckboxLabel: sanitizeHtmlValue(document.formConfig?.marketingSignUpCheckboxLabel),
        termsAndConditionsCheckboxLabel: sanitizeHtmlValue(document.formConfig?.termsAndConditionsCheckboxLabel)
      };
      headerConfig.value = document.headerConfig;
```

`VueStorefrontConfigBR` starts at line 125. Line 123 is the closing brace of the header section, which is why a note that says "line 123" is one section early. There is no `testRideConfig` field. `VueStorefrontFormConfigBR` (`types/bloomreach/VueStorefrontConfigBR.ts:61-64`) holds only the marketing checkbox label and the registration terms label.

The layout calls this load for every page that uses it (`layouts/default.vue:121-125`). Header, product, checkout login, and registration all read sections from the same store. A fallback added inside `load()` would change those pages as well as test ride.

Production logging keeps `error` and drops `info` and `warn` (`composables/useLogger/index.ts:21-23` and `:56-63`). A missing-key log written with `Logger.warn` would not appear in production. `Logger.error` still writes.

Vue i18n, the translation-file system, does fall back to `en-GB` (`i18n.config.ts:57` and `:63`). Find a Store's "Sorry!" empty state uses that system (`pages/StoreFinder/StoreFinder.vue:24-25`). The Bloomreach loader does not.

The existing Book a Test Ride overlay on a store page takes its labels from those translation files: First Name, Last Name, Phone Number, Email Address, Bike Type, Preferred Date and Time, Message, and Send Message. The marketing checkbox is the one sentence already read from Bloomreach (`stores/bloomreachVsfConfig.ts:39`). The overlay does not render a terms sheet. After a successful send it closes. There is no confirmation panel, no sticky test ride bar, and no inline card in the repository today.

Global reuses the `en-GB` translation locale and has its own Bloomreach channel (`storefronts.config.ts:178-185`). A missing Bloomreach key on Global is not automatically the UK channel's document.

```mermaid
flowchart LR
  Layout["Default layout"] --> Load["useBloomreachVsfConfig load"]
  Load --> Doc["Current market vue-storefront/config"]
  Doc --> Store["Pinia sections"]
  Store --> Reader["New test ride reader"]
  Defaults["UK English constants in code"] --> Reader
  Reader --> NewSurfaces["Bar, card, new form, confirmation"]
  I18n["Translation files, fallback en-GB"] --> Overlay["Existing store-page overlay"]
```

#### Key Existing Code Snippets

The form section the overlay already shares with registration:

```61:64:brompton-vsf/types/bloomreach/VueStorefrontConfigBR.ts
export interface VueStorefrontFormConfigBR {
  marketingSignUpCheckboxLabel: string;
  termsAndConditionsCheckboxLabel: string;
}
```

The document shape the new group has to join. The interface starts at line 125, after the header section closes at line 123:

```125:135:brompton-vsf/types/bloomreach/VueStorefrontConfigBR.ts
export interface VueStorefrontConfigBR {
  pdpConfig: VueStorefrontPdpConfigBR;
  productSubscriptionConfig: VueStorefrontProductSubscriptionConfigBR;
  orderConfirmationPageConfig: VueStorefrontOrderConfirmationPageConfigBR;
  bikeRegistrationPageConfig: VueStorefrontBikeRegistrationPageConfigBR;
  verificationConfig: VueStorefrontVerificationConfigBR;
  formConfig: VueStorefrontFormConfigBR;
  myRegisteredBikesPageConfig: VueStorefrontMyRegisteredBikesPageConfigBR;
  checkoutLoginPageConfig: VueStorefrontCheckoutLoginPageConfigBR;
  headerConfig: VueStorefrontHeaderConfigBR;
}
```

### 1.3 Working catalogue (recommendation)

The strings below are the group to add as `testRideConfig`. Quoted defaults are the words a sibling acceptance criterion already prints. Where a sibling names the element and does not print the sentence, the default is a plain UK English constant so a blank market is not a blank screen. Editors replace either kind in Bloomreach. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) adds the hero image on this same object later. This story does not add the image.

| Key | UK English constant | Where the words are already written |
| :--- | :--- | :--- |
| `ctaLabel` | Test ride a Brompton | BS-3812 default, and the button on BS-3808, BS-3810, and BS-3811 |
| `minimisedTabLabel` | Test ride | BS-3809 tab |
| `barCopy` | Test ride a Brompton | BS-3812 "bar copy". No sibling quotes a second sentence on the bar, so the constant matches the button |
| `inlineCardHeading` | Test ride a Brompton | BS-3810 heading, words not quoted |
| `inlineCardBody` | Submit this form and the store will contact you to schedule an appointment. | BS-3810 body, using the intro sentence BS-3801 does quote |
| `formHeading` | Try a Brompton | BS-3801 |
| `formIntro` | Submit this form and the store will contact you to schedule an appointment. | BS-3801 |
| `modelSectionHeading` | Which model(s) do you want to try? | BS-3801 section order; wording from prototype v1.8, decided by developer in BS-3801 grill, 2026-11-18 |
| `storeSectionHeading` | Select your closest store | BS-3801 section order; wording from prototype v1.8, decided by developer in BS-3801 grill, 2026-11-18 |
| `contactSectionHeading` | Your contact details | BS-3804 section name |
| `modelFieldLabel` | Model | BS-3802 field |
| `anyModelLabel` | Any model | BS-3802 |
| `firstNameLabel` / `firstNameError` | First name / Enter your first name | BS-3804 field. The error sentence is not quoted |
| `lastNameLabel` / `lastNameError` | Last name / Enter your last name | BS-3804 |
| `emailLabel` / `emailError` | Email / Enter a valid email address | BS-3804 |
| `phoneLabel` / `phoneError` | Phone / Enter your phone number | BS-3804 |
| `termsCheckboxLabel` | I agree to the test ride terms and conditions | BS-3804 checkbox. The legal sentence is not quoted |
| `termsSheetBody` | Empty until Legal publishes it | BS-3804 sheet, including the security-hold clause and a Privacy Policy link. Story note names Legal as the dependency |
| `sendRequestLabel` | Send Request | BS-3804 and BS-3812 |
| `showingLocationsNear` | Showing locations near [area] | BS-3803. The page story substitutes the place name |
| `locationNotFoundMessage` | We could not find that location. Check it and try again. | BS-3803. The sentence is not quoted |
| `loadMoreStoresLabel` | Load more stores | BS-3803 |
| `notAvailableMessage` | No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance | BS-3799 scenario 5 (3 Nov edit). The old whole-market sentence is retired |
| `findAStoreLinkLabel` | Find a store | BS-3799 link |
| `whatToExpectStoreWillContact` | The store will contact you. | BS-3806 and BS-3807 list |
| `whatToExpectIdAndCard` | Bring photo ID and a card. | BS-3806 |
| `whatToExpectSecurityHold` | Some stores require a security hold. | BS-3806. The story note on BS-3806 says this wording is editable per storefront |
| `confirmationHeading` | Request sent! | BS-3807 |
| `confirmationBody` | [store] will contact you shortly. | BS-3807. The panel substitutes the shop name |
| `availabilityMessage` | Availability may vary. Please call to confirm for specific models. | BS-3807 |
| `callStoreLabel` | Call store | BS-3807 mobile |
| `emailStoreLabel` | Email store | BS-3807 desktop |
| `directionsLabel` | Directions | BS-3807 |
| `acknowledgementSubject` | Your test ride request | BS-3806 subject |

The marketing tick keeps the existing `formConfig.marketingSignUpCheckboxLabel`. Registration, checkout login, and the current overlay already use it. A second marketing sentence would fork that wording.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Every page on the default layout already loads one Bloomreach document, `vue-storefront/config`, for the market the visitor is on. The marketing tick on today's test ride overlay is the only test ride sentence that comes from that document. The other labels on that overlay come from the translation files, which already fall back to UK English.
- **Point 2 (What we are changing surgically)**: We add one new group, `testRideConfig`, on that same document, plus a reader used by the new bar, card, form, and confirmation. A blank value shows the UK English constant shipped in the website, and the reader logs the key name with `Logger.error`. The existing overlay on Find a store keeps the translation files.
- **Point 3 (What is blocked or needs PO confirmation)**: Product can leave this story as written. Asitha's field list from 15 Oct is the list we checked, and David Tidy will provide the final field names, wording, and translations. The sibling stories add the not-available sentence, three section headings, the confirmation lines, and the acknowledgement subject. Date, time, and the free-text message stay off this group.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: This story reuses `useBloomreachVsfConfig` and the Pinia store it already fills, the marketing checkbox label on `formConfig`, and `Logger.error`, which is the level production still prints.
- **Alternative we rejected & why**: We rejected a second Bloomreach request for the UK market's document inside the shared load. That load runs for the header and for checkout as well as for test ride. We also rejected pointing the existing store-page overlay at the new group. That overlay already shows German, French, and Japanese from the translation files. A blank key would show UK English there until an editor fills the market.
- **System invariants protected**: Each market still loads its own `brChannel` document. The other nine config sections stay on their current assignment. Production logging stays at `error`. All 11 storefronts share the new keys. Global keeps its own Bloomreach channel. The old overlay's analytics payload stays on that overlay.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Why is the UK English default a sentence in the website, when the editor's job is to avoid a release?"***
   - **Your Answer**: The editor still changes France, Germany, or any other market in Bloomreach with no release. The constant is only the sentence a customer sees when that market's key is blank. Asitha's Technical Analysis on 15 Oct says a default can be defined in code. The acceptance criterion asks for UK English in that gap. The shared load keeps requesting one document, the current market's.
2. **Q: *"Asitha listed Preferred Date and Time, Message, and Bike Type. Why are those missing?"***
   - **Your Answer**: Feature Descriptions, saved at 16:34 on 9 Oct, puts date and time out of scope for this phase. BS-3804's contact section is first name, last name, email, phone, the terms checkbox, and the marketing tick. BS-3802 names the model field and the words "Any model". BS-3801, edited at 14:14 on 9 Oct, keeps the current test ride screen on a store page and on Find a store, so that screen keeps the translation files, including its date field.
3. **Q: *"Will a market that has not been translated see English, and who writes the terms?"***
   - **Your Answer**: On the new screens, a blank key shows the UK English constant and we log the key name. The terms sheet stays empty until Legal publishes it in Bloomreach, which BS-3804 already names as a dependency. The existing store-page form is unchanged, so its French, German, and Japanese labels stay on the translation files.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | **Copy from config.** Given the VSF config file for a storefront contains test ride copy, when any test ride element renders, then its copy comes from that storefront's config. | `useBloomreachVsfConfig` loads `vue-storefront/config` for the current `brChannel` only (`index.ts:23-48` and `:53-69`). `VueStorefrontConfigBR` (`VueStorefrontConfigBR.ts:125-135`) has no test ride section. The overlay reads `marketingSignUpCheckboxLabel` and takes every other label from Vue i18n. The bar, card, new form, and confirmation panel do not exist yet. | Feasible. The new surfaces read `testRideConfig` from the market document. The existing overlay is a test ride element too, and BS-3801 says that screen continues with the existing UI. | Add the section beside the current nine. `load.spec.ts` locks the sections that are copied today. Header, PDP, and registration keep reading their own sections. | Copy `testRideConfig` in the existing load, the same way `headerConfig` is copied. Sanitize the long text fields the way `formConfig` already sanitizes the marketing label. Leave `StoreFinderBTRF.vue` on Vue i18n. The new screens, built on the sibling stories, call the reader. | `GREEN` |
| **AC2** | **Editable elements.** The editor can change CTA labels (default "Test ride a Brompton"), bar copy, inline card heading and body, form heading, intro, and section headings, field labels and errors, the Send Request label, T&Cs text, What to expect items including ID, card, and security hold, confirmation copy, the availability message, the "not available in this market" copy, and email copy where it is held in config. | Asitha's Technical Analysis at 07:56 on 15 Oct lists one section heading, the current overlay's date and message fields, and one What to expect text block. It does not list the not-available sentence, the location sentences, the confirmation actions, or an email subject. His 07:43 comment asks the team to verify that list. David Tidy will supply the final field names, wording, and translations (4 Nov). Assumption A1 in Feature Descriptions at 16:34 still says the emails use Engage templates. BS-3806 says the acknowledgement subject comes from config. | Feasible as one field group. The Engage template body stays in Engage. The subject is the email string this config holds. Three What to expect strings match the list BS-3806 and BS-3807 both print. | New type, new store field, and the reader. Do not change `termsAndConditionsCheckboxLabel`, because registration reads it (`Register.vue` and `RegistrationForm.vue`). The marketing label stays the shared getter. | Use the catalogue in section 1.3. Three section headings, three What to expect strings, and `acknowledgementSubject`. Omit date, message, and a separate bike-type error. [BS-3801](https://brompton.atlassian.net/browse/BS-3801) adds the hero image on this object. Legal fills `termsSheetBody` before the form ships. | `GREEN` |
| **AC3** | **Fallback.** Given a key is missing for a storefront, when the element renders, then the default UK English copy is shown and the missing key is logged. | The loader assigns the current document and stores `''` for a missing marketing label (`index.ts:10-18` and `:63-66`). It does not read the UK channel. Vue i18n falls back to `en-GB` (`i18n.config.ts:63`). Production verbosity is `error`, so `Logger.warn` and `Logger.info` print nothing (`useLogger/index.ts:56-63`). The 502 and 503 path already uses `Logger.warn` (`index.ts:72-73`), so that warning is dropped in production today. | Feasible in a reader that sits in front of `testRideConfig`. A UK-document fetch inside `load()` would run on every default-layout page. | The reader and a unit test. `load.spec.ts` gains one assertion that the new section is copied. No change to the nine existing assignments. | If the market value is a non-empty string, show it. Otherwise show the UK English constant from section 1.3 and call `Logger.error` with the key name only. Do not log a customer name, email, or phone. An empty `termsSheetBody` stays empty and logs, because Legal has not published a stand-in sentence. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Field list Asitha asked to verify**: His Technical Analysis at 07:56 on 15 Oct, and his comment at 07:43, asked for verification. Kamil Stepien noted on 3 Nov that the story needs fields, and David Tidy answered on 4 Nov that he will provide field names, wording, and translations. That is an owner and a promise, not a product question, so nothing goes to the PO. The acceptance criteria at 11:45 on 9 Oct name the not-available sentence, plural section headings, and email copy where it is held in config. Sibling stories quote the extra strings in section 1.3. The catalogue is the working set. If David renames a key or rewrites a sentence, only the type, the defaults, and the reader spec change. Re-sync when he posts.
- **Not-available default**: The earlier default, "Test rides are not available in this market.", came from the whole-market hide. Kamil Stepien removed that rule (AC4) on 3 Nov 2026 and David Tidy struck scenario 4 at 09:44 UTC. BS-3799 scenario 5 now supplies the sentence ("No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance"). BS-3803 shows it when the BS-3799 helper `getParticipatingTestRideStores` returns an empty list after a successful nearby search. The default in section 1.3 follows that sentence. The reader supplies the UK English fallback, and `useBloomreachVsfConfig` still does not fall back.
- **Epic edit, 4 Nov 08:48 UTC**: Feature Descriptions keeps the scope line "All customer-facing copy controlled per storefront in the VSF config file in Bloomreach", assumption A1, and the A2, A3, A7 removals. Assumption A4 (CTAs show only where a market has a flagged shop) is still there but is stale text, because the story edit of 3 Nov wins. Nothing in this story changes.
- **Date, time, message, and the old bike-type dropdown**: Feature Descriptions out of scope, 16:34 on 9 Oct, drops date and time. BS-3804 does not collect a message. BS-3801 at 14:14 on 9 Oct keeps the existing store-page and Find a Store UI. The overlay keeps Vue i18n, including Preferred Date and Time and Send Message.
- **One section heading versus three**: BS-3801 says the form sections are model(s), closest store, then contact details. BS-3804 names the contact section "Your contact details". The group has three heading keys.
- **What to expect as three strings**: BS-3806 prints three clauses, and its note says the card and security-hold wording is editable per storefront. BS-3807 shows that list on the confirmation panel. One Bloomreach text block would hide which clause an editor changed.
- **Email body stays in Engage**: Assumption A1 is still in Feature Descriptions at 16:34. BS-3805 and BS-3806 own the sends. This config holds the acknowledgement subject, which BS-3806 says comes from config, plus the confirmation and What to expect sentences the website renders and the email can receive as fields. The template layout stays in Engage.
- **Marketing tick stays shared**: `marketingSignUpCheckboxLabel` is already per storefront. Registration, checkout login, and the current overlay read it. The new form uses the same getter.
- **Registration terms stay put**: `termsAndConditionsCheckboxLabel` is the account terms label. The test ride sheet is a new key, `termsSheetBody`, because BS-3804 includes a security-hold clause that the account terms do not.
- **Hero image**: BS-3801 owns it. This story creates the object. That story adds the image field on the same object.
- **UK English constant, logged at error**: The acceptance criterion requires UK English and a log. Asitha says the default can live in code. `Logger.error` is the level production still prints. The log line carries the key name only.
- **Not-available timing**: This story stores the sentence and the Find a store link label. When it shows is settled on BS-3799 and BS-3803: only after a successful search that finds no participating shop within 300 miles. The bar and the card show in every market.
- **Product line names**: T Line, C Line, and the rest stay the English names BS-3802 already lists. They are not keys in this group. "Any model" is the editable label.
- **Line 123**: `VueStorefrontHeaderConfigBR` ends at line 123. `VueStorefrontConfigBR` begins at line 125 on `dev` @ `0a068e28`. The new field is added on that interface.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. The document load, the per-market channel, and `Logger.error` can do what these three scenarios ask. The Engage template body is outside this config because assumption A1 and the words "where held in config" already say so.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. Asitha's field list and the acceptance criteria describe different keys, and the sibling stories plus the feature out-of-scope list pick one catalogue. The customer-facing screens that are still in conflict, such as Find a Store sort order and the article bar timing, belong to BS-3800, BS-3808, and BS-3810.

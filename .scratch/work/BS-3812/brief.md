# BS-3812 — Test ride copy controlled in the VSF config file in Bloomreach (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_TO_IMPLEMENT` in the workspace, `80. UAT` in Jira since 23 Nov 2026 (delivered in Bloomreach only, 20 Nov 2026) (`3` GREEN / `0` RED Requirements)
> **Jira**: [BS-3812](https://brompton.atlassian.net/browse/BS-3812) | **Parent Epic**: [BS-3798](https://brompton.atlassian.net/browse/BS-3798)
> **Verified Codebase**: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (`2026-11-19`; cited lines unchanged since `dev` @ `0a068e28`, `2026-10-14`)
> **Synced**: 3 Dec 2026, from David Tidy's translations sheet v1.9 and grill decisions G1 to G3 (`grill-log.md`). Earlier sync 22 Nov 2026, from the sparring record `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/notes.md`

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)

A content editor should be able to change the words of the new test ride journey for one market without a code release. The story was written by David Tidy. The acceptance criteria were saved at 11:45 on 9 Oct 2026 and have not been edited since. The story note, edited at 15:42 the same day, says the wording lives in config and is not hard-coded. David removed the earlier phrase "Answers A, F and H" in that edit and left the rule itself.

Vue Storefront, also called Alokai, is the website framework. The VSF config is the Bloomreach document `vue-storefront/config`. Bloomreach is the content system editors already use to change per-market copy. Each of the 11 storefronts has its own copy of that document. The 11 storefronts are Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, the United Kingdom, and the United States.

The acceptance criteria ask for three things. When a test ride element renders, its words come from that storefront's config. The editor can change the call-to-action labels (the default quoted in the story is "Test ride a Brompton"), the bar copy, the inline card heading and body, the form heading, intro, and section headings, the field labels and errors, the Send Request label, the terms text, the What to expect items (photo ID, a card, and a security hold), the confirmation copy, the availability message, the "not available in this market" copy, and email copy where that copy is held in config. If a key is missing, the customer sees the UK English default and the missing key is logged.

This story owns the Bloomreach fields. It does not draw the bar, the card, the form, or the confirmation panel. Those screens are [BS-3801](https://brompton.atlassian.net/browse/BS-3801), [BS-3803](https://brompton.atlassian.net/browse/BS-3803), [BS-3804](https://brompton.atlassian.net/browse/BS-3804), [BS-3807](https://brompton.atlassian.net/browse/BS-3807), [BS-3808](https://brompton.atlassian.net/browse/BS-3808), [BS-3809](https://brompton.atlassian.net/browse/BS-3809), [BS-3810](https://brompton.atlassian.net/browse/BS-3810), and [BS-3811](https://brompton.atlassian.net/browse/BS-3811). The hero image on the request page is [BS-3801](https://brompton.atlassian.net/browse/BS-3801). The moment the not-available sentence appears is [BS-3799](https://brompton.atlassian.net/browse/BS-3799).

The parent feature's actively edited field is Feature Descriptions, last saved at 16:34 on 9 Oct 2026. That edit kept the scope line "All customer-facing copy controlled per storefront in the VSF config file in Bloomreach." It also kept assumption A1, that the emails go out through Bloomreach Engage templates. Bloomreach Engage is the system that sends campaign and transactional email. The same edit removed assumptions A2, A3, and A7. The epic Story Description is the older snapshot and still lists those three. The out-of-scope list in Feature Descriptions still drops date and time selection.

Asitha Navaratne wrote a Technical Analysis at 07:56 on 15 Oct 2026 and, at 07:43 the same morning, asked David Tidy, Kamil Stepien, and Nicolas Duhem to verify the field list. Kamil Stepien added "just a note here that we need fields" at 09:00 UTC on 3 Nov 2026, and David Tidy replied at 09:41 UTC on 4 Nov that he will provide field names, wording, and translations. The list Asitha posted matches the current Book a Test Ride overlay more closely than the new form. The verification against the sibling stories is in section 4.

Asitha then built the story in Bloomreach. He created the field group `VueStorefrontTestRideFormConfig`, added it to the VSF config document type as "Test Ride Form Config", and moved the ticket to `70. Dev Completed` at 05:34 UTC on 20 Nov 2026. In Teams the same day he said the config is on Bloomreach and not in the codebase. That matches how the team has always worked: the story that shows a config group on a screen writes the website code for it. The developer settled on 22 Nov 2026 that Asitha's group is the field list and that each test ride story wires the fields it shows.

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
  Store --> NewSurfaces["Bar, card, new form, confirmation"]
  Defaults["Inline code sentence in each component"] --> NewSurfaces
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

### 1.3 Delivered field group (replaces the working catalogue)

Asitha's group is the contract (developer decision, 22 Nov 2026). The delivery API returns it as `document.testRideFormConfig`. On 22 Nov 2026 the test CMS had filled it on the US MSF test channel (`en-us-msf_dev`) only, and the other nine test channels omitted it, so the website must treat it as possibly missing.

| JSON property | Shape | Value on `en-us-msf_dev` | Story that shows it |
| :--- | :--- | :--- | :--- |
| `inlineCardHeading` | string | Try a Brompton | [BS-3801](https://brompton.atlassian.net/browse/BS-3801) page heading |
| `inlineCardBody` | string | Take a spin, see the fold, and get all your questions answered. | BS-3801 intro |
| `heading` | string | Which model(s) do you want to try? | BS-3801 model section heading |
| `intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem` (list), `box3Heading`, `box3MultiSelectItem` (list) | string or list of strings | Select all that interest you; No preference; Standard and Electric with the nine line names | [BS-3802](https://brompton.atlassian.net/browse/BS-3802), decided in its refinement |
| `crmSignup` | string | I have read and agree to the test ride terms and conditions. (an editor replaces it with "I'd like to receive news and offers from Brompton") | [BS-3804](https://brompton.atlassian.net/browse/BS-3804) marketing opt-in checkbox, per sheet v1.9 row 36 |
| `confirmBodyHeading` | string | What to expect | [BS-3807](https://brompton.atlassian.net/browse/BS-3807) |
| `whatToExpectItems` | rich-text HTML | three list items | BS-3807, sanitized in the loader |

The developer agreed four more names with Asitha on 22 Nov 2026. Only `heroImage` (no picture until an editor fills it) is still wanted. On 3 Dec 2026 the developer followed David Tidy's translations sheet v1.9, which puts the store heading, the contact heading, and the Send Request label in the website's language files with seven languages each, so `storeHeading`, `contactHeading`, and `sendRequestLabel` are dropped. Those three fields were never created in Bloomreach, so no editor loses anything. Everything else in the old 38-key `testRideConfig` catalogue has no Bloomreach field. It stays a code sentence in the story that shows it until Asitha adds a field.

On the new test ride form, the marketing tick reads `crmSignup`, because sheet v1.9 row 36 calls that field "CRM signup" with the sentence "I'd like to receive news and offers from Brompton". The terms tick is a language-file sentence (row 35). Registration, checkout login, and the current overlay keep reading `formConfig.marketingSignUpCheckboxLabel`.

The sheet's control column settles where every other sentence lives. The call-to-action labels and the bar (rows 2 to 4) belong to a Bloomreach Engage weblayer, the pop-up tool in the email and campaign system, and the sheet gives no wording for them yet. The store search, contact form, and confirmation sentences (rows 22 to 41, except row 36) are language-file sentences in the story that shows them.

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Every page on the default layout already loads one Bloomreach document, `vue-storefront/config`, for the market the visitor is on. The marketing tick on today's test ride overlay is the only test ride sentence that comes from that document. The other labels on that overlay come from the translation files, which already fall back to UK English.
- **Point 2 (What was delivered)**: Asitha added the Test Ride Form Config group to that document in Bloomreach and finished the story there on 20 Nov 2026. No website code belongs to this story. The first screen that shows a field, BS-3801, adds the group to the loader and the store, and each later screen reads its own fields with a sentence written in the component for a blank field.
- **Point 3 (What is blocked or needs PO confirmation)**: Nothing needs Product. Asitha still adds the agreed hero image field, editors fill the group on each market and replace the `crmSignup` sentence, and BS-3802 decides whether the model lists come from Bloomreach.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: The existing `useBloomreachVsfConfig` load and the Pinia store it fills, `sanitizeHtmlValue` for the one HTML field, and the house pattern from BS-498, BS-1134, BS-1367, and BS-1519, where the feature story wires its own config group.
- **Alternative we rejected & why**: We dropped our earlier 38-key `testRideConfig` catalogue and its shared `useTestRideCopy()` reader that logged blank keys. Asitha's content work was already finished under different names, and the codebase has no shared config reader. We still reject a second Bloomreach request for the United Kingdom document inside the shared load, because that load runs for the header and checkout too.
- **System invariants protected**: Each market still loads its own `brChannel` document in one request. The other nine config sections stay on their current assignment. HTML from Bloomreach is sanitized before it is stored. A channel without the group shows code sentences and the page still loads. Global keeps its own Bloomreach channel.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"The ticket is Dev Completed, but no website code exists. Is it really done?"***
   - **Your Answer**: Yes, by how the team works. Every earlier config group was wired in the story that shows it. Asitha built the Bloomreach half, and BS-3801 wires the group when it builds the request page.
2. **Q: *"Asitha listed Preferred Date and Time, Message, and Bike Type. Why are those missing?"***
   - **Your Answer**: Feature Descriptions, saved at 16:34 on 9 Oct, puts date and time out of scope for this phase. Asitha's delivered group has no date, time, or message field either. BS-3801, edited at 14:14 on 9 Oct, keeps the current test ride screen on a store page and on Find a store, so that screen keeps the translation files, including its date field.
3. **Q: *"Will a market that has not been filled see English, and is the missing key logged?"***
   - **Your Answer**: On the new screens, a blank field shows the sentence written in that component, which is UK English. No log is written, by the house pattern the developer chose on 22 Nov 2026. That leaves the "missing key is logged" clause of the third scenario unmet, and the developer decides whether to tell Product. The existing store-page form is unchanged, so its French, German, and Japanese labels stay on the translation files.

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `0a068e28`, re-checked on `origin/dev` @ `d2a7a8fb`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | **Copy from config.** Given the VSF config file for a storefront contains test ride copy, when any test ride element renders, then its copy comes from that storefront's config. | `useBloomreachVsfConfig` loads `vue-storefront/config` for the current `brChannel` only (`index.ts:23-48` and `:53-69`). `VueStorefrontConfigBR` (`VueStorefrontConfigBR.ts:125-135`) has no test ride section. The overlay reads `marketingSignUpCheckboxLabel` and takes every other label from Vue i18n. The bar, card, new form, and confirmation panel do not exist yet. | Delivered in Bloomreach. The document now carries `testRideFormConfig` on `en-us-msf_dev`. The website reads it once a consuming story wires it. | None from this story. The consumer adds one assignment beside the current nine. `load.spec.ts` locks the sections copied today. | Decided by developer in sparring, 2026-11-22 (Q9): BS-3801 adds the interface, store field, `storeToRefs` entry, `load()` line, and mock; each component reads its field with an inline fallback. Leave `StoreFinderBTRF.vue` on Vue i18n. | `GREEN` |
| **AC2** | **Editable elements.** The editor can change CTA labels (default "Test ride a Brompton"), bar copy, inline card heading and body, form heading, intro, and section headings, field labels and errors, the Send Request label, T&Cs text, What to expect items including ID, card, and security hold, confirmation copy, the availability message, the "not available in this market" copy, and email copy where it is held in config. | Asitha's delivered group has 13 properties (section 1.3): page heading and intro, model heading and lists, the terms checkbox sentence, the What to expect heading, and one What to expect HTML list. It has no field for the CTA label, bar, tab, contact labels and errors, terms sheet, store-search sentences, confirmation actions, or email subject. | Partly editable in Bloomreach. Sheet v1.9 puts the call-to-action labels and bar in an Engage weblayer and the headings, labels, terms sentence, Send Request label, and confirmation copy in the language files, so a translator changes those through a release, not an editor. | None from this story. Do not change `termsAndConditionsCheckboxLabel`, because registration reads it. Contract rows C2, C3, and C5 move for BS-3801, BS-3804, BS-3808, and BS-3811. | Decided by developer in sparring, 2026-11-22 (Q3, Q5): Asitha's group is the contract for the VSF config rows, and the model lists wait for BS-3802. Decided by developer in grill, 2026-12-03 (G1 to G3): follow sheet v1.9's control column for every row, keep `heroImage`, drop `storeHeading`, `contactHeading`, and `sendRequestLabel`, and use `crmSignup` for the marketing tick. Deviations V1 and V2 in `decisions-fyi.md`. | `GREEN` |
| **AC3** | **Fallback.** Given a key is missing for a storefront, when the element renders, then the default UK English copy is shown and the missing key is logged. | The loader assigns the current document and stores `''` for a missing marketing label (`index.ts:10-18` and `:63-66`). It does not read the UK channel. On 22 Nov 2026 nine of ten test channels omit `testRideFormConfig`. | UK English shows through each component's inline sentence. The log clause is not built. | The consumer's `load()` line must store `null` for a missing group without throwing, because it runs on every default-layout page. | Decided by developer in sparring, 2026-11-22 (Q9): inline fallback in the component, no blank-field log, following the house pattern. The developer decides whether Product hears about the log clause. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)

- **Delivered in Bloomreach, 20 Nov 2026**: Jira moved BS-3812 to `70. Dev Completed` (category Done) at 05:34 UTC on 20 Nov 2026, assigned to Asitha Navaratne. Asitha wrote in Teams that day that the Test Ride Config document is on Bloomreach and not in the codebase. A read-only delivery API check on 22 Nov 2026 found `testRideFormConfig` with 13 properties on `en-us-msf_dev` and no group on the other nine test channels. The live Jira text was re-read on 22 Nov and has no new comment after `474535` and no edit to the acceptance criteria.
- **Contract source (developer decision, 22 Nov 2026, Q3)**: Asitha's `VueStorefrontTestRideFormConfig` is the contract. The 38-key `testRideConfig` catalogue is retired. Keys without a Bloomreach field fall back to code text in the story that shows them.
- **Who writes the website code (developer decision, 22 Nov 2026, Q9)**: The house pattern. BS-3801 wires the group first, and each later story reuses it with its own inline fallback. The shared `useTestRideCopy()` reader and its `Logger.error` line are dropped. The cross-story contract rows C1 to C7 in `agent-tech-spec.md` tell BS-3801, BS-3802, BS-3803, BS-3804, BS-3807, BS-3809, and BS-3811 what they may read.
- **"Inline Card" fields (developer decision, 22 Nov 2026, Q4)**: `inlineCardHeading` and `inlineCardBody` are the BS-3801 request page heading and intro. Their values equal the prototype v1.8 form page's heading and intro word for word. The BS-3810 article card has no field yet. The developer confirms the intent with Asitha.
- **Agreed fields (developer decision, 22 Nov 2026, Q6, narrowed 3 Dec 2026, G1)**: Asitha adds `heroImage` under exactly that name, and BS-3801 reads it now. `storeHeading`, `contactHeading`, and `sendRequestLabel` were never created and are dropped, because sheet v1.9 rows 22, 28, and 37 put those headings in the language files.
- **Model lists (developer decision, 22 Nov 2026, Q5)**: deferred to BS-3802 refinement, because an edited or translated label would stop matching the English line names BS-3802 uses.
- **Translations sheet, 18 and 19 Nov 2026**: David Tidy attached `Form translations v1.8.xlsx` (comment `474436`) and an amended copy plus a desktop layout image (comment `474535`). Asitha built the group after those comments, and the developer chose that group as the contract, so grill decision P1 is closed. Sheet v1.9 replaced v1.8 on 2 Dec 2026 (see the 3 Dec sync below). The Acceptance Criteria and Story Notes hash moves on 19 and 20 Nov match no changelog edit since 9 Oct.
- **Not-available sentence**: BS-3799 scenario 5 asks for it, and since 3 Dec 2026 its wording is the scenario 5 sentence word for word ("No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance") as a BS-3803 `$t` key, not a BS-3812 field (BS-3799 contract C2, BS-3803 grill D5b; synced 7 Dec 2026). BS-3803 shows it after a successful nearby search finds no participating shop within 300 miles. Bloomreach has no field for it, so it stays code text in BS-3803 (contract C1).
- **Epic edit, 4 Nov 08:48 UTC**: Feature Descriptions keeps the scope line "All customer-facing copy controlled per storefront in the VSF config file in Bloomreach", assumption A1, and the A2, A3, A7 removals. Assumption A4 is stale text, because the story edit of 3 Nov wins. Nothing in this story changes.
- **Date, time, message, and the old bike-type dropdown**: Feature Descriptions out of scope, 16:34 on 9 Oct, drops date and time. The delivered group has none of them. The overlay keeps Vue i18n, including Preferred Date and Time and Send Message.
- **What to expect as one list**: The delivered group holds one HTML list, `whatToExpectItems`, under the heading `confirmBodyHeading`. BS-3807 reads it after the loader sanitizes it (contract C6).
- **Email body stays in Engage**: Assumption A1 is still in Feature Descriptions at 16:34. The delivered group has no acknowledgement subject, so BS-3806 keeps its subject in code until a field exists.
- **Marketing tick (grill G2, 3 Dec 2026)**: On the new test ride form it reads `crmSignup`, which sheet v1.9 row 36 names "CRM signup" with "I'd like to receive news and offers from Brompton". `marketingSignUpCheckboxLabel` stays per storefront for registration, checkout login, and the current overlay.
- **Registration terms stay put**: `termsAndConditionsCheckboxLabel` is the account terms label. The test ride terms sentence is a BS-3804 language-file sentence (sheet v1.9 row 35, contract C5).
- **Sync of 3 Dec 2026 (translations sheet v1.9)**: Jira flagged a Story Notes change at 10:14 UTC on 2 Dec 2026. The changelog shows no notes edit, only David Tidy attaching `Form translations v1.9.xlsx` (attachment `1020009`), and the notes and acceptance criteria text are unchanged. The sheet's control column places rows 2 to 4 in a Bloomreach Engage weblayer, rows 5 to 21, 36, 42, and 43 in VSF config, and every other row in the language files. The developer chose to follow it for all three differences from the 22 Nov contract (grill G1 to G3): the three headings become language-file sentences, `crmSignup` is the marketing tick, and the call-to-action labels and bar move to the weblayer. Rows 31 and 32 swap the Phone and Email values in every language; the developer tells David Tidy. Jira also moved the ticket to `80. UAT` on 23 Nov (Kamil Stepien) and added sprint 44 on 26 Nov, which changes no requirement.
- **Sync of 7 Dec 2026 (chatter)**: Jira flagged a new comment and Acceptance Criteria and Story Notes hash moves. The live text of both equals the 9 Oct text already summarised above, so the moves are formatting only. Asitha Navaratne's comment `476875` (3 Dec, 19:35 UTC) says testing can start because the story is the Bloomreach config. It changes no requirement. The sibling change is BS-3799 contract C2, applied in the not-available bullet above. Nothing else in this story changes.
- **Line 123**: `VueStorefrontHeaderConfigBR` ends at line 123. `VueStorefrontConfigBR` begins at line 125 on `origin/dev` @ `d2a7a8fb`. A consumer adds the new field on that interface.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None. Bloomreach holds the group, and the existing load can read it per market. The Engage template body is outside this config because assumption A1 and the words "where held in config" already say so.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None. The developer settled the field list and the wiring rule. The customer-facing screens that are still in conflict, such as Find a Store sort order and the article bar timing, belong to BS-3800, BS-3808, and BS-3810.

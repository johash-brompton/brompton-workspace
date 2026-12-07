# `BS-3812` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) on the consuming test ride stories, and developers who need the delivered Bloomreach field names, shapes, and the wiring rule.
> **Not for Jira paste**: Human-facing copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard | Operating Mode: Scout (Read-Only Product Code)
> **Verified Against**: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (19 Nov 2026; local `HEAD` `61bc4263` on `feature/BS-3801-test-ride-page-shell`). Earlier spec read `dev` @ `0a068e28`; the cited lines below are unchanged between the two.
> **Synced**: 3 Dec 2026 (`/sync-ticket`), from David Tidy's `Form translations v1.9.xlsx` (attachment `1020009`, 2 Dec 2026 10:14) and grill decisions G1 to G3 in `grill-log.md`. Earlier sync 22 Nov 2026, from the sparring record `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/notes.md` and the delivery API read `research/2026-11-22-delivery-api-test-ride-config.md` in the same folder.

---

## 1. Executive Summary
- **Ticket**: `BS-3812` — Test ride copy controlled in the VSF config file in Bloomreach
- **Jira status**: `70. Dev Completed` (category Done), assignee Asitha Navaratne, moved at 05:34 UTC on 20 Nov 2026.
- **What was delivered**: Content-system work only. Asitha created the Bloomreach field group type `VueStorefrontTestRideFormConfig` and added it to the `VueStorefrontConfig` document type as the compound "Test Ride Form Config". No `brompton-vsf` code was written for this story. Asitha confirmed in Teams on 20 Nov 2026 that the config document is on Bloomreach and not in the codebase.
- **Target Repository for code**: none in this story. Each consuming story wires the fields it shows in `brompton-vsf` (section 4).
- **Dev Total SPs**: `2.0` · **Complexity Tier**: `M` (rechecked for the delivered content-system scope; Jira holds Asitha's own `2.5`).
- **Specification Basis**: Final. The developer settled the contract in sparring on 22 Nov 2026: Asitha's field group is the contract (Q3), each consuming story wires its own fields with an inline fallback (Q9), and the shared `useTestRideCopy()` reader, its `TEST_RIDE_COPY_DEFAULTS` catalogue, and its `Logger.error` line are dropped.
- **One-sentence outcome**: Each market's `vue-storefront/config` document can now carry a `testRideFormConfig` group that editors change without a release, and every test ride screen that shows one of its fields reads it through the existing loader with a code sentence behind it.

Bloomreach is the content system editors already use for per-market copy. The VSF config is the Bloomreach document `vue-storefront/config`, one per storefront channel. Vue Storefront, also called Alokai, is the website that reads it.

---

## 2. System Invariants & Cross-System Contracts
1. **One channel per load.** The loader requests `vue-storefront/config` for the current storefront `brChannel` only, from the default layout on every normal page. A consuming story adds one assignment to that request and never a second request.
   - Evidence: `brompton-vsf` @ `d2a7a8fb` — `composables/useBloomreachVsfConfig/index.ts:35-48`; `layouts/default.vue:121-125`
2. **The group can be missing.** On the test CMS on 22 Nov 2026 the delivery API returned `testRideFormConfig` only on `en-us-msf_dev`. The other nine test channels (`de-de_dev`, `en-be_dev`, `en-gb_dev`, `en-sg_dev`, `es-es_dev`, `fr-fr_dev`, `it-it_dev`, `ja-jp_dev`, `nl-nl_dev`) omit the property. Every read treats `testRideFormConfig` as possibly `undefined`.
   - Evidence: `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/research/2026-11-22-delivery-api-test-ride-config.md`
3. **HTML from Bloomreach is sanitized in the loader.** `whatToExpectItems` arrives as a rich-text object `{ contentType: "hippostd:html", value }`. Its `value` passes through the loader's private `sanitizeHtmlValue` (allow-list `b`, `i`, `em`, `strong`, and `a` with `href` and `target`) before it reaches Pinia, the in-memory store the pages read.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:10-18` and `:63-66`
4. **The nine existing sections stay on their current assignment.** Header, product, registration, checkout login, and the marketing tick keep reading their own fields.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:53-69`; `stores/bloomreachVsfConfig.ts:14-49`
5. **House pattern for config groups.** Each earlier group (BS-498, BS-1134, BS-1367, BS-1519) was wired in the pull request of the feature that shows it: the interface in `types/bloomreach/VueStorefrontConfigBR.ts`, the store field, the `storeToRefs` entry, the `load()` line, the mock in `tests/__mocks__/bloomreachVsfConfig.mock.ts`, and the component that reads it with its own default. There is no shared reader composable.
   - Evidence: `git log` on those three files at `d2a7a8fb` (commits `587ce2a3`, `ab7fb141`, `9a27771a`, `02de2e70`); the component default in `pages/Checkout/Login/CheckoutLogin.vue:699-700`
6. **No new `dataLayer` event and no new `NUXT_ENV_*` variable.** The document request already reads `process.env.NUXT_ENV_BLOOMREACH_URL`.
   - Evidence: `composables/useBloomreachVsfConfig/index.ts:47`

---

## 3. Implementation Approach (Ponytail Minimalism Ladder)

| Rung | Finding |
| :--- | :--- |
| 1. History & Sibling Check | Asitha's Technical Analysis (15 Oct 2026) proposed a field group on the `VueStorefrontConfig` document type. He built it and moved the ticket to `70. Dev Completed` on 20 Nov 2026. The four earlier config groups were each wired by the feature story that showed them. |
| 2. Wiki → Graph → Code | `git log --all -S testRideConfig` finds nothing on any branch, and `origin/dev` has no test ride config type. `testRideConfig` and its 38 keys existed only in this workspace's earlier spec. |
| 3. Existing Composable / Service | `useBloomreachVsfConfig().load()` and `useBloomreachVsfConfigStore` already load the market document. Consumers add one field to them. |
| 4. Platform Native | Bloomreach field groups and per-channel documents give editors the per-market copy the acceptance criteria ask for. |
| 5. Installed Package | `sanitize-html` through `sanitizeHtmlValue`. No new dependency. |
| 6. Minimal Extension | One interface, one store field, one `storeToRefs` entry, one `load()` line, and one mock, added once by the first consumer (BS-3801). |
| 7. New Logic | None. The shared reader and its blank-field log are dropped (developer decision Q9, 22 Nov 2026). |

**Chosen approach**: The content-system half of the story is delivered. Asitha's group is the field list. The website half moves to the consumers: BS-3801 adds the `testRideFormConfig` wiring because it is the first screen that shows the fields, and every later story reuses that interface and writes its own fallback sentence inline in its component. A key with no Bloomreach field stays a code sentence in the story that shows it until Asitha adds a field.

### Delivered field group (`testRideFormConfig`)

The delivery API returns the group as `document.testRideFormConfig` with `contentType` `vuestorefront:VueStorefrontTestRideFormConfig`. Values are those on `en-us-msf_dev` on 22 Nov 2026.

| CMS caption | JSON property | Shape | Value on `en-us-msf_dev` | Shown by |
| :--- | :--- | :--- | :--- | :--- |
| Inline Card Heading | `inlineCardHeading` | string | Try a Brompton | BS-3801 page heading (developer decision Q4) |
| Inline Card Body | `inlineCardBody` | string | Take a spin, see the fold, and get all your questions answered. | BS-3801 intro (Q4) |
| Heading | `heading` | string | Which model(s) do you want to try? | BS-3801 model section heading |
| Intro | `intro` | string | Select all that interest you | BS-3802 help line, deferred to BS-3802 refinement |
| Form Box 1 Heading / Intro | `box1Heading`, `box1Intro` | string | No preference / Try a variety of bikes to see what you like best | BS-3802, deferred (Q5) |
| Form Box 2 Heading / Multi Select Item | `box2Heading`, `box2MultiSelectItem` | string, string[] | Standard / A Line, C Line, P Line, T Line, G Line | BS-3802, deferred (Q5) |
| Form Box 3 Heading / Multi Select Item | `box3Heading`, `box3MultiSelectItem` | string, string[] | Electric / Electric C, P, T, G Line | BS-3802, deferred (Q5) |
| CRM Signup | `crmSignup` | string | I have read and agree to the test ride terms and conditions. (the terms sentence, which sheet v1.9 moves to a `$t` key; an editor replaces it with the row 36 marketing sentence) | BS-3804 marketing opt-in checkbox (sheet v1.9 row 36, grill G2) |
| Confirm Body Heading | `confirmBodyHeading` | string | What to expect | BS-3807 confirmation panel |
| What to Expect Items | `whatToExpectItems` | `{ contentType: "hippostd:html", value }` | three list items (store will contact you, photo ID and credit card, security hold) | BS-3807 confirmation panel |

The group also carries `name` and `displayName` (`vuestorefront:testRideFormConfig`).

### Field agreed but not yet in Bloomreach

The developer agreed `heroImage` with Asitha on 22 Nov 2026 (Q6). Asitha adds it to the same group under exactly that name. BS-3801 reads it now, so no code change follows when it appears.

| JSON property | Shape | Code fallback in the component |
| :--- | :--- | :--- |
| `heroImage` | picture with its alt text | No picture until an editor fills it |

`storeHeading`, `contactHeading`, and `sendRequestLabel` were agreed on 22 Nov and never added to Bloomreach. Sheet v1.9 rows 22, 28, and 37 mark those three headings "Language file/hardcode" with values in seven languages, so they are `$t` keys in BS-3801 and no Bloomreach field is added (grill G1, 3 Dec 2026).

The earlier 38-key `testRideConfig` catalogue is retired. Sheet v1.9 (2 Dec 2026, 42 copy rows) now says where each test ride sentence lives, and the developer follows it (grill G1 to G3, 3 Dec 2026):

| Sheet rows | Copy | Control column | Where it lives |
| :--- | :--- | :--- | :--- |
| 2 to 4 | Primary and secondary call-to-action labels and the bar, process area "initial popup" | Bloomreach CRM weblayer | A Bloomreach Engage weblayer, outside the website code and this group. The sheet gives no wording (N/A). |
| 5 to 21 | Page heading and intro, model section heading and help line, the three model boxes and their lists | VSF config | `testRideFormConfig` (section 3 table). |
| 22 to 27 | Store selector heading, location sentence, postcode hint, not-found error, Search, Load more stores | Language file/hardcode | `$t` keys: row 22 in BS-3801, rows 23 to 27 in BS-3803. |
| 28 to 35, 37 | Contact heading, field labels, message hint, terms sentence, Send Request | Language file/hardcode | `$t` keys: rows 28 and 37 in BS-3801, rows 29 to 35 in BS-3804. |
| 36 | CRM signup, "I'd like to receive news and offers from Brompton" | VSF config | `crmSignup` (contract C5). |
| 38 to 41 | Confirmation heading, body, store, and bike lines | Language file/hardcode | `$t` keys in BS-3807. |
| 42, 43 | What to expect heading and items | VSF config | `confirmBodyHeading`, `whatToExpectItems`. Row 43's text is "TBD". |

Rows 31 and 32 carry swapped values: the Phone Number Label row says "Email" and the Email Address Label row says "Phone", in all seven languages. BS-3804 maps each label by meaning, and the developer tells David Tidy. The minimised tab, the terms sheet body, the confirmation actions, and the acknowledgement subject have no sheet row and stay code text in the story that shows them.

---

## 4. Exact Files to Modify & Create

This story changes no file in `brompton-vsf`. The wiring below belongs to the consuming stories, led by BS-3801.

### Consumer wiring (house pattern, added once by BS-3801)
| File | What the first consumer adds | Preserve |
| :--- | :--- | :--- |
| `types/bloomreach/VueStorefrontConfigBR.ts` | An interface `VueStorefrontTestRideFormConfigBR` with the delivered properties above plus the agreed `heroImage` as optional, and `testRideFormConfig?: VueStorefrontTestRideFormConfigBR` on `VueStorefrontConfigBR` (`125-135`). | The nine required sections stay required. |
| `stores/bloomreachVsfConfig.ts` | `testRideFormConfig: VueStorefrontTestRideFormConfigBR \| null` in the state interface (`14-24`), initialised to `null` (`27-37`). | Getters at `38-49`. |
| `composables/useBloomreachVsfConfig/index.ts` | `testRideFormConfig` in the `storeToRefs` list (`24-34`), and after line 69 one assignment that stores `null` when the document omits the group. When `whatToExpectItems` is present, its `value` passes through `sanitizeHtmlValue` before it is stored. | Assignments at `53-69`, the single `axios.get` at `45-47`, and the 502/503 path at `70-77`. |
| `tests/__mocks__/bloomreachVsfConfig.mock.ts` | A `testRideFormConfig` entry for the consumer's spec, or a separate mock, so the existing `load.spec.ts` strict-equal assertions keep passing. | `createBloomreachVsfConfigMock()` (`:3`) keeps its current sections. |

A component reads its field with an inline default, for example `testRideFormConfig?.inlineCardHeading || 'Try a Brompton'`. A blank field shows the default and writes no log.

### Key contracts
- `testRideFormConfig` — optional on `VueStorefrontConfigBR`. After `load()`, Pinia holds `null` or the group.
- `DOCUMENT_IDENTIFIER` — `'vue-storefront/config'` at `composables/useBloomreachVsfConfig/index.ts:35`.
- No `useTestRideCopy`, no `TEST_RIDE_COPY_DEFAULTS`, and no `testRideConfig` name anywhere in code.

### Cross-story contracts

| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
| C1 | No `testRideFormConfig` property for the store-search sentences (showing locations near an area, the postcode hint, location not found, load more stores, and the 300-mile no-store sentence with its links and empty card) | BS-3803 | Bloomreach has no field for these sentences. Translation sheet v1.9 (2 Dec 2026) marks the store selector rows "Language file/hardcode", so BS-3803 keeps them as `$t` keys in `brompton-vsf` `lang/*.js` (BS-3803 grill D1, D2a, D3b, D5a). Rows 23 to 27 supply the translations. The no-store sentence and the empty card have no sheet row and are English until rows are added. BS-3803 does not call `useTestRideCopy`, which will not exist, and BS-3812 does not supply `notAvailableMessage` for this page. |
| C2 | No `testRideFormConfig` property for the call-to-action labels or the bar copy | BS-3811, BS-3808 | Sheet v1.9 rows 2 to 4 place the primary and secondary call-to-action labels and the bar copy in a Bloomreach Engage weblayer (process area "initial popup", control "Bloomreach CRM weblayer"), with no wording yet (grill G3, 3 Dec 2026). They get no `testRideFormConfig` field and no `$t` key. Each consumer's own refinement settles which of its elements is that weblayer and how the website hands off to it. BS-3811 and BS-3808 do not call `useTestRideCopy`. |
| C3 | `testRideFormConfig.inlineCardHeading`, `inlineCardBody`, and `heading`, plus the agreed `heroImage`; the store and contact headings and Send Request label as `$t` keys | BS-3801 | BS-3801 wires the group itself by the house pattern: interface, store field, `storeToRefs` entry, `load()` line, and mock. The group can be `undefined`, so `load()` stores `null` and every read uses optional chaining. Inline fallbacks in the component: `inlineCardHeading` is the page heading ("Try a Brompton"); `inlineCardBody` is the intro ("Submit this form and the store will contact you to schedule an appointment.", settled in the BS-3801 grill, D4); `heading` is the model section heading ("Which model(s) do you want to try?"); `heroImage` is the picture and its alt text, and no picture renders until an editor fills it; it is not in Bloomreach yet. The store heading, contact heading, and Send Request label are `$t` keys in `brompton-vsf` `lang/*.js`, not Bloomreach fields. Sheet v1.9 rows 22, 28, and 37 mark them "Language file/hardcode" and supply English "Select your closest store", "Your contact details", and "Send Request" with French, Dutch, Spanish, Italian, German, and Japanese values (grill G1, 3 Dec 2026). That replaces the 22 Nov `storeHeading`, `contactHeading`, and `sendRequestLabel` agreement, whose fields were never created. The `load()` line also sanitizes `whatToExpectItems.value` with its own `sanitizeHtml` call that passes no options, so the sanitize-html 2.11.0 defaults apply: the list tags (`ul`, `li`) and `a` with `href` and `target` are kept and `<script>` is stripped (BS-3801 grill D15, 26 Nov 2026, superseding D10); `sanitizeHtmlValue` itself is unchanged. No shared reader and no blank-field log. |
| C4 | `testRideFormConfig.intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem`, `box3Heading`, `box3MultiSelectItem` | BS-3802 | These fields exist in Bloomreach. Whether the model picker reads them is decided in BS-3802 refinement (developer decision Q5, 22 Nov 2026), because an editor-changed or translated label in the lists would stop matching the English Randem attribute labels. Until then BS-3802 keeps its code labels and reads no field here. The model section heading is BS-3801's `heading` (C3). |
| C5 | `testRideFormConfig.crmSignup` | BS-3804 | `crmSignup` is the marketing opt-in sentence on the test ride form, English "I'd like to receive news and offers from Brompton" (sheet v1.9 row 36, control "VSF config"; grill G2, 3 Dec 2026). BS-3804 reads it after BS-3801's wiring, with that English sentence as the inline code fallback. On 22 Nov `en-us-msf_dev` held the terms sentence in this field, so an editor replaces it before QA. The terms checkbox sentence "I have read and agree to the test ride terms and conditions" is a `$t` key in BS-3804 (row 35, "Language file/hardcode"), and so are the field labels and message hint (rows 29 to 34). Field errors and the terms sheet body have no row and stay code text. The contact section heading and Send Request label are BS-3801 `$t` keys (C3). BS-3804 does not call `useTestRideCopy`. |
| C6 | `testRideFormConfig.confirmBodyHeading` and `whatToExpectItems` | BS-3807 | `confirmBodyHeading` is the What to expect heading. `whatToExpectItems` is one sanitized HTML list, not three keys: BS-3801's `load()` line runs it through `sanitizeHtml` with the package defaults, which keep `ul`, `li`, `p`, `b`, `i`, `em`, `strong` and `a` (`href`, `target`) and strip `<script>`, `<img>` and event attributes (BS-3801 grill D15, 26 Nov 2026, superseding D10's explicit list). BS-3807 reads both with inline code fallbacks. The confirmation heading ("Request sent"), body ("{store_name} will contact you shortly to arrange an appointment."), and the store and bike summary lines are `$t` keys in BS-3807 with the translations sheet v1.9 rows 38 to 41 values (control "Language file/hardcode", grill G1 to G3, 3 Dec 2026). The availability message and the call, email, and directions labels have no sheet row and stay code text in BS-3807. BS-3807 does not call `useTestRideCopy`. |
| C7 | No `testRideFormConfig` property for the minimised tab label | BS-3809 | Bloomreach has no tab label field, so "Test ride" stays code text in BS-3809 until a field exists. BS-3809 does not call `useTestRideCopy`. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. |
| Field group on other channels | Content task, does not block code | On 22 Nov 2026 only `en-us-msf_dev` carried the group. Editors publish it per channel. Code guards `undefined`. |
| Agreed field `heroImage` | Asitha to add | BS-3801 reads it now. QA passes the VSF-config picture check only after the field exists and an editor fills it. |
| Store heading, contact heading, Send Request label | Moved to `$t` keys (grill G1, 3 Dec 2026) | BS-3801 swaps its three Bloomreach reads for `$t` keys with the sheet v1.9 rows 22, 28, and 37 values. Contract C3 carries the change. |
| `crmSignup` value on `en-us-msf_dev` | Editor to replace | The field holds the terms sentence. Sheet v1.9 row 36 makes it the marketing opt-in sentence (grill G2). |
| Sheet v1.9 rows 31 and 32 | Developer tells David Tidy | The Phone and Email label values are swapped in every language. |
| "Inline Card" intent | Developer confirms with Asitha | The values equal the request page's heading and intro word for word (prototype v1.8 inventory, `.scratch/work/BS-3798/design-inventory-v1.8.md:109-110`). If Asitha meant the BS-3810 article card, only BS-3801's two bindings move. |
| Model lists (`box2MultiSelectItem`, `box3MultiSelectItem`) | Deferred to BS-3802 refinement | Labels must keep matching the English Randem attribute labels. |
| David Tidy's "Form translations v1.9.xlsx" (2 Dec 2026) | Applied 3 Dec 2026 | The sheet's control column decides where each sentence lives (section 3 table). Rows 5 to 21 match Asitha's group, so the group stays the contract for VSF config copy (Q3). v1.8 is superseded. |
| Acceptance criterion 3 "missing key is logged" | Developer decision | The house pattern writes no log for a blank field (Q9). The developer decides whether to tell Product. |

---

## 6. Blast Radius & 11 Storefronts
- **Shared callers**: none changed by this story. The consumer's `load()` line runs from `layouts/default.vue:121-125` on every default-layout page, so it must not throw when the group is missing. Header, product, registration, and checkout login read their own sections.
- **Locking tests for the consumer**: `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` (`should save API response to bloomreachVsfConfig store`, `should set up error if API request fails`).
- **11 storefronts**: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, United Kingdom, and United States (`types/storefront/index.ts:1-13`). Each loads its own channel. A channel without the group shows each component's code sentence. Global uses `GLOBAL_BR_CHANNEL` (`storefronts.config.ts:178-192`), not the United Kingdom document.
- **Env mapping trap**: none. Keep reading `process.env.NUXT_ENV_BLOOMREACH_URL` at `index.ts:47`.

---

## 7. CMS / Env / Config Dependencies
| Dependency | Owner action | Fallback if missing |
| :--- | :--- | :--- |
| `vue-storefront/config` group `testRideFormConfig` | Delivered on the test CMS by Asitha. Editors fill and publish it on each channel. | Each component's inline code sentence. |
| `heroImage` | Asitha adds it under exactly this name. | No picture. |
| `crmSignup` on each channel | Editors enter the sheet v1.9 row 36 marketing sentence. | BS-3804's English code sentence. |
| Call-to-action labels and bar copy (sheet rows 2 to 4) | Bloomreach Engage weblayer, wording still N/A in the sheet. | Settled in BS-3808 and BS-3811. |
| `whatToExpectItems` | Editors keep it as a simple HTML list. | BS-3807's code list. |
| `NUXT_ENV_BLOOMREACH_URL` | Already set in CI. | No new mapping. |

---

## 8. Security / PII / GDPR
- **PII touched?** No. The group holds presentation copy.
- **HTML**: `whatToExpectItems.value` is sanitized with the existing allow-list before it is stored. A component that binds it with `v-html` binds the sanitized string only.
- **GTM / analytics**: no new `dataLayer` event. BS-3813 owns the new submission event.
- **Secrets**: none.

---

## 9. Verifier Loop, Locking Tests & QA Smoke Plan

### Red-Green Verifier Loop
No code in this story. The consumer's `/implement-ticket` run owns the load test for `testRideFormConfig` (absent group stores `null`; a script inside `whatToExpectItems` is stripped and an allowed link is kept).

### Content checks (QA, test CMS)
| Check | Expected |
| :--- | :--- |
| Delivery API for the `en-us-msf_dev` config document | `testRideFormConfig` holds the 13 properties in section 3 with the shapes listed. |
| Delivery API for a channel not yet filled | The property is absent and the page still loads with code sentences. |
| After Asitha adds the agreed field | `heroImage` appears under that exact name. |
| `crmSignup` on a filled channel | Holds the marketing opt-in sentence, not the terms sentence. |

### Postman
- No Postman change. Do not fire a request at a production Bloomreach URL.

---

## How to Defend This in Refinement
- **Why this approach**: Asitha built the Bloomreach group the story asked for, and the team has always wired a config group in the story that shows it. Following that keeps each screen's change in one pull request and lets editors change copy per market today.
- **Alternatives rejected**: The 38-key `testRideConfig` catalogue behind a shared `useTestRideCopy()` reader that logged blank fields. It would have meant reshaping finished content work and adding a reader the codebase has never used.
- **Invariants protected**: Each market still loads its own channel document in one request. The nine existing sections keep their assignments. HTML from Bloomreach is sanitized before it is stored. A missing group shows code sentences and does not break the default layout.
- **Trade-off we accept**: A blank field falls back without a log, and copy without a field cannot be edited per market until Asitha adds one.

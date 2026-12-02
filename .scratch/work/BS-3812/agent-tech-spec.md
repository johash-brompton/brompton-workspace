# `BS-3812` — 9-Point AI-Agent Technical Spec (`agent-tech-spec.md`)

> **Audience**: AI agents (`/implement-ticket`, `/senior-review`) on the consuming test ride stories, and developers who need the delivered Bloomreach field names, shapes, and the wiring rule.
> **Not for Jira paste**: Human-facing copy lives in `jira-tech-analysis.md`.
> **Model Fit**: Tier Standard | Operating Mode: Scout (Read-Only Product Code)
> **Verified Against**: `brompton-vsf` `origin/dev` @ `d2a7a8fb` (19 Nov 2026; local `HEAD` `61bc4263` on `feature/BS-3801-test-ride-page-shell`). Earlier spec read `dev` @ `0a068e28`; the cited lines below are unchanged between the two.
> **Synced**: 22 Nov 2026 (`/sync-ticket`), from the sparring record `.scratch/work/_discussions/2026-11-22-bs-3812-critical-update/notes.md` and the delivery API read `research/2026-11-22-delivery-api-test-ride-config.md` in the same folder.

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
| CRM Signup | `crmSignup` | string | I have read and agree to the test ride terms and conditions. | BS-3804 terms checkbox |
| Confirm Body Heading | `confirmBodyHeading` | string | What to expect | BS-3807 confirmation panel |
| What to Expect Items | `whatToExpectItems` | `{ contentType: "hippostd:html", value }` | three list items (store will contact you, photo ID and credit card, security hold) | BS-3807 confirmation panel |

The group also carries `name` and `displayName` (`vuestorefront:testRideFormConfig`).

### Fields agreed but not yet in Bloomreach

The developer agreed these four property names with Asitha on 22 Nov 2026 (Q6). Asitha adds them to the same group under exactly these names. BS-3801 reads them now with a code fallback, so no code change follows when they appear.

| JSON property | Shape | Code fallback in the component |
| :--- | :--- | :--- |
| `storeHeading` | string | Select your closest store |
| `contactHeading` | string | Your contact details |
| `sendRequestLabel` | string | Send Request |
| `heroImage` | picture with its alt text | No picture until an editor fills it |

The earlier 38-key `testRideConfig` catalogue is retired. Its remaining keys (bar and button labels, the minimised tab, contact field labels and errors, the terms sheet, the store-search sentences, the confirmation actions, and the acknowledgement subject) have no Bloomreach field. They stay code sentences in the story that shows them, and each story raises its own field request when it is refined.

---

## 4. Exact Files to Modify & Create

This story changes no file in `brompton-vsf`. The wiring below belongs to the consuming stories, led by BS-3801.

### Consumer wiring (house pattern, added once by BS-3801)
| File | What the first consumer adds | Preserve |
| :--- | :--- | :--- |
| `types/bloomreach/VueStorefrontConfigBR.ts` | An interface `VueStorefrontTestRideFormConfigBR` with the delivered properties above plus the four agreed ones as optional, and `testRideFormConfig?: VueStorefrontTestRideFormConfigBR` on `VueStorefrontConfigBR` (`125-135`). | The nine required sections stay required. |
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
| C2 | No `testRideFormConfig` property for the call-to-action label | BS-3811 | Bloomreach has no CTA label field, so "Test ride a Brompton" stays code text in BS-3811's component until a field exists. BS-3811 does not call `useTestRideCopy`. When a field appears, this row names it and BS-3811 wires it by the house pattern. |
| C3 | `testRideFormConfig.inlineCardHeading`, `inlineCardBody`, and `heading`, plus the agreed `storeHeading`, `contactHeading`, `sendRequestLabel`, and `heroImage` | BS-3801 | BS-3801 wires the group itself by the house pattern: interface, store field, `storeToRefs` entry, `load()` line, and mock. The group can be `undefined`, so `load()` stores `null` and every read uses optional chaining. Inline fallbacks in the component: `inlineCardHeading` is the page heading ("Try a Brompton"); `inlineCardBody` is the intro ("Submit this form and the store will contact you to schedule an appointment.", settled in the BS-3801 grill, D4); `heading` is the model section heading ("Which model(s) do you want to try?"); `storeHeading` "Select your closest store"; `contactHeading` "Your contact details"; `sendRequestLabel` "Send Request"; `heroImage` is the picture and its alt text, and no picture renders until an editor fills it. The last four are not in Bloomreach yet. The `load()` line also sanitizes `whatToExpectItems.value` with its own `sanitizeHtml` call that passes no options, so the sanitize-html 2.11.0 defaults apply: the list tags (`ul`, `li`) and `a` with `href` and `target` are kept and `<script>` is stripped (BS-3801 grill D15, 26 Nov 2026, superseding D10); `sanitizeHtmlValue` itself is unchanged. No shared reader and no blank-field log. |
| C4 | `testRideFormConfig.intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem`, `box3Heading`, `box3MultiSelectItem` | BS-3802 | These fields exist in Bloomreach. Whether the model picker reads them is decided in BS-3802 refinement (developer decision Q5, 22 Nov 2026), because an editor-changed or translated label in the lists would stop matching the English Randem attribute labels. Until then BS-3802 keeps its code labels and reads no field here. The model section heading is BS-3801's `heading` (C3). |
| C5 | `testRideFormConfig.crmSignup` | BS-3804 | `crmSignup` holds the terms checkbox sentence ("I have read and agree to the test ride terms and conditions." on `en-us-msf_dev`). BS-3804 reads it with an inline code fallback after BS-3801's wiring. The contact section heading and Send Request label are BS-3801's `contactHeading` and `sendRequestLabel` (C3). Field labels, field errors, and the terms sheet body have no field and stay code text in BS-3804. BS-3804 does not call `useTestRideCopy`. |
| C6 | `testRideFormConfig.confirmBodyHeading` and `whatToExpectItems` | BS-3807 | `confirmBodyHeading` is the What to expect heading. `whatToExpectItems` is one sanitized HTML list, not three keys: BS-3801's `load()` line runs it through `sanitizeHtml` with the package defaults, which keep `ul`, `li`, `p`, `b`, `i`, `em`, `strong` and `a` (`href`, `target`) and strip `<script>`, `<img>` and event attributes (BS-3801 grill D15, 26 Nov 2026, superseding D10's explicit list). BS-3807 reads both with inline code fallbacks. The confirmation heading, body, availability message, and the call, email, and directions labels have no field and stay code text in BS-3807. BS-3807 does not call `useTestRideCopy`. |
| C7 | No `testRideFormConfig` property for the minimised tab label | BS-3809 | Bloomreach has no tab label field, so "Test ride" stays code text in BS-3809 until a field exists. BS-3809 does not call `useTestRideCopy`. |

---

## 5. Technical Blockers & Story Dependencies
| Item | Status | Impact |
| :--- | :--- | :--- |
| Open product questions | Resolved | None. |
| Field group on other channels | Content task, does not block code | On 22 Nov 2026 only `en-us-msf_dev` carried the group. Editors publish it per channel. Code guards `undefined`. |
| Four agreed fields (`storeHeading`, `contactHeading`, `sendRequestLabel`, `heroImage`) | Asitha to add | BS-3801 reads them now with fallbacks. QA passes the VSF-config picture check only after the field exists and an editor fills it. |
| "Inline Card" intent | Developer confirms with Asitha | The values equal the request page's heading and intro word for word (prototype v1.8 inventory, `.scratch/work/BS-3798/design-inventory-v1.8.md:109-110`). If Asitha meant the BS-3810 article card, only BS-3801's two bindings move. |
| Model lists (`box2MultiSelectItem`, `box3MultiSelectItem`) | Deferred to BS-3802 refinement | Labels must keep matching the English Randem attribute labels. |
| David Tidy's "Form translations v1.8.xlsx" | Superseded | Asitha built the group after David's 19 Nov amendment. The developer chose Asitha's type as the contract (Q3). |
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
| `storeHeading`, `contactHeading`, `sendRequestLabel`, `heroImage` | Asitha adds them under exactly these names. | BS-3801's code sentences; no picture. |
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
| After Asitha adds the four agreed fields | `storeHeading`, `contactHeading`, `sendRequestLabel`, and `heroImage` appear under those exact names. |

### Postman
- No Postman change. Do not fire a request at a production Bloomreach URL.

---

## How to Defend This in Refinement
- **Why this approach**: Asitha built the Bloomreach group the story asked for, and the team has always wired a config group in the story that shows it. Following that keeps each screen's change in one pull request and lets editors change copy per market today.
- **Alternatives rejected**: The 38-key `testRideConfig` catalogue behind a shared `useTestRideCopy()` reader that logged blank fields. It would have meant reshaping finished content work and adding a reader the codebase has never used.
- **Invariants protected**: Each market still loads its own channel document in one request. The nine existing sections keep their assignments. HTML from Bloomreach is sanitized before it is stored. A missing group shows code sentences and does not break the default layout.
- **Trade-off we accept**: A blank field falls back without a log, and copy without a field cannot be edited per market until Asitha adds one.

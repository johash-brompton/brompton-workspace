# `BS-3812` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.0` Dev Total SPs. The tier does not change the Jira headings.
> **Jira state on 3 Dec 2026**: `80. UAT` (Kamil Stepien, 23 Nov 2026), after `70. Dev Completed` (Asitha Navaratne, 20 Nov 2026). Synced 3 Dec 2026 with David Tidy's translations sheet v1.9. The story was delivered in Bloomreach only, so this block records what was built. Asitha's own Technical Analysis (15 Oct 2026) is already in the field; paste this only if the developer wants the delivered field list there.
> **Names**: field group (**VueStorefrontTestRideFormConfig**), delivered property (`testRideFormConfig`), loader (*useBloomreachVsfConfig*), sanitizer (**sanitizeHtmlValue**).
> **AI Agent Detail**: The full spec, including the consumer contract rows, lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Bloomreach
- Currently the **VueStorefrontTestRideFormConfig** field group is added to the `VueStorefrontConfig` document type as "Test Ride Form Config", so each storefront's `vue-storefront/config` document can hold its own test ride copy
  - The delivery API returns it as `testRideFormConfig`
  - Its page fields are `inlineCardHeading`, `inlineCardBody`, `heading`, and `intro`
  - Its model fields are `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem`, `box3Heading`, and `box3MultiSelectItem`
  - Its marketing opt-in field is `crmSignup`, and its confirmation fields are `confirmBodyHeading` and `whatToExpectItems`
  - `box2MultiSelectItem` and `box3MultiSelectItem` are lists of strings, and `whatToExpectItems` is a rich-text HTML value
- Currently only the US MSF test channel (`en-us-msf_dev`) holds the group, so editors will have to fill and publish it on the other storefront channels
- `heroImage` should be added to the same group under exactly this name for the request page
- `crmSignup` on `en-us-msf_dev` currently holds the terms sentence, so it should be changed to the marketing sentence "I'd like to receive news and offers from Brompton" from translations sheet v1.9 row 36
- **Assumption**: "Inline Card Heading" and "Inline Card Body" hold the request page heading and intro, because their values match that page word for word.

### composables\useBloomreachVsfConfig\index.ts
- Currently no website code reads `testRideFormConfig`, so the first story that shows one of its fields will have to wire it here and in the config type, store, and test mock
  - BS-3801 adds that wiring first, and the later stories reuse it with their own default sentence in the component
- After line 69, a missing group should be stored as `null` without throwing, because a channel that has not been filled omits it
- `whatToExpectItems` should pass through **sanitizeHtmlValue** (lines 10 to 18) before it is stored
- Copy that translations sheet v1.9 marks "Language file/hardcode" will have to be added as language-file keys, with the sheet's translations, in the story that shows it
  - That covers the store, contact and confirmation sentences, the field labels, the terms sentence, and Send Request
- The call-to-action labels and the bar text should be set up in a Bloomreach Engage weblayer, as the sheet marks them "Bloomreach CRM weblayer", so no field is added to this group for them
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One new field group type with 13 fields, added to an existing document type. No website file changes. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No screen. |
| CMS / External (`cmsAndExternalSp`) | `1.0` | Bloomreach content-type work and filling the test channel document. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The website wiring and its loader risk moved to the consuming stories. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The delivered work is content-system only. The earlier `3.5` covered a type, a store field, a loader branch, and a shared reader that the house pattern now places in each consuming story. Jira holds Asitha's own `2.5` for the delivered work.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` is the same size class. `BS-3801 (3.0 SP — test-ride request page shell)` now carries the first `testRideFormConfig` wiring.
- **AI Agent Spec**: `.scratch/work/BS-3812/agent-tech-spec.md`

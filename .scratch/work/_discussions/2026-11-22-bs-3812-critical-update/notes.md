---
title: "BS-3812 critical update and its effect on BS-3801 and BS-3901"
status: done
created: 2026-11-22
lastTouched: 2026-11-22
sessions: []
openQuestions: 0
---

## Summary

**Idea (final):** Asitha Navaratne finished BS-3812 as CMS-only work (Jira `70. Dev Completed`, 2026-11-20). He added the Bloomreach field group `VueStorefrontTestRideFormConfig` to `vue-storefront/config`. That is consistent with the team's house pattern, where the ticket that builds a screen wires the config code. The workspace's BS-3812 spec had over-scoped the story with a 38-key catalogue and a shared reader. BS-3801 and BS-3901 move forward today on Asitha's fields.

**Settled:**
- Q3: Asitha's type is the contract. Keys without a field fall back to code text.
- Q9: house pattern. BS-3801 adds the `testRideFormConfig` interface, store field, `storeToRefs` entry, `load()` line and mock. Each component writes its own inline fallback. No shared `useTestRideCopy()` reader and no blank-field log.
- Q4: `inlineCardHeading` / `inlineCardBody` are the BS-3801 form page heading and intro (they match the prototype's `.bk-intro` word for word). BS-3810's article card has no fields yet. The developer confirms the intent with Asitha.
- Q6: four new fields, agreed with Asitha today and read now with fallbacks: `storeHeading` (Select your closest store), `contactHeading` (Your contact details), `sendRequestLabel` (Send Request), `heroImage` (image + alt; no picture until filled).
- Q7 (facts): property names and shapes are in `research/2026-11-22-delivery-api-test-ride-config.md`. The group exists only on `en-us-msf_dev`, so the code guards `undefined`. `whatToExpectItems` is HTML and goes through `sanitizeHtmlValue`.
- Q5: the Bloomreach model lists are deferred to BS-3802 refinement.
- Q8: order today: `/sync-ticket BS-3812`, `/sync-ticket BS-3801`, `/implement-ticket BS-3801` (wiring), `/technical-analysis BS-3901`, `/implement-ticket BS-3901`. The developer wants these run through subagents.

**Left open:** none in this discussion. Follow-ups outside it: Asitha confirms the "Inline Card" intent and adds the four fields under the agreed names. BS-3802 decides on the model lists. Other consumers (BS-3803, BS-3804, BS-3806, BS-3807, BS-3808 to BS-3811) raise their own field gaps when refined.

**Research used:** `research/2026-11-22-delivery-api-test-ride-config.md`, `research/delivery-en-us-msf_dev-config.json`. Comparison page: `overlap.html`.

## Idea

Draft restatement (awaiting developer yes/no): Asitha Navaratne has already created the test ride config fields in Bloomreach Experience Manager (the vue-storefront/config document), so BS-3812 no longer waits on editors to add the group. What has to be settled is whether the names and shape he used match the testRideConfig catalogue in BS-3812/agent-tech-spec.md (and BS-3801's planned heroImage), and what that changes for BS-3812, BS-3801 and BS-3901 before they move forward.

## Open questions

| Q | Title | Depends on | Settled by |
| --- | --- | --- | --- |
| Q2 | How do we see what Asitha created? | Q1 | Settled 2026-11-22 by screenshots |
| Q3 | Whose field list is the contract: Asitha's Bloomreach type or the BS-3812 catalogue? | Q2 | Settled 2026-11-22 |
| Q4 | Which screen do Inline Card Heading/Body feed: the BS-3810 article card or the top of the BS-3801 form page? | Q3 | Settled 2026-11-22 (confirm with Asitha) |
| Q5 | Do model options come from Bloomreach lists (Form Box 2/3) or from code (BS-3802)? | Q3 | Deferred 2026-11-22 to BS-3802 refinement |
| Q6 | Where do the 30 missing keys live (Asitha adds fields, or code constants only)? | Q3 | Settled 2026-11-22 for BS-3801; other tickets raise their own gaps at refinement |
| Q7 | JSON property names and channels: what the delivery API returns, on which of the 11 channels | Q2 | Settled 2026-11-22 by delivery API read |
| Q8 | Impact and re-sequencing for BS-3812, BS-3801 (wiring step, heroImage), BS-3901, BS-3802, BS-3806, BS-3810 | Q3-Q6 | Settled 2026-11-22 |
| Q9 | Follow the house pattern (each consuming ticket wires its own fields with an inline fallback), or keep the shared useTestRideCopy() reader from our spec? | Q3 | Settled 2026-11-22 |
| Q1 | What is the new BS-3812 information, and where did it come from? | none | Developer (answered, restatement pending confirmation) |

## Settled

- **Q2 (2026-11-22)**: developer sent five screenshots of the test CMS (content type and the en-us-msf_dev config document). Recorded under Facts found.
- **Q3 (2026-11-22)**: Asked: does the code follow Asitha's Bloomreach type (13 fields, read under the camelCase names Bloomreach returns, like checkoutLoginPageConfig) or the BS-3812 catalogue? Recommended: Asitha's type, with keys he lacks kept as code fallbacks. Answer: "yes". Confirmed reading: Asitha's VueStorefrontTestRideFormConfig is the contract; the BS-3812 catalogue is no longer the field list; keys without a Bloomreach field fall back to code text until a field exists.
- **Q9 (2026-11-22)**: Asked: house pattern or shared useTestRideCopy() reader? Recommended: house pattern; BS-3801 adds the testRideFormConfig interface, store field, storeToRefs entry, load() line and mock, plus inline fallbacks for its own fields; later tickets reuse the interface and write their own fallbacks; no blank-field logging. Answer: "yes". Confirmed reading as recommended. The shared reader and its Logger.error are dropped.
- **Q4 (2026-11-22)**: Asked: do Inline Card Heading/Body feed the BS-3801 form page top? Recommended: yes; BS-3801 binds them as page heading and intro; BS-3810 article card has no fields and uses its code fallback; developer sends Asitha one line to confirm, and only BS-3801's two bindings move if he meant the article card. Answer: "yes". Confirmed reading as recommended. Follow-up: developer to confirm field intent with Asitha.
- **Q6 (2026-11-22)**: Raw answer: "We can ask Asitha to add it. But I need to complete both 3801 and 3901 implementation today." New constraint: BS-3801 and BS-3901 implementation must finish on 2026-11-22. Confirmed reading (developer: "yes"): BS-3801 does not wait. Developer agrees four property names with Asitha today, and BS-3801 reads them now with fallbacks: storeHeading (Select your closest store), contactHeading (Your contact details), sendRequestLabel (Send Request), heroImage (image + alt; no picture until filled). Asitha adds the fields under exactly those names; no code change follows. QA passes the VSF-config picture criterion only after the field exists and an editor fills it.
- **Q5 (2026-11-22)**: Asked: settle the Bloomreach model lists now or in BS-3802 refinement? Recommended: defer to BS-3802; BS-3801 declares the box fields in the interface but reads none. Answer: "yes". Confirmed reading as recommended. Open for BS-3802: editable or translated labels break the English-label match to Randem flags.
- **Q8 (2026-11-22)**: Asked: order of work today. Recommended: /sync-ticket BS-3812, /sync-ticket BS-3801, /implement-ticket BS-3801 wiring, /technical-analysis BS-3901, /implement-ticket BS-3901. Answer: "yes, it should be done using sub agents." Confirmed reading: that order, with each step run through subagents.

- **Q1 (2026-11-22, raw answer)**: "Asitha said that he created the configs in bloomreach experience." Source confirmed 2026-11-22: Teams chat 2026-11-20 and Jira status Dev Completed (see Facts found). Not yet a Jira comment.

## Facts found

- BS-3812 manifest `workflowStage: READY_TO_IMPLEMENT` (lastUpdated 2026-11-04); brief header still says READY_FOR_TECH_SPEC, verified on `brompton-vsf` dev @ `0a068e28`.
- BS-3801 depends on BS-3812 (`manifest.json` dependsOn). Its first pass uses page-local copy; the wiring step swaps in `useTestRideCopy().text()` and the `testRideConfig.heroImage` PageHero picture (`BS-3801/pr-and-qa-handover.md`).
- BS-3901 depends on BS-3801; its wide hero picture moved into BS-3801's hero wiring (BS-3901 grill D2, 2026-11-19).
- 2026-11-22: `brompton-vsf` origin/dev @ `d2a7a8fb` (local HEAD `61bc4263` on feature/BS-3801-test-ride-page-shell; dev has moved). `git log --all -S testRideConfig` finds nothing on any branch, and `git grep -i testride origin/dev -- types stores composables` finds only GTM event builders and useRandem, no config type. The `testRideConfig` name and its keys exist only in BS-3812/agent-tech-spec.md, our own design. Nobody in this workspace has seen the Bloomreach fields Asitha created.
- **Screenshots from the developer, 2026-11-22** (test-brompton.bloomreach.io, the test CMS):
  - Asitha created a field group type `VueStorefrontTestRideFormConfig` in the `vuestorefront` namespace and added it to the `VueStorefrontConfig` document type as the compound **Test Ride Form Config** (below Resource Space Image). The JSON property name the delivery API returns is not visible in the screenshots.
  - 13 fields, in this order (caption, value on US MSF (English) DEV `en-us-msf_dev/vue-storefront/config`, nearest BS-3812 key):

    | Caption | Value on en-us-msf_dev | Nearest BS-3812 key |
    | --- | --- | --- |
    | Inline Card Heading | Try a Brompton | `inlineCardHeading` (default Test ride a Brompton) or `formHeading` (Try a Brompton) |
    | Inline Card Body | Take a spin, see the fold, and get all your questions answered. | `inlineCardBody` or `formIntro` (prototype v1.8 intro) |
    | Heading | Which model(s) do you want to try? | `modelSectionHeading` |
    | Intro | Select all that interest you | none |
    | Form Box 1 Heading / Intro | No preference / Try a variety of bikes to see what you like best | `anyModelLabel` (Any model) |
    | Form Box 2 Heading + Multi Select Item (list) | Standard: A Line, C Line, P Line, T Line, G Line | none; BS-3802 takes labels from ATTRIBUTE_META_CONFIG in code |
    | Form Box 3 Heading + Multi Select Item (list) | Electric: Electric C/P/T/G Line | none; same |
    | CRM Signup | I have read and agree to the test ride terms and conditions. | `termsCheckboxLabel` (caption says CRM, value is the terms sentence) |
    | Confirm Body Heading | What to expect | none |
    | What to Expect Items (list) | The store will contact you to arrange an appointment. / Bring a photo ID and credit card / Some stores require a security hold for high value bikes. Call for details. | the three `whatToExpect*` keys |

  - Not in Asitha's type: `ctaLabel`, `minimisedTabLabel`, `barCopy`, `storeSectionHeading`, `contactSectionHeading`, every contact field label and error, `termsSheetBody`, `sendRequestLabel`, the BS-3803 store-search messages, `findAStoreLinkLabel`, the confirmation heading, body, availability and button labels, `acknowledgementSubject`, and BS-3801's `heroImage`. 30 of the 38 catalogue keys, plus the planned heroImage. Overlap: 6 Bloomreach fields cover 8 catalogue keys, one clean match (Heading = modelSectionHeading). Comparison page: overlap.html (https://claude.ai/artifact/R6i8MrtQ6EQC88nunVCBJe).
  - Only one channel was shown with values (US MSF English DEV, a test channel). Other channels get the fields through the shared type but were not shown. Publication status not shown beyond the "Core document (live)" banner.
- Model options: the nine labels in Form Box 2 and 3 equal the nine flags in BS-3802 (`BS-3802/agent-tech-spec.md:29`, no Electric A Line). BS-3802 matches the `model` query and Randem attributes by English label (`:74-77`), so editor-changed or translated labels in Bloomreach would break that match.
- **Teams chat, Friday 2026-11-20 11:05-11:06** (screenshot from the developer): Asitha: "Mchn 3812 is complete" / "The Test Ride Config doc has been added, if you need any help with it let me know". Developer: "It's in the codebase right?" Asitha: "No I haven't added it to the codebase mchn" / "Its on Bloomreach". Written source, so Q1 is no longer verbal-only.
- **Jira BS-3812, read 2026-11-22** (read-only MCP): status `70. Dev Completed` (category Done), assignee Asitha Navaratne, updated 2026-11-20T05:34:53Z. The workspace manifest still says READY_TO_IMPLEMENT (lastUpdated 2026-11-04), so the workspace is behind Jira. BS-3812 is closed in Jira as CMS-only work. The reader code the spec gave BS-3812 (type, Pinia field, load() assignment, `useTestRideCopy()`) has no ticket now.
- **What Asitha's fields unblock, per ticket (2026-11-22, from the comparison):** BS-3801 needs 6 copy keys + heroImage (C3 in BS-3812 spec): only `modelSectionHeading` has a clean field; `formHeading`/`formIntro` maybe via the "Inline Card" fields; `storeSectionHeading`, `contactSectionHeading`, `sendRequestLabel`, `heroImage` have none; and no reader code exists. BS-3901 never read BS-3812 copy directly; it waits on BS-3801 (hero picture moved to BS-3801, grill D2). Fields also touch BS-3802 (model lists, No preference), BS-3804 (CRM Signup = terms label), BS-3806/BS-3807 (What to expect), possibly BS-3810 (Inline Card). Conclusion: no ticket is fully unblocked; every consumer still needs the reader code (Q9).
- **House pattern for Bloomreach VSF config fields** (`brompton-vsf` origin/dev @ `d2a7a8fb`, `git log` on `types/bloomreach/VueStorefrontConfigBR.ts`, `stores/bloomreachVsfConfig.ts`, `composables/useBloomreachVsfConfig/index.ts`): every config group so far was wired in the same PR as the feature that shows it. BS-498 (`587ce2a3`, unregister bike), BS-1134 (`ab7fb141`, checkout login banner), BS-1367 (`9a27771a`, Asitha, closed PDP messages), BS-1519 (`02de2e70`, JP tax text) each add the interface to `VueStorefrontConfigBR.ts`, the store field, the `storeToRefs` entry and `x.value = document.x` line in `load()`, the mock in `tests/__mocks__/bloomreachVsfConfig.mock.ts`, and the component that reads it. The fallback is inline in the component, e.g. BS-1134 `CheckoutLogin.vue`: `checkoutLoginPageConfig.bannerDesktopText || $t("Brompton secure checkout")`. There is no shared reader composable and no separate "config code" ticket. The JSON key is the camelCase group name (`checkoutLoginPageConfig`) with camelCase field names.
- **Correction (2026-11-22):** by that pattern, Asitha marking BS-3812 Dev Completed after the CMS work is normal practice, not a gap. Our BS-3812 spec put the code half (type, store, load, `useTestRideCopy()` reader with logged UK fallback) into BS-3812; the house pattern puts it in each consuming ticket. The earlier note "the reader code has no ticket" was our spec's framing, not a team gap.
- **Q4 evidence, prototype v1.8 inventory** (`.scratch/work/BS-3798/design-inventory-v1.8.md`): the form page opens with h1 `Try a Brompton` and intro "Take a spin, see the fold, and get all your questions answered." (`:109-110`, `.bk-intro`). The article inline card is "Try one at a store near you" / "Book a free test ride at a Brompton store or one of our retail partners near you. Ride as many models as you like." / button "Book a free test ride" (`:83-85`, `.inline-cta`). Asitha's "Inline Card Heading/Body" values equal the form page's h1 and intro word for word, and his field order (Inline Card Heading, Inline Card Body, Heading, Intro, Form Boxes, CRM, Confirm, What to Expect) follows the form page top to bottom. So his "Inline Card" fields hold the form page heading and intro.
- **Q7 answered by facts (2026-11-22)**, `research/2026-11-22-delivery-api-test-ride-config.md`: the website receives `document.testRideFormConfig` with properties `heading`, `inlineCardHeading`, `inlineCardBody`, `intro`, `box1Heading`, `box1Intro`, `box2Heading`, `box2MultiSelectItem` (string[]), `box3Heading`, `box3MultiSelectItem` (string[]), `crmSignup`, `confirmBodyHeading`, `whatToExpectItems` (rich text `{contentType: hippostd:html, value}`). Present only on `en-us-msf_dev`; absent on the other nine test channels, so code must guard `undefined`.
- Earlier related discussions: `2026-11-17-bs-3812-date-time-and-message-scope`, `2026-11-18-bs-3801-ready-to-implement`.

## Next question

None. Discussion done.

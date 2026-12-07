# BS-3804 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
**Q1. Where should the terms sheet text live, now that Bloomreach has no field for it?**

The acceptance criteria say the terms link opens a sheet whose copy comes from the storefront configuration in Bloomreach, including the security-hold clause and a Privacy Policy link. The field list agreed for the test ride request page (22 Nov 2026) has one terms entry only: the sentence beside the checkbox. There is no field for the sheet's body, and the other labels and error messages are planned as fixed website text. Legal has also not written the sheet yet.

- **Option A (recommended): add one more Bloomreach field for the sheet body.** Asitha adds it, Legal publishes the text per market, and the website shows it. This matches the acceptance criteria and lets each market carry its own wording.
- **Option B: keep the sheet text in the website code.** We would need Legal's final wording and a release for every wording change.

**Why we need a decision:** the two options put the text in different places and need different people to act. Until it is answered, the terms link opens an empty sheet and the checkbox can still be ticked.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Typo hint, blur-only errors, bot protection**: David Tidy, Story Acceptance Criteria, 9 Oct 2026 14:22, changelog `1180004`. Parent Feature Descriptions, 9 Oct 2026 16:34, removes assumption A7. Epic Story Description still lists A7 and was not edited.
- **No date on this section**: Feature Descriptions, 16:34 on 9 Oct. BS-3801 at 14:14 keeps the overlay, including Preferred Date and Time. Joi at `testRideService.ts:257-258` still requires both. This story allows an empty string so the new send can succeed. BS-3805 writes the submission time and moves `getNextEnquiryId` (`testRideService.ts:63-70`) to after validation. Until then, dealer-template date and time tags are blank for this form, and a rejected server call still consumes an enquiry number.
- **Phone required only on the new section**: Scenario title Required fields. Marketing is the only control called optional. Overlay phone stays `{ required: false }` at `StoreFinderBTRF.vue:31`. Server phone stays optional at `testRideService.ts:253`.
- **Dialling codes**: David Tidy struck "(with country code, default from storefront)" on 18 Nov 2026 11:35 UTC (changelog `1204124`). The phone is a plain required field, so the earlier country-to-code map is dropped. The developer confirms in `grill-log.md` P1.
- **Multiples**: SCV scenario added 9 Oct 2026 14:27, changelog `1180011`. Example string includes a space after the comma. BS-3802 formats `Any model` or labels joined with `, `.
- **Consent market**: `useRandem/index.ts:149-160` prefers `storeCountryName`. Categories: `integrations/src/utils/constants.ts:13`. Unticked still sends `critical_updates` only (`testRideService.ts:196`). Label stays `stores/bloomreachVsfConfig.ts:39`.
- **Legal copy**: Story note on `customfield_11161`. BS-3812 key `termsSheetBody` stays empty until Legal publishes it. Panel is `SfModal` (`NewsletterModal.vue:2`). Do not reuse `termsAndConditionsCheckboxLabel` (`bloomreachVsfConfig.ts:40`).
- **Autofill**: Scenario added 9 Oct 2026 16:53, changelog `1180120`. New inputs use `given-name`, `family-name`, `email`, `tel`. Do not copy `autocomplete="off"` from `pages/Register/Register.vue:19`. Shared `StoreFinderContactFormField.vue:11-19` stays without an autocomplete attribute.
- **Asitha reuse comment**: 13 Oct 2026 06:42, comment `468387`. The new criteria are the terms tick, the panel, scroll-to-first, autofill, and profile `bike_type`. Reuse is `sendBookTestRideEmail`, `sendTestRideEvent`, and the marketing label.
- **Profile `bike_type`**: Add it beside the properties at `testRideService.ts:124-129`. Keep the event property at `:149`. Overlay's single label, including Not Sure, writes the same property. No spec snapshots the command.
- **No new analytics**: Leave `book_a_test_ride_form` (`StoreFinderBTRF.vue:242-253`) on the overlay. BS-3813 owns the new event.
- **No duplicate check**: Story note, unchanged since 11:42 on 9 Oct.

- **Proposed answer, not applied (7 Dec 2026)**: David Tidy, comment `476528`, says AC3 should only open the T&Cs page. It stays proposed until the developer confirms it; Q1 above is unchanged.

### Technical Mapping for Each Open Question

- **Q1 (AC3, terms sheet body, 26 Nov 2026 sync)**: `BS-3812#C5` lists only `testRideFormConfig.crmSignup` for this section and says the terms sheet body has no field and stays code text in BS-3804. AC3 asks for the copy to come from the VSF config. Working Fallback: `SfModal` opens with an empty body and the tick still works; no stand-in legal sentence goes into code. Option A moves nothing in this story beyond reading one more optional field. 
- Everything else: Add a contact section on the BS-3801 page, element id `test-ride-contact`. It reads the BS-3802 model string and the BS-3803 selected shop. Send Request validates in the browser, scrolls with `getElementScrollPosition` (`helpers/ui-helpers.ts:31-38`), and calls the existing send methods only when the section is valid. Allow empty `testRideDate` and `testRideTime` in both Joi schemas. Add `bike_type` to the customer properties command. Unit-test the required empty-start phone, the required terms tick, scroll-without-submit, autocomplete attributes, the comma-space profile value, and an empty terms body. Do not edit `StoreFinderBTRF.vue` field rules, `StoreFinderContactFormField.vue`, `Register.vue`, or `getFilteredStores`. Do not reorder `getNextEnquiryId` in this story.

# BS-3812 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3812. Legal still has to supply the terms text before the form goes live.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Asitha's field list**: Technical Analysis `customfield_11167` at 07:56 on 15 Oct 2026, and comment `468949` at 07:43 the same morning, ask David Tidy, Kamil Stepien, and Nicolas Duhem to verify the fields. Kamil Stepien noted on 3 Nov (comment `471661`) that the story needs fields. David Tidy replied on 4 Nov (comment `472017`) that he will provide field names, wording, and translations. David owns that, so no question is raised. The acceptance criteria at 11:45 on 9 Oct already name the not-available sentence, plural section headings, and email copy where held in config. The catalogue in `brief.md` section 1.3 is the verification. His list also includes Preferred Date and Time and Message, which Feature Descriptions at 16:34 on 9 Oct puts out of scope for the new form, and which stay on the existing overlay via BS-3801's 14:14 edit ("continue with the existing UI").
- **UK document versus a constant**: AC3 asks for UK English. Asitha says the default can be set in Bloomreach or in code. Fetching the UK `brChannel` inside `useBloomreachVsfConfig` `load()` would run from `layouts/default.vue:121-125` on every default-layout page. The reader uses code constants and `Logger.error`. Production drops `info` and `warn` (`composables/useLogger/index.ts:56-63` on `dev` @ `0a068e28`).
- **Engage email body**: Feature Descriptions assumption A1, still present at 16:34 on 9 Oct, says emails use Bloomreach Engage templates. BS-3806 puts the subject in config (`Your test ride request`). `acknowledgementSubject` is the email key. BS-3805 and BS-3806 own the send.
- **Shared marketing label**: `formConfig.marketingSignUpCheckboxLabel` (`stores/bloomreachVsfConfig.ts:39`). Callers include the current overlay, registration, and checkout login. A second label would fork that sentence.
- **Hero image**: BS-3801 adds it on the same `testRideConfig` object. This story does not.
- **When the not-available sentence shows**: BS-3799 scenario 5 (3 Nov edit) and BS-3803, after a successful search with no participating shop within 300 miles. Kamil Stepien removed the whole-market hide, so the old default "Test rides are not available in this market." is retired. This story stores `notAvailableMessage` with the scenario 5 sentence and `findAStoreLinkLabel`.
- **Line 123**: `VueStorefrontHeaderConfigBR` ends at line 123. `VueStorefrontConfigBR` starts at line 125 (`types/bloomreach/VueStorefrontConfigBR.ts`).

### Technical Mapping for Each Open Question

- No open question. Add `VueStorefrontTestRideConfigBR` and `testRideConfig` on `VueStorefrontConfigBR`, the Pinia state, and the existing `load()` assignment. Sanitize long text the way `formConfig` uses `sanitizeHtmlValue` (`useBloomreachVsfConfig/index.ts:10-18` and `:63-66`). Add a reader that returns the market string when it is non-empty and the UK English constant otherwise, and calls `Logger.error` with the key name. Extend `tests/unit/composables/useBloomreachVsfConfig/load.spec.ts` for the new section, and add a reader spec for a filled key, a blank key, and the error log. Do not edit `StoreFinderBTRF.vue`, `getFilteredStores`, or the nine existing section assignments. Do not request a second Bloomreach channel from `load()`.

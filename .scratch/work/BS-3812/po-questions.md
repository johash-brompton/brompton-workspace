# BS-3812 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3812. The test ride copy fields are in Bloomreach, and editors still have to fill them for each storefront.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Delivered scope**: Jira status `70. Dev Completed` (Asitha Navaratne, 05:34 UTC on 20 Nov 2026). Asitha built the Bloomreach field group `VueStorefrontTestRideFormConfig`, delivered as `document.testRideFormConfig`, and wrote no `brompton-vsf` code, which is the team's house pattern for config groups. Synced 22 Nov 2026.
- **Field list**: The developer chose Asitha's group as the contract on 22 Nov 2026 (sparring Q3). The 38-key `testRideConfig` catalogue and David Tidy's `Form translations v1.8.xlsx` (comments `474436` and `474535`) are no longer the working set. Keys without a field stay code text in the consuming story.
- **Fallback and log (acceptance criterion 3)**: The developer chose the house pattern (sparring Q9): each component writes its UK English fallback inline and no blank-field log is written. That leaves the "missing key is logged" clause unbuilt. It is a developer decision; it reaches Product only if the developer says so.
- **Agreed field**: `heroImage`, agreed with Asitha on 22 Nov 2026 (sparring Q6). Content work, not a Product question. `storeHeading`, `contactHeading`, and `sendRequestLabel` were dropped on 3 Dec 2026 (grill G1), because David Tidy's translations sheet v1.9 puts those headings in the language files.
- **Translations sheet v1.9 (2 Dec 2026)**: The sheet is Product's own instruction on where each sentence lives, so following it needs no question (grill G1 to G3). Where it differs from the acceptance criteria wording ("copy comes from that storefront's config"), `decisions-fyi.md` tells Product. Rows 31 and 32 swap the Phone and Email values; the developer tells David Tidy.
- **Model lists**: deferred to BS-3802 refinement (sparring Q5).
- **Engage email body**: Feature Descriptions assumption A1 keeps the email body in Bloomreach Engage templates. The delivered group has no subject field, so BS-3806 keeps its subject in code.
- **Shared marketing label**: `formConfig.marketingSignUpCheckboxLabel` (`stores/bloomreachVsfConfig.ts:39`) stays shared with registration, checkout login, and the current overlay. The new test ride form's marketing tick reads `crmSignup` (sheet v1.9 row 36, grill G2).

### Technical Mapping for Each Open Question

- No open question. This story has no website change. The consuming stories follow the contract rows C1 to C7 in `agent-tech-spec.md`: BS-3801 adds the `testRideFormConfig` interface, store field, `storeToRefs` entry, `load()` line (storing `null` for a missing group and passing `whatToExpectItems.value` through `sanitizeHtmlValue`), and mock. Each component reads its field with an inline fallback. No `useTestRideCopy` reader and no second Bloomreach request.

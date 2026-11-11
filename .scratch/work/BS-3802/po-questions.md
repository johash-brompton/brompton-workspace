# BS-3802 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3802. The model control still waits on BS-3801 for the page, and the shop list still waits on BS-3803.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Shop list versus grey-out (question 1, closed)**: David Tidy, 21 Oct 2026 09:59 UK, struck "Selecting store before model" and "Interest only". On 22 Oct 2026 16:24 UK he kept "Select multiple models and store finder" and added "and are flagged as Test Ride". Asitha Navaratne, 21 Oct 2026 10:21 UK: "items will not be greyed out". The old question bundled those two outcomes. The edits split them: the list narrows, and no line is greyed out.
- **Epic reply, 4 Nov 2026**: David Tidy, 08:48 UTC on BS-3798, answered the old model question by saying the model and shop limits already exist and the story should use the existing calls. Re-read at `origin/dev` @ `724f0182`: the one-line filter (`helpers/index.ts:109-111`) and the overlay's hidden lines (`StoreFinderBTRF.vue:158-162`) read the same selling flags, and neither knows about demo bikes. The design already makes no new call, so no question follows. The struck store-first scenario stays struck.
- **Any model, and clearing specific lines**: Acceptance criteria, David Tidy, 9 Oct 2026 11:42. Scenarios Default selection and Back to Any model. Never struck. The shop-page overlay keeps "Not Sure" and a single select because BS-3801 at 14:14 keeps the existing screen (`StoreFinderBTRF.vue:158-162`, `StoreFinderContactFormField.vue:29-39`).
- **Standard and Electric groups**: Select multiple models, renamed by David Tidy on 27 Oct 2026 09:25 UK from Pedal to Standard. The nine lines match `ATTRIBUTE_META_CONFIG` (`composables/useStoreFinder/types/index.ts:39-49`) on `brompton-vsf` `dev` @ `0a068e28`. No Electric A Line in the story or in `StoreAttributeName`. Find a Store's dropdown order stays A, C, P, T, G (`assets/index.ts:314-356`).
- **"Selectstandard"**: The same 09:25 edit changed the Given line to "I Selectstandard or electric options". The When line is still "I select one or more models". Read it as choosing from the Standard or Electric groups. The customer outcome is the Then line.
- **Renewed bikes**: The renewed sentence sat inside Interest only, which David struck on 21 Oct 2026. Feature Descriptions, re-saved 27 Oct 2026 09:19 UK, still says "Renewed bikes are not available for test ride." The flag map has no Renewed entry. Renewed stays off the list.
- **Demo bikes on the shop floor**: The surviving scenario says "stock". Feature Descriptions, same 09:19 save, still says "Demo bike availability by store" is out of this phase. The flags on the shop record mean the shop is listed as selling that range. `useRandem.getStocksByProductId` is web stock. There is no demo-bike feed to offer Product, so this is not a second question. Asitha Navaratne, 13 Oct 2026 07:08 UK, asked whether "availability" in Interest only meant inventory of the selected model, or whether the shop has that model. David struck that scenario on 21 Oct. The only later comment is Asitha's "items will not be greyed out" at 10:21 the same morning.
- **AND versus OR**: "Those exact models" means every selected line. `getFilteredStores` today accepts one `bikeType` (`helpers/index.ts:89-91` @ `5c262cf7`, locked by `helpers.spec.ts:359-382`). The multi-line check is a new helper on the request page's own list.
- **Test Ride flag**: The 22 Oct Then line names it. Find a Store's Test Rides filter already keeps `Test_Ride__c` when the value lowercases to `true` (`helpers/index.ts:72-73` @ `5c262cf7`). BS-3799's participating list also requires the show-email flag and an email address. This story narrows that list. It does not start a second dealer search.
- **Bike-page pre-select**: BS-3811 owns the button. Its Technical Analysis says the redirect and query parameter are that story. This form pre-selects when the parameter is one of the nine labels and allows more. Unknown or missing parameter shows Any model. Mapping is product name and `BRAND__Text`, longest label first, so Electric C Line wins over C Line. No model-line enum on the BigCommerce product (`helpers/customFieldsMapper.ts`, `.wiki/domain/page-surfaces.md`).
- **Parent prototype link**: David Tidy, 27 Oct 2026 09:19 UK, marked prototype 1.4 "DO NOT USE" and pointed Feature Descriptions at prototype 1.8. The out-of-scope lines were carried forward. The child scenarios from 21 and 22 Oct still decide the shop list.
- **Sprint move**: On 27 Oct 2026 at 09:28 UK, David Tidy moved the sprint from Ready for Dev Refinement to Ready for Sprint Planning!. The workflow status stayed 20. Dev Refinement, so the customer outcome is unchanged.

### Technical Mapping for Each Open Question

- No question is open. The confirmed behaviour is in `brief.md` section 3, rows AC4, AC5, and AC7.

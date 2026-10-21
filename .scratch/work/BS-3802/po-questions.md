# BS-3802 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-3802)

I've reviewed BS-3802 against the parent feature and how the website works today. One point still describes two different outcomes for the customer. Could you confirm which behaviour you want so we can build from one version?

This is the same choice already raised on the parent feature. One answer covers both.

### 1. What choosing a model does to the shop list

- **Option A (Tell the shop only)**: The customer can pick one or more models, or Any model. Every participating shop stays on the list. Nothing is greyed out. The email tells the shop which models they hope to ride. Renewed bikes are not offered.
- **Option B (Narrow the list to shops listed for those ranges)**: After the customer picks models, they only see shops that are listed as selling every model they picked. A shop listed for only one of several chosen models stays off the list. If they pick a shop first, models that shop is not listed as selling are greyed out and cannot be selected. Renewed bikes are not offered. This is "listed as selling," not a promise that a demo bike is in the shop today.

**Why we need a decision**: The original scenario says choosing a model does not filter shops or grey out models. Two scenarios added later the same day say the list shrinks to shops that stock the chosen models, and that unavailable models are greyed out. The feature still describes this as model interest, and it says demo-bike availability by store is out of this phase. We can tell which ranges a shop is listed as selling. We cannot see whether a demo bike is in that shop today.

**Recommended fallback if we need to proceed before a decision**: Option A. That is the original scenario, and it matches the feature line that demo-bike availability is out of this phase. The confirmation already tells the customer that availability may vary and to call the shop.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **Any model, and clearing specific lines**: BS-3802 acceptance criteria, David Tidy, 9 Oct 2026 11:42. Scenarios Default selection and Back to Any model. Never struck. The shop-page overlay keeps "Not Sure" and a single select because BS-3801 at 14:14 keeps the existing screen (`StoreFinderBTRF.vue:158-162`, `StoreFinderContactFormField.vue:29-39`).
- **Nine lines and group order**: Select multiple models, 11:42. Matches `ATTRIBUTE_META_CONFIG` (`composables/useStoreFinder/types/index.ts:39-49`) on `brompton-vsf` `dev` @ `0a068e28`. No Electric A Line in the story or in `StoreAttributeName`. Find a Store's dropdown order stays A, C, P, T, G (`assets/index.ts:314-356`).
- **Renewed bikes**: Interest only, 11:42, and Feature Descriptions out of scope, still present at 16:34 on 9 Oct: "Demo bike availability by store. Renewed bikes are not available for test ride." The same sentence is in the epic Story Description. The flag map has no Renewed entry. Ships under both options.
- **Bike-page pre-select**: BS-3811 owns the button. Its Technical Analysis says the redirect and query parameter are that story. This form pre-selects when the parameter is one of the nine labels and allows more. Unknown or missing parameter shows Any model. Mapping is product name and `BRAND__Text`, longest label first, so Electric C Line wins over C Line. No model-line enum on the BigCommerce product (`helpers/customFieldsMapper.ts`, `.wiki/domain/page-surfaces.md`).
- **AND versus OR**: Not a second question. It only runs under Option B. "Those exact models" means every selected line. `getFilteredStores` today accepts one `bikeType` (`helpers/index.ts:109-111`, locked by `helpers.spec.ts:359-382`). A multi-line check belongs in a new helper on the form list.
- **Live demo stock as its own option**: Asitha asked at 13 Oct 2026 07:08 whether "availability" means inventory or the shop having the model. No reply. `useRandem.getStocksByProductId` is web stock on the bike page. The finder and the test-ride form do not call it. Option B already states the ceiling.
- **Asitha Technical Analysis**: 13 Oct 2026 07:05, "Stores will have to be filtered by exact model as well." Earlier the same morning the field said the dropdown belonged to another ticket, then it was cleared to TBD. The 07:05 sentence is a lean toward Option B. The Interest only scenario is still in the acceptance criteria.

### Technical Mapping for Each Open Question

- **Question 1 Technical Impact**:
  - **If Option A is chosen**: The new model control writes the chosen labels, or Any model, for BS-3804 and BS-3805. The shop query stays "test ride, with an email." No change to `getFilteredStores`. No grey-out state. `helpers.spec.ts:359-382` stays as it is.
  - **If Option B is chosen**: A new helper on the form's own shop list keeps a shop only when every selected line flag lowercases to `true`, using `hasAttribute`. Greyed options are the lines whose flag is not true on the already selected shop. Do not change `getFilteredStores` or the Find a Store dropdown. Do not call a stock endpoint. Say "listed as selling" in the UI if any copy implies a demo bike is waiting.

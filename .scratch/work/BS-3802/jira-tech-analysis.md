# `BS-3802` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.5` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
The model section opens on Any model, and the customer can tick lines under Standard and Electric. A ticked set keeps a shop only when that shop is flagged for a test ride and for every ticked line. Every checkbox stays enabled.

---

### `composables/useTestRideModel/modelInterest.ts`
- `TestRideModelInterest` is `{ kind: 'any' }` or `{ kind: 'lines', lines: StoreAttributeName[] }`. Labels come from `ATTRIBUTE_META_CONFIG` at `composables/useStoreFinder/types/index.ts` lines 39-49.
- Standard order is T Line, C Line, P Line, G Line, then A Line. Electric order is Electric T Line, Electric C Line, Electric P Line, then Electric G Line.
- `parseModelQuery` reads the query key `model`. A known label or attribute name selects that line. Unknown text, an empty value, `Not Sure`, `Any model`, and `Renewed` all become Any model.
- `matchModelLineFromText` matches the longest label first, so Electric C Line wins over C Line. BS-3811 uses that match when it builds the bike-page link from the product name. The request page reads only `route.query.model`.
- `formatModelInterest` returns `Any model`, or the selected labels in that same group order joined by a comma and a space.
- `shopsForModelInterest` returns the incoming list for Any model, and a null list as `[]`. Chosen lines keep a shop when `Test_Ride__c` and every selected line lowercase to `true`. The returned order is the order already on that list.

### `components/brompton/molecules/TestRideModelField/TestRideModelField.vue`
- The closed button shows `formatModelInterest`.
- The open panel has an Any model checkbox, then the Standard group and the Electric group. No option is disabled.
- Choosing Any model clears the lines. Choosing a line clears Any model.

### `pages/TestRide/TestRide.vue`
- BS-3801 creates this page. Mount `TestRideModelField` inside `#test-ride-model`, and start the value from `route.query.model`.
- If `#test-ride-model` is missing on the branch, stop. This story does not register the route or create the page shell.
- When the page already holds the participating shops from BS-3803, pass `shopsForModelInterest(participatingShops, interest)` into Closest store. Until that array is on the page, mount the field and leave the shop list as BS-3803 left it.
- The shop filter reads the participating array already on the page, so this story adds no `findNearestStores` call.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | Model control, selection rules, query read, product-name matcher, `shopsForModelInterest`, and unit tests. The page file belongs to BS-3801. The filter is one pure function in the same helper. Two to four files of moderate logic. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | Grouped checkbox list and the closed field that shows the chosen names. No disabled state and no map. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach field, no environment variable, and no Randem call. Line names stay the English strings Find a Store already prints. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The choice is local state on the request page. `getFilteredStores`, `sf_results`, and the Book a Test Ride overlay stay untouched. The filter reads the participating array BS-3803 already holds. |
| **Total → Tier** | **`2.5` → `M`** | `2.0–3.5` selects Tier M. Single repository, so no frontier-model escalation. |

- **Why this size**: The confirmed shop filter fits in the same helper as the selection rules. It does not add a page, a content field, or a change to Find a Store's shared list, so the total stays `2.5`.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)`. `BS-3801 (3.0 SP — request-page shell)` is the page this section fills. It has not shipped, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3802/agent-tech-spec.md`

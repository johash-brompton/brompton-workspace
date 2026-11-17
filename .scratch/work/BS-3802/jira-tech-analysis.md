# `BS-3802` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: model section (`#test-ride-model`), model field (**TestRideModelField**), model interest (**TestRideModelInterest**), Any model, line, Standard and Electric groups, participating shops, Closest store.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### pages\TestRide\TestRide.vue
- Currently this page does not exist on `dev`, so these changes land after BS-3801 creates it with an empty model section
- **TestRideModelField** should be mounted inside `#test-ride-model`, below the section heading BS-3801 places there, with its value held in a local ref that starts from *route.query.model*
- The result of **shopsForModelInterest** with the BS-3803 participating shops and the model interest should be passed into Closest store, with no new **findNearestStores** call
- When the narrowed list no longer holds the selected shop, the page should call `selectStore(stores[0]?.locationId ?? null)`, so the selected shop is always on a visible card
- **Assumption**: If this story merges before BS-3803, the field is mounted and the Closest store list is not narrowed by model yet.
- The BS-3801 page shell and route, with Send Request as the last element, and the Randem search, participating rule, and distance order from BS-3803 and BS-3799 will have to be maintained as-is

### composables\useTestRideModel\modelInterest.ts
- A new file should define **TestRideModelInterest** as `{ kind: 'any' }` or `{ kind: 'lines', lines: StoreAttributeName[] }`, with labels from **ATTRIBUTE_META_CONFIG**
  - `lines` holds attribute names, never display labels
- The lines should be listed in story order under the headings `Standard` and `Electric`
  - Standard is T Line, C Line, P Line, G Line, then A Line
  - Electric is Electric T Line, Electric C Line, Electric P Line, then Electric G Line
- **parseModelQuery** should read the query key `model`, and a known label or attribute name should select that line
  - Unknown text, an empty value, `Not Sure`, `Any model`, and `Renewed` all become Any model
  - When the query is an array, the first value is used
- **selectAny**, **selectLine**, and **deselectLine** should be added, so choosing Any model clears the lines, choosing a line clears Any model, and removing the last line returns Any model
- **matchModelLineFromText** should match the longest label first, so Electric C Line wins over C Line, and BS-3811 uses it to build the bike-page link
- **formatModelInterest** should return `Any model`, or the chosen labels in group order joined by a comma and a space
- **shopsForModelInterest** should return the incoming list for Any model, and `[]` for a null list
  - Chosen lines keep a shop only when `Test_Ride__c` and every chosen line lowercase to `true`
  - The returned order is the incoming order
- **hasAttribute**, *useStoreFinder*, `sf_results`, and `sf_selectedBikeType` will have to be maintained as-is

### components\brompton\molecules\TestRideModelField\TestRideModelField.vue
- A new component should show the help line "Select all that interest you." above a closed button that shows **formatModelInterest**
- The open panel should list an Any model checkbox, then the Standard group and the Electric group, with every checkbox enabled

### tests\unit\composables\useTestRideModel\modelInterest.spec.ts
- A test can be added that checks `undefined`, `''`, `Renewed`, `Not Sure`, and `Any model` parse to Any model
- A test can be added that checks `C Line` and `C_Line_Dealer__c` select C Line, `Electric C Line` selects only Electric C Line, and an array uses its first value
- A test can be added that checks choosing a line replaces Any model, Any model clears the lines, and removing the last line returns Any model
- A test can be added that checks Electric C Line then C Line format as `C Line, Electric C Line`
- A test can be added that checks **matchModelLineFromText** returns Electric C Line for `Electric C Line Explore`, C Line for `C Line`, and `null` for `Renewed` and `''`
- A test can be added that checks Any model returns the same list in the same order, and a null list returns `[]`
- A test can be added that checks C Line plus Electric C Line keeps only the shop with both flags and `Test_Ride__c` `TRUE`
  - A shop with `Test_Ride__c` `false`, or with only C Line, is dropped

### components\brompton\molecules\TestRideModelField\TestRideModelField.spec.ts
- A test can be added that checks a mount with no query shows the help line once above the button, Any model, the Standard and Electric headings, and nine enabled line checkboxes
- A test can be added that checks the module does not import *useStoreFinder*, **StoreFinderBTRF**, or **getFilteredStores**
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

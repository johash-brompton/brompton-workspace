# `BS-1461` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` (`2.5` Dev Total SPs). The first scope was `S` (`1.5`) and merged to `dev` in `524ef2c5`. The 12 November 2026 QA defect adds the Store Type dropdown, and David Tidy's workbook of 1 December 2026 adds six corrected phrases and the result-line placeholder.
> **Names**: Store Type dropdown, Bike Type dropdown, booking bike list, result line, translation sheet, David Tidy's workbook, store-type keys. The fence uses only these names.
> **Verified Against**: `brompton-vsf` `origin/dev` @ `bb8aa8d9` (7 December 2026).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### lang\de.js, lang\fr.js, lang\es.js, lang\it.js, lang\nl.js, lang\ja.js
- The finder phrases in the translation sheet will have to be written to the existing code keys in each file (merged in 524ef2c5)
  - `Store count` should be `{n}` in all six files, so the bold count shows a number
  - A blank sheet cell should not clear an existing value
- Seven store-type keys should be added next to `"Store Type"` in line 453 of de.js and ja.js and line 452 of the other four, with the values from David Tidy's workbook (rows 2 to 8): `All Stores`, `Test Rides`, `Brompton Junction Store`, `Service Only`, `Electric Bike Retailers`, `Gold Retailer`, `Retailer`
  - `Brompton Bike Hire Dock` is not in David Tidy's workbook, so it gets no key and stays in English
- The values of `As soon as possible`, `Apply`, `All Bike Types`, `Product availability:` and `available near` should be replaced with David Tidy's workbook (rows 9 to 14)
  - `available near` will have to contain `{location}` in every file, because Japanese puts the place before the words (`{location} 周辺の店舗`)
  - `As soon as possible` is also the date and time text in the dealer email, so German, Italian and Japanese dealers will receive the new wording
- The Morning, Afternoon, First Name, Last Name and Message keys, and the merged key values that David Tidy's workbook does not cover, will have to be maintained as-is

### lang\en.js, lang\en-US.js, lang\en-SG.js
- `available near` should become `available near {location}` in line 411 of en.js and line 410 of the other two, so the English shops read the same as today
- Every other key will have to be maintained as-is

### pages\StoreFinder\StoreFinder.vue
- Currently the result line appends the address after **available near** in lines 30 and 55, so the lookup should take it as `$t('available near', { location: selectedLocation.formatted_address })`
- The bold `Store count` element in lines 29 and 54 will have to be maintained as-is

### components\brompton\molecules\StoreFinderForm\StoreFinderForm.vue
- Currently the Store Type dropdown prints **storeType.name** with no lookup in line 58, so it should be changed to `{{ $t(storeType.name) }}`
  - A store-type key that is missing from the shop's language file falls back to the English name
- The Bike Type dropdown option text in line 71 can be passed through `$t` the same way (merged in 524ef2c5)
- The `:value` and `:key` bindings, **filteredStoreTypes**, the submit lookup in line 141 and the GTM watch will have to be maintained as-is

### components\brompton\molecules\StoreFinderCF\StoreFinderContactFormField.vue
- The booking bike list option in line 39 can show `{{ $t(option) }}` while `:value="option"` keeps the English choice for the dealer email (merged in 524ef2c5)
- The label lookup and the emitted input value will have to be maintained as-is

### components\brompton\molecules\StoreFinderForm\StoreFinderForm.spec.ts
- The test between lines 152 and 192 should expect `Translated Test Rides` as the Store Type dropdown text in line 190, while line 191 still expects the value `Test Rides`
- The flag cases between lines 89 and 148 will have to be maintained as-is

### tests\unit\lang\availableNearPlaceholder.spec.ts
- A new test can check that `available near` contains `{location}` in all nine language files, without locking any wording

### pages\StoreFinder\StoreFinder.spec.ts
- A new page test can mount **StoreFinder** with a searched address of `Berlin, Deutschland` and expect it in the list-view result line, so removing the address from line 30 fails
- The same test can expect the address in the grid-view result line, so removing it from line 55 fails
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.5` | Six language files, three display-only lookups (bike type, booking bike list, Store Type dropdown), and two component tests. The defect adds one template line, seven keys per file, and a flipped assertion to the `1.5` band that merged. David Tidy's workbook adds five changed values per file, the result-line placeholder in nine files and two template lines, one small placeholder test, and the page test for the result line that the senior review asked for (grill G6). |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, or browser SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The Bloomreach article and marketing tick box are untouched. The store-type wording comes from David Tidy's workbook. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The option value stays English, so the `sf_selectedStoreType` `ssrRef`, the Channel Metafield flags, and GTM see no change. |
| **Total → Tier** | **`2.5` → `M`** | |

- **Why this size**: The first scope was copy on six shops plus two lookups, about a day and a half. The defect adds a third lookup of the same shape and the store-type keys, which is about half a day including the test flip and a second QA pass. David Tidy's workbook adds another half day: the corrected values, the placeholder in nine files with its test, and the English shops in the QA pass. Nothing new reaches search, analytics, or the dealer email, because every lookup leaves the stored English value alone.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`, `BS-3431 (2.0 SP — logic for list page component display)`.
- **AI Agent Spec**: `.scratch/work/BS-1461/agent-tech-spec.md`

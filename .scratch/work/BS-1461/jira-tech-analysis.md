# `BS-1461` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `M` (`2.0` Dev Total SPs). The first scope was `S` (`1.5`) and merged to `dev` in `524ef2c5`; the 12 November 2026 QA defect adds the Store Type dropdown.
> **Names**: Store Type dropdown, Bike Type dropdown, booking bike list, translation sheet, store-type keys. The fence uses only these names.
> **Verified Against**: `brompton-vsf` `origin/dev` @ `5c262cf7` (13 November 2026).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### lang\de.js, lang\fr.js, lang\es.js, lang\it.js, lang\nl.js, lang\ja.js
- The finder phrases in the translation sheet will have to be written to the existing code keys in each file (merged in 524ef2c5)
  - `Store count` should be `{n}` in all six files, so the bold count shows a number
  - A blank sheet cell should not clear an existing value
- The eight store-type keys can be added next to `"Store Type"` in line 453 of de.js and ja.js and line 452 of the other four: `All Stores`, `Test Rides`, `Brompton Junction Store`, `Brompton Bike Hire Dock`, `Service Only`, `Electric Bike Retailers`, `Gold Retailer`, `Retailer`
- **Open choice**: The store-type values come from David Tidy's review of the Store types pick list in the translation sheet. If nobody replies, the store-type keys are not added and the Store Type dropdown stays in English. Brompton Bike Hire Dock is not in the translation sheet, so it stays in English unless Product sends six translations.
- The en.js, en-US.js and en-SG.js files, and the Morning, Afternoon, First Name, Last Name and Message keys, will have to be maintained as-is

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
- A manual check on the six shops is needed once the store-type keys are added, because no unit test reads the language files

### components\brompton\molecules\StoreFinderCF\StoreFinderContactFormField.spec.ts
- A test can be added that selects a translated "Not Sure" in the booking bike list and checks the emitted value is still `Not Sure` (merged in 524ef2c5)
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | Six language files, three display-only lookups (bike type, booking bike list, Store Type dropdown), and two component tests. The defect adds one template line, eight keys per file, and a flipped assertion to the `1.5` band that merged. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, or browser SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The Bloomreach article and marketing tick box are untouched. The store-type wording comes from the translation sheet. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The option value stays English, so the `sf_selectedStoreType` `ssrRef`, the Channel Metafield flags, and GTM see no change. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The first scope was copy on six shops plus two lookups, about a day and a half. The defect adds a third lookup of the same shape and the store-type keys, which is about half a day including the test flip and a second QA pass. Nothing new reaches search, analytics, or the dealer email, because every lookup leaves the stored English value alone.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`, `BS-3431 (2.0 SP — logic for list page component display)`.
- **AI Agent Spec**: `.scratch/work/BS-1461/agent-tech-spec.md`

# `BS-1400` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `S` (1.5 SP)
> **Names**: shop page (the selected store page at `/find-a-store/stores/<id>`), address block (the pin icon plus the address next to it), address row (one line inside the address block), Japan layout.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.vue
- Currently line 11 prints `street`, `city`, `zipCode`, and `country` inside one span joined by commas, so that span should hold one **address row** span per entry of a new **addressRows** computed, each with `data-testid="store-details-address-row"`
  - The outer span stays the direct child of the address block, so the small font size from the stylesheet still applies
- **addressRows** can be added in setup next to the other computeds, reading the locale from the existing `context` in line 123 (`context.i18n.locale`) and returned in line 159
- Outside Japan, **addressRows** should take `street`, `city`, `zipCode`, `state`, and `country` in that order, split them at every comma, and add a trailing comma to every row except the last
  - Each part is trimmed and an empty part is dropped, so a missing field, including an empty `state`, leaves no blank row
  - City comes before the postcode on its own row (David Tidy, 20 Nov), and `state` is shown only when the shop record holds one (agreed with Asitha Navaratne, 20 Nov)
  - The Covent Garden store gives six rows: `69 Long Acre,`, `Covent Garden,`, `London,`, `WC2E 9JS,`, `Greater London,`, `United Kingdom`
- When `context.i18n.locale` is `ja-JP`, **addressRows** should return the Japan layout, with no trailing commas
  - The rows are `zipCode`, `city, state`, `street` without splitting, and `country`, and an empty value is dropped
  - Currently line 144 builds the second row as `[state, city]`, so the prefecture prints before the city; QA asked for the city first (Jira comment 475712, 26 Nov, confirmed by David Tidy at stand-up), so the array becomes `[city, state]`. **OrderSummaryAddressField** keeps prefecture first and is not touched
  - Randem has no building name field, so the building row of that layout is left out
- **Assumption**: the Japan layout follows the Japan website locale, not the shop's country, matching **OrderSummaryAddressField**. A Japanese shop opened from the UK site shows the comma rows. If Product prefers the shop's country, only the condition changes, to `selectedStore.country`
- The `data-testid="store-details-address"` wrapper, the pin icon, **getStoreAddress**, every click handler, and both **dataLayerPush** calls in **bookTestRideClickHandler** will have to be maintained as-is

### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.scss
- `&__address-row` with `display: block` can be added after the `&__section-item` block that ends in line 38, so the rows stack instead of sitting side by side
- The centred pin from `top: 50%` in `&__section-item` will have to be maintained as-is, because the mock-up centres it on the whole address block

### components\brompton\molecules\StoreFinderDetails\StoreFinderDetails.spec.ts
- Currently the **useContext** mock in lines 8 to 20 returns only `$bigcommerce`, so a `mockI18n` object with `locale: 'en-GB'` should be added to it
  - **beforeEach** should reset it to `en-GB`, because every test in the file mounts through this mock
- Currently the test in lines 41 to 52 expects one comma-joined string, so it should be replaced by the test cases below
- A test can be added that checks the Covent Garden values, with `state` set to `Greater London`, render exactly six rows with `Greater London,` between `WC2E 9JS,` and `United Kingdom`
- A test can be added that checks the same values with an empty `state` render five rows ending `WC2E 9JS,` and `United Kingdom`
- A test can be added that checks an empty `city` renders three rows with no blank row and no doubled comma
- A test can be added that checks the `ja-JP` locale renders `150-0001`, `Shibuya, Tokyo`, `1-2-3 Jingumae, Shibuya-ku`, `Japan` in that order
- A test can be added that checks the `ja-JP` locale with an empty `state` renders `Shibuya` as the second row
- A manual check on one UK shop page and one Japanese shop page on dev is needed, because the repository holds no real Randem address and the Network response shows what Salesforce puts in `street` and `state`
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One component (`StoreFinderDetails.vue:11` plus one computed), a rewrite of one test and its `useContext` mock in the existing spec. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | One SCSS rule, two address layouts, and a visual check against the mock-up on mobile and desktop widths. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | Randem already returns the five address fields. No Bloomreach, Salesforce, or Randem change. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The locale is set from the storefront config on server and browser alike, and the only consumer of the component is `StoreFinder.vue:37`. `getStoreAddress` is not touched. |
| **Total → Tier** | **`1.5` → `S`** | |

- **Why this size**: The code change is about twenty lines in one component and one stylesheet rule. Most of the time goes on the spec, whose shared `useContext` mock has to learn about the locale without breaking the 17 tests that do not care about the address, and on checking a real UK and Japanese shop record on dev before the PR.
- **Sizing comparisons**: `BS-1461 (1.5 SP — Find a Store translation keys in six language files with display lookups)` is the same page and the same amount of test work. `BS-3430 (1.0 SP — grid position for a list-page component)` is the single-component baseline this story adds a second layout to.
- **AI Agent Spec**: `.scratch/work/BS-1400/agent-tech-spec.md`

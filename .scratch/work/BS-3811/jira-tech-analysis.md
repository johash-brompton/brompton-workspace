# `BS-3811` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: test ride link (on the page), sticky test ride link (in **ProductStickyBar**), **testRideCta** (the text and link both share), Category field (the BigCommerce product custom field), line (one of the nine model labels).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### pages\Product\Product.vue
- These changes land once BS-3801 and BS-3802 are merged, because the link needs the *find-a-store/test-ride* route and **matchModelLineFromText**
- An **isBikeProduct** computed can be added after **brandText** in line 802, using the same parent-category `bikes` check as **jobRadEnabled** in line 881
- A **testRideCta** computed can be added next to it, returning `{ text, link }` from **getTestRideLink** and the code text `Test ride a Brompton`, or `null` when **getTestRideLink** returns `null`
  - Currently Bloomreach has no `testRideFormConfig` property for this label (BS-3812), so the text stays code text and **useTestRideCopy** is not called
  - **productCategory** in line 818 is the channel category name, so the Category field needs its own lookup through **findCustomField**
- The test ride link can be added as a **BrLink** between lines 382 and 383, after the payment widgets, so one element covers the in-stock, out-of-stock, back-in-stock, and subscription branches
  - The class should be `product__test-ride-link`, never `product__store-finder-cta`, because the sticky bar watches the first element with that class
- **testRideCta** should be passed to **ProductStickyBar** as a new prop in the mount between lines 5 and 34
- Both Find your nearest store links, the `v-if` chain between lines 287 and 349, and the `store_finder_click` push in line 1006 will have to be maintained as-is

### components\brompton\molecules\ProductStickyBar\ProductStickyBar.vue
- A **testRideCta** prop (`{ text, link }`, default `null`) should be added to the props between lines 197 and 238
- On desktop, the sticky test ride link can be added as a **BrLink** after the primary CTA in line 126
- **Assumption**: Currently the phone bar is one fixed-height row with the logo, the name in line 14, and the secondary button, so on a phone the sticky test ride link should replace the name. David Tidy can ask for another layout at story review.
- **trackClickEvent**, the scroll listener, and the menu buttons will have to be maintained as-is, with no `@link-click` on the new links, because BS-3813 adds the click event

### composables\useProduct\helpers\index.ts
- A **getTestRideLink** helper can be added after **findCustomField** in line 225, taking the Category field, the product name, `BRAND__Text`, and the bike flag
  - The line is matched from the Category field first, then the name, then `BRAND__Text`, so a C Line bike returns `/find-a-store/test-ride?model=C%20Line`
  - A bike with no matched line should return `/find-a-store/test-ride`, so the form opens on Any model
  - A product that is not a bike should return `null` unless its Category field names a line

### helpers\customFieldsMapper.ts
- A `category: 'Category'` key should be added after line 14
- **Assumption**: The BigCommerce key is exactly `Category`. The developer can confirm it on one live bike before coding, and the name and `BRAND__Text` still give the line if the key is wrong.

### pages\Product\Product.scss
- A `&__test-ride-link` rule can be added after `&__store-finder-cta` in line 367, with the same spacing as the secondary store link

### components\brompton\molecules\ProductStickyBar\ProductStickyBar.scss
- A `__test-ride-link` rule should be added for both widths, inside the fixed bar height set in line 16

### tests\unit\composables\useProduct\helpers.spec.ts
- A test can be added inside the **useProduct utils** block that starts in line 25, checking a Category field of `C Line` on a non-bike returns `?model=C%20Line`
- A test can be added that checks a Category field of `Electric P Line` wins over a name containing `C Line`
- A test can be added that checks a bike named `Mocked C Line Explore` with no Category field returns `?model=C%20Line`
- A test can be added that checks a bike with `BRAND__Text` `P LINE` and no line in its name returns `?model=P%20Line`
- A test can be added that checks an accessory named `C Line front bag` with Category `Accessories` returns `null`
- A test can be added that checks a bike named `Renewed bike` returns the path with no `model`

### components\brompton\molecules\ProductStickyBar\ProductStickyBar.spec.ts
- A test can be added after the secondary link test in line 259, checking **testRideCta** renders the sticky test ride link with its text and `href`
- A test can be added that checks no sticky test ride link renders and the name shows when **testRideCta** is absent
- A test can be added that checks the name is hidden when **testRideCta** is set
- A test can be added that checks a click on the sticky test ride link calls no `dataLayerPush`
- A manual check at 1440px and 375px is needed, because Jest does not apply the `desktop-only` and `smartphone-only` media queries
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | The page, the sticky bar, one pure helper, one mapper key, and two spec files. Moderate logic in one helper, no new file. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | SCSS for the page link and both sticky widths, including the phone bar's fixed height. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The link text is code text because Bloomreach has no label field (BS-3812), and the Category field already exists in BigCommerce data. No Randem call. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | A computed on the existing `useAsync` product. No `ssrRef`, and the sticky bar has one caller. |
| **Total → Tier** | **`2.5` → `M`** | `2.0–3.5` selects Tier M. Single repository, so no frontier-model escalation. |

- **Why this size**: The block, the shop search, and the market hide all left the story, so what remains is two links, one helper, and their tests. The phone sticky bar needs a layout check at both widths, which adds the styling half point. Jira currently holds Dev Total SPs `3`; this analysis sizes the story at `2.5` after those removals.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` and `BS-3430 (1.0 SP — grid position for a list-page component)`. `BS-3801 (3.0 SP — test-ride request page shell)` is the page these links open. It has not shipped, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3811/agent-tech-spec.md`

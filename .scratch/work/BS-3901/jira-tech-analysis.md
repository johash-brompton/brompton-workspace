# `BS-3901` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: hero, store cards, map, `#test-ride-submit`, store row (`.test-ride__store-row`), band (`.test-ride__band`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### pages\TestRide\TestRide.vue
- This file, **TestRide.scss**, and **TestRide.spec.ts** are created by BS-3801, so these changes land once that story is merged
- Currently BS-3801 passes `testRideConfig.heroImage` only to **mobileImage** and **mobileImageAlt** and an empty string to **desktopImage**, so the hero is hidden from 1024px
  - The URL from *getImageUrlFromBR* should be passed to both **desktopImage** and **mobileImage**, and the alt from *getImageAltFromBR* to both alt props
  - When the URL is empty, both image props should be `""` and BS-3801's existing `testRideConfig.heroImage` log should fire once
- A `test-ride__band` class should be added to `h1.test-ride__heading`, `div.test-ride__intro`, `#test-ride-model`, `#test-ride-closest-store`, `#test-ride-contact`, and `#test-ride-submit`
  - The hero should not get the class, so it spans the window as the first child of the page root
- Below the heading in `#test-ride-closest-store`, a store row (`.test-ride__store-row`) should be added containing `#test-ride-map` and then `#test-ride-store-cards` (class `test-ride__store-cards`), which BS-3803 fills with the store cards
- **Assumption**: If this story merges before BS-3803, the store cards column is empty from 1024px and sits beside a half-width map. This analysis ships it that way. If Product wants no empty column, this story should wait for BS-3803.
- The route, settings group, copy, sanitising, missing-key logs, the hero without link props, `#test-ride-submit` as `type="button"` and the last child of the page root, and the unused *useStoreFinder* will have to be maintained as-is

### pages\TestRide\TestRide.scss
- The store row should be added with `display: flex` and `flex-direction: column`, so below 1024px the map sits above the store cards
- Inside `@include for-desktop`, these rules should be added:
  - `.test-ride__band`: `max-width: 1400px` with automatic side margins
  - `.test-ride__store-row`: `flex-direction: row`, `align-items: stretch`, `gap: var(--brom-spacer-lg)`, and `flex: 1 1 0` with `min-width: 0` on each child
  - `.test-ride__store-cards`: `order: -1`, so the store cards sit left of the map
- Find a Store's `25rem` column and `height: 300px` should not be copied here, and **PageHero.scss** will have to be maintained as-is

### pages\TestRide\TestRide.spec.ts
- Currently the populated-config case expects no `.page-hero__desktop-img`
  - It should be updated so `.page-hero__desktop-img.desktop-only` and `.page-hero__mobile-img.smartphone-only` share the same `src` and `alt`
- A test can be added that checks `#test-ride-map` comes before `#test-ride-store-cards` inside the store row
  - The model, contact, and `#test-ride-submit` sections should sit outside the row, and `.page-hero` outside the band
- A test can be added that reads **TestRide.scss** as text and requires `@include for-desktop`, `max-width: 1400px`, `flex: 1 1 0`, `order: -1`, and `gap: var(--brom-spacer-lg)`
  - The test should fail if the file contains `25rem` or `height: 300px`
- A test can be added that checks no hero image shows when `testRideConfig` is null, with *useLogger* mocked so the case fails if a **heroImageDesktop** key is logged
- BS-3801's UK English fallback, sanitising, and import-refusal tests will have to be maintained as-is
- A manual check of the hero and the store row at 1023px and 1024px is needed in a browser, because Jest does not apply media queries
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | Two files on the page BS-3801 creates (`TestRide.vue`, `TestRide.scss`) plus updates to `TestRide.spec.ts`. No new route and no new settings field. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | One stylesheet row from 1024 pixels: equal columns, a 1400 pixel cap, and the hero left outside that cap. The map behaviour stays with BS-3803. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The wide slot reuses the hero picture BS-3801 already stores. Editors do not fill a second picture. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The page still does not call Find a Store's shared search, so the store list on Find a Store stays its own list. |
| **Total → Tier** | **`1.5` → `S`** | |

- **Why this size**: The story is a wide-window row on a page another story creates. The half point is the stylesheet, because the columns, the cap, and the hero width have to be checked in a browser at 1023 and 1024 pixels. A new page or a second picture field would have moved the total.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)` is the smaller finished anchor for a contained layout change plus a test. `BS-1461 (1.5 SP — booking option label and English value)` is the same total: a contained change with tests and no new page. `BS-3801 (3.0 SP — request page shell, route, and settings group)` is the unshipped page this row fills, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3901/agent-tech-spec.md`

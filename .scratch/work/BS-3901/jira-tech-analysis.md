# `BS-3901` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.5` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
From 1024 pixels, `/find-a-store/test-ride` shows the hero across the window and a centred form no wider than 1400 pixels, and Closest store places the shop cards on the left of the map in two equal columns. Model, contact details, and Send Request stay stacked on the page BS-3801 creates.

---

### `pages/TestRide/TestRide.vue`
- Edit this file only after BS-3801 has created it.
- BS-3801 leaves `desktopImage` empty, so from 1024 pixels the phone picture is hidden. Pass the `cdn_url` parsed from `heroImage` into `desktopImage` and `mobileImage`, and pass `heroImageAltText` into both alt props.
  - An array supplies the first item's `cdn_url` to both props, and the page has no `heroImageDesktop` field.
  - A missing picture sets both props to an empty string, and the existing `heroImage` log still fires once.
- Add `test-ride__band` to `#test-ride-model`, `#test-ride-closest-store`, `#test-ride-contact`, and `#test-ride-submit`.
  - The banner stays outside that class and remains the first content child, so the picture still spans the window. Heading and intro stay on the banner.
- Inside `#test-ride-closest-store`, keep the section heading where BS-3801 placed it, then add `.test-ride__store-row` with `#test-ride-map` followed by `#test-ride-store-cards` (class `test-ride__store-cards`).
  - When `TestRideStoreList` is already in the section, move it into `#test-ride-store-cards` and leave its props. Until BS-3803 fills that element, it stays empty.
- `#test-ride-submit` stays `type="button"` and the last child of the page root. The page mounts neither a sticky bar nor a booking tray.
- The banner receives no link props.
- Leave the route, the settings group, the UK English sentences, the sanitising, and the missing-key logs with BS-3801.
- This page does not write `sf_results` at `composables/useStoreFinder/index.ts` line 25.

### `pages/TestRide/TestRide.scss`
- `.test-ride__store-row` defaults to `flex-direction: column`, so below 1024 pixels the map stays above the cards.
- `for-desktop` is min-width 1024 pixels. From that width, `.test-ride__band` uses `max-width: 1400px` and centres with automatic side margins.
- The same block sets the row to `flex-direction: row` and `align-items: stretch`, with `gap: var(--brom-spacer-lg)`, so the columns share one height.
  - `--brom-spacer-lg` is `2rem` at `assets/styles/variables/_layout.scss` line 8.
- Each row child uses `flex: 1 1 0` and `min-width: 0`. `order: -1` on `.test-ride__store-cards` places the cards on the left.
  - At 1200 pixels those widths stay on `flex: 1 1 0`, while Find a Store's list grows to `30rem`. Keep `25rem` and `height: 300px` out of this file, and leave `PageHero.scss` unchanged so the banner keeps its current height.
- The contact section keeps the full width of `.test-ride__band`, because the criteria include no request summary beside it.

### `pages/TestRide/TestRide.spec.ts`
- BS-3801 creates this spec. Update the populated-config case that expects no `.page-hero__desktop-img`, so `.page-hero__desktop-img.desktop-only` and `.page-hero__mobile-img.smartphone-only` share the same `src` and `alt`.
- The test expects `#test-ride-map` before `#test-ride-store-cards` inside `.test-ride__store-row`. The model section, the contact section, and `#test-ride-submit` stay outside that row, and `.page-hero` stays outside `.test-ride__band`.
- Read `TestRide.scss` as text and require `@include for-desktop`, `max-width: 1400px`, `flex: 1 1 0`, `order: -1`, and `gap: var(--brom-spacer-lg)`. The read fails if the file contains `25rem` or `height: 300px`.
- Jest does not apply these media queries, so a person still checks the hero and the row at 1023 and 1024 pixels in a browser.
- When `testRidePageConfig` is null, the page shows no hero image. Mock `useLogger`, and fail the case if a second picture key is logged. Keep the UK English fallback, the sanitising checks, and the import refusal BS-3801 added.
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

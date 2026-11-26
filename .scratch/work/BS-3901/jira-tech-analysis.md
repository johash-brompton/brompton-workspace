# `BS-3901` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: hero (**PageHero**), band (`.test-ride__band`), narrow column (`.test-ride__band--narrow`), store row (`.test-ride__store-row`), map box (`#test-ride-map`), card cell (`#test-ride-store-cards`), Send Request (`#test-ride-submit`), gutter (`--brom-page-gutter-lg`).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### pages\TestRide\TestRide.vue
- This file, **TestRide.scss**, and **TestRide.spec.ts** are created by BS-3801, so these changes land once that story is merged
- A `test-ride__band` class should be added to `#test-ride-model`, `#test-ride-closest-store`, and `#test-ride-contact`
  - The heading and intro join the band through the stylesheet instead, because BS-3801's first page test compares each class name exactly (decided by the developer on 22 Nov 2026, grill D6)
- A `test-ride__band--narrow` class should be added to `#test-ride-contact`, so contact details sit in a centred column with 45rem of content (decided by the developer on 22 Nov 2026, grill D5)
- Below the section heading in `#test-ride-closest-store`, the map box in line 17 should be wrapped in a store row, followed by a card cell with the class `test-ride__store-cards` that BS-3803 fills with the store cards
  - From 1024px the screen shows the cards before the map while the markup keeps the map first, so BS-3803 settles the reading order when it fills the cell
- The hero in lines 3 to 9 should be given `image-high-fetch-priority`, so the full-width hero loads first on wide screens instead of lazily
- **Assumption**: if this story merges before BS-3803, the card cell is empty and the grey map box takes the right half of the store row
- The hero binding, the copy fallbacks, the page order, the map box id, and Send Request with its classes as the last `type="button"` child will have to be maintained as-is

### pages\TestRide\TestRide.scss
- After the heading rule, a band rule for the heading, intro, and band should be added inside `@include for-desktop` with `width: 100%`, automatic side margins, and `max-width: calc(1400px + 2 * var(--brom-page-gutter-lg))`
  - Currently every element is `border-box` and BS-3801 pads these elements with the 32px gutter, so the `calc` keeps 1400px of content with the gutter outside it
  - `width: 100%` is needed because the page root is a flex column, where an item with automatic margins otherwise shrinks to its content
- Inside `@include for-desktop`, the narrow column should get `max-width: calc(45rem + 2 * var(--brom-page-gutter-lg))`
- Inside `@include for-desktop`, the store row should get `display: flex`, `flex-direction: row`, and `gap: var(--brom-spacer-lg)`, with `flex: 1 1 0` and `min-width: 0` on both cells
  - Below 1024px the row stays a plain block, so the map box sits above the card cell
- Inside `@include for-desktop`, the card cell should get `order: -1`, so the store cards sit left of the map
- Currently Send Request is centred at the window width less two gutters in lines 45 to 72, so its desktop block in lines 69 to 71 should get `max-width: 45rem` to line up with the contact column (decided by the developer on 23 Nov 2026, grill D7)
- BS-3801's margin-free root, gutter padding, brand text styles, section, map box, and Send Request colour, hover, and press rules will have to be maintained as-is, without Find a Store's `25rem` column or `height: 300px`

### pages\TestRide\TestRide.spec.ts
- A test can be added that checks the store row holds exactly the map box and then the card cell with its `test-ride__store-cards` class, below the section heading
- A test can be added that checks the three sections carry the band class and Send Request does not
- A test can be added that checks the hero, mounted with a filled `heroImage`, has no band class
- A test can be added that checks the narrow column class is on contact details only
- A test can be added that checks both hero images have `fetchpriority="high"` and no `loading` attribute
- A test can be added that checks `display: flex` sits inside the store row's own `@include for-desktop` block
- A test can be added that checks `min-width: 0` sits inside the `@include for-desktop` block of the store row's cells
- A test can be added that checks `order: -1` sits inside the card cell's own `@include for-desktop` block
- A test can be added that requires the heading and intro in the selector list of the band rule
- A test can be added that fails if **TestRide.scss** contains `25rem`, `30rem`, or `height: 300px`
- BS-3801's page order, fallback, title, import, hero, root-margin, brand text style, and Send Request hover and press tests will have to be maintained as-is
- A manual check at 1023px, 1024px, 1280px, and 1600px is needed in a browser for the widths, the gap, and the equal columns, because Jest does not apply media queries or layout
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | Classes, one wrapper, and one PageHero prop in `TestRide.vue`, rules in `TestRide.scss`, and ten cases in `TestRide.spec.ts`, all on the page BS-3801 committed in `7bb3969e` and styled in `be19b298`. No route, field, or picture binding. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | The breakpoint row, the 1400px content cap with the gutter outside it, the narrow column, and Send Request's alignment have to be checked in a browser at 1023, 1024, 1280, and 1600 pixels. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach field; BS-3801 reads every field. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | No shared caller; the page never calls Find a Store's search. |
| **Total → Tier** | **`1.5` → `S`** | |

- **Why this size**: since grill D2 moved the wide hero picture into BS-3801's wiring, this story is CSS and markup on one page. Rechecked on 23 Nov 2026 after the senior review: the rule-scoped tests replace three whole-file checks, and the priority prop and Send Request's cap are one line each, so the total stays 1.5.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)` is the closest finished layout change with a test. `BS-1461 (1.5 SP — booking option label and English value)` is a contained change with tests and no new page, at the same total. `BS-3801 (3.0 SP — request page shell, route, and settings group)` is the page this layout sits on, not a sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3901/agent-tech-spec.md`

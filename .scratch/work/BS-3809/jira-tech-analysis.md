# `BS-3809` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `2.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: bar (the sticky bottom Test ride bar from BS-3808), tab (the minimised bar), minimise button, **TestRideStickyBar** (working name for the bar component), `testRideBarMinimised` (session key).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### components\brompton\molecules\TestRideStickyBar\TestRideStickyBar.vue
- This file is created by BS-3808, so these changes land once that story is merged. **Assumption**: BS-3808 names the component **TestRideStickyBar**; only the paths in this analysis change if it does not.
- A **minimised** ref can be added, starting as `false` so the server render and the first browser render match
- Currently nothing in the repository uses `sessionStorage`, so an **onMounted** hook should read the key `testRideBarMinimised` and set **minimised** to `true` only when the value is `1`
  - The read and the write are wrapped in `try/catch`, so a browser that blocks storage shows the tab for that page view without an error
  - `localStorage` is not used, so the next visit shows the full bar
- A minimise button can be added inside the bar, with `type="button"`, `aria-expanded="true"` and the accessible name "Minimise test ride" from `$t`
  - Clicking it sets **minimised** to `true` and writes `1` to `testRideBarMinimised`
- A tab can be added with `v-else`, as a `<button>` with `aria-expanded="false"` and its visible text as the code constant "Test ride" (BS-3812 contract C7, no Bloomreach field, no `useTestRideCopy` call)
  - Clicking it sets **minimised** to `false` and removes `testRideBarMinimised`
- The offset BS-3808 adds so a focused control is not hidden behind the bar (WCAG 2.2 SC 2.4.11) should use the tab's height while **minimised** is `true`
- The chat button, which is not rendered inside this component, the "Test ride a Brompton" link to `/find-a-store/test-ride`, the route rules from BS-3808, the cookie banner and Geo Locator stacking, BS-3810's 80% scroll gate on articles, and any `dataLayer` event (BS-3813) will have to be maintained as-is

### components\brompton\molecules\TestRideStickyBar\TestRideStickyBar.scss
- This file is created by BS-3808, so these changes land once that story is merged.
- A compact tab style and a minimise button style can be added, using the same bottom position and `z-index` as the bar so the cookie banner and Geo Locator still sit above the tab
- The full-bar layout will have to be maintained as-is

### lang\en.js
- The key "Minimise test ride" can be added with the value "Minimise test ride", beside the other flat keys
  - Other markets show it in English, because *fallbackLocale* is `en-GB` and **en.js** is that file

### components\brompton\molecules\TestRideStickyBar\TestRideStickyBar.spec.ts
- A test can be added that checks the bar renders in full when `sessionStorage` is empty
- A test can be added that checks clicking the minimise button shows the tab and stores `1` under `testRideBarMinimised`
- A test can be added that checks mounting with `testRideBarMinimised` set to `1` shows the tab
- A test can be added that checks mounting with the value `0` shows the full bar
- A test can be added that checks clicking the tab shows the full bar and removes the key
- A test can be added that checks the minimise button has `aria-expanded="true"` and the name "Minimise test ride"
- A test can be added that checks the tab has `aria-expanded="false"` and the visible text "Test ride"
- A test can be added that checks a `getItem` that throws does not break rendering or clicking
- A test can be added that checks a value in `localStorage` alone does not minimise the bar
- A manual check is needed, because Jest cannot show the first-paint flash after a same-tab reload or the position of the chat button
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One component with a flag, two buttons, and one locale key, plus the spec. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | A new tab state in the bar's SCSS and an offset that follows the tab height. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The tab text stays code text (BS-3812 contract C7); this story adds no Bloomreach field. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.5` | `sessionStorage` exists only in the browser, so the read is placed in `onMounted` and the first-paint flash is tested and accepted. |
| **Total → Tier** | **`2.0` → `M`** | |

- **Why this size**: The logic is a single boolean, but the story depends on a component that does not exist yet, so the spec has to stay path-agnostic. The accessibility states and the SSR-safe read need dedicated tests, which puts it above a one-file change.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)`; `BS-3430 (1.0 SP — grid position for a list-page component)`. BS-3808 (the bar) is named only because this story edits the file it creates.
- **AI Agent Spec**: `.scratch/work/BS-3809/agent-tech-spec.md`

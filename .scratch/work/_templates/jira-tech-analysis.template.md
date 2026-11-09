# `<TICKET-ID>` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `<S | M | L>` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **Names**: `<one name per thing, chosen before drafting, e.g. hero, store cards, Send Request button>`. The fence uses only these names.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

The fenced block follows the engineering manager's sample format. It starts at the first file section, with no opening paragraph and no divider. Each section is one repository file or one external system, and each bullet says what changes in that file.

Rules for the fence:

- Heading: `### <repository\relative\path.vue>` with backslashes, or `### Bloomreach` (or another system) when the story changes that system. External systems come first, then source files, config, new pages, styles, and tests.
- Voice: say what can be, should be, or will have to be done. "Instead of **toggleLoginModal**, **router.push** can be called."
- Current state starts with "Currently" and carries its change in the same bullet (", so ...") or in a sub-bullet. A bullet that only describes the code is not allowed.
- Line numbers sit inline where the next edit needs them: "in line 149", "between lines 99 and 234", "above the catch-all path in line 219".
- When another ticket creates the file, the first bullet of the first section says so: "This file is created by BS-XXXX, so these changes land once that story is merged." Later bullets name the element or symbol instead of a line. A sibling that fills a slot later gets one clause on the bullet that adds the slot.
- One bullet per file lists everything to leave alone: "Datalayer events will have to be maintained as-is." No other "stays", "leave", "does not", or "keep out" sentences.
- Sub-bullets only for the change paired with a "Currently" bullet, an edge case, or an exact value. At most three.
- Test files: one bullet per test case, "A test can be added that checks ...". When automated tests cannot verify something, the last bullet says what a person checks: "A manual check at 1023px and 1024px is needed, because Jest does not apply media queries."
- Formatting: symbols and components in bold (**LoginModal**), routes and composables in italic (*sign-in*, *useUiState*). Backticks only for exact code values such as `type="button"`.
- Rationale: at most one short clause, only when it justifies a removal ("is not being shown, so ... can be removed").
- Label an unresolved choice with **Open choice** and a stated assumption with **Assumption**. Do not write two implementations as if both were agreed.
- An opening sentence followed by a `---` divider is allowed only when the finding is that no change is needed, or the analysis reports current behaviour.

Example (the engineering manager's sample for the Login page):

```text
### components\brompton\organisms\Header\Header.vue
- Currently, the function that handles opening the modal is in line 149
  - Instead of the **toggleLoginModal** function, **router.push** can be called with a new path *sign-in*

### nuxt.config.js
- The new *sign-in* path will have to be registered here above the catch-all path in line 219

### pages\SignIn\SignIn.vue
- A new page can be created here for logging in + signing up
- The logic from the vue-storefront **LoginModal** component can be reused within this page
- In line 89, the logic for the button should be kept similar to switch between the log-in/sign-up forms when clicked
- All template code between lines 99 and 234 should be moved to the new account creation page
- All template code below line 235 belongs to the password reset form, which should be moved to its own page
- The *useUiState* composable can be completely removed from the code
  - Currently a verification modal is not being shown, so *showVerificationModal* can be removed as well
- The "Remember me" checkbox is currently not utilized and can be removed if necessary
- Datalayer events will have to be maintained as-is
```

A story that also changes a content system has this shape:

```text
### Bloomreach
- A `testRideConfig` group will have to be added to each market's Vue Storefront config document
  - Primary CTA Label (String)
  - Form Intro (Text)

### stores\bloomreachVsfConfig.ts
- **testRideConfig** should be added to **BloomreachVsfConfigStoreState** in line 24
```

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### DevOps handoff (delete when `devops-ownership.mjs check` matched nothing)
- <repo-relative path> is <owned by | shared with> DevOps, so <who> <approves | is told> before this lands.
  - <What changes there, in one sentence.>

### <External system this story changes, or delete this section>
- <What has to be added or changed in that system.>
  - <Field name (Type)>

### <repository\relative\path.vue>
- <This file is created by BS-XXXX, so these changes land once that story is merged. Delete when the file exists.>
- Currently <what the code does, with the line number>, so <what should change>.
- <What can be added, moved, or removed, with the symbol in bold and the line number inline.>
  - <An edge case or exact value for the bullet above.>
- <Everything to leave alone> will have to be maintained as-is.
- **Open choice**: <Two verified options, who confirms them, and what implementation should assume if nobody replies.>
- **Assumption**: <The assumption this analysis is using, and what would change if it is wrong.>
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `<0.5 \| 1.0 \| 1.5 \| 2.0 \| 2.5 \| 3.5>` | <Files, new modules, and why this band fits> |
| UI / Styling / SDK (`uiAndSdkSp`) | `<0.0 \| 0.5 \| 1.0>` | <SCSS, Maps, observers, or no new visual SDK> |
| CMS / External (`cmsAndExternalSp`) | `<0.0 \| 0.5 \| 1.0>` | <Bloomreach schema, APIs, metafields> |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `<0.0 \| 0.5>` | <ssrRef, checkout.js, shared helpers, or why isolation costs nothing extra> |
| **Total → Tier** | **`<X.X>` → `<S \| M \| L>`** | |

- **Why this size**: <Connected sentences explaining the total>
- **Sizing comparisons**: `<BS-XXXX (Y.Y SP — what that story actually was)>`. Never a bare ticket id. Compare with a finished story of similar shape. A sibling that has not shipped yet can be named only to say which page shell this story fills, and it must not be the only comparison.
- **AI Agent Spec**: `.scratch/work/<TICKET-ID>/agent-tech-spec.md`

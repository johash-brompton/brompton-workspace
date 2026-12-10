# `BS-3807` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: modal (**TestRideConfirmation**), shop email, contact section (**TestRideRequestContact**), config field (**confirmationModalContent**, working name).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### composables\useUiState\index.ts
- These changes land once BS-3805 is merged and BS-3801 has wired `testRideFormConfig` into the loader.
- **isTestRideConfirmationOpen** should be added to the `reactive` object between lines 4 and 21, with the modal starting closed
- **presentTestRideConfirmation** and **hideTestRideConfirmation** should be added and returned beside lines 155 to 157
  - **presentTestRideConfirmation** should set the flag to true
  - **hideTestRideConfirmation** should set it to false without writing storage, so a reload starts with the modal closed
- **showBookTestRideForm**, **hideBookTestRideForm**, and every function already returned will have to be maintained as-is

### composables\useUiState\types\index.ts
- The flag and the two methods should be added to **UseUiStateInterface**, after the existing members that end at line 177
- The existing members will have to be maintained as-is

### pages\TestRide\TestRide.vue
- This file is created by BS-3801, so these changes land once that story is merged.
- The modal should be mounted on this page, and `request-sent` should call **presentTestRideConfirmation**
- The hero, the three sections, and Find a Store search on its own page will have to be maintained as-is

### components\brompton\molecules\TestRideRequestContact\TestRideRequestContact.vue
- This file is created by BS-3804, so these changes land once that story is merged.
- Inside `if (emailResponse?.is_valid)`, after **sendTestRideEvent**, `request-sent` should be emitted
  - When `is_valid` is false, the customer stays on the form with the typed details and the modal stays closed
- **Assumption**: BS-3804 names this file **TestRideRequestContact.vue**. If it uses another filename, the emit goes on that file and no second contact component is created.
- Validation, the terms, the phone rules, the **sendTestRideEvent** arguments, and the **StoreFinderBTRF.vue** submit path will have to be maintained as-is

### components\brompton\organisms\TestRideConfirmation\TestRideConfirmation.vue
- A new component should render **SfBottomModal** with class `test-ride-confirmation`, open while **isTestRideConfirmationOpen** is true
- The close cross should sit at the top right on every width, with the mobile close slot left empty
  - Currently **SfBottomModal** hides that cross below 1024 pixels and shows a Cancel button, so the component overrides it on its own class only
- Close should call **hideTestRideConfirmation** and then scroll the window to the top, on the client only, with no analytics event
- Currently `testRideFormConfig` is not in the loader on `0a068e28`, so the text should be read from it with optional chaining once BS-3801 adds it
  - **confirmationModalContent** is the working field name and is not decided yet. If it is HTML, the loader has sanitized it, so the component binds it with `v-html`.
  - A missing group or blank field should show the English sentence "Request sent. The store will be in touch soon." with no store name
- **Open choice**: The component could instead be a new reusable **BottomModal** atom on **SfModal**. That waits on the developer.

### components\brompton\organisms\TestRideConfirmation\TestRideConfirmation.spec.ts
- A test can be added to this new spec that checks a `null` config shows the English sentence with no store name
- A test can be added that checks a config field of `<p>Thanks, we will be in touch.</p>` renders `Thanks, we will be in touch.`
- A test can be added that checks no `Cancel` text is present and `.sf-bottom-modal__close` closes the modal
  - The close should also call `window.scrollTo` with `{ top: 0 }`
- A manual check is needed in a browser at 1022 and 1280 pixels that the modal looks and behaves the same

### tests\unit\composables\useUiState\confirmation.spec.ts
- This new spec should call **hideTestRideConfirmation** before each test, because the module-level `reactive` state survives between tests
- A test can be added that checks **presentTestRideConfirmation** opens the modal and **hideTestRideConfirmation** closes it

### pages\TestRide\TestRide.spec.ts
- This file is created by BS-3801, so these changes land once that story is merged.
- A test can be added that checks a `request-sent` emit opens the modal and does not call **router.push**

### components\brompton\molecules\TestRideRequestContact\TestRideRequestContact.spec.ts
- A test can be added that checks the component emits `request-sent` when the shop email resolves `{ is_valid: true }`
- A test can be added that checks the component does not emit `request-sent` when the shop email resolves `{ is_valid: false }`
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `0.5` | One flag and two functions on the existing UI state, one emit, and one listener. The page shell is BS-3801, and the shop email is BS-3805. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.25` | One modal on an installed component, with the X shown at every width and a scroll to the top. |
| CMS / External (`cmsAndExternalSp`) | `0.25` | The modal reads one field of the `testRideFormConfig` group. The field itself waits on the developer's decision (P2). |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The flag lives in the existing in-memory UI state, which a full load rebuilds. The store-page panel stays as it is. |
| **Total → Tier** | **`1.0` → `S`** | Jira already shows 1 Dev SP. |

- **Why this size**: The 9 Dec criteria cut the story to a modal with configurable text and a close that scrolls to the top. The page and the shop email are sized on their own stories.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)` is the smaller finished logic anchor, and this story is half of it. `BS-3662 (2.5 SP — converting Login from a popup into its own page)` is the nearest finished customer-layer story and is larger because it moved a whole flow. `BS-3801 (3.0 SP — test-ride request page shell)` is the page this modal sits on and is not a sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3807/agent-tech-spec.md`

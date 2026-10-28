# `BS-3807` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: M — `3.0` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
After the shop email succeeds, the customer returns to the Brompton page they came from with a confirmation sheet open, or stays on the form when this visit had no earlier Brompton page. Closing the sheet ends it for this visit, because David Tidy struck the later-visit scenario on 22 Oct 2026 and the parent feature leaves a remembered Test ride requested state out of this phase.

---

### `composables/useUiState/index.ts`
- Add `isTestRideConfirmationOpen`, `testRideConfirmation`, and `testRideConfirmationReturnPath` on the `reactive` object at lines 4-21, with the sheet starting closed.
- Return `rememberTestRideConfirmationReturn`, `presentTestRideConfirmation`, and `hideTestRideConfirmation` beside lines 155-157.
- `rememberTestRideConfirmationReturn` stores `from.fullPath` when `from.name` is set and `from.path` is not the form path. Otherwise it stores null.
- `presentTestRideConfirmation` stores the payload, opens the flag, returns the saved path, and clears that path so the next call returns null.
- `hideTestRideConfirmation` sets the flag false and the payload to null. It writes no storage, so a reload builds the `reactive` object again and the sheet starts closed.
- `showBookTestRideForm` and `hideBookTestRideForm` at lines 97-99 stay as they are, and every function this composable already returns stays in the return list.

### `composables/useUiState/types/index.ts`
- Add `TestRideConfirmationPayload` and the three methods on `UseUiStateInterface`. Existing members through line 177 stay.
  - `storeName`
  - `street`
  - `city`
  - `zipCode`
  - `country`
  - `phone`
  - `emailAddress`
  - `latitude`
  - `longitude`
  - `models`
- Leave the customer's name, email, and phone off this payload.

### `layouts/default.vue`
- Import the sheet and mount it next to `ViewCartDetailsModal` at line 11. Register it in `components` at lines 74-81.
- Leave the other modals, the `customer` dataLayer push at lines 108-118 and 175-189, and `useAsync` at lines 121-126 as they are.

### `pages/TestRide/TestRide.vue`
- BS-3801 creates this page. `beforeRouteEnter` calls `rememberTestRideConfirmationReturn` when `process.client` is true. During server render, the return path stays unset.
- On `request-sent`, build the payload from the shop and the model string already on the page, call `presentTestRideConfirmation`, and call `router.push` when that call returns a path.
- Keep the hero and the three sections as BS-3801 specified. Find a Store search stays on the Find a Store page.

### `components/brompton/molecules/TestRideRequestContact/TestRideRequestContact.vue`
- BS-3804 creates the contact section. Inside `if (emailResponse?.is_valid)`, after `sendTestRideEvent`, emit `request-sent`.
- When `is_valid` is false, the customer stays on the form with the details they typed, and the sheet stays closed.
- Leave `StoreFinderBTRF.vue` on its current submit path, so a successful store-page booking still closes that panel on the store page.
- Keep validation, the terms, the phone rules, and the `sendTestRideEvent` arguments as BS-3804 specified.
- When BS-3804 already created that section under a different filename, add the emit on that file.

### `components/brompton/organisms/TestRideConfirmation/links.ts`
- `showAvailabilityMessage` returns true when the trimmed model string has text and is not exactly `Any model` (`ANY_MODEL_LABEL`).
- `testRidePhoneLink` returns `tel:` with the spaces removed when a phone is present, and returns null when the phone is blank.
- `testRideEmailLink` returns `mailto:` and the shop email, with no query string, so the mail app opens a blank message. A blank email returns null.
- `testRideDirectionsUrl` builds `https://www.google.com/maps/dir/?api=1&destination=` from `latitude,longitude` when both coordinates are finite. Otherwise the destination is street, city, zip code, and country, in the same order as `StoreFinderDetails.vue` line 11.
- `confirmationBody` replaces the first `[store]` with the shop name. When that marker is absent, the function returns the sentence unchanged.
- `CONFIRMATION_MAX_HEIGHT` is the string `80vh`.

### `components/brompton/organisms/TestRideConfirmation/TestRideConfirmation.vue`
- Render `SfBottomModal` with class `test-ride-confirmation`, open while `isTestRideConfirmationOpen` is true.
- Bind `--confirmation-max-height` to `CONFIRMATION_MAX_HEIGHT`. The container caps at that height, the close control stays pinned, and `test-ride-confirmation__body` scrolls.
- Put `z-index: 4` on `test-ride-confirmation` alone, so the country picker keeps its own stacking.
- The close cross stays at the top right on every width, including below 1024 pixels. Leave the mobile close slot empty, so the cross is the only close control. Close calls `hideTestRideConfirmation`.
- Call store is a `BrLink` with classes `test-ride-confirmation__call` and `smartphone-only`, shown when the phone href exists. Email store uses `test-ride-confirmation__email` and `desktop-only` from 1024 pixels. Directions uses `test-ride-confirmation__directions` at both widths and opens in a new tab.
- Those three links call `buildCtaClickEvent` with `call store`, `email store`, or `directions` as the only argument. Close pushes no click event.
- Add `no-scroll` on `document.body` while the sheet is open. On close, remove that class only when `isCountrySelectorModalOpen` is false.
- The body shows the shop name, the address line `testRideDirectionsUrl` builds, and the models. Print the title, the contact line, and the preparation lines as text, with no `v-html`, because `confirmationBody` inserts the shop name.
- Read these keys with `useTestRideCopy().text`:
  - `confirmationHeading`
  - `confirmationBody`
  - `availabilityMessage`
  - `callStoreLabel`
  - `emailStoreLabel`
  - `directionsLabel`
  - `whatToExpectStoreWillContact`
  - `whatToExpectIdAndCard`
  - `whatToExpectSecurityHold`
- Show `availabilityMessage` when `showAvailabilityMessage` is true. BS-3812 owns the group these sentences come from, and a blank key shows that reader's UK English constant.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | One confirmation sheet, an in-memory flag on the existing UI state, and a short return hook on the request page. That is a few files of moderate logic. The page shell is BS-3801, and the shop email is BS-3805. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | The sheet height, the scrolling body, the pinned close control, and the 1024px swap between Call store and Email store. Directions reuse a link. There is no new map SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | The sheet reads the confirmation sentences BS-3812 already catalogues. This story does not add a settings group. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The flag lives in the existing in-memory UI state, which a full load rebuilds. The shop-card panel's open and close functions stay as they are. |
| **Total → Tier** | **`3.0` → `M`** | |

- **Why this size**: The customer-facing work is one sheet on the page they return to, with a phone button below 1024 pixels and an email button from that width, plus the sentences each shop can edit. The form page and the shop email are already sized on their own stories.
- **Sizing comparisons**: `BS-3662 (2.5 SP — converting Login from a popup into its own page)` is the finished story nearest this shape, a customer layer on an existing journey. This sheet is half a point higher because of the two contact buttons and the market sentences. `BS-3431 (2.0 SP — logic for list page component display)` is the smaller finished logic anchor. `BS-3801 (3.0 SP — test-ride request page shell)` is the page this sheet returns to. It has not shipped, and it is not the sizing comparison.
- **AI Agent Spec**: `.scratch/work/BS-3807/agent-tech-spec.md`

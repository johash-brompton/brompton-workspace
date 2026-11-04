# `BS-3799` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.0` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: participating shop (both flags `true`), participating list (**getParticipatingTestRideStores**), 300-mile sentence.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### composables\useStoreFinder\helpers\index.ts
- A new export should be added here, **getParticipatingTestRideStores**, which calls **checkTestRidesAvailableAtStore** and keeps the same shop object when `Test_Ride__c` and `Show_Email_on_COM__c` both lowercase to `true`
  - A shop with no `locationInformation`, a missing flag, or any other value should drop out
  - `null`, `undefined`, and `[]` return `[]`, and the input order and objects are kept
  - BS-3803 shows the 300-mile sentence when this list comes back empty after a successful nearby search
- `emailAddress`, `Show_on_Dealer_Locater__c`, `Level__c`, **getFilteredStores**, and the incoming order will have to be maintained as-is, with no read, call, or sort here

### tests\unit\composables\useStoreFinder\helpers\getParticipatingTestRideStores.spec.ts
- This new spec needs no logger mock, because the helper does not log
- A test can be added that checks a shop with both flags `'true'`, or both `'TRUE'`, is kept as the same object
- A test can be added that checks a `'false'` Test ride flag, a missing show-email flag, or a `'false'` show-email flag drops the shop
- A test can be added that checks a shop with both flags `'true'` and `emailAddress: ''`, or with dealer-locator `'false'` and no `Level__c`, stays on the list
- A test can be added that checks a shop without `locationInformation` or without `attributes` is dropped without throwing, and `null`, `undefined`, and `[]` return `[]`
- A test can be added that checks a `null` item inside the list is dropped without throwing, so the helper must read `item?.locationInformation`
- A test can be added that checks `[eligibleA, ineligible, eligibleB]` returns `[eligibleA, eligibleB]` with the input unchanged
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One new export in the existing helpers file and one spec. The export calls the existing Book a Test Ride check, which needs the Test ride flag and the show-email flag, and it does not edit that check. A blank email is not a third condition, because the 22 Oct edit withdrew that exclusion. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. BS-3803 renders the message. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No new Randem request. The nearby call stays 300 miles. No Bloomreach field and no Salesforce client. The market query that held this factor at `0.5` left with scenario 4 on 3 Nov 2026. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The function does not write `sf_results` or `sf_findNearestStoresResponse`, does not call `useStoreFinder.search`, and does not edit a shared helper. |
| **Total → Tier** | **`1.0` → `S`** | `0.5–1.5` on one repository selects Tier S. |

- **Why this size dropped from 1.5 to 1.0**: Kamil Stepien removed AC4 on 3 Nov 2026 and David Tidy struck it, so the market-availability function and the Randem market query are out. What remains is the participation filter and its unit spec. BS-3803 still carries the 300-mile request, the failure state, and the rendered message. Jira Dev Total SPs still reads `1.5` from David's 27 Oct entry, and the developer updates it by hand. Story Points (`3`) is a separate field.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)` is Dev Completed and the nearer total now. `BS-1461 (1.5 SP — booking option label and English value)` is the next size up. BS-3803 is the Closest store section that will call this list and show the message, and it has not shipped, so the size comparison stays with the completed stories.
- **AI Agent Spec**: `.scratch/work/BS-3799/agent-tech-spec.md`

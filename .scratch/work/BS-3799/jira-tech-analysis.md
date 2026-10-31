# `BS-3799` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.5` Dev Total SPs. The tier does not change the Jira headings.
> **Names**: participating shop (both flags `true`), participating list (**getParticipatingTestRideStores**), market result (**getMarketTestRideAvailability**: `present`, `empty`, `unknown`), entry points (test-ride bar, article card, bike-page links), 300-mile sentence.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### Randem Retail
- **Assumption**: No complete market-list operation exists on *useRandem* at `dev` @ `0a068e28`, so the live call is left unwritten and the entry points stay visible. A call on the existing token can be added once Randem publishes a path whose empty array means the market has no shops.
- The 300-mile `GET /distance/nearby` search will have to be maintained as-is, and it should not decide that a market is empty

### composables\useStoreFinder\getParticipatingTestRideStores.ts
- A new file should export **getParticipatingTestRideStores**, which calls **checkTestRidesAvailableAtStore** and keeps the same shop object when `Test_Ride__c` and `Show_Email_on_COM__c` both lowercase to `true`
  - A shop with no `locationInformation`, a missing flag, or any other value should drop out
  - `null`, `undefined`, and `[]` return `[]`, and the input order and objects are kept
  - BS-3803 shows the 300-mile sentence when this list comes back empty after a successful nearby search
- **getMarketTestRideAvailability** should return `unknown` for `Global`, a missing market, or a missing list, `empty` for a successful list with no participating shop, and `present` otherwise
  - Only `empty` hides the test-ride bar, the article card, and the bike-page links
- The page should receive only that three-way result and not the shop records, because those records contain email and phone
- `emailAddress`, `Show_on_Dealer_Locater__c`, `Level__c`, **getFilteredStores**, and the incoming order will have to be maintained as-is, with no read, call, or sort here

### tests\unit\composables\useStoreFinder\getParticipatingTestRideStores.spec.ts
- This new spec needs no logger mock, because the helper does not log
- A test can be added that checks a shop with both flags `'true'`, or both `'TRUE'`, is kept as the same object
- A test can be added that checks a `'false'` Test ride flag, a missing show-email flag, or a `'false'` show-email flag drops the shop
- A test can be added that checks a shop with both flags `'true'` and `emailAddress: ''`, or with dealer-locator `'false'` and no `Level__c`, stays on the list
- A test can be added that checks a shop without `locationInformation` or without `attributes` is dropped without throwing, and `null`, `undefined`, and `[]` return `[]`
- A test can be added that checks `[eligibleA, ineligible, eligibleB]` returns `[eligibleA, eligibleB]` with the input unchanged
- A test can be added that checks **getMarketTestRideAvailability** returns `unknown` for `Global` and for a `null` or `undefined` list, `empty` for `[]` or a Test-ride-only shop, and `present` for a flagged shop
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One new file and one spec. The file calls the existing Book a Test Ride check, which needs the Test ride flag and the show-email flag, and it maps a complete market list to present, empty, or unknown. It does not edit that check. A blank email is not a third condition, because the 22 Oct edit withdrew that exclusion. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. BS-3803 renders the message. BS-3808, BS-3810, and BS-3811 render the hide. |
| CMS / External (`cmsAndExternalSp`) | `0.5` | One new Randem market query on the existing token. The nearby call stays 300 miles. No new Bloomreach field and no Salesforce client. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The functions do not write `sf_results` or `sf_findNearestStoresResponse`, do not call `useStoreFinder.search`, and do not edit a shared helper. |
| **Total → Tier** | **`1.5` → `S`** | `0.5–1.5` on one repository selects Tier S. |

- **Why this size stays at 1.5**: The code is the participation filter, the market-availability result, and one unit spec. The entry-point screens stay on BS-3808, BS-3810, and BS-3811. BS-3803 still carries the 300-mile request, the failure state, and the rendered message. David Tidy recorded this same `1.5` in Jira Dev Total SPs at 09:51 UTC on 27 Oct 2026. Udana Rathnayaka recorded QA Total SPs `1` at 10:00 UTC. The dev total stays `1.5`.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`. That story is Dev Completed. `BS-1461 (1.5 SP — booking option label and English value)` is the nearer total. BS-3803 is the Closest store section that will call this list and show the message, and it has not shipped, so the size comparison stays with the completed stories.
- **AI Agent Spec**: `.scratch/work/BS-3799/agent-tech-spec.md`

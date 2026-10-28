# `BS-3799` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: S — `1.5` Dev Total SPs. The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
A shop stays on the test-ride list when `Test_Ride__c` and `Show_Email_on_COM__c` both lowercase to `true`. The bar, the article card, and the bike-page links hide only when a complete market list succeeds and that list has no such shop.

---

### `composables/useStoreFinder/getParticipatingTestRideStores.ts`
- Add `getParticipatingTestRideStores`. It calls `checkTestRidesAvailableAtStore` (`composables/useStoreFinder/helpers/index.ts` lines 116-119) and keeps the same shop object when both flags pass.
  - A shop with no `locationInformation`, a missing flag, or a value other than `true` drops out.
  - A blank email stays on the list. This function does not read `emailAddress`, `Show_on_Dealer_Locater__c`, or `Level__c`, and it does not sort.
- Add `getMarketTestRideAvailability`. A `Global` market, a missing market, or a missing list returns `unknown`, so the entry points stay visible. A successful list with no participating shop returns `empty`, which is the only result that hides them. A longer list returns `present`.
- The market check hands the page that three-way result and withholds the shop records, because those records contain email and phone.
- BS-3803 shows the 300-mile sentence after a successful nearby search returns no participating shop. BS-3812 stores that sentence.

### Randem Retail
- **Assumption**: No complete market-list operation exists on `composables/useRandem` at `dev` @ `0a068e28`. Leave the live call unwritten, and leave the entry points visible, until Randem publishes a path whose empty array means the market has no shops. Then add that call on the existing token. `GET /distance/nearby` remains the 300-mile search and must not decide that a market is empty.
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

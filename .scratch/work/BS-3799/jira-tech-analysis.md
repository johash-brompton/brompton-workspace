# `BS-3799` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **S** — `1.0` Dev Total SPs (single repository, one list rule, its tests, and the empty-list contract).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3799: Test ride stores: consume participating stores from Salesforce

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: S — Concise Change Card
- **Dev Total SPs**: `1.0 SP` (~0.5 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Acceptance criteria as edited by David Tidy on 22 Oct 2026 (the email scenario is struck through, and the 300-mile scenario is new)

---

## Summary and approach

A customer who asks for a test ride should only be offered shops that can take that request. This story decides which shops the request form offers and when the form says no shop is close enough.

The website already receives shops from Randem Retail, the dealer directory, and each shop carries the Test ride flag and the flag that lets the website use its email. The shop details panel on Find a Store already checks both flags before it shows Book a Test Ride. The request form will reuse that same check, and Find a Store keeps the list it shows today.

## What we will change

- Test ride request form: the form offers a shop when its Test ride flag is yes and the website may use its email. A shop that Find a Store hides, or one with an unrecognised store type, still appears on the form when both flags are yes.
- No shop nearby: the search covers 300 miles around the place the customer submits. When no participating shop sits inside that circle, the "Find your closest store" section shows "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance". The same message appears when the shop directory does not answer, because the customer has no shop to choose in either case.
- Markets: every regional shop uses the same rule and the same 300-mile circle. The sentence above is the UK English default, and each market can replace it with its own translation in the website content settings (BS-3812). The test ride bar, the article card, and the bike-page links stay visible in every market.
- Withdrawn work: the email scenario is struck through, so this story adds no email check and does not record shops with a missing email. The story note still expects Salesforce to hold an email for every participating shop, and the email send on BS-3805 covers a shop that has none.
- Out of scope: this story adds no new content field, no environment setting, and no new call to Randem Retail or Salesforce. The request page belongs to BS-3801, and the "Find your closest store" section that displays the list belongs to BS-3803.
- Open tidy-up: the "Market with no participating stores" scenario still asks us to hide the entry points for a whole market. David Tidy chose the 300-mile message instead on 21 Oct 2026, so we have asked him to strike that scenario.

## How we will check it, and the estimate

- **Check**: Unit tests confirm that the form keeps a shop when both flags say yes, in any letter case, and leaves out a shop when either flag is missing or says no. They also confirm that a shop hidden from Find a Store stays on the form list, and that an empty or failed search returns an empty list. Find a Store's own Test Rides filter, its 300-mile search, and the Book a Test Ride button keep their existing tests unchanged. Once BS-3801 and BS-3803 are on the branch, QA can enter a place that sits more than 300 miles from every shop flagged for test rides in the test data, and confirm the message appears instead of shop cards.
- **Dev Total SPs**: `1.0 SP`. One shop-list rule that reuses an existing check, its unit tests, and the story test of the empty message, the same size as BS-3430 (1.0 SP — grid position for a list-page component).
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One new file and one spec. The function filters the nearby array with the existing `checkTestRidesAvailableAtStore`. The 22 Oct edit removed the email check and the exclusion log, and added the empty-list contract for the 300-mile message plus its story test on the page. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. BS-3803 renders the message. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No new Bloomreach field (BS-3812 holds the line, and only its default wording changes), no new Randem call, and no Salesforce client. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The function does not write `sf_results` or `sf_findNearestStoresResponse`, does not call `useStoreFinder.search`, and does not edit `checkTestRidesAvailableAtStore`. |
| **Total → Tier** | **`1.0` → `S`** | `0.5–1.5` on one repository selects Tier S. |

- **Why this size stays at 1.0**: The code got smaller because the email rule and its log are gone, but scenario 5 now sits on this story, and testing it needs the request page from BS-3801 and BS-3803. The 22 Oct engineering note that would have added a 600-mile second search is superseded by David's edit, so no second Randem call or loading state is counted.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`. That story is Dev Completed. BS-3803 is the Closest store section that will call this list and show the message, and it has not shipped, so the size comparison stays with BS-3430.
- **AI Agent Spec**: `.scratch/work/BS-3799/agent-tech-spec.md`

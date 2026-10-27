# `BS-3799` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **S** — `1.0` Dev Total SPs (single repository, one list rule and its tests).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3799: Test ride stores: consume participating stores from Salesforce

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: S — Concise Change Card
- **Dev Total SPs**: `1.0 SP`
- **Specification Basis**: Working Fallback pending Product striking the active whole-market scenario, which conflicts with the newer 300-mile scenario

---

## Summary and approach

A customer requesting a test ride should only see shops marked for test rides in Randem Retail, the dealer directory that supplies the website's shop data. A new list rule will read that flag without changing Find a Store or adding the withdrawn email-address exclusion.

## What we will change

- Test ride request form: a shop qualifies when its Test ride flag says yes, regardless of its show-email flag, email value, dealer-locator visibility, or recognised store type. The full Randem shop record remains available to the later form stories.
- Withdrawn work: Product struck the scenario that excluded and logged a participating shop with no email address. This story therefore adds no email validation or exclusion log.
- Search and message boundary: BS-3803 owns the 300-mile request and shows the agreed message after a successful search returns no participating shop. A failed dealer-directory request needs its own error state because this list rule cannot tell a failed request from a successful empty response.
- Product blocker: the active whole-market scenario still requires every test ride entry point to disappear when a market has no participating shop. The website can search only a 300-mile circle around one place, so it cannot prove that an entire market is empty. Our Working Fallback keeps the entry points visible and uses the newer local 300-mile message, as Product stated on 21 October, but Product must strike the older scenario before implementation.
- Out of scope: BS-3801 owns the request page, BS-3803 owns the "Find your closest store" section and its search states, and BS-3812 owns the market-managed message. This story changes no API request, content field, environment setting, or analytics event.

## How we will check it, and the estimate

- **Check**: Unit tests keep shops whose Test ride flag says yes in either letter case and remove shops whose flag is false or missing. The tests also prove that a blank email, a disabled show-email flag, a hidden dealer-locator flag, and an unknown store type do not remove a participating shop. Existing tests continue to protect Find a Store's filter, its 300-mile request, and the two-flag Book a Test Ride button.
- **Dev Total SPs**: `1.0 SP`. The estimate covers one isolated list rule and its unit tests, which is comparable to BS-3430 (1.0 SP — grid position for a list-page component).
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One new file and one spec. The function filters the nearby array directly on `Test_Ride__c`; it cannot reuse the existing two-flag Book a Test Ride check because the 22 Oct edit withdrew the email exclusion. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. BS-3803 renders the message. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No new Bloomreach field (BS-3812 holds the line, and only its default wording changes), no new Randem call, and no Salesforce client. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The function does not write `sf_results` or `sf_findNearestStoresResponse`, does not call `useStoreFinder.search`, and does not edit a shared helper. |
| **Total → Tier** | **`1.0` → `S`** | `0.5–1.5` on one repository selects Tier S. |

- **Why this size stays at 1.0**: The code is one pure filter plus its unit spec. BS-3803 carries the 300-mile request, the failure state, and the rendered message, so those integration tests are not counted here.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`. That story is Dev Completed. BS-3803 is the Closest store section that will call this list and show the message, and it has not shipped, so the size comparison stays with BS-3430.
- **AI Agent Spec**: `.scratch/work/BS-3799/agent-tech-spec.md`

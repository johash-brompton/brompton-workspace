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
- **Dev Total SPs**: `1.0 SP` (~1.0 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Working Fallback pending PO reply on Question 1

---

## Summary and approach

A customer who asks for a test ride should only be offered shops that can take that request. This story owns that shop list. The request form, the map, and the emails sit on other stories.

The website already receives shops from Randem Retail, the dealer directory. Each shop includes the Test ride flag and the flag that says its email may be used on the website. The new list keeps a shop when both flags are yes and the email is filled in. Find a Store keeps the list it already shows.

## What we will change

- This story does not add a content field, an environment variable, or a new external call. The not-available sentence belongs to BS-3812. The request page belongs to BS-3801. The place search that feeds this list belongs to BS-3803.
- Test ride request form: the form offers a shop when the Test ride flag is yes, the website may use the shop email, and the email is filled in. A flagged shop with a blank email stays off the form. A flagged shop whose email must stay hidden stays off the form too. The website records that shop's id, its name, and the reason, so someone can correct the shop in Salesforce, where the shop record is maintained. The record leaves out the email address.
- What the search can answer: the search reports shops inside a 300-mile circle around one place. On the United States shop that place starts as New York, so a shop in California stays off the first list until the customer types a place nearer to that shop. On the United Kingdom shop and the Global shop that place starts as London.
- Written criteria for an empty market: the test ride bar, the article card, and the bike-page links stay hidden when a market has no shop flagged for test rides, and the request page shows a not-available sentence with a link to Find a Store.
- What we will build until Product replies: those entry points stay visible on every regional shop. When the circle around the place being searched has no participating shop, the request form shows the not-available sentence and a link to Find a Store.

## How we will check it, and the estimate

- **Check**: The unit tests keep a shop when both flags say yes and the email is filled in, leave off a flagged shop with a blank email or a hidden email, and write a log that names the shop id and the reason without the email address. A shop that Find a Store hides remains on this list when those three checks pass, and Find a Store's own Test Rides filter and 300-mile search stay as they are today.
- **Dev Total SPs**: `1.0 SP`. One shop-list rule and its unit tests, the same size as BS-3430 (1.0 SP — grid position for a list-page component).
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One new function and one spec. The function filters an array the request page already holds. It does not build the page, the map, or the empty-state sentence. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, map, or browser SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | No Bloomreach field, no new Randem call, and no Salesforce client. BS-3812 owns the sentence. BS-3803 owns the nearby search. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The function does not write `sf_results` or `sf_findNearestStoresResponse`, and it does not call `useStoreFinder.search`. Find a Store's shared helpers stay untouched, so the isolation is the new file already counted in base scope. |
| **Total → Tier** | **`1.0` → `S`** | `0.5–1.5` on one repository selects Tier S. |

- **Why this size**: The earlier refinement note carried `2.5` because it bundled the empty-market sentence and a content field. Those pieces belong to BS-3812 and BS-3801. What remains here is the rule that decides which shops the form may offer, plus the tests that lock it.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`. That story is Dev Completed. BS-3803 is the Closest store section that will call this list. The size comparison stays with BS-3430, because BS-3803 has not shipped and it includes the map.
- **AI Agent Spec**: `.scratch/work/BS-3799/agent-tech-spec.md`

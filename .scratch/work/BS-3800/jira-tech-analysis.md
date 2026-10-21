# `BS-3800` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **S** — `1.5` Dev Total SPs (single repository, card label plus the request-list order).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3800: Store sorting: nearest first, remove Junction pinning (form and store finder)

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: S — Concise Change Card
- **Dev Total SPs**: `1.5 SP` (~1.5 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Working Fallback pending PO reply on Question 1

---

## Summary and approach

On Find a Store, a Brompton Junction shop can appear above a closer independent shop when the customer is viewing all shops. A Brompton Junction shop is a store Brompton itself runs. The test ride request page does not exist yet. Its Closest store section will list participating shops and select one of them.

Until Product answers Question 1, Find a Store keeps today's order. The Closest store section lists participating shops with the closest shop first and selects that shop. A Junction card on Find a Store, and on that section, shows the words Brompton Junction Store.

## What we will change

- This story does not add a content field, an environment variable, or a new external call. Shop names and distances already come from Randem Retail, the dealer directory. The Junction filter on Find a Store already uses the words Brompton Junction Store.
- Find a Store cards: in the list beside the map, and in the grid, a Junction shop's card shows Brompton Junction Store with the shop name. An independent shop's card still shows the shop name, the distance, and the address. The order of those cards stays as customers see it today.
- Closest store section: when that section is on the request page, its cards use the same Junction line. Participating shops are ordered by distance, and shops at the same distance are ordered by name in that regional shop's language. The closest shop is selected. BS-3799 decides which shops participate. BS-3803 builds the section.
- If Product confirms Find a Store should list the closest shop first as well, the list, the grid, and the map on that page use the same distance-then-name order. This 1.5 SP covers the card label and the request-section order.

## How we will check it, and the estimate

- **Check**: On the UK Find a Store page, with all shops showing, a farther Junction shop still appears above a closer independent shop, the Junction card shows Brompton Junction Store in the list and in the grid, and the map and the shop page keep the shop name and address they show today. On the Closest store section, a closer independent shop appears above a farther Junction shop, the closest shop is already selected, shops at the same distance follow name order, and on the Japan shop that name order uses Japanese sorting.
- **Dev Total SPs**: `1.5 SP`. The Junction line on the Find a Store card, the same line on the request card, and the distance-then-name rule for the request list add up to that total. That total sits half a point above BS-3430 (1.0 SP — grid position for a list-page component), because the customer sees a new line on the card.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One pure compare (distance, then shop name in the regional shop's language) and its unit tests. The request page, the map, and the participating-shop rule belong to other stories. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.5` | One new line of type on the Find a Store result card. The list beside the map and the grid share that card. No map SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The phrase already exists on the Junction filter. No Bloomreach field, no new Randem call, no metafield edit. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | Find a Store's shared list is left in today's order, so the server-rendered shop list does not change. |
| **Total → Tier** | **`1.5` → `S`** | `0.5–1.5` on one repository selects Tier S. |

- **Why this size**: The work we can build while Question 1 is open is the Junction line on the card and a sort used only by the Closest store section. Find a Store's All Stores order, where a Junction shop inside the priority radius stays first, stays in place.
- **If Product chooses nearest-first on Find a Store**: `ssrAndBlastRadiusSp` becomes `0.5` and the total becomes `2.0` (Tier M). That step rewrites the shared list the list, the grid, and the map all read, and it rewrites the two unit tests that lock Junction-first order.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`. That story is Dev Completed. The extra half point is the visible line on the card. BS-3803 (5.0 SP — Closest store section, map, and place search) builds the section this order fills. It is not a sizing comparison, because that section has not shipped and it includes the map.
- **AI Agent Spec**: `.scratch/work/BS-3800/agent-tech-spec.md`

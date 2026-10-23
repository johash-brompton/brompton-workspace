# `BS-1461` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **S** — `1.5` Dev Total SPs.
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).
> **Specification basis**: Working Fallback, Option A (sheet labels only). The product question stays open. See the future-reference note in `agent-tech-spec.md` if a later review asks for the whole page.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-1461: Add missing translations to VSF language file for find a store

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: S Concise Change Card
- **Dev Total SPs**: `1.5 SP` (~1.5 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Working Fallback pending PO reply on Question 1 (Option A, sheet labels only). Recorded 22 October 2026 so a later concern can be checked against this list.

---

## Summary and approach

On the German, French, Italian, Japanese, Dutch, and Spanish shops, Find a Store will show the sentences from the translation sheet for the labels that sheet already covers. Vue i18n is the lookup that turns a phrase key into the sentence for the current shop. We update those six language files, and the bike-type list and the "Not sure" choice go through that same lookup. Search still matches shops with the same bike-type filter it uses today, and the dealer email still receives the English name, such as C Line or Not Sure.

This build is the sheet-labels fallback from the open product question. If a later review asks for the whole page in the local language, these pieces still need new copy before anyone builds them: the store-type list, Map, Grid, Store Details, the two service names under the services heading, the article under the map, any label the sheet left in English, and the Dutch All Stores line, which says the Dutch word for afternoon. The wording source remains the sheet on this story: https://docs.google.com/spreadsheets/d/1IXFv6a4EZ2QvtHNvPtR9n2MFSVPPtunEzC4o2unh0Vo/edit?gid=0#gid=0

## What we will change

- This story does not add a content field, an environment variable, or a new external call. The article under the map stays in Bloomreach, the content system that stores page articles separately from these language files. The marketing tick box on the booking form stays as that shop's content field already has it.
- The result line on Find a Store shows a bold shop count, then the sheet's nearby phrase, then the address. The bold part is the number on its own. On the Japanese shop that number becomes visible, and the nearby words change from "近くの在庫あり" to "お近くの店舗".
- The booking form and the bike-type list take the sheet's wording where the page already has a phrase key. That includes the preferred date, Apply, Time, All bike types, Not sure, and the product and services headings. Morning and Afternoon already match the sheet, including Dutch "Ochtend" and "Middag", so those two stay. The store-type list stays in English. Map, Grid, and Store Details stay as they are, because the sheet has no line for them. Names such as C Line stay in English, and a blank Japanese model cell stays the English product name.
- The United Kingdom, the United States, Singapore, Belgium, and Global keep the English wording they show today. Belgium uses the same English file as the United Kingdom.

## How we will check it, and the estimate

- **Check**: On the German shop, search Find a Store and confirm the bold count is a number, the words beside it are "Händler in der Nähe", and the bike-type list shows "Alle Bike Typen". Choosing C Line still returns shops that sell the C Line.
- Choose "Nicht sicher" on the German booking form and submit a test request. The dealer email and the analytics bike type still carry the English words "Not Sure".
- A Dutch Find a Store page still shows Morning as "Ochtend" and Afternoon as "Middag", and the store-type list still begins with "All Stores". The UK shop keeps today's English finder labels.
- A Japanese search shows the shop count as a number, then "お近くの店舗". On the booking form, "As soon as possible" reads "最短でのご案内を希望".
- **Dev Total SPs**: `1.5 SP`. The work is six language files, two display lookups, and unit tests that lock the English stored values. The closest finished comparisons are BS-3430 (1.0 SP — grid position for a list-page component) and BS-3431 (2.0 SP — logic for list page component display).
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | Six dictionary files plus two display-only lookups (`$t` on the bike-type name and on the booking option) and unit tests. The logic is smaller than a new component. The care is in copying the sheet onto the keys the page already uses. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new screen, stylesheet, or browser SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | The Bloomreach article and the marketing tick box stay as they are. The sheet is already attached to the story. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | No `ssrRef` key changes. The contact form uses the same field component and never passes a dropdown, so a translated option label does not reach it. |
| **Total → Tier** | **`1.5` → `S`** | |

- **Why this size**: The customer-facing change is copy on six shops plus two places where a name is printed without a lookup. Shared search and the dealer email keep the English values they already store, so this does not grow into a filter or email story.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)`, `BS-3431 (2.0 SP — logic for list page component display)`.
- **AI Agent Spec**: `.scratch/work/BS-1461/agent-tech-spec.md`

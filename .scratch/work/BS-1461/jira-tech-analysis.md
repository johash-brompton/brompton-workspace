# `BS-1461` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **S** — `1.5` Dev Total SPs.
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).
> **Specification basis**: Working Fallback approved by the developer on 26 October 2026. Update the phrases in the translation sheet. The acceptance criteria still say the copy is entirely in the local language. The future-reference note in `agent-tech-spec.md` section 5 is the record if a later review asks why some labels stay in English.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-1461: Add missing translations to VSF language file for find a store

- **Target Repository**: `brompton-vsf`
- **Verified Against**: `dev` @ `0a068e28`
- **Complexity Tier**: S Concise Change Card
- **Dev Total SPs**: `1.5 SP`
- **Specification Basis**: Working Fallback approved by the developer on 26 October 2026. The acceptance criteria still say the copy is entirely in the local language. This story updates the phrases in the translation sheet.

---

## Summary and approach

On the German, French, Italian, Japanese, Dutch, and Spanish shops, Find a Store shows the translation-sheet wording for every label that sheet already names. Vue i18n is the lookup that turns a phrase key into the sentence for the current shop. We update those six language files, and the bike-type list and the "Not Sure" choice go through that same lookup. Search still matches shops with the bike-type filter it uses today, and the dealer email still receives the English name, such as C Line or Not Sure.

The acceptance criteria written on 1 September 2026 say the copy is entirely in the local language. On 26 October 2026 the developer closed that question and set the translation sheet as the wording for this story. The store-type list, the Map and Grid labels, the Store Details label, the service names, and the article under the map stay as they are, because the sheet does not give replacement copy for them. The Dutch All Stores cell stays unused, because that cell is the Dutch word for afternoon.

## What we will change

- The translated labels stay in the website language files. The article under the map stays in Bloomreach, the content system that stores page articles separately from these files, and the booking form keeps the marketing sentence that shop already manages.
- The result line shows a bold shop count, then the sheet's nearby phrase, then the address. The bold part is the number on its own. On the Japanese shop that number becomes visible, and the nearby words change from "近くの在庫あり" to "お近くの店舗".
- The booking form and the bike-type list take the sheet's wording where the page already has a phrase key, including preferred date, Apply, Time, All Bike Types, Not Sure, and the product and services headings. Morning and Afternoon already match the sheet, including Dutch "Ochtend" and "Middag", so those two stay.
- The store-type list stays in English. Map, Grid, and Store Details stay as they are. Names such as C Line stay in English, and a blank Japanese model cell still shows the English product name.
- The United Kingdom, the United States, Singapore, Belgium, and Global keep the English wording they show today. Belgium uses the same English file as the United Kingdom.

## How we will check it, and the estimate

- **Check**: Search Find a Store on the German shop and confirm the bold count is a number, the words beside it are "Händler in der Nähe", and the bike-type list shows "Alle Bike Typen". Choosing C Line still returns shops that sell the C Line.
- Submit a test request on the German booking form after choosing "Nicht sicher". The dealer email and the analytics bike type still carry the English words "Not Sure".
- On the Dutch shop, confirm Morning is "Ochtend", Afternoon is "Middag", and the store-type list still begins with "All Stores".
- On the Japanese shop, confirm the shop count is a number followed by "お近くの店舗", and the booking choice "As soon as possible" reads "最短でのご案内を希望".
- On the UK shop, confirm today's English finder labels are unchanged. Belgium uses that same English file.
- **Dev Total SPs**: `1.5 SP`. The work is six language files, two display lookups, and unit tests that lock the English stored values. The closest finished comparisons are BS-3430 (1.0 SP — grid position for a list-page component) and BS-3431 (2.0 SP — logic for list page component display).
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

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

# `BS-3795` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers (Three Amigos).
> **Complexity Tier**: **M** (Standard Three-Amigos Spec) — `2.5` Dev Total SPs.
> **AI Agent Detail**: Full 9-Point fix plan with exact files and Red-Green cases lives in `agent-tech-spec.md`.
> **Draft gate**: Severity is high and root-cause confidence is medium. Read the live German country list before `/implement`.
> **Superseded in part (sync 7 November 2026)**: The ticket is Released/Done in Website v25.42.0. The merged fix (PRs #184 and #187) matches countries by their browser-language name and retries the address fill, instead of the three-letter resolver described below, and it does not cover Austria. The fence below is the unshipped design and is not to be pasted into Jira as it stands. Asitha Navaratne's comment of 10 November 2026 names the real causes: the Onfido country code format differed from what Cornerstone expected, and the German result's extra `state` field cleared the earlier address fields when it was filled. Product's answer on Austria decides whether this analysis is closed or reused for a new Austria bug.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3795: DE checkout issues

- **Target Repository**: `brompton-cornerstone`
- **Verified Against**: `dev` @ `25dff781` (integrations `edfdf56`, vsf `0a068e28` for type cross-check)
- **Complexity Tier**: M — Standard Three-Amigos Spec
- **Dev Total SPs**: `2.5 SP` (~2.5 tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: Final agreed customer outcomes from the bug. The Austria edit target is a Working Fallback until the live German country list is read. Root-cause confidence is medium.

---

## 1. What the customer sees today, and what changes
- **Today**: On the German shop, Austrian customers often cannot find Austria in checkout, and a verified German subscription address may not reach billing and payment. Checkout is the BigCommerce Stencil theme, which is the page that takes payment. The theme rebuilds the shipping countries from the German channel's allowed-country list, which is not stored in git. Subscription checkout accepts the identity-check country only when a row in that list carries the matching three-letter code.
- **After this story**: One shared country resolver matches each allowed-country row by its three-letter code first, then by its two-letter code, then by a small fallback map from three letters to two letters that includes Austria. The subscription warning and the address fill both use that resolver. The German checkout language file gains the two warning sentences that already exist in English. Someone adds Austria to whichever live list is missing it, which is an admin step and not a code change.
- **Open assumption**: Whether Austria is missing from the shipping list, the billing list, or both depends on the live German `allowedShippingCountries` value, which nobody has read yet. Until then the working fallback is to add Austria only where it is missing, and the shared shipping loop never hardcodes Austria.

## 2. Content, admin, and external systems
- **BigCommerce (German channel)**: An admin confirms the German channel setting `Channel Locations` / `allowedShippingCountries` and the store billing countries. If Austria is absent from either list, the admin adds it, and adds the three-letter code to each row where possible.
- **Checkout language**: The German language file gets the two existing English warning sentences, and each keeps the `/country/` placeholder.
- This story does not change the JobRad flag, the identity-check webhook, or any Vue Storefront code.

## 3. Where the work lands
- **`brompton-cornerstone` / subscription address validation**: One exported country resolver serves the summary country name, the select value, and the "same as billing" box, which is ticked and then disabled.
- **`brompton-cornerstone` / the subscription warning in checkout**: The warning branch calls the shared resolver. The JobRad payment, CycleScheme payment, and the general shipping-country limiter stay as they are.
- **Unit tests**: New Jest cases cover `DEU` against a row that only has `DE`, a row that already has the three-letter code, `GBR`, `AUT`, and an unknown code that must still fail.

## 4. What stays as it is, and what QA should try
- **Stays as it is**: Ordinary German baskets never enter the identity-check address lock. Production keeps JobRad hidden for Austrian addresses. UK CycleScheme stays on its own gate. Historical identity-check records are not rewritten.
- **What QA should try**:
  - Open the German shop checkout and confirm Austria appears in both the shipping and billing country lists, then continue with an Austrian ordinary basket.
  - Check out a stage subscription whose saved country is `DEU` and confirm it reaches billing and payment without the country warning.
  - Enter an Austrian address with the production JobRad flag and confirm JobRad is still not offered.

## 5. Estimated effort
- **Dev Total SPs**: `2.5 SP` (~2.5 tracked developer days)
- **Why this size**: Base `2.0` (resolver, warning branch, Jest cases, and the German language file) + UI and browser SDKs `0.0` (no new screen) + content and external systems `0.5` (reading and editing the live German list) + server render and shared-page risk `0.0` (the theme runs only in the browser and the other payment paths are untouched). The closest finished comparisons are BS-3431 (2.0 SP — logic for list page component display) and BS-3662 (2.5 SP — converting Login from a popup into its own page).
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `2.0` | Shared resolver, checkout warning branch, new Jest file, and `lang/de.json` |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No new UI organism |
| CMS / External (`cmsAndExternalSp`) | `0.5` | Live German metafield and billing country confirmation |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | Browser theme only, and the JobRad and CycleScheme paths stay untouched |
| **Total → Tier** | **`2.5` → `M`** | |

- **Why this size**: A focused checkout bug with one small shared helper and one data step, so it is not a multi-component vertical slice.
- **Sizing comparisons**: `BS-3431 (2.0 SP — logic for list page component display)`, `BS-3662 (2.5 SP — converting Login from a popup into its own page)`.
- **AI Agent Spec**: `.scratch/work/BS-3795/agent-tech-spec.md`

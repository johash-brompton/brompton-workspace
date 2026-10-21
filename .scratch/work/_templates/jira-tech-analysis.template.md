# `<TICKET-ID>` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: `<S | M | L>` — selected from Dev Total SPs (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

Write the fenced block the way a senior colleague would explain the change in a refinement. Every sentence needs a subject, a verb, and an outcome. Name the customer-facing area in plain English the first time it appears (for example, the "Find your closest store" section of the test-ride request page). Do not use an internal section slug, a component name, or a file path as the customer's name for that area.

Do not write verbless fragments (`Allow, deny, and timeout.`), compressed shorthand (`A refusal that falls back to New York…`), or a mechanical country list (`Same path on Belgium, France, …`). Do not put template labels in headings (`(Step-by-Step)`, `(Current → Proposed)`).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

Choose **exactly one** tier structure below for the fenced block (delete the unused tiers before saving).

````markdown
# Technical Analysis — <TICKET-ID>: <Story Title>

- **Target Repository**: `brompton-vsf` | `brompton-cornerstone` | `brompton-integrations`
- **Verified Against**: `dev` @ `<commit-sha>`
- **Complexity Tier**: `<S Concise Change Card | M Standard Three-Amigos Spec | L Deep Feature Breakdown>`
- **Dev Total SPs**: `<X.X> SP` (~`<X.X>` tracked developer days; `1 SP` ≈ 4 hours coding, unit tests, story testing, and PR)
- **Specification Basis**: `<Final Agreed Requirements | Working Fallback pending PO reply on Question #>`

---

<!-- ========== TIER S (0.5–1.5 SP) — Concise Change Card ========== -->
<!-- Use when the change is 1–2 files, no new architecture, and fits in ~1.5 tracked days. -->

## Summary and approach
<Two or three complete sentences: what the customer or admin can do after this change, and how we deliver it. Explain any platform name the first time you use it.>

## What we will change
- <If a content system, admin setting, or external service changes, say who changes it and what the customer sees. If nothing outside the code changes, write a full sentence: "This story does not add a content field, an environment variable, or a new external call.">
- <Area the customer or editor sees>: <what is added or changed, in one complete sentence>
- <Second area, if needed>: <what is added or changed, in one complete sentence>

## How we will check it, and the estimate
- **Check**: <One or two complete sentences. Each names the action and the result the tester should see, including the main behaviour that must stay as it is today.>
- **Dev Total SPs**: `<X.X> SP`. <One complete sentence, for example "One attribute change plus a smoke check of the page that already shows that attribute.">

<!-- ========== TIER M (2.0–3.5 SP) — Standard Three-Amigos Spec ========== -->
<!-- Use for a standard page, form section, service wiring, or focused bug fix. -->

## 1. What the customer sees today, and what changes
- **Today**: <Complete sentences describing what the site or integration does now.>
- **After this story**: <Complete sentences describing the new journey for the customer or editor.>
- **Open assumption**: <The assumption and what we will build if Product does not reply, or "There is no open assumption. The written criteria and the later Product confirmation agree.">

## 2. Content, admin, and external systems
- <For each Bloomreach, BigCommerce, Randem, or Engage change, write who edits it, what the field says, and what happens when a market has not filled it in. If the story is code-only, write that as a full sentence.>

## 3. Where the work lands
- **`<repo>` / `<customer-facing area>`**: <What is added, modified, or reused. Group by area. Do not dump line numbers. A file name is allowed after the area has been named in plain English.>
- **`<repo>` / `<customer-facing area>`**: <What is added, modified, or reused.>

## 4. What stays as it is, and what QA should try
- **Stays as it is**: <Complete sentences naming the shared pages or flows that must keep today's behaviour.>
- **What QA should try**:
  - <Happy path: the action, then the result.>
  - <A failure or edge case: the action, then the result.>
  - <One market that behaves differently, if any: the action, then the result.>

## 5. Estimated effort
- **Dev Total SPs**: `<X.X> SP` (~`<X.X>` tracked developer days)
- **Why this size**: Base `<X>` (what that covers) + UI and browser SDKs `<X>` (what that covers) + content and external systems `<X>` (what that covers) + server render and shared-page risk `<X>` (what that covers)

<!-- ========== TIER L (4.0+ SP or cross-repo) — Deep Feature & Integration ========== -->
<!-- Use for multi-component vertical slices, Maps/SDK work, or multi-repo changes. -->

## 1. What the customer sees today, and what changes
- **Today**: <Complete sentences.>
- **After this story**: <Complete sentences naming each customer-facing area the first time it appears.>
- **Open assumption**: <The assumption and what we will build if Product does not reply, or "There is no open assumption. The written criteria and the later Product confirmation agree.">

## 2. How the journey runs
1. <What the customer does, and what the page shows before any shop data exists.>
2. <What the server, content system, or third-party service does, and what the customer then sees.>
3. <Each later branch (permission declined, lookup failed, load more) as its own numbered step, with the action and the result.>

## 3. Content, admin, and external systems
- <Plain-English sentences for each content field, admin setting, or API we reuse. Say the fallback when a market has not filled a sentence in.>

## 4. Where the work lands
- **`<repo>` / `<customer-facing area>`**: <Role in the journey and the surgical change. Do not lead with an internal section slug.>
- **`<repo>` / `<customer-facing area>`**: <Role in the journey and the surgical change.>

## 5. Limits, markets, and stories we depend on
- **What the platform cannot do**: <Complete sentences. Name who acts, what the search or service actually returns, and what the customer therefore does not see. Example shape: "When a customer declines the location prompt, the page searches a 300-mile circle around that market's usual city, so shops outside that circle stay hidden until the customer types a place.">
- **The 11 regional shops**: <One or two sentences for the behaviour that is shared, then the differences that matter (usual city, language, content fallback). Do not open with "Same path on" followed by all 11 country names.>
- **Stories that must land first**: <Each sibling story in a sentence that says what it owns and what this story does not wait for.>

## 6. What stays as it is, and what QA should try
- **Stays as it is**: <Complete sentences for shared callers and regressions.>
- **What QA should try**:
  - <Each bullet is one scenario: action, then expected result. Cover allow, decline, and timeout as separate sentences if those paths exist. Do not write a bare noun list.>

## 7. Estimated effort
- **Dev Total SPs**: `<X.X> SP` (~`<X.X>` tracked developer days)
- **Why this size**: Base `<X>` (what that covers) + UI and browser SDKs `<X>` + content and external systems `<X>` + server render and shared-page risk `<X>`
- **Whether to split**: <If the total is 5.0 or more, say whether the team should keep one story or ship it as two pull requests, and why the pieces you would not split apart belong together.>
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 1 developer day ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity ≈ **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `<0.5 \| 1.0 \| 1.5 \| 2.0 \| 2.5 \| 3.5>` | <Files, new modules, and why this band fits> |
| UI / Styling / SDK (`uiAndSdkSp`) | `<0.0 \| 0.5 \| 1.0>` | <SCSS, Maps, observers, or "no new visual SDK"> |
| CMS / External (`cmsAndExternalSp`) | `<0.0 \| 0.5 \| 1.0>` | <Bloomreach schema, APIs, metafields> |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `<0.0 \| 0.5>` | <ssrRef, checkout.js, shared helpers, or why isolation costs nothing extra> |
| **Total → Tier** | **`<X.X>` → `<S \| M \| L>`** | |

- **Why this size**: <Connected sentences explaining the total>
- **Sizing comparisons**: `<BS-XXXX (Y.Y SP — what that story actually was)>`. Never a bare ticket id. Compare with a finished story of similar shape. A sibling that has not shipped yet can be named only to say which page shell this story fills, and it must not be the only comparison.
- **AI Agent Spec**: `.scratch/work/<TICKET-ID>/agent-tech-spec.md`

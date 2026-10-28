# `<TICKET-ID>` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `<S | M | L>` — still recorded for sizing (`0.5–1.5` = S, `2.0–3.5` = M, `4.0+` or cross-repo = L). The tier does not change the Jira headings.
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.

The fenced block is the house format from recent Website stories such as `BS-3811` and `BS-3812`. It opens with the recommendation or the current behaviour, then a divider, then only the systems and files this story changes. A one-file story has one file section. A content-schema story starts with the external system and then lists the website files that read it.

Name a repository path relative to that repository, with forward slashes, as in `pages/Product/Product.vue`. Put the useful line number in the bullet that needs it. Put symbols in backticks. A field list may stay as names and types.

Label an unresolved choice with **Open choice** and a stated assumption with **Assumption**. Do not write two implementations as if both were already agreed. Delete a section this story does not change. Do not leave the angle-bracket placeholders in the saved file.

A file-only story has this shape:

```text
The product page can add the test-ride link under the nearest-store link, and the sticky bar can repeat that link.

---

### `pages/Product/Product.vue`
- The nearest-store link is on line 357.
- Add the test-ride link under it with `BrLink`.
  - The link carries the bike line from the product custom field `Category`.

### `components/brompton/molecules/ProductStickyBar/ProductStickyBar.vue`
- The product already arrives as a prop.
- Add the same link beside the existing links on line 55.
```

A story that also changes a content system has this shape:

```text
Editors can change the test-ride sentences in Bloomreach without a website release.

---

### Bloomreach
- Each market already has a Vue Storefront config document.
- Add a `VueStorefrontTestRideConfig` group to `VueStorefrontConfig`.
  - Primary CTA Label (String)
  - Form Intro (Text)

### `stores/bloomreachVsfConfig.ts`
- Add `testRideConfig` to `BloomreachVsfConfigStoreState`.
```

Bloomreach is the content system editors already use for storefront sentences. Name Randem Retail, Salesforce, BigCommerce, or another system the same way when this story changes it.

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
<One or two sentences: the recommended change, or what the code does today when that is the finding.>

---

### <External system this story changes, or delete this section>
- <Who changes the setting, or which field is added.>
- <Nested field names and types when the story adds a schema.>

### `<repository-relative/path.vue>`
- <What already exists, with the line number when the next edit needs it.>
- <What to add or change, with the symbol in backticks.>
  - <A detail that belongs to the bullet above.>
- **Open choice**: <Two verified options, who confirms them, and what implementation should assume if nobody replies.>
- **Assumption**: <The assumption this analysis is using, and what would change if it is wrong.>
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `<0.5 \| 1.0 \| 1.5 \| 2.0 \| 2.5 \| 3.5>` | <Files, new modules, and why this band fits> |
| UI / Styling / SDK (`uiAndSdkSp`) | `<0.0 \| 0.5 \| 1.0>` | <SCSS, Maps, observers, or no new visual SDK> |
| CMS / External (`cmsAndExternalSp`) | `<0.0 \| 0.5 \| 1.0>` | <Bloomreach schema, APIs, metafields> |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `<0.0 \| 0.5>` | <ssrRef, checkout.js, shared helpers, or why isolation costs nothing extra> |
| **Total → Tier** | **`<X.X>` → `<S \| M \| L>`** | |

- **Why this size**: <Connected sentences explaining the total>
- **Sizing comparisons**: `<BS-XXXX (Y.Y SP — what that story actually was)>`. Never a bare ticket id. Compare with a finished story of similar shape. A sibling that has not shipped yet can be named only to say which page shell this story fills, and it must not be the only comparison.
- **AI Agent Spec**: `.scratch/work/<TICKET-ID>/agent-tech-spec.md`

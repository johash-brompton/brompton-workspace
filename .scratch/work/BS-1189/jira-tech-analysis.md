# `BS-1189` — Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: The developer who pastes this into Jira, plus Product, QA, and Delivery who read that field.
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`). The dashboard **Copy for Jira** button copies this block as rich text.
> **Complexity Tier**: `S` — Dev Total SPs `1.0`.
> **Names**: checkout logo (**#logoImage**), text logo (`span.header-logo-text`), logo spec (`checkout-header-logo.spec.js`), dev store (the BigCommerce store that a merge to `dev` deploys to).
> **AI Agent Detail**: The full 9-point implementation spec lives in `agent-tech-spec.md`. Do not paste that file into Jira.
> **Verified Codebase**: `brompton-cornerstone` `dev`, local `HEAD` = `origin/dev` = `50f418e12f79cf0da73579dc8670d25169745761` (fetched 29 October 2026).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
### templates\pages\checkout.html
- Currently the checkout logo in line 59 has no fetch priority, so `fetchpriority="high"` should be added to that **#logoImage** tag
  - The attribute is written in lowercase, because `fetchPriority` is only the JavaScript property name
- The text logo in line 61, the other attributes of the checkout logo, and the head partial in lines 1 to 50 will have to be maintained as-is
- **Assumption**: The story is accepted on a measured before-and-after improvement, as the developer agreed on 29 October 2026, and not on an LCP under 2.5s. The acceptance criterion in Jira still has to be reworded by whoever owns the story; if Product insists on 2.5s, the work moves to the render-blocking scripts and styles in a separate story.

### assets\js\test-unit\theme\checkout-header-logo.spec.js (temporary, not committed)
- This spec can be created temporarily to read templates\pages\checkout.html into the Jest DOM, as no existing test covers a Stencil template
- A test can be added that checks the checkout logo has `fetchpriority` set to `high`, so it fails before the edit and passes after it
- Once the test has passed, `grunt check` is green, and the attribute has been removed and restored to see the test fail, the spec file can be deleted, so the final change only touches templates\pages\checkout.html
- A manual check is needed on the dev store, because Jest cannot measure loading:
  - Seven throttled mobile runs are recorded before the merge to `dev` and seven after it deploys, using the steps in the measurement plan
  - The rendered checkout HTML shows `fetchpriority="high"`, and DevTools shows the logo request at High priority
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.0` | One attribute in `templates/pages/checkout.html:59`, a temporary Jest spec used only for Red and Green, and fourteen recorded runs on the dev store. The attribute alone would be `0.5`; the agreed acceptance evidence is what lifts it into the 1–2 files plus unit test band. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No visual change, stylesheet, or browser SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | BigCommerce still supplies the logo URL through `checkout.header_image`; no store setting or Script Manager entry changes. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | No JavaScript or CSS refers to `#logoImage` or `.checkoutHeader-logo`, and the checkout state machine (`assets/js/theme/checkout.js`) is untouched. |
| **Total → Tier** | **`1.0` → `S`** | |

- **Why this size**: Writing the attribute and its temporary test takes minutes. Most of the four hours goes on the measurement the developer agreed on 29 October 2026: a guest checkout on the dev store, throttled Performance recordings before and after the deploy, and the medians written into `lcp-measurement-plan.md` §5.2.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)` is a one-component change with its unit test, the same shape as this story. `BS-1461 (1.5 SP — booking option label and English value)` sits above it because it spread across six language files and two display lookups.
- **AI Agent Spec**: `.scratch/work/BS-1189/agent-tech-spec.md`

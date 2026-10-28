# `BS-1189` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions for Product (BS-1189)

I've reviewed BS-1189 against the checkout optimisation feature, the completed performance investigation, and the live website boundary. One decision remains because loading the logo sooner cannot by itself guarantee that the largest visible element appears within 2.5 seconds.

### 1. What should complete this checkout logo story?

- **Option A (Apply and measure the logo change)**: We ask the browser to load the logo sooner, then record comparable before-and-after mobile results. The story can pass even if the final time remains above 2.5 seconds.
- **Option B (Keep 2.5 seconds mandatory)**: The story remains open until checkout reaches the target, which may require wider performance work beyond the logo.

**Why we need a decision**: The final loading time also depends on the commerce platform, scripts, styles, fonts, tracking, the live image, network cache, and test conditions. The logo change can work correctly without bringing the whole checkout below 2.5 seconds.

**Recommended fallback if we need to proceed before a decision**: Use Option A. Apply the low-risk logo change, compare repeated cold-cache mobile tests under the same conditions, and record the median result. Track any remaining checkout performance work separately.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Implementation location**: The Story Description added on `2025-07-01` asks for high fetch priority on the checkout header logo. The Technical Analysis last expanded by Asitha Navaratne on `2026-09-01` identifies `brompton-cornerstone/templates/pages/checkout.html:58-60`.
- **Attribute spelling**: The Handlebars template emits HTML, so the content attribute is `fetchpriority="high"`. `fetchPriority` is the JavaScript property.
- **Admin persona**: Jira asks an administrator to measure checkout performance, but its later Technical Analysis specifies a theme-template change and no admin interface.
- **Alternative asset changes**: Inline SVG and SVG reduction remain investigation options because BigCommerce supplies `checkout.header_image`; Jira does not make them acceptance requirements.

### Technical Mapping for Each Open Question
- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Add `fetchpriority="high"` to `brompton-cornerstone/templates/pages/checkout.html:59`, run `npx grunt check` and `npx stencil bundle`, then record controlled live mobile traces. No shared logo caller changes.
  - **If Option B is chosen**: Re-scope before implementation. The work may extend to the platform-injected checkout head, logo asset/CDN behaviour, checkout JavaScript, styles, fonts, tracking, consent state, or a dedicated LCP test.
  - **Locking evidence**: `brompton-cornerstone/lighthouse-config.js:41-45` omits LCP, and `brompton-cornerstone/playwright.config.ts:52-80` defines browser profiles without a checkout performance scenario.

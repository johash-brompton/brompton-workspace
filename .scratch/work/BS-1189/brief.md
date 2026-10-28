# `BS-1189` — `Checkout Performance: Add high fetch priority to logo` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `BLOCKED_ON_PO` (`1` GREEN / `1` RED Requirements)
> **Jira**: [`BS-1189`](https://brompton.atlassian.net/browse/BS-1189) | **Parent Epic**: [`BS-1083`](https://brompton.atlassian.net/browse/BS-1083)
> **Verified Codebase**: `brompton-cornerstone` branch `dev` @ `25dff781860faba6a103c3845db8224a4880da61` (`2026-10-28`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)
BS-1189 asks us to tell the browser that the checkout header logo should load with high priority. The intended customer outcome is a faster Largest Contentful Paint (LCP), which is the time until the largest visible item in the initial view has appeared. The acceptance criterion sets the target at under 2.5 seconds in Lighthouse or a similar performance tool.

The ticket combines two different promises. We can deterministically add the browser priority hint, but the final LCP also depends on BigCommerce, which is the hosted commerce platform that renders checkout, along with the live logo file, network cache, checkout scripts, fonts, tracking, consent state, and test conditions. Product needs to decide whether this small story succeeds by applying and measuring the hint, or whether it owns all further work required to reach 2.5 seconds.

### 1.2 How the Website Works Today (Codebase Reality)
BigCommerce Stencil is the theme system that compiles Handlebars templates and browser JavaScript for checkout. Its checkout template receives the logo URL from BigCommerce as `checkout.header_image` and places that image directly in the initial HTML. The browser can discover it during HTML parsing, and the template neither lazy-loads it nor gives it an explicit fetch priority (`brompton-cornerstone/templates/pages/checkout.html:52-63`).

The smallest code change is the native HTML attribute `fetchpriority="high"` on that image. The repository does not own the logo file, and the checkout layout also injects a platform-managed head whose final contents are unavailable in static code (`brompton-cornerstone/templates/layout/checkout.html:12-18`). A deployed, cold-cache trace must therefore confirm which element is LCP and whether BigCommerce already adds any resource hint.

The repository's Lighthouse configuration cannot prove the acceptance criterion because it audits time to first byte, first meaningful paint, and time to interactive, but omits LCP (`brompton-cornerstone/lighthouse-config.js:11-45`). The Playwright configuration defines desktop and mobile browser profiles without a checkout performance scenario (`brompton-cornerstone/playwright.config.ts:52-80`).

```mermaid
flowchart LR
    A["BigCommerce supplies checkout.header_image"] --> B["Stencil renders the logo in initial HTML"]
    B --> C["Browser schedules the image request"]
    C --> D["fetchpriority=high may move the request earlier"]
    D --> E["Live checkout trace measures the actual LCP"]
    F["Server, scripts, fonts, tracking, cache, image bytes"] --> E
```

#### Key Existing Code Snippets

```html
<!-- brompton-cornerstone/templates/pages/checkout.html:52-63 -->
{{#if checkout.header_image}}
    <img alt="{{settings.store_logo.title}}" class="checkoutHeader-logo" id="logoImage" src="{{ checkout.header_image }}"/>
{{ else }}
    <span class="header-logo-text">{{settings.store_logo.title}}</span>
{{/if}}
```

```html
<!-- brompton-cornerstone/templates/layout/checkout.html:12-18 -->
<title>{{ head.title }}</title>
{{{ head.meta_tags }}}
{{{ head.config }}}

<link href="{{ head.favicon }}" rel="shortcut icon">
{{#block "head"}}{{/block}}
```

```javascript
// brompton-cornerstone/lighthouse-config.js:41-45
audits: [
    'time-to-first-byte',
    'metrics/first-meaningful-paint',
    'metrics/interactive',
],
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: Checkout already renders the BigCommerce-provided logo as an eager image in the initial HTML, so the browser can discover it without waiting for JavaScript.
- **Point 2 (What we are changing surgically)**: We can add the native `fetchpriority="high"` attribute to that one image and validate that the Stencil theme still bundles.
- **Point 3 (What is blocked or needs PO confirmation)**: The priority hint cannot guarantee LCP under 2.5 seconds. Product must confirm whether measured improvement completes this story or whether the story owns wider checkout optimisation until it reaches the numeric target.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: We reuse the existing checkout image and the browser's native fetch-priority mechanism, so the change needs no package, service, or new abstraction.
- **Alternative we rejected & why**: We have not included inline SVG, asset reduction, or preload work because the logo URL and file come from BigCommerce. A live trace must establish the file type, size, cache behaviour, and LCP candidacy before those options can be scoped.
- **System invariants protected**: The change stays inside the checkout header template, preserves the text fallback when no image exists, and leaves the shared storefront logo and checkout state machine unchanged.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Will this change guarantee LCP below 2.5 seconds?"***
   - **Your Answer**: *"No. It can improve when the browser schedules the logo request, but the final LCP also depends on the live checkout response, scripts, styles, fonts, tracking, image bytes, and cache. We need comparable before-and-after mobile traces."*
2. **Q: *"Why are we not inlining or shrinking the SVG now?"***
   - **Your Answer**: *"The template receives a BigCommerce-managed image URL rather than a repository asset (`templates/pages/checkout.html:58-60`). We should inspect the deployed file and network response before choosing a broader asset change."*
3. **Q: *"Does the Brompton admin persona require an admin screen?"***
   - **Your Answer**: *"No. The Technical Analysis saved on 1 September 2026 identifies a checkout-template change, and the story contains no admin-interface requirement."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `25dff781860faba6a103c3845db8224a4880da61`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | Story Description: "set the logo in the checkout header with a 'high fetch priority'." | The checkout template renders `checkout.header_image` as an eager `<img>` without fetch priority (`templates/pages/checkout.html:52-63`). | Add the native HTML attribute `fetchpriority="high"`. Modern browsers use it, and older browsers safely ignore it. | The change affects checkout pages only when BigCommerce supplies a header image. The shared storefront logo partial is not a caller. | Add the one attribute and run the existing Stencil bundle checks. | `GREEN` |
| **R2** | AC: "When they run lighthouse or similar tool Then the LCP is under 2.5s." | The local Lighthouse config omits LCP (`lighthouse-config.js:11-45`), and static code cannot identify the deployed LCP element or control every contributor to its timing. | A priority hint may improve scheduling but cannot guarantee a numeric LCP result. Comparable live checkout measurements are required. | A hard 2.5-second guarantee could expand into BigCommerce response, checkout JavaScript, CSS/fonts, tracking, consent, CDN/cache, and image optimisation work. | Accept the story when the hint is present and repeated cold-cache mobile runs record the before-and-after median. Raise any remaining performance work separately. | `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **High fetch priority belongs on the checkout logo**: The Story Description added on 1 July 2025 requests the hint, and Asitha Navaratne's Technical Analysis last expanded on 1 September 2026 points to the same checkout image. The current template has one direct insertion point at `templates/pages/checkout.html:58-60`, so Product does not need to choose the implementation location.
- **The HTML attribute uses lowercase spelling**: Handlebars emits HTML, where the content attribute is `fetchpriority="high"`. `fetchPriority` is the reflected JavaScript property, so this is an engineering detail rather than a Product question.
- **No admin interface is in scope**: The story's administrator persona describes who measures performance. The later Technical Analysis specifies a theme-template edit and introduces no administration workflow.

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **The one-line hint cannot promise the 2.5-second result**: The AC added on 2 July 2025 requires LCP below 2.5 seconds, while the Technical Analysis says the hint may only "slightly improve" loading. The browser, BigCommerce, the live image, and other checkout resources determine the final timing. The recommended fallback applies the hint, records comparable before-and-after mobile medians, and separates any remaining optimisation.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- No active requirements describe conflicting customer experiences. The unresolved point is a feasibility and acceptance-boundary mismatch, which belongs in Bucket B.

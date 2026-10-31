# `BS-1189` — `Checkout Performance: Add high fetch priority to logo` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `READY_FOR_TECH_SPEC` (`2` GREEN / `0` RED Requirements; R2 resolved on 29 October 2026 by a developer-approved Working Fallback)
> **Jira**: [`BS-1189`](https://brompton.atlassian.net/browse/BS-1189) | **Parent Epic**: [`BS-1083`](https://brompton.atlassian.net/browse/BS-1083)
> **Verified Codebase**: `brompton-cornerstone` branch `dev`, read at `25dff781860faba6a103c3845db8224a4880da61` and re-confirmed at `origin/dev` = local `HEAD` = `50f418e12f79cf0da73579dc8670d25169745761` (`2026-10-28`; no diff in any cited file between the two commits)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)
BS-1189 asks us to tell the browser that the checkout header logo should load with high priority. The intended customer outcome is a faster Largest Contentful Paint (LCP), which is the time until the largest visible item in the initial view has appeared. The acceptance criterion sets the target at under 2.5 seconds in Lighthouse or a similar performance tool.

The ticket combines two different promises. We can deterministically add the browser priority hint, but the final LCP also depends on BigCommerce, which is the hosted commerce platform that renders checkout, along with the live logo file, network cache, checkout scripts, fonts, tracking, consent state, and test conditions.

On 29 October 2026 the developer ran a before-and-after Lighthouse comparison on the live checkout, using a local browser override to add the hint. The logo request moved from Medium to High priority and arrived about 140 to 180 ms sooner. LCP fell only slightly: 8 ms in the simulated mobile result and about 97 ms in the observed page load, from one run each (`lcp-measurement-plan.md` §5.1). On that evidence the developer approved the Working Fallback: the story is complete when the hint ships and a measured before-and-after improvement is recorded, and it no longer has to reach 2.5 seconds on its own. Any further checkout performance work goes into a separate story. The procedure is in [`lcp-measurement-plan.md`](./lcp-measurement-plan.md). The run's median values have not yet been entered in that plan's results table.

### 1.2 How the Website Works Today (Codebase Reality)
BigCommerce Stencil is the theme system that compiles Handlebars templates and browser JavaScript for checkout. Its checkout template receives the logo URL from BigCommerce as `checkout.header_image` and places that image directly in the initial HTML. The browser can discover it during HTML parsing, and the template neither lazy-loads it nor gives it an explicit fetch priority (`brompton-cornerstone/templates/pages/checkout.html:52-63`).

The smallest code change is the native HTML attribute `fetchpriority="high"` on that image. The repository does not own the logo file, and the checkout layout also injects a platform-managed head whose final contents are unavailable in static code (`brompton-cornerstone/templates/layout/checkout.html:12-18`). The Lighthouse report attached to the ticket (`Checkout-performance-27062025.pdf`, page 10) confirms the logo is the LCP element and that it is a 1 KiB PNG. It splits the 2,690 ms LCP into 390 ms of server response, 930 ms of load delay, 50 ms of download, and 1,320 ms of render delay. The hint can only shorten the load delay, which is why the measured gain is small.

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
- **Point 3 (How we will prove it)**: The priority hint cannot guarantee LCP under 2.5 seconds, so the story is accepted on a measured before-and-after improvement. A live comparison on 29 October 2026 showed the logo loading sooner and LCP falling only slightly, and any wider checkout optimisation moves to its own story.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: We reuse the existing checkout image and the browser's native fetch-priority mechanism, so the change needs no package, service, or new abstraction.
- **Alternative we rejected & why**: We have not included asset changes, preload work, or a Google Fonts preconnect. The 29 October Lighthouse report found no origin worth preconnecting. The logo is already a 1 KiB PNG, so shrinking it saves almost nothing, and BigCommerce supplies its URL. The larger cost is the 1,320 ms render delay, which comes from checkout scripts and styles.
- **System invariants protected**: The change stays inside the checkout header template, preserves the text fallback when no image exists, and leaves the shared storefront logo and checkout state machine unchanged.

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"Will this change guarantee LCP below 2.5 seconds?"***
   - **Your Answer**: *"No. It shortens the wait before the browser downloads the logo, and our live before-and-after check showed the logo arriving about 150 ms sooner, with LCP dropping only slightly. The logo cannot appear before the page's first paint, and scripts and styles hold that back from checkout scripts and styles, which this change does not touch, so we agreed to accept the story on the measured improvement."*
2. **Q: *"Why are we not shrinking or replacing the logo image now?"***
   - **Your Answer**: *"The logo is already a 1 KiB PNG that BigCommerce serves (`templates/pages/checkout.html:58-60`), so a smaller file saves almost nothing. The time goes on waiting to download it and waiting to paint it, not on the download itself."*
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
| **R2** | AC: "When they run lighthouse or similar tool Then the LCP is under 2.5s." | The local Lighthouse config omits LCP (`lighthouse-config.js:11-45`), and static code cannot identify the deployed LCP element or control every contributor to its timing. | A priority hint may improve scheduling but cannot guarantee a numeric LCP result. Comparable live checkout measurements are required. | A hard 2.5-second guarantee could expand into BigCommerce response, checkout JavaScript, CSS/fonts, tracking, consent, CDN/cache, and image optimisation work. | **Adopted 29 October 2026 (developer-approved Working Fallback):** Accept the story when the hint is present and repeated cold-cache mobile runs record the before-and-after median ([`lcp-measurement-plan.md`](./lcp-measurement-plan.md)). A live comparison showed the logo priority rising to High and LCP falling only slightly (§5.1 of the plan). Raise any remaining performance work separately. The Jira AC still reads "under 2.5s" and needs a matching edit in Jira. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **High fetch priority belongs on the checkout logo**: The Story Description added on 1 July 2025 requests the hint, and Asitha Navaratne's Technical Analysis last expanded on 1 September 2026 points to the same checkout image. The current template has one direct insertion point at `templates/pages/checkout.html:58-60`, so Product does not need to choose the implementation location.
- **The HTML attribute uses lowercase spelling**: Handlebars emits HTML, where the content attribute is `fetchpriority="high"`. `fetchPriority` is the reflected JavaScript property. Engineering settles this without Product.
- **No admin interface is in scope**: The story's administrator persona describes who measures performance. The later Technical Analysis specifies a theme-template edit and introduces no administration workflow.
- **The two Jira comments do not change scope**: Luke Tinklin asked on 7 October 2025 for the story to be refined. Kamil Stepien wrote on 28 October 2026 that it was added to the sprint because other work had run out. Neither comment adds or removes a requirement. The ticket's latest `updated` time, 28 October 2026 09:08 UTC, matches the close of sprint 41 and the move into sprint 42.

### Bucket B — Technical Feasibility Mismatches (Resolved 29 October 2026)
- **The one-line hint cannot promise the 2.5-second result**: The AC added on 2 July 2025 requires LCP below 2.5 seconds, while the Technical Analysis says the hint may only "slightly improve" loading. The browser, BigCommerce, the live image, and other checkout resources determine the final timing. On 29 October 2026 a Lighthouse comparison with a local browser override showed the logo loading sooner and LCP falling only slightly, and the developer approved the fallback: apply the hint, record before-and-after mobile medians, and move remaining optimisation to a separate story. The Jira acceptance criterion still needs editing to match.

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- No active requirements describe conflicting customer experiences. The unresolved point is a feasibility and acceptance-boundary mismatch, which belongs in Bucket B.

---

## 5. Agreed Scope for Technical Analysis (29 October 2026)

### 5.1 In scope
One change in `brompton-cornerstone/templates/pages/checkout.html:59`: add `fetchpriority="high"` to the checkout header logo.

```diff
                 {{#if checkout.header_image}}
-                    <img alt="{{settings.store_logo.title}}" class="checkoutHeader-logo" id="logoImage" src="{{ checkout.header_image }}"/>
+                    <img alt="{{settings.store_logo.title}}" class="checkoutHeader-logo" id="logoImage" fetchpriority="high" src="{{ checkout.header_image }}"/>
                 {{ else }}
```

Customers see no visual change. The browser downloads the logo earlier: in the 29 October Lighthouse runs its request priority rose from Medium to High and it arrived about 140 to 180 ms sooner. No theme CSS or JavaScript refers to `#logoImage` or `.checkoutHeader-logo` (repository-wide search at `50f418e1`), and the `{{ else }}` text-logo branch is unchanged. A merge to `dev`, `stage`, or `main` deploys the theme to that environment's store through `.github/workflows/pull_request_push_bigcommerce.yml:11-17,87-100` (`grunt check`, `stencil bundle`, then `stencil push -a`), so the "after" measurement can be repeated on the `dev` or `stage` store without a browser override.

**Acceptance evidence:** the hint is present in the rendered checkout HTML, and repeated before-and-after runs are recorded in `lcp-measurement-plan.md` §5.2.

### 5.2 Considered and left out
| Candidate | Why it is out of BS-1189 |
| :--- | :--- |
| Google Fonts preconnect in the checkout `head` partial | The 29 October report states "No additional origins are good candidates for preconnecting", so the expected gain is close to zero. Hand-written hints would also bypass the repository's Stencil `{{{ resourceHints }}}` convention (`templates/layout/base.html:5`). |
| `width`/`height` on the logo (layout shift) | The logo's size comes from BigCommerce's generated checkout styles, not from theme code, so fixed dimensions could distort it or break after a logo change in the BigCommerce admin. It needs a visual check across devices. |

### 5.3 Candidates for a separate checkout performance story (under `BS-1083`)
These come from `measurements/without-override.json` (29 October 2026, Lighthouse 13.5.0, simulated mobile, one run). Lighthouse's savings estimates overlap and cannot be added together.

1. **Third-party JavaScript loaded through Google Tag Manager**: 4.48 MB of unused JavaScript, which Lighthouse estimates costs about 3.0 s of LCP. Google Tag Manager, Facebook, Hotjar, and TikTok carry most of it. The marketing owner of the tag container decides what may be removed or delayed on checkout.
2. **BigCommerce Script Manager entries**: jQuery 3.3.1 shows 2.5 s of script start-up, and Randem's click-and-collect `ui.js` also loads here. None of these files are in our repositories; BigCommerce injects them through `checkout.checkout_head` and `head.scripts` (`templates/pages/checkout.html:3,47`). The first step is an inventory of the checkout's Script Manager entries.
3. **Cache lifetimes**: about 1.7 MB is served with a short or missing cache lifetime, with an estimated 0.9 s of LCP. The script vendors control these headers.
4. **Missing `{{{ resourceHints }}}` in the checkout layout**: `templates/layout/base.html:5` outputs it, but `templates/layout/checkout.html` does not, so the `resourceHint='preload'` on the theme bundle at `templates/layout/checkout.html:33` may never reach the page. This is unverified because `node_modules` is not installed locally.
5. **Render-blocking Google Fonts stylesheet** (about 860 ms of first-paint delay in this run), emitted by `{{ getFontsCollection }}` at `templates/pages/checkout.html:5` from the Karla and Montserrat settings at `config.json:107-108`. Those font settings are shared with the whole storefront.
6. **Logo dimensions for layout shift**, as described in 5.2.

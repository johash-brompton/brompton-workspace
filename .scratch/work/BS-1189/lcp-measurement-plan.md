# BS-1189 — Checkout Logo LCP: Before/After Measurement Plan

> **Status**: Not yet run. An agent attempt on 29 October 2026 stopped at the guest checkout step, because it needs an email address and the agent was not permitted to enter one. A developer has to run this plan.
> **Purpose**: Show with measurements whether adding `fetchpriority="high"` to the checkout header logo improves Largest Contentful Paint, before anyone commits to the 2.5-second acceptance criterion.
> **Codebase reference**: `brompton-cornerstone` @ `50f418e1` — `templates/pages/checkout.html:58-60` renders `<img ... id="logoImage">` with no priority hint.

---

## 1. What we are testing, and why it might not be enough

Largest Contentful Paint (LCP) is the time until the largest visible element in the first screen has painted. Google treats anything under 2.5 seconds as "good". On the Brompton checkout, which BigCommerce serves through our Stencil theme (Stencil is BigCommerce's server-rendered theme framework, and this repository is that theme), the LCP element is the header logo.

The Lighthouse report attached to the ticket (`Checkout-performance-27062025.pdf`, page 10, captured 27 June 2025) splits the 2,690 ms LCP into four phases:

| Phase | Time | Share | What it means | Does `fetchpriority="high"` help? |
| :--- | ---: | ---: | :--- | :--- |
| Time to First Byte | 390 ms | 15% | The server takes this long to start sending the checkout HTML. | No. |
| **Resource load delay** | **930 ms** | **34%** | The logo is already in the HTML, but the browser waits this long before it starts downloading it, because it queues the image behind scripts and stylesheets. | **Yes. This is the phase the hint targets.** |
| Resource load time | 50 ms | 2% | Downloading the 1 KiB PNG takes this long. | No. |
| **Element render delay** | **1,320 ms** | **49%** | The logo has arrived, but it does not paint until render-blocking CSS and JavaScript finish and the main thread is free. | **No.** |

The same report passed the "Preload Largest Contentful Paint image" audit. That confirms the logo is discoverable in the initial HTML, so the hint can move it up the download queue.

**The risk this plan has to settle.** If the logo downloads earlier but render-blocking work still gates the first paint, the time saved in load delay can reappear as extra render delay. LCP would then barely move. Only a measured before/after comparison can tell us which happens.

**Caveat on the June 2025 numbers.** That run used emulated desktop, with four Chrome extensions installed that Lighthouse flagged as distorting the result. Do not compare new numbers against it. Record a fresh baseline under the conditions in Section 3.

---

## 2. Safety rules for running this on production

The test runs against the live checkout at `checkout.brompton.com`. It changes nothing for customers, because the "after" version exists only inside your own browser.

- Put **one low-cost item** in the cart. The Brompton Bell Black Aluminium (£25) works.
- At the guest step (`www.brompton.com/checkout-login`), enter **your own work email** and leave the **newsletter/subscription checkbox unticked**. Expect possible abandoned-cart emails to that address.
- **Do not go past the first view of the checkout page.** Do not fill in shipping, billing, or payment details, and do not press any "Continue" button inside the checkout steps.
- When you are finished, open the cart drawer, press **Remove** on the item, and confirm the cart reads "Your cart is empty".

---

## 3. Test conditions (same for both runs)

1. Use a Chrome **Incognito window with no extensions enabled**, or a fresh profile.
2. Open DevTools, then **Network → Disable cache** (keep DevTools open for the whole session).
3. **Network throttling: Slow 4G.** **Performance → CPU: 4× slowdown.**
4. **Device emulation:** a mid-range mobile preset (for example, Moto G Power), because the acceptance criterion concerns customers and most checkout traffic is mobile. Record the preset you used.
5. Run **7 page loads per variant** and use the **median**. A single run varies too much to decide anything.

---

## 4. Step-by-step

### 4.1 Reach the checkout page

1. Add the item to the cart on `www.brompton.com`, press **Go to checkout**, enter your work email at the guest step, and continue.
2. Confirm you are on `https://checkout.brompton.com/checkout` and the Brompton logo shows in the header.
3. In the Console, confirm there is no priority hint yet:
   ```js
   document.getElementById('logoImage').getAttribute('fetchpriority') // expect: null
   ```

### 4.2 "Before" runs (7 times)

1. Open the **Performance** panel and press **Record and reload**.
2. When it finishes, open **Insights → LCP breakdown**. Confirm the LCP element is `img#logoImage`, then record LCP and the four phases in the table in Section 5.
3. Optionally, cross-check by pasting the snippet in Section 4.4 into the Console after the page settles.

### 4.3 "After" runs (7 times) with a local override

1. In the **Network** panel, right-click the `checkout` document request (type `document`) → **Override content**. If prompted, choose an empty local folder and allow DevTools access.
2. In the override file, find the logo tag and add the attribute so it reads:
   ```html
   <img alt="..." class="checkoutHeader-logo" id="logoImage" fetchpriority="high" src="..."/>
   ```
   Save the file with Ctrl+S.
3. Reload once and confirm the override took effect (a purple dot appears on the request in Network, and the Console check now returns `"high"`):
   ```js
   document.getElementById('logoImage').getAttribute('fetchpriority') // expect: "high"
   ```
4. Repeat the Section 4.2 recording 7 times and fill in the "After" rows.
5. When finished, disable overrides in **Sources → Overrides**.

> **Known gap:** we have not confirmed whether the DevTools **Lighthouse** panel applies local overrides. Use the **Performance** panel, which does.

### 4.4 Optional Console cross-check

This snippet reads the same four phases from the browser's own timing data. It uses the image's `startTime` and `responseEnd`, which the browser exposes even for cross-origin CDN images.

```js
new PerformanceObserver((list) => {
  const lcp = list.getEntries().at(-1);
  const nav = performance.getEntriesByType('navigation')[0];
  const img = performance.getEntriesByName(lcp.url)[0];
  console.table({
    lcpElement: lcp.element?.id || lcp.element?.tagName,
    lcp: Math.round(lcp.startTime),
    ttfb: Math.round(nav.responseStart),
    loadDelay: img ? Math.round(img.startTime - nav.responseStart) : 'n/a',
    loadTime: img ? Math.round(img.responseEnd - img.startTime) : 'n/a',
    renderDelay: img ? Math.round(lcp.startTime - img.responseEnd) : 'n/a',
  });
}).observe({ type: 'largest-contentful-paint', buffered: true });
```

---

## 5. Results

### 5.1 Lighthouse runs on 29 October 2026 (one run per variant)

Source files: `measurements/without-override.json` (07:51 UTC) and `measurements/with-override.json` (07:53 UTC). Both use Lighthouse 13.5.0 in navigation mode on `checkout.brompton.com/checkout`, with the mobile form factor and **simulated** throttling (150 ms round trip, about 1.6 Mbps, 4× CPU). No run warnings, so no extensions interfered this time.

**The override worked.** In the second report the LCP element's HTML includes `fetchpriority="high"`, the logo request's priority rises from **Medium to High**, and the "LCP request discovery" insight changes from failing to passing. The logo request starts 137 ms earlier and finishes 181 ms earlier.

**LCP did not measurably change.**

| Metric | Without override | With override | Change |
| :-- | --: | --: | --: |
| LCP (simulated mobile) | 7,811 ms | 7,803 ms | −8 ms |
| FCP (simulated mobile) | 6,882 ms | 7,803 ms | +921 ms |
| Performance score | 18 | 30 | +12 |
| LCP element | `img#logoImage` | `img#logoImage` | same |
| Observed time to first byte | 128 ms | 0.4 ms | override artefact |
| Observed resource load delay | 1,325 ms | 1,311 ms | −13 ms |
| Observed resource load duration | 173 ms | 133 ms | −40 ms |
| Observed element render delay | 266 ms | 223 ms | −44 ms |

How to read this:

- **The headline LCP is a simulation, and it moved by 8 ms**, which is well within run-to-run noise. In the second run the simulated LCP equals the first paint (FCP). A logo cannot appear before the page's first paint, so under mobile conditions the logo is held back by render-blocking scripts and styles, not by its own download. This is the risk described in Section 1.
- **The four phases come from the unthrottled page load that Lighthouse actually observed**, not from the simulated one. Excluding time to first byte, they add up to 1,764 ms before and 1,667 ms after, about 97 ms better. That is a single run per variant, so it is a hint, not a result.
- **Ignore the time-to-first-byte drop.** With the override active, DevTools serves the checkout HTML from a local file, so it arrives almost instantly. Do not count that as a gain.
- **The performance score gain is mostly CLS** (0.25 before, 0.05 after). The logo hint does not affect layout shift, so that difference is run-to-run variation.
- **The 2.5-second target is about three times away** under simulated mobile conditions. Reaching it means fixing render-blocking resources, not the logo.

**Still needed:** five to seven runs per variant, recorded in the table below with Performance panel recordings (real throttling, not simulated), before quoting any LCP improvement.

### 5.2 Repeated runs

**Run date:** ____ | **Tester:** ____ | **Device preset:** ____ | **Chrome version:** ____

| Run | Variant | LCP (ms) | LCP element | TTFB | Load delay | Load time | Render delay |
| :-: | :-- | --: | :-- | --: | --: | --: | --: |
| 1 | Before | | | | | | |
| 2 | Before | | | | | | |
| 3 | Before | | | | | | |
| 4 | Before | | | | | | |
| 5 | Before | | | | | | |
| 6 | Before | | | | | | |
| 7 | Before | | | | | | |
| **Median** | **Before** | | | | | | |
| 1 | After | | | | | | |
| 2 | After | | | | | | |
| 3 | After | | | | | | |
| 4 | After | | | | | | |
| 5 | After | | | | | | |
| 6 | After | | | | | | |
| 7 | After | | | | | | |
| **Median** | **After** | | | | | | |

---

## 6. How to read the result

| What the medians show | What it means | What to tell Product |
| :--- | :--- | :--- |
| Load delay falls and LCP falls by about the same amount, landing **under 2.5 s** | The hint fixes the queueing problem, and nothing blocks the paint. | The story can meet its acceptance criterion as written. |
| Load delay falls, LCP improves but **stays above 2.5 s** | The hint helps, but render delay now dominates. | Ship the hint as a measured improvement and raise a separate story for render-blocking scripts and styles (the recommended fallback in `po-questions.md`). |
| Load delay falls but **render delay grows by the same amount**, so LCP barely moves | Render-blocking work gates the paint, and an earlier download does not help. | The hint alone will not move LCP. The real work is in render-blocking resources, which needs its own story. |
| The LCP element is **no longer `#logoImage`** | The page has changed since June 2025. | The premise of the story is out of date, so re-refine before implementing. |

Lab results like these do not replace field data. After release, confirm the change with real-user LCP (for example, Chrome UX Report or the site's analytics) over at least 28 days.

# BS-1189: Copy-Ready Jira Comment (LCP findings and next steps)

> Jira is read-only for agents. Paste the block below into a comment on BS-1189 yourself.
> Evidence: `lcp-measurement-plan.md` §1 and §5.1 (Lighthouse runs, 29 October 2026, one run per variant). `brompton-cornerstone` @ `50f418e1`, `templates/pages/checkout.html:59`.

````markdown
**BS-1189: update on the checkout logo change and LCP**

**What we changed**
We added `fetchpriority="high"` to the checkout header logo (`img#logoImage`, `templates/pages/checkout.html`). It is a one-attribute change with no visual effect.

**What we found**
- The hint works as intended. In the test run the logo request moved from Medium to High priority, started about 137 ms earlier and finished about 181 ms earlier.
- The headline LCP barely moved: 7,811 ms without the hint and 7,803 ms with it (about 8 ms, which is within run-to-run noise). These are Lighthouse mobile runs with simulated throttling, one run per variant.
- Reason: the logo is not held back by its own download. The browser waits on render-blocking scripts and styles before it paints anything, so downloading the logo earlier does not make it appear earlier. In the second run the simulated LCP equals the first paint (FCP).
- The June 2025 Lighthouse report shows the same pattern: of the 2,690 ms LCP, about 930 ms was resource load delay (what the hint targets) and about 1,320 ms was element render delay (what it does not touch).

**What this means for the ticket**
- The change is safe and a small positive, but it will not get checkout LCP anywhere near the 2.5 s criterion. Under simulated mobile conditions we are roughly three times away from it.
- The 2.5 s acceptance criterion cannot be met by this change alone. Please either reword the criterion to "measured before/after improvement" or agree that it is met by the follow-up work below.

**Next steps for a genuine performance gain**
1. Finish the measurement: 5 to 7 runs per variant using Performance panel recordings with real throttling (Slow 4G, 4x CPU), then record the medians. This confirms the small gain before we quote any number.
2. Raise a separate story for render-blocking resources on checkout. Audit which scripts and stylesheets load in the `<head>` before first paint, then defer or async what is not needed for the first view, and inline or split the critical CSS.
3. Reduce main-thread work on first load: trim and defer third-party scripts (tag manager, tracking, payment and consent scripts) where they are not needed for the initial render, and check bundle size of `checkout.js`.
4. Look at layout shift (CLS was 0.25 in one run) and server response time (TTFB about 390 ms in the June report) as secondary items.
5. After release, validate with real-user data (Chrome UX Report or site analytics) over at least 28 days. Lab numbers do not replace field data.

**Recommendation**
Ship the logo hint as a low-risk improvement, and move the 2.5 s goal to a new story focused on render-blocking scripts and styles.
````

## Notes (not for Jira)

- The 8 ms LCP difference and the 97 ms phase gain come from single Lighthouse runs. The comment calls them noise and a hint, not a result.
- Steps 2 to 4 are Working Fallback recommendations. They are not yet verified against the checkout `<head>` contents; confirm by inspecting the checkout network waterfall before sizing the follow-up story.

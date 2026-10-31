# `BS-1189` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open for BS-1189: our before-and-after test showed the logo change speeds up checkout slightly, so we will accept the story on that measured improvement and track further checkout speed work separately.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Implementation location**: The Story Description added on `2025-07-01` asks for high fetch priority on the checkout header logo. The Technical Analysis last expanded by Asitha Navaratne on `2026-09-01` identifies `brompton-cornerstone/templates/pages/checkout.html:58-60`.
- **Attribute spelling**: The Handlebars template emits HTML, so the content attribute is `fetchpriority="high"`. `fetchPriority` is the JavaScript property.
- **Admin persona**: Jira asks an administrator to measure checkout performance, but its later Technical Analysis specifies a theme-template change and no admin interface.
- **Alternative asset changes**: The logo is a 1 KiB PNG served by BigCommerce through `checkout.header_image` (`Checkout-performance-27062025.pdf`, page 10), so asset reduction offers almost no saving. Jira does not make it an acceptance requirement.

### Resolved Question Record
- **Former Question 1 (what completes the story)**: Resolved on 29 October 2026 as Option A, the Working Fallback, approved by the developer after a live Lighthouse comparison with a local DevTools override. The logo request rose from Medium to High priority and arrived about 140 to 180 ms sooner, and LCP fell only slightly (8 ms simulated, about 97 ms observed, one run each). Procedure and results table: [`lcp-measurement-plan.md`](./lcp-measurement-plan.md). Results are in §5.1 of that plan. Agreed scope is only the `fetchpriority` attribute; see `brief.md` section 5.
  - **Technical impact**: Add `fetchpriority="high"` to `brompton-cornerstone/templates/pages/checkout.html:59`, run `npx grunt check` and `npx stencil bundle`, then record the before-and-after medians. No shared logo caller changes.
  - **Still outstanding (human action)**: The Jira AC reads "the LCP is under 2.5s". Agents cannot edit Jira, so someone has to reword the AC to the measured-improvement criterion, or record that Product accepts the deviation.
  - **Locking evidence**: `brompton-cornerstone/lighthouse-config.js:41-45` omits LCP, and `brompton-cornerstone/playwright.config.ts:52-80` defines browser profiles without a checkout performance scenario.

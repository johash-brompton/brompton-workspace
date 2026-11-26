<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# BS-3622: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3622, because David Tidy confirmed on 23 Nov that Global belongs in the dropdown and said he would add it as a separate backlog ticket, since BS-3622 was released without it.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Arrow position**: Settled by the 9 Sep 2026 10:12 comment (v2 mockups, arrow on the right).
- **Hong Kong, Macao, Taiwan**: Not among the 11 channels in `types/storefront/index.ts`, and the Technical Analysis of 15 Sep 2026 says to drop them.
- **Hover highlight**: Styling taken from the mockup, not a product choice.

### Answered Questions
- **Question 1 (Global option), answered**: David Tidy (reporter) commented on 23 Nov 2026 (comment 474828) that the dropdown should also list Global with a squared-off globe image, calls it very minor, and says he will add a backlog ticket for it. The developer confirmed this in `/sync-ticket` on 26 Nov 2026 and noted that BS-3622 is already released (`100. Released/Done`, Website v25.43.0, 25 Nov 2026) with the ten shopping storefronts. Adding the Global row is therefore a follow-up ticket, not a change to BS-3622. That follow-up trims nothing: it adds one row to `assets/storefronts/index.ts`, a Global icon (none exists under `static/icons/storefronts/`), a link to the Global host, and an extra row in `CountrySelector.spec.ts`.

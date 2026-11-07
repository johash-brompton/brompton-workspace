# BS-3811 — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3811.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Jira sync — 7 Nov 2026

- **Delta**: Asitha Navaratne's comment of 21 Oct 2026 10:14 (`469798`) answers his three questions: use Category, the test ride block is scrapped, and David Tidy would request a Randem Retail API for availability. David struck the "Test ride block" scenario at 10:15 (changelog `1186454`). Asitha's Technical Analysis was edited at 10:37 on 22 Oct (`1187283`) to drop Brand Text. Story Points 5, QA Total SPs 1.5, and the sprint and rank moves are sizing and planning fields.
- **Bucket**: A. The block and its scroll target are gone, so the links navigate to the test ride page with `model`. Category replaces Brand Text as the source, and the developer confirms the real key on a live bike. The market-hide scenario follows the BS-3799 decision (Kamil Stepien 3 Nov 08:55 UTC, David struck it at 09:44 UTC): the links show in every market. No question opens.
- **Housekeeping, not a question**: David can strike the scroll wording in the first two scenarios and the "block's button" wording in the model scenario, and can remove A4 from the epic Feature Descriptions. BS-3811's own last scenario is not struck. The brief treats it as covered by the BS-3799 decision.

### Closed question (kept for the record)

- **Whole-market empty check**: Closed by the BS-3799 decision above. The earlier Option A (always show) is now the behaviour. Randem Retail has no market-wide lookup, and the 300-mile message lives on the request page ([BS-3801](https://brompton.atlassian.net/browse/BS-3801)).

### Technical Mapping

- **Links**: A `BrLink` in `Product.vue` under the purchase actions and a `BrLink` in `ProductStickyBar.vue` outside `desktop-only`, both to `/find-a-store/test-ride?model=<label>`. Do not use the `product__store-finder-cta` class. `ProductStickyBar.spec.ts:146-156` must still see a menu click call `window.scrollTo`.
- **Not built**: no card molecule, no `id="test-ride-block"`, no `useStoreFinder` call, no Randem call on the product page.
- **Neighbours that still describe a block**: BS-3813 (`pdp_block` source), BS-3810 (card reuse), BS-3812 and BS-3801 (entry-link lists), BS-3802 (names BS-3811 as the `model` writer, still true). Each needs its own sync.

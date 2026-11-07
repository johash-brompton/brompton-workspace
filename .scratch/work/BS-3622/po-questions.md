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
## Questions for Product (BS-3622)

Asitha asked on 15 September for the list of storefronts the new dropdown should show, and the ticket doesn't name them yet. On 4 November he went ahead with the ten shopping storefronts and no Global option, and the pull request is now in review. We found 11 live storefronts: Belgium, France, Germany, Global, Italy, Japan, Netherlands, Singapore, Spain, the United Kingdom and the United States. Global has its shop switched off, so it is a brochure site and isn't a place customers can buy. Could you confirm whether Global belongs in the list?

### 1. Should the dropdown include a Global option?

- **Option A (Ten shopping storefronts plus Global)**: The dropdown lists Belgium, France, Germany, Italy, Japan, Netherlands, Singapore, Spain, the United Kingdom, the United States and Global. A visitor on any other country's site can still get back to the Global site.
- **Option B (Ten shopping storefronts only)**: The dropdown lists only the ten countries where customers can buy. A visitor on the Global site sees a flag with no matching row, and has no way back to Global from the dropdown.

**Why we need a decision**: The ticket says to show only the storefronts Brompton ecommerce operates in, and Global has no shop. The legal reason for the change may or may not cover it.

**Recommended fallback if we need to proceed before a decision**: Option B, which is what the pull request already does. Without a Global option, visitors on the Global site cannot get back to it from the dropdown, so please confirm this is acceptable.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Arrow position**: Settled by the 9 Sep 2026 10:12 comment (v2 mockups, arrow on the right).
- **Hong Kong, Macao, Taiwan**: Not among the 11 channels in `types/storefront/index.ts`, and the Technical Analysis of 15 Sep 2026 says to drop them.
- **Hover highlight**: Styling taken from the mockup, not a product choice.

### Technical Mapping for Each Open Question
- **Question 1 Technical Impact**:
  - **If Option A is chosen**: Trim `assets/storefronts/index.ts` to 11 rows, add a Global row (its link target and an icon are not in the array today), and update `CountrySelector.spec.ts`.
  - **If Option B (current fallback, matching Asitha's 4 Nov 2026 list) is chosen**: Same trim with 10 rows. Add no Global row, so no new icon or link is needed.

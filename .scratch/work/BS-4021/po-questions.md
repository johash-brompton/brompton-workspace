<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-4021`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack. BS-4021 is Technical Debt, so the question goes to the ticket author (Asitha Navaratne) and David Tidy rather than a Product Owner. It contains zero internal variable names or file paths and holds the one Bucket C question that Rungs 1 to 6 could not settle.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
## Questions on scope (BS-4021)

I've compared BS-4021 with the vsf ticket BS-3993, the 8 November security scan of the checkout theme, and how the theme is built and deployed today. The summary and the description point at different amounts of work, so could you confirm which one you want before we write the Technical Analysis?

### 1. Does BS-4021 cover the package upgrades from the scan, or only the move off Node 16?

- **Option A (Build machines only)**: We move the two theme workflows from Node 16 to Node 22 and upgrade the BigCommerce theme upload tool to a version that supports Node 22. The JavaScript customers download at checkout does not change. This matches the description, "workflows still running Node 16.x".
- **Option B (Build machines plus package fixes)**: We also upgrade form-data (P0), axios (P1, used by address autocomplete) and lodash (P1, used across cart, product and account pages). This matches the title and the way BS-3993 handles vsf, but it changes code that runs in customers' browsers and needs a regression pass on cart, product, account and address entry.

**Why we need a decision**: The scan's three findings are about packages, and none of them needs a newer Node, so finishing the Node 16 work does not clear them. We also need to know what counts as done: the workflows running green on Node 22, the scan showing those findings cleared, or both.

**Recommended fallback if we need to proceed before a decision**: We take Option A in BS-4021 and raise the three package upgrades as a separate ticket. That way a problem in the deploy pipeline and a problem at checkout can each be tested and rolled back on their own.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Target Node 22**: Settled by convention: brompton-vsf `36a39ac5` and six SAM stacks on `nodejs22.x` (`.wiki/invariants/runtime-versions.md`). Node 20 is already end of life on 2026-11-16.
- **Stencil CLI version**: Engineering choice between 8.x (`>=18`) and 9.0 to 9.1 (`>=20`), settled by a Node 22 branch run. 7.1.0 declares Node `>=16 <19`, npm `>=8 <10` (npm registry, 2026-11-16).
- **Trivy job, Teams card step, workflow examples, `stencil-utils`, README**: None of these runs on Node 16 or affects customers (`trivy.yml:137-168`, `pull_request_push_bigcommerce.yml:107-140`, `README.md:115-117` @ `273d9693`).
- **Sub-ask, not in the fence**: which report flagged "Node 16 vulnerabilities" (GitHub Actions notice, sec-baseline, or a CVE). Ask Asitha in refinement; Trivy's filesystem scan cannot see a workflow's Node runtime.

### Technical Mapping for Each Open Question
- **Question 1 Technical Impact**:
  - **If Option A is chosen (fallback)**: Touch `.github/workflows/pull_request_review.yml:18,38` and `.github/workflows/pull_request_push_bigcommerce.yml:69,88` @ `273d9693`. No product source or locking test changes; `grunt check` (ESLint plus Jest 27 under jsdom, `jest.config.js`) runs on Node 22 as the regression check. DevOps approval needed for the push workflow (owned).
  - **If Option B is chosen**: Option A plus `package.json` (`axios`, `lodash`) and `package-lock.json` (`form-data` refresh, shared path, same registry host). Runtime importers: `assets/js/theme/api.js`, `assets/js/theme/custom/address-autocomplete/places-api.js` (axios) and 13 lodash importers including `cart.js`, `common/product-details.js`, `account.js`. Checkout JS change, so `/technical-analysis` should consider frontier escalation (AGENTS.md §6 condition 3) and the effort grows by the scan's own estimates (1 + 1.5 + 1.5 SP).

# `BS-3892` — Size-Adaptive Jira Technical Analysis (`jira-tech-analysis.md`)

> **Audience**: Product Owner, Delivery Lead, QA, Developers, and optionally HoSE (Three Amigos).
> **Dashboard Copy Block**: Copy the fenced block below into the Jira **Technical Analysis** field (`customfield_11167`).
> **Complexity Tier**: **S** — `1.5` Dev Total SPs (single repository, runtime strings on one shared indexing build).
> **AI Agent Detail**: The full 9-Point implementation spec lives in `agent-tech-spec.md` (not pasted into Jira).

---

## Copy-Ready Block for Jira `Technical Analysis` Field

````markdown
# Technical Analysis — BS-3892: Upgrade the six indexing AWS Lambdas from Node.js 18 to Node.js 22

- **Target Repository**: `brompton-integrations`
- **Verified Against**: `dev` @ `edfdf56`
- **Complexity Tier**: S Concise Change Card
- **Dev Total SPs**: `1.5 SP`
- **Specification Basis**: Confirmed decision, no change. The ten acceptance criteria still describe the Node.js 22 move. Asitha Navaratne's comment on 28 Oct 2026 says the jobs would not need it, and Kamil Stepien archived the ticket on 2 Nov 2026.

---

## Summary and approach

Shoppers keep the same product and stock search results on both outcomes.

**Decision**: The six indexing jobs stay on Node.js 18, because Kamil Stepien archived the ticket. David Tidy did not reply. The sections below apply only if someone reopens the ticket.

Asitha Navaratne wrote on 28 Oct 2026 that these jobs belong to removed Algolia indexing, have been disabled, are not in any AWS environment, and would not need a Node.js 22 update. The acceptance criteria still describe that update, and Kamil replied on 2 Nov 2026 that he would archive the ticket.

An AWS Lambda is a function AWS runs when an event arrives. These jobs call BigCommerce, the commerce platform, and Randem Retail, the system that holds shop stock. Their HTTP client asks for Brotli-compressed replies. Brotli is a compression format in the same family as gzip. Node.js 22 is the line AWS still patches. The six jobs already share one build, so this runtime move covers product updates, stock updates, the nightly product sync, out-of-stock processing, and both file loaders.

## What we will change

- If the ticket is reopened and the acceptance criteria are confirmed, the six jobs and their two shared layers run and build on Node.js 22. Handlers, the product queue, the web addresses, the nightly schedule, and the file prefixes stay as they are.
- The indexing package would then declare Node.js 22 as the version it supports. The HTTP client and the supporting libraries stay on the versions they use today, matching the inventory jobs that already run on Node.js 22.
- Today, leave the indexing jobs unchanged.

## How we will check it, and the estimate

- **Check**: These checks apply only if the ticket is reopened and the upgrade confirmed. On a machine running Node.js 22, run the existing indexing unit tests and the linter, then build the indexing application in its container. The new runtime test fails while any of the six jobs or either shared layer still names Node.js 18.
- After the UAT deploy, open CloudWatch, AWS's log service, for each of the six jobs and confirm the startup line is the Node.js 22 runtime. Confirm one product update from BigCommerce, one stock update from Randem Retail, one nightly sync, and one out-of-stock run still complete.
- A development deploy can succeed while these six jobs stay absent, because that environment skips creating them. Read the logs in UAT. The startup line names the Node.js 22 runtime and does not print the patch number, so an engineer with AWS access still confirms the running build is 22.23.4 or later.
- **Dev Total SPs**: `1.5 SP`. The work is the runtime line on one shared build, the package's declared Node version, and a test that reads those settings. BS-3430 (1.0 SP — grid position for a list-page component) is the smaller finished anchor. BS-1461 (1.5 SP — booking option label and English value) is the same total: a contained string change with tests and no new page.
````

---

## Dev Total SPs Calculation & Benchmark Breakdown (Do Not Paste into Jira)

> Brompton rule: **`1.0 SP` ≈ 4 hours** of tracked coding, unit tests, story testing, and PR creation. Sprint capacity is approximately **9 SP** per developer per 2-week sprint.

| Factor | Value (SP) | Evidence |
| :--- | :--- | :--- |
| Base Scope (`baseScopeSp`) | `1.5` | Three files (`indexing/template.yaml`, `package.json`, `package-lock.json`) plus one new test that reads the runtime strings. The edit is the ten `nodejs18.x` tokens and two engine fields. Handlers do not change, so this stays under the 2.0 band for moderate logic. |
| UI / Styling / SDK (`uiAndSdkSp`) | `0.0` | No shopper screen, stylesheet, or browser SDK. |
| CMS / External (`cmsAndExternalSp`) | `0.0` | BigCommerce, Randem Retail, and the search index keep their current calls. No new content field or API token. |
| SSR / Blast Radius (`ssrAndBlastRadiusSp`) | `0.0` | The shared build is private to the indexing stack. Storefront render state and checkout are untouched. |
| **Total → Tier** | **`1.5` → `S`** | |

- **Why this size**: If the ticket is reopened and the upgrade confirmed, a developer changes the runtime line, proves the existing suite on Node.js 22, and leaves the UAT log check to the deploy. The patch confirmation in AWS is part of story testing, and it does not add a second code change. The decision today edits no file and adds no points.
- **Sizing comparisons**: `BS-3430 (1.0 SP — grid position for a list-page component)` is the smaller finished anchor for a contained change plus a test. `BS-1461 (1.5 SP — booking option label and English value)` is the same total: strings and tests, with no new page. There is no finished Lambda-runtime story in this sizing set. The inventory stack and SEO pull request 508 supply the copy-from pattern, while the size comparison stays with the two finished stories above.
- **AI Agent Spec**: `.scratch/work/BS-3892/agent-tech-spec.md`

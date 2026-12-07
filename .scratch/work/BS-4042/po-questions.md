<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-4042`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-4042. It waits only on the earlier security upgrade BS-4037 reaching the main branch, and DevOps hears about the lockfile change when the pull request opens.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Which copies and versions to fix**: Settled by the developer in the grill on 2026-12-07 (D1), from `yarn.lock:4762,4770,10266-10294` @ `8d9d049a` and osv.dev.
- **Two advisories only `minimatch` 11 fixes**: Settled by the developer in the grill on 2026-12-07 (D2). An engineering residual risk, not a customer decision.
- **How to prove nothing breaks**: Settled by the developer in the grill on 2026-12-07 (D3, six gates including `yarn lint`).
- **Customer impact**: None expected. These libraries match file patterns in build, lint and test tooling, and no storefront page, image or checkout path changes.

### Technical Mapping for Each Open Question
- None. No question is open.

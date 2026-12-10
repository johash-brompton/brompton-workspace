<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-4044`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-4044. The upgrade starts once the earlier security upgrade BS-4037 is on the main branch, and DevOps is told about the lockfile change when the pull request opens.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Which `tmp` copies and version to fix**: Settled by the developer in the grill on 2026-12-08 (D1), from `yarn.lock:13995,14002` @ `4ba14bd7` and osv.dev.
- **How to prove nothing breaks**: Settled by the developer in the grill on 2026-12-08 (D2, seven gates including the `nuxt start` gzip check).
- **Customer impact**: None expected. `compression` still compresses pages, and `tmp` runs only in build and setup tooling.

### Technical Mapping for Each Open Question
- None. No question is open.

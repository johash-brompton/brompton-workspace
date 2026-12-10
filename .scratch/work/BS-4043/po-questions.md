<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-4043`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-4043. It waits only on the earlier security upgrade BS-4037 reaching the main branch, and DevOps hears about the lockfile change when the pull request opens.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Which copies and versions to fix**: Settled by the developer in the grill on 2026-12-08 (D1), from `yarn.lock:13762,13775,9696` @ `4ba14bd7` and osv.dev.
- **shell-quote moving with launch-editor**: Settled by the developer in the grill on 2026-12-08 (D3). An engineering side effect, not a customer decision.
- **How to prove nothing breaks**: Settled by the developer in the grill on 2026-12-08 (D2, build, Jest, lint, re-scan and four smoke checks).
- **Estimate 2.5 SP against the ticket's 1.5 SP**: Settled by the developer on 2026-12-08 (D5). Product's field is not edited; the difference is stated in `decisions-fyi.md`.
- **Customer impact**: None expected. `svgo` runs during the build and the `launch-editor` route is mounted only in the Nuxt dev server.

### Technical Mapping for Each Open Question
- None. No question is open.

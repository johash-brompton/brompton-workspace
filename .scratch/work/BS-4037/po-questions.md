<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-4037`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-4037. The only outside step is telling DevOps about the lockfile change when the pull request opens.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Which versions to install**: Settled by the developer in the grill on 2026-12-01 (D2), from the npm registry and `yarn.lock:5214`, `:11224`, `:13098` @ `0a1b0d17`.
- **The elliptic advisory with no fix**: Settled by the developer in the grill on 2026-12-01 (D3) from the raw scan `brompton-vsf/.sec-baseline/runs/20261108T162432Z/raw/trivy/trivy.json`. It is an engineering residual risk, not a customer decision.
- **How to prove nothing breaks**: Settled by the developer in the grill on 2026-12-01 (D7, six gates).
- **Customer impact**: None expected. No app code changes, and the static evidence says the libraries are not in the browser bundle.

### Technical Mapping for Each Open Question
- None. No question is open.

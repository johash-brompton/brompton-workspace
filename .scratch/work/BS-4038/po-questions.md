<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- The first four-backtick `markdown` fence is the Product Owner copy block (the dashboard and `scripts/audit-po-questions.mjs` read it); keep it first and keep its four-backtick wrapper
- `**Option A (...)**` and `**Option B (...)**` labels inside that fence (`audit-po-questions.mjs` detects them)
-->
# `BS-4038`: Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1 to 6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-4038. It waits only on BS-4037 reaching the development branch, because both change the same dependency file.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)
- **Refresh express or pin around it**: Settled by the developer in the grill on 2026-12-01 (D1), from `yarn.lock:6968-6993` @ `0a1b0d17` and the npm registry (`express@4.22.3` dependencies). Option B is the ticket's own proposed fix.
- **The body-parser pin**: Settled by the developer in the grill on 2026-12-01 (D2), from `package.json:111` and `yarn.lock:6975` @ `0a1b0d17`.
- **Express and qs findings outside the three units**: Settled by the developer in the grill on 2026-12-01 (D3). They are engineering residual risk with a follow-up ticket, not a customer decision.
- **How to prove nothing breaks**: Settled by the developer in the grill on 2026-12-01 (D4, seven gates).
- **Customer impact**: None expected. The change is two `resolutions` lines and a lockfile refresh in the API middleware; no app code, page or copy changes.

### Technical Mapping for Each Open Question
- None. No question is open.

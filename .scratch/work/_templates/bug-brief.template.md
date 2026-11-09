<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `<TICKET-ID>`: `<Story Title>` (Bug Triage & Probable RCA Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `<BLOCKED_ON_PO | READY_FOR_TECH_SPEC | READY_TO_IMPLEMENT | CLOSED>` (`<X>` GREEN / `<Y>` RED)
> **Type**: `BUG` | **Severity**: `<CRITICAL | HIGH | MEDIUM | LOW>` | **Priority**: `<P1 | P2 | P3 | P4>` | **RCA Confidence**: `<HIGH | MEDIUM | LOW>`
> **Disposition**: `<Immediate Fix | Schedule in Sprint | Await QA/PO Clarification | Close with Rationale (Duplicate / By Design)>`
> **Jira**: [`<TICKET-ID>`](https://brompton.atlassian.net/browse/<TICKET-ID>) | **Parent Epic**: [`<EPIC-ID>`](https://brompton.atlassian.net/browse/<EPIC-ID>)
> **Verified Codebase**: `<repo>` branch `<branch>` @ `<commit-sha>` (`YYYY-MM-DD`)

---

## 1. Plain-English Bug Walkthrough & Probable Root Cause Analysis (RCA)

### 1.1 Intake Summary & Observed Symptom vs. Expected Behavior
*Connected plain-English summary of what the customer/QA reported. Preserve raw evidence (steps, status codes, error messages) alongside the narrative. Note Environment / Storefront (among the 11 markets), Device/Browser, Build, Reproducibility, and Duplicate Check result. Redact any PII or secrets before pasting logs.*

| Field | Value |
| :--- | :--- |
| **Observed Symptom** | ... |
| **Expected Behavior** | ... |
| **Actual Behavior** | ... |
| **Environment / Storefront** | ... |
| **Reproducibility** | Always / Intermittent / Once |
| **Duplicate Check** | None / Possible duplicate of `BS-XXXX` (why) |
| **Failure Source** | Application Defect / External API / Env-Config / Data-CMS / Test-Flaky / Duplicate-ByDesign |
| **Defect Category** | Functional / UI / SSR-Hydration / Performance / Security-PII / Regression |

### 1.2 Causal Chain: From Symptom to Probable Root Cause
*Connected cause-and-effect walkthrough from what the user saw to the candidate code path, with exact file and line citations.*

```mermaid
flowchart TD
    Symptom["Observed Symptom"] --> Signal["Intermediate Signal (UI / Composable / Middleware)"]
    Signal --> Candidate["Probable Root Cause (file:lines)"]
    Candidate --> Verify["Next Verification Step"]
```

#### Key Culprit / Related Code Snippets
*Embed 1 to 3 exact code blocks, each with its file path and line numbers.*

```typescript
// Exact file path and line numbers: e.g. brompton-vsf/composables/...
```

### 1.3 RCA Hypothesis Table

> **Epistemic Rule**: The Probable Root Cause is a **hypothesis** until the Next Verification Step passes. Do not state it as confirmed fact at Medium/Low confidence.

| Field | Content |
| :--- | :--- |
| **Probable Root Cause Hypothesis** | ... |
| **Confidence** | `HIGH` / `MEDIUM` / `LOW` |
| **Supporting Evidence** | Code citations, logs, HTTP status, git blame / recent change |
| **Alternative Hypotheses** | 1. ... 2. ... |
| **Next Verification Step** | The first row of the ranked table below: the cheapest check that could prove a hypothesis wrong |

**Ranked hypotheses (cheapest check first).** Every hypothesis above, the probable one included, gets one row. Each says what observation would prove it wrong, so a failed check removes it instead of leaving it "less likely".

| Rank | Hypothesis | Proved wrong if | How to check | Cost |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ... | <the observation that rules it out> | <read a line at a SHA, a unit test, a local URL, a Postman request, a config or env value> | `minutes` / `hour` / `needs QA or an environment` |

---

## 2. How to Defend This Triage & Fix Plan

### 2.1 Your 30-Second Triage Pitch (Classification, Severity vs. Priority & Disposition)
- **Point 1 (What is broken & where)**: ...
- **Point 2 (Severity vs. Priority, kept separate)**: Severity = ... because ...; Priority = ... because ...
- **Point 3 (Disposition & blockers)**: Immediate Fix / Schedule / Await clarification / Close, and why

### 2.2 Why This Fix Is the Simplest Surgical Path (Ponytail Ladder & Invariants)
- **What we reuse**: ...
- **Alternative we rejected & why**: ...
- **System invariants protected**: ...

### 2.3 Likely Questions in Triage / Standup & Your Ready Answers
1. **Q: *"<Likely question from Tech Lead or Senior Dev>"***
   - **Your Answer**: *"<Crisp answer backed by file/line evidence>"*
2. **Q: *"<Likely question from Product Owner or QA>"***
   - **Your Answer**: *"<Plain-English customer impact, severity/priority rationale, and fallback>"*

---

## 3. Root Cause Verification & Fix Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Observed Failure / Scenario**: Literal Jira/QA wording.
> - **Codebase Reality & Root Cause**: Verified behavior at `<commit-sha>` + candidate cause.
> - **Proposed Fix / Fallback**: Provisional until verification / Product confirms.

| # | Observed Failure / Scenario | Codebase Reality & Root Cause | Fix Feasibility & Confidence | Blast Radius & Shared Callers | Proposed Fix / Fallback | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG1** | ... | ... | ... | ... | ... | `GREEN` / `RED` |
| **BUG2** | ... | ... | ... | ... | ... | `GREEN` / `RED` |

---

## 4. 3-Bucket Bug Triage & Disposition Summary

### Bucket A: Confirmed & Reproducible in Code (No QA/PO Blockers)
- **Settled Item 1**: *Explanation + code citation / git history evidence. Ready for Fix Plan.*

### Bucket B: Missing Evidence, Environment, or Upstream Constraints (Escalated in `po-questions.md`)
- **Gap 1**: *What evidence or vendor/env detail is missing + recommended defensive fallback.*

### Bucket C: Product Behavior / Priority Decisions Needed (Escalated in `po-questions.md`)
- **Conflict 1**: *Reading A vs. Reading B (bug vs. intended behavior / priority trade-off) + recommended default.*

---

## 5. DevOps Handoff
<!-- Keep this section only when `node scripts/devops-ownership.mjs check <repo> <path>...` matched a planned file (.wiki/invariants/devops-ownership.md). Delete it otherwise. It mirrors manifest.json `devops`. -->
| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `<repo>` | `<repo-relative path>` | owned or shared | `<glob>` | <What changes there and why, in one sentence.> |

*One short paragraph: who at DevOps is asked, what they approve (owned) or are told (shared), and what this ticket does while it waits. When every planned file is owned, say that DevOps does the change and point to `devops-handoff.md`. Say "provisional map" while the map has no `confirmedBy`.*

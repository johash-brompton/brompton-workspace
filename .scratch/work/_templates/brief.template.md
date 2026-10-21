# `<TICKET-ID>` — `<Story Title>` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `<BLOCKED_ON_PO | READY_FOR_TECH_SPEC | READY_TO_IMPLEMENT>` (`<X>` GREEN / `<Y>` RED Requirements)
> **Jira**: [`<TICKET-ID>`](https://brompton.atlassian.net/browse/<TICKET-ID>) | **Parent Epic**: [`<EPIC-ID>`](https://brompton.atlassian.net/browse/<EPIC-ID>)
> **Verified Codebase**: `<repo>` branch `<branch>` @ `<commit-sha>` (`YYYY-MM-DD`)

---

## 1. Plain-English Colleague Walkthrough (Zero Manual File-Hunting)

### 1.1 What the Ticket Asks For (Customer & Business Goal)
*Connected plain-English explanation of what the customer experiences and what part of the journey this story owns. Define any Brompton/platform terms on first mention.*

### 1.2 How the Website Works Today (Codebase Reality)
*Connected cause-and-effect walkthrough of how `brompton-vsf` / `brompton-cornerstone` / `brompton-integrations` handles this today, with exact file and line citations.*

```mermaid
flowchart LR
    A["Step 1: Trigger / Page Load"] --> B["Step 2: Composable / State"]
    B --> C["Step 3: API / Helper Filter"]
    C --> D["Step 4: Rendered UI"]
```

#### Key Existing Code Snippets
*Embed the 1–3 exact code blocks from the repository so you never have to hunt through files manually.*

```typescript
// Exact file path and line numbers: e.g. brompton-vsf/composables/...
```

---

## 2. How to Defend This in Refinement (Your 3-Minute Mental Model)

### 2.1 Your 30-Second Pitch to the Team
- **Point 1 (What already exists)**: ...
- **Point 2 (What we are changing surgically)**: ...
- **Point 3 (What is blocked or needs PO confirmation)**: ...

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)
- **What we reuse**: ...
- **Alternative we rejected & why**: ...
- **System invariants protected**: ...

### 2.3 Likely Questions in Refinement & Your Ready Answers
1. **Q: *"<Likely question from Tech Lead or Senior Dev>"***
   - **Your Answer**: *"<Crisp, authoritative answer backed by exact file/line evidence>"*
2. **Q: *"<Likely question from Product Owner>"***
   - **Your Answer**: *"<Plain-English answer explaining customer impact and fallback>"*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior (Literal AC)**: Exact story wording.
> - **Current Codebase Reality**: Verified behavior at `<commit-sha>`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | ... | ... | ... | ... | ... | `GREEN` / `RED` |
| **AC2** | ... | ... | ... | ... | ... | `GREEN` / `RED` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A — Straightforward & Settled (Silently Resolved — Do Not Ask PO)
- **Settled Item 1**: *Explanation + exact Jira field edit timestamp / comment / code citation.*

### Bucket B — Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Gap 1**: *Why the current API cannot do what the literal AC states + our recommended plain-English fallback.*

### Bucket C — True Business / Customer Contradictions (Escalated in `po-questions.md`)
- **Conflict 1**: *Reading A vs. Reading B + our recommended default.*

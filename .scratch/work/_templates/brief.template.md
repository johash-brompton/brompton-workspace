<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell. A third header starting `Design` (the prototype column) makes rows 8 cells; Status stays last
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 5. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `<TICKET-ID>`: `<Story Title>` (Colleague Refinement Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Scout (Read-Only Product Code & Jira; developer grill before the brief)`
> **Status**: `<BLOCKED_ON_PO | READY_FOR_TECH_SPEC | READY_TO_IMPLEMENT | CLOSED>` (`<X>` GREEN / `<Y>` RED Requirements)
> **Jira**: [`<TICKET-ID>`](https://brompton.atlassian.net/browse/<TICKET-ID>) | **Parent Epic**: [`<EPIC-ID>`](https://brompton.atlassian.net/browse/<EPIC-ID>)
> **Verified Codebase**: `<repo>` branch `<branch>` @ `<commit-sha>` (`YYYY-MM-DD`)
> **Design Source**: prototype v`<version>` @ `<content hash>`, linked on the epic `<YYYY-MM-DD HH:MM>` ([inventory](../<EPIC-ID>/design-inventory-v<version>.md)) | or `None linked`

---

## 1. Plain-English Colleague Walkthrough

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
*Embed 1 to 3 exact code blocks from the repository, each with its file path and line numbers.*

```typescript
// Exact file path and line numbers: e.g. brompton-vsf/composables/...
```

---

## 2. How to Defend This in Refinement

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
> - **Requested Behavior (Literal AC)**: Exact story wording, with the time the AC was saved when it matters.
> - **Design (prototype v`<version>`, indicative)**: What the current prototype shows for this row, copied from the design inventory (label, required or optional, copy). The AC is the requirement; the prototype only guides layout, order and flow where the AC is silent. Where the two differ, the developer decides in the grill (default: the AC wins) and the Working Fallback cell says `Decided by developer in grill, <date>`. The row turns `RED` with a Bucket B or C question only when the developer said Product must decide. Write `Not shown` when the prototype has no such element.
> - **Current Codebase Reality**: Verified behavior at `<commit-sha>`.
> - **Working Fallback / Colleague Recommendation**: Provisional engineering approach until Product confirms.

| # | Requested Behavior (Literal AC) | Design (prototype v`<version>`) | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AC1** | ... | ... | ... | ... | ... | ... | `GREEN` / `RED` |
| **D1** | *(no AC; the design shows it)* | ... | ... | ... | ... | *Build as indicative or leave out: decided by developer in grill, <date>* | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled
- **Settled Item 1**: *Explanation + exact Jira field edit timestamp / comment / code citation. A claim reused from a sibling brief also cites the original source you re-read (Jira field, inventory row, or code line).*
- **Grill Decision 1**: *What the AC and the prototype (indicative) each show, what the developer chose, and "Decided by developer in grill, <date>" with the `grill-log.md` decision ID.*

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)
- **Gap 1**: *Why the current API cannot do what the literal AC states + our recommended plain-English fallback.*

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)
- **Conflict 1**: *Reading A vs. Reading B + our recommended default.*

---

## 5. DevOps Handoff
<!-- Keep this section only when `node scripts/devops-ownership.mjs check <repo> <path>...` matched a planned file (.wiki/invariants/devops-ownership.md). Delete it otherwise. It mirrors manifest.json `devops`. -->
| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `<repo>` | `<repo-relative path>` | owned or shared | `<glob>` | <What changes there and why, in one sentence.> |

*One short paragraph: who at DevOps is asked, what they approve (owned) or are told (shared), and what this ticket does while it waits. When every planned file is owned, say that DevOps does the change and point to `devops-handoff.md`. Say "provisional map" while the map has no `confirmedBy`.*

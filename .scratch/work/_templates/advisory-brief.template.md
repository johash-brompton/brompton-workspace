<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
- An optional `## 6. DevOps Handoff` (table + one paragraph) when a planned file is DevOps-owned or shared; it renders with the trailing sections and its prose is humanized
-->
# `<TICKET-ID>`: `<Advisory Title>` (Security Advisory Exposure Brief)

> **🎯 Model Fit**: `Tier Deep` | **Operating Mode**: `Scout (Read-Only Product Code & Jira)`
> **Status**: `<BLOCKED_ON_PO | READY_FOR_TECH_SPEC | READY_TO_IMPLEMENT | CLOSED>` (`<X>` GREEN / `<Y>` RED)
> **Type**: `SECURITY` | **Severity**: `<CRITICAL | HIGH | MEDIUM | LOW>` | **Priority**: `<P1 | P2 | P3 | P4>` | **Exposure Confidence**: `<HIGH | MEDIUM | LOW>`
> **Advisory**: [`<CVE-ID or advisory ID>`](<advisory URL>) | **Affected**: `<package or runtime>` `<affected versions>` | **Fixed in**: `<fixed versions>`
> **Verified Codebase**: `<repo>` local `HEAD` @ `<sha>`, `origin/dev` @ `<sha>` (`YYYY-MM-DD`), one line per repository

---

## 1. Plain-English Exposure Walkthrough

### 1.1 Advisory Intake: What Is Vulnerable and When It Triggers
*Connected plain-English summary of the advisory: the affected component, the trigger condition an attacker needs, and the impact if it fires. Quote the advisory's own severity separately from our rating.*

### 1.2 Exposure Path: Can the Trigger Reach Our Code
*Walk from the outside world to the vulnerable call. Name who can send the input (customer browser, partner API, CMS webhook, internal job) and which code path accepts it, with exact file and line citations at `origin/dev`.*

```mermaid
flowchart TD
    Source["Input source"] --> Entry["Entry point (file:lines)"]
    Entry --> Vulnerable["Vulnerable call or runtime"]
    Vulnerable --> Impact["Customer or system effect"]
```

### 1.3 Runtime and Dependency Inventory
*Read every row from `origin/dev`, not the graph (`AGENTS.md` §2 rule 8). Use `git show origin/dev:<path>` when the local branch is behind.*

| Repository | Runtime source (`Dockerfile*`, SAM `template.yaml` `Runtime`, workflow `node-version`, `engines`) | Dependency source (`package.json` `dependencies` / `resolutions`, `yarn.lock`, `package-lock.json`) | Resolved version | Affected? |
| :--- | :--- | :--- | :--- | :--- |
| `brompton-vsf` | ... | ... | ... | Yes / No / Unknown |
| `brompton-cornerstone` | ... | ... | ... | Yes / No / Unknown |
| `brompton-integrations` | ... | ... | ... | Yes / No / Unknown |

---

## 2. How to Defend This Exposure Assessment

### 2.1 Your 30-Second Exposure Pitch
- **Point 1 (Where we are exposed)**: ...
- **Point 2 (Severity vs. Priority, kept separate)**: Severity = ... because ...; Priority = ... because ...
- **Point 3 (Remediation and blockers)**: ...

### 2.2 Why This Remediation Is the Smallest Safe Change
- **What we reuse**: ...
- **Alternative we rejected & why**: ...
- **System invariants protected**: ...

### 2.3 Likely Questions from Security, Delivery, or the Tech Lead & Your Ready Answers
1. **Q: *"<Are we actually exposed?>"***
   - **Your Answer**: *"<Answer backed by the inventory rows and the exposure path>"*
2. **Q: *"<How urgent is this and what does it cost?>"***
   - **Your Answer**: *"<Severity and priority rationale, effort, and fallback>"*

---

## 3. Exposure & Remediation Matrix

> **Epistemic Separation Rule**:
> - **Advisory Claim**: Literal advisory wording.
> - **Codebase Reality**: Verified runtime, dependency, and call path at `origin/dev` `<sha>`.
> - **Remediation / Fallback**: Provisional until the verification step passes.

| # | Repository / Component | Advisory Claim | Codebase Reality (runtime, dependency, path) | Exposure & Confidence | Remediation / Fallback | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC1** | ... | ... | ... | ... | ... | `GREEN` / `RED` |
| **SEC2** | ... | ... | ... | ... | ... | `GREEN` / `RED` |

---

## 4. 3-Bucket Exposure Triage Summary

### Bucket A: Confirmed in Code (Not Exposed, or Exposed with a Clear Fix)
- **Settled Item 1**: *Explanation + `origin/dev` citation.*

### Bucket B: Missing Access or Evidence (Escalated in `po-questions.md`)
- **Gap 1**: *Which deployed runtime, account, or log we cannot see from the repositories, who holds it, and the defensive fallback.*

### Bucket C: Priority or Risk-Acceptance Decisions Needed (Escalated in `po-questions.md`)
- **Conflict 1**: *Option A vs. Option B (for example, upgrade now vs. accept risk until a planned migration) + recommended default.*

---

## 5. Verification Steps
*Each step names the command or console check, who can run it, and what result confirms or clears the exposure. Examples: `node --version` inside the deployed container, the Lambda runtime shown in the AWS console, `yarn why <package>` at `origin/dev`.*

---

## 6. DevOps Handoff
<!-- Keep this section only when `node scripts/devops-ownership.mjs check <repo> <path>...` matched a planned file (.wiki/invariants/devops-ownership.md). Delete it otherwise. It mirrors manifest.json `devops`. -->
| Repo | Path | Level | Rule | What DevOps needs to know |
| :--- | :--- | :--- | :--- | :--- |
| `<repo>` | `<repo-relative path>` | owned or shared | `<glob>` | <What changes there and why, in one sentence.> |

*One short paragraph: who at DevOps is asked, what they approve (owned) or are told (shared), and what this ticket does while it waits. When every planned file is owned, say that DevOps does the change and point to `devops-handoff.md`. Say "provisional map" while the map has no `confirmedBy`.*

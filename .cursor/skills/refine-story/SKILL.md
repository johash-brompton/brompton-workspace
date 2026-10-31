---
name: refine-story
description: Runs Co-BA Dev Refinement in Scout Mode for a Jira story or epic. Performs silent codebase/wiki recon, applies the Ponytail 7-Rung Resolution Ladder and 3-Bucket Scenario Triage, and generates dashboard-ready artifacts (.scratch/work/<TICKET-ID>/manifest.json, brief.md with "How to Defend This in Refinement", and copy-ready po-questions.md). Use when the user invokes /refine, /refine-story, or asks to refine, triage, or prepare PO questions for a Jira ticket.
---

# `/refine` — Co-BA Dev Refinement & Question Triage Skill

Executes Brompton's no-BA **Dev Refinement** workflow in **Scout Mode** (100% read-only on product repos and Jira). Eliminates trivial questions using the **Ponytail 7-Rung Resolution Ladder**, explains the ticket in connected plain English, equips the developer with a **"How to Defend This in Refinement"** mental model, and outputs copy-ready Product Owner questions only for genuine feasibility or business conflicts.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single Story Refinement**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code & Jira)`
- **Multi-Story / Epic Refinement**: `🎯 Model Fit: Tier Deep | Operating Mode: Scout (Read-Only Product Code & Jira)`
- **Frontier Escalation Check**: If refining a 10+ story Epic or cross-repo checkout/payment flow, display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: High cross-system/epic complexity detected. Use the largest available model.`

## 2. Refinement Execution Checklist

Copy and track this checklist:
```markdown
- [ ] Step 0 (Jira Drift Gate): If `.scratch/work/<TICKET-ID>/` already holds refined artifacts, STOP regenerating. Check `manifest.json` `jiraSync.stale` (or run `node dashboard/jira-sync.mjs check <TICKET-ID>`). When Jira changed, show the alert and route to `/sync-ticket <TICKET-ID>` instead of rebuilding from scratch.
- [ ] Step 1: Read Jira ticket, parent Epic (`Feature Descriptions` vs `Story Description`), edit history timestamps, and comments (Read-Only)
- [ ] Step 2: Consult `.wiki/INDEX.md`, then delegate recon to the `codebase-navigator` subagent (`AGENTS.md` §2 rule 8; Graphify query first when `.wiki/` lacks the file and lines) + JIT file-back to `.wiki/`
- [ ] Step 3: Delegate to the `ba-refinement-analyst` subagent (`AGENTS.md` §2 rule 8) for the 7-Rung Resolution Ladder & 3-Bucket Scenario Triage
- [ ] Step 4: Write `.scratch/work/<TICKET-ID>/brief.md` (using `_templates/brief.template.md`), then run the Humanizer pass on the prose of sections 1, 2, and 4
- [ ] Step 5: Write `.scratch/work/<TICKET-ID>/po-questions.md` (using `_templates/po-questions.template.md`), then run the Humanizer pass on the copy fence only
- [ ] Step 6: Write/Update `.scratch/work/<TICKET-ID>/manifest.json` (using `_templates/manifest.schema.json`), including `openPoQuestionsCount`. Artifact paths are workspace-relative (`.scratch/work/<TICKET-ID>/brief.md`), never a bare file name
- [ ] Step 6b: Run `node scripts/audit-po-questions.mjs <TICKET-ID>` and resolve every error before the Jira baseline
- [ ] Step 7: Baseline the Jira state: run `node dashboard/jira-sync.mjs ack <TICKET-ID>` so later edits and comments raise a notification (requires Cursor CLI + read-only Atlassian MCP; if unavailable, say so in the report)
```

---

## 3. Strict 3-Bucket Triage Rules (No Random Questions!)

Before placing any question in `po-questions.md`, pass every ambiguity through the **Ponytail 7-Rung Resolution Ladder**:

1. **Bucket A — Straightforward & Auto-Resolved (DO NOT ASK PO)**:
   - Resolved by newer Jira field edits (e.g., `Feature Descriptions` dropping an assumption, or a struck-through scenario on a child story), explicit Epic out-of-scope rules overriding prototype leftovers, or existing Brompton codebase conventions.
   - Record these in `brief.md` under **"Bucket A: Straightforward & Settled — No PO Action Needed"** with exact timestamps and code citations so the developer can answer if anyone asks in refinement.
2. **Bucket B — Technical Feasibility / Code Reality Mismatch (ASK PO WITH FALLBACK)**:
   - The story assumes an API, field, or write-back capability that does not exist (e.g., `BS-3799` assuming a country-wide Salesforce store API when `brompton-vsf` calls Randem `GET /distance/nearby` with a 300-mile radius, or assuming the website can write missing store emails back to Salesforce).
   - Mark the requirement `RED` in `brief.md`, explain the code reality in plain English, and draft a non-technical question + **Recommended Fallback** in `po-questions.md`.
3. **Bucket C — True Business / Customer Experience Contradiction (ASK PO AS EITHER/OR)**:
   - Two active requirements conflict on customer experience (e.g., `BS-3800` AC2 changing `/find-a-store` sorting vs. the story note saved the same minute saying *"This should not change current store finder behaviour"*).
   - Mark the requirement `RED` in `brief.md` and draft a crisp **Reading A vs. Reading B** question + **Recommended Fallback** in `po-questions.md`.

---

## 4. Mandatory Deliverables in `.scratch/work/<TICKET-ID>/`

Always read the templates in `.scratch/work/_templates/` first and generate:
1. **`brief.md`**:
   - Plain-English Colleague Walkthrough (zero unexplained jargon, no telegraphic fragments).
   - Embedded Mermaid flow diagram + key existing code snippets (no manual file hunting required).
   - **"How to Defend This in Refinement" (3-Minute Mental Model)**: Core pitch, why this surgical approach beats alternatives, system invariants protected, and ready answers to likely senior dev/PO questions.
   - **Requirements Feasibility & Blast-Radius Matrix** (`GREEN` vs `RED` status per AC, keeping Requested Behavior, Code Reality, and Working Fallbacks strictly separated).
   - **Bucket A Settled Log** (with Jira edit timestamp & code evidence).
2. **`po-questions.md`**:
   - A fenced `markdown` copy-paste block containing **only** Bucket B and Bucket C questions written in clear, customer-focused plain English (zero code filenames or internal jargon).
   - A separate **Internal Engineering Notes & Recommended Fallbacks (Do Not Copy to Jira)** section below the fenced block.
3. **`manifest.json`**:
   - Valid JSON matching `.scratch/work/_templates/manifest.schema.json` with `workflowStage` (`BLOCKED_ON_PO` if any row is `RED`, or `READY_FOR_TECH_SPEC` if all rows are `GREEN`).
   - For **child stories** under an Epic, also populate chronological hierarchy fields used by the dashboard Ticket Panel tree and Epic/UML Map:
     - `implementationOrder` (1-based build step within the parent Epic)
     - `implementationPhase` (human-readable wave label, e.g. `Wave 1: Foundation, Config & Store Feed`)
     - `dependsOn` (array of prerequisite `BS-XXXX` IDs)
     - `umlLayer` (one of `entry-points` | `page-form` | `composables-services` | `integrations` | `analytics-config`)
   - For **Epic** tickets, also populate `epicRoadmap`: an ordered array of all child stories (including those not yet scaffolded under `.scratch/work/`) with `ticketId`, `title`, `implementationOrder`, `implementationPhase`, `dependsOn`, `umlLayer`, and `statusColor` (`GREEN`/`RED`). The local dashboard merges this roadmap with scaffolded child manifests so future Epics get the same hierarchical sidebar and diagram without hardcoded ticket IDs.

---

## 5. Humanizer pass (embedded, scoped)

After the draft is written, read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md`, then rewrite in embedded mode. Return only the final text. The overrides win when a pattern conflicts with a Brompton rule.

- **`brief.md` prose in sections 1, 2, and 4**: the walkthrough paragraphs, the three pitch points, the reuse / rejected-alternative / invariants lines, the ready answers, and the Bucket bullets. Keep every `##` and `###` heading exactly (`## 1.` to `## 4.`, `### 2.1`–`### 2.3`, `### Bucket A`–`### Bucket C`). Do not touch section 3, code blocks, or Mermaid.
- **`po-questions.md` copy fence only**: the opening paragraph, each option, the decision paragraph, and the fallback. Keep the four-backtick fence, the bold template labels, and the internal evidence section unchanged. When no question is open, replace the whole fence with one or two plain sentences (see `brompton-overrides.md` override 12). Do not add a heading, a list, or a confirmation comment. Save `openPoQuestionsCount` first, then `node scripts/audit-po-questions.mjs <TICKET-ID>` checks that fence.

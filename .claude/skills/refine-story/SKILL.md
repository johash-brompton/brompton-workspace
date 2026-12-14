---
name: refine-story
description: Runs Co-BA Dev Refinement in Scout Mode for a Jira story or epic. Performs silent codebase/wiki recon, applies the Ponytail 7-Rung Resolution Ladder and 3-Bucket Scenario Triage, grills the developer one question at a time on acceptance-criteria-vs-prototype mismatches and other open decisions, and generates dashboard-ready artifacts (.scratch/work/<TICKET-ID>/manifest.json, brief.md with "How to Defend This in Refinement", and copy-ready po-questions.md). Use when the user invokes /refine, /refine-story, or asks to refine, triage, or prepare PO questions for a Jira ticket.
---

# `/refine-story` — Co-BA Dev Refinement & Question Triage Skill

Executes Brompton's no-BA **Dev Refinement** workflow in **Scout Mode** (100% read-only on product repos and Jira). Eliminates trivial questions using the **Ponytail 7-Rung Resolution Ladder**, explains the ticket in connected plain English, equips the developer with a **"How to Defend This in Refinement"** mental model, and outputs copy-ready Product Owner questions only for genuine feasibility or business conflicts.

## 1. Model Fit & Frontier Escalation Banner
Always output this banner first:
- **Single Story Refinement**: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code & Jira; developer grill before the brief)`
- **Multi-Story / Epic Refinement**: `🎯 Model Fit: Tier Deep | Operating Mode: Scout (Read-Only Product Code & Jira; developer grill before the brief)`
- **Frontier Escalation Check**: If refining a 10+ story Epic or cross-repo checkout/payment flow, display:
  `⚠️ FRONTIER MODEL ESCALATION RECOMMENDED: High cross-system/epic complexity detected. Use the largest available model.`

## 2. Refinement Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0 (Jira Drift Gate): If `.scratch/work/<TICKET-ID>/` already holds refined artifacts, STOP regenerating. Check `manifest.json` `jiraSync.stale` (or run `node dashboard/jira-sync.mjs check <TICKET-ID>`). When Jira changed, or `node scripts/check-contracts.mjs check <TICKET-ID>` reports a sibling change, show the alert and route to `/sync-ticket <TICKET-ID>` instead of rebuilding from scratch. `prototypeSync.stale` is a heads-up, not a stop: name the change in one line, run Step 1b for the version the epic links now, and put the changed screens' differences into the Step 3a grill.
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read Jira ticket, parent Epic (`Feature Descriptions` vs `Story Description`), edit history timestamps, and comments (Read-Only). If `.scratch/work/<TICKET-ID>/grill-log.md` exists from `/grill-ticket`, read it too
- [ ] Step 1b (Design pass, once per epic per prototype version): Find every prototype link in the epic `Feature Descriptions` (`extractPrototypeLinks` in `scripts/check-prototype.mjs`); the newest version is current unless Jira marks it withdrawn. Record from the Feature Descriptions changelog when the epic started linking it. If `.scratch/work/<EPIC-ID>/design-inventory-v<version>.md` exists and its `Content hash` equals `node scripts/check-prototype.mjs hash <url>`, reuse it. Otherwise open the prototype in a browser, click through every screen and state, fetch the HTML for ids and copy, and write the inventory from `_templates/design-inventory.template.md` (fields, labels, required or optional, visible copy, changes from the previous version). Then add this story's rows to its section 3 (differences to discuss with the developer, both timestamps). The prototype is indicative (`02-ba-triage-discipline.mdc`): the inventory records what it shows and decides nothing. No browser available: say so loudly (rule 7), inventory from the fetched HTML, and mark the header `How read: HTML only`. No prototype linked: write `Design Source: None linked` in the brief and skip
- [ ] Step 2: Consult `.wiki/INDEX.md`, then delegate recon to the `codebase-navigator` subagent (`AGENTS.md` §2 rule 8; Graphify query first when `.wiki/` lacks the file and lines) + JIT file-back to `.wiki/`
- [ ] Step 3: Delegate to the `ba-refinement-analyst` subagent (`AGENTS.md` §2 rule 8) for the 7-Rung Resolution Ladder & 3-Bucket Scenario Triage. Pass it the design inventory path from Step 1b. Pass it `grill-log.md` when present: a settled developer decision is not raised again, and a decision routed to Product becomes its Bucket B or C question with the developer's fallback. Ask it to return mismatches with the prototype as a separate list of developer decisions, never as Bucket C
- [ ] Step 3a (Developer grill): Before any document is written, run the developer grill from `.cursor/skills/grill-ticket/SKILL.md` sections 3-6 and 9 on every acceptance-criteria-vs-prototype mismatch (section 3a there; Bloomreach copy differences as one grouped item) and every open decision rungs 1-6 could not settle. Check each candidate against `.wiki/` and the code first and ask only what they leave open. One question per turn, recommended answer first, answers recorded in `grill-log.md`. Headless or bot run: write them as pending (section 3b there) and carry on with the criteria as the requirement
- [ ] Step 3b (DevOps ownership): Run `node scripts/devops-ownership.mjs check <repo> <path>...` on every file the brief plans to change. Each match becomes a row in the brief's `## 5. DevOps Handoff` section and the manifest `devops` block (`.wiki/invariants/devops-ownership.md`). Apply the content rules (`registry-host`, `sam-template-fields`, `new-env-var`) to the planned change, not just the path. Never set `askedOn` or `approvedBy` yourself
- [ ] Step 4: Write `.scratch/work/<TICKET-ID>/brief.md` (using `_templates/brief.template.md`). Each grill answer goes into its matrix row and Bucket A as `Decided by developer in grill, <date>`; anything taken from the prototype where the criteria are silent says `from the prototype (indicative)`. Then run the Humanizer pass on the prose of sections 1, 2, and 4. Every grill decision or Bucket A item that changes what a customer or QA sees beyond the literal AC (a ladder rung-6 default, a code convention, a default applied because Product did not reply) becomes an `acDeviations` row for Step 6 (`V1`, `V2`, ... with the AC line quoted, what is built, direction, who decided and when) and a line in `.scratch/work/<TICKET-ID>/decisions-fyi.md` from `_templates/decisions-fyi.template.md`. Settling it silently is never allowed (`02-ba-triage-discipline.mdc` section 2)
- [ ] Step 5: Write `.scratch/work/<TICKET-ID>/po-questions.md` (using `_templates/po-questions.template.md`), then run the Humanizer pass on the copy fence only
- [ ] Step 6: Write/Update `.scratch/work/<TICKET-ID>/manifest.json` (using `_templates/manifest.schema.json`), including `openPoQuestionsCount`, `acDeviations` (the Step 4 rows, or `[]` when the build follows every criterion as written; never set `riskAcceptedBy`, which only the developer sets, and leave `productConfirmation.ref` null until the developer points you to a Jira comment: copy its id, never infer or invent one) and, when Step 1b ran, `prototype` (`url`, `version`, `linkedOnEpicAt`, `inventory`). Artifact paths are workspace-relative (`.scratch/work/<TICKET-ID>/brief.md`), never a bare file name
- [ ] Step 6b: Run `node scripts/audit-po-questions.mjs <TICKET-ID>`, `node scripts/audit-ac-deviations.mjs <TICKET-ID>`, and `node scripts/audit-prose-tells.mjs <TICKET-ID>`. Resolve every error before the Jira baseline, and read each tell warning
- [ ] Step 7: Baseline the Jira state: run `node dashboard/jira-sync.mjs ack <TICKET-ID>` so later edits and comments raise a notification (requires Cursor CLI + read-only Atlassian MCP; if unavailable, say so in the report). When Step 1b ran, also run `node scripts/check-prototype.mjs ack <TICKET-ID>`: it stores the prototype hash and refuses until the inventory records that hash
```

### Rung 1 reuse needs a source check
The History & Sibling Check (`AGENTS.md` §3, rung 1) may find the answer in a sibling brief. A sibling brief locates evidence; it is not evidence. Before a sibling's claim reaches a requirement row or a Bucket A item, re-read it at the place the sibling took it from (the Jira field and its edit time, the design inventory row, or the code line at the SHA you record) and cite that place. If the sibling cites nothing, or its source now says something else, treat the claim as unknown and climb the ladder again. BS-3812 copied "no message" from BS-3804, and BS-3804 had never opened prototype v1.8, which shows an optional Message field.

---

## 3. Strict 3-Bucket Triage Rules (No Random Questions!)

Before placing any question in `po-questions.md`, pass every ambiguity through the **Ponytail 7-Rung Resolution Ladder**:

1. **Bucket A — Straightforward & Auto-Resolved (DO NOT ASK PO)**:
   - Resolved by newer Jira field edits (e.g., `Feature Descriptions` dropping an assumption, or a struck-through scenario on a child story), or existing Brompton codebase conventions. A developer decision from the Step 3a grill (`Decided by developer in grill, <date>`) is also Bucket A. The prototype is indicative and never a requirement on its own, so a mismatch between it and the AC is never Bucket A, B or C until the developer has decided it in the grill.
   - Record these in `brief.md` under **"Bucket A: Straightforward & Settled — No PO Action Needed"** with exact timestamps and code citations so the developer can answer if anyone asks in refinement.
2. **Bucket B — Technical Feasibility / Code Reality Mismatch (ASK PO WITH FALLBACK)**:
   - The story assumes an API, field, or write-back capability that does not exist (e.g., `BS-3799` assuming a country-wide Salesforce store API when `brompton-vsf` calls Randem `GET /distance/nearby` with a 300-mile radius, or assuming the website can write missing store emails back to Salesforce).
   - Mark the requirement `RED` in `brief.md`, explain the code reality in plain English, and draft a non-technical question + **Recommended Fallback** in `po-questions.md`.
3. **Bucket C — True Business / Customer Experience Contradiction (ASK PO AS EITHER/OR)**:
   - Two active requirements conflict on customer experience (e.g., `BS-3800` AC2 changing `/find-a-store` sorting vs. the story note saved the same minute saying *"This should not change current store finder behaviour"*). A difference between the AC and the prototype is not a Bucket C conflict: `BS-3804`'s AC requires a phone country code that prototype v1.8 leaves out, and the team builds the picker, because the AC wins unless the developer says Product must decide.
   - Mark the requirement `RED` in `brief.md` and draft a crisp **Reading A vs. Reading B** question + **Recommended Fallback** in `po-questions.md`.

---

## 4. Mandatory Deliverables in `.scratch/work/<TICKET-ID>/`

Always read the templates in `.scratch/work/_templates/` first and generate:
1. **`brief.md`**:
   - Plain-English Colleague Walkthrough (zero unexplained jargon, no telegraphic fragments).
   - Embedded Mermaid flow diagram + key existing code snippets (no manual file hunting required).
   - **"How to Defend This in Refinement" (3-Minute Mental Model)**: Core pitch, why this surgical approach beats alternatives, system invariants protected, and ready answers to likely senior dev/PO questions.
   - **Requirements Feasibility & Blast-Radius Matrix** (`GREEN` vs `RED` status per AC, keeping Requested Behavior, Design (prototype vX, indicative), Code Reality, and Working Fallbacks strictly separated). An element the design shows and no AC covers gets its own `D<n>` row with the developer's grill decision (build as indicative, or leave out).
   - **Bucket A Settled Log** (with Jira edit timestamp & code evidence).
2. **`po-questions.md`**:
   - A fenced `markdown` copy-paste block containing **only** Bucket B and Bucket C questions written in clear, customer-focused plain English (zero code filenames or internal jargon).
   - A separate **Internal Engineering Notes & Recommended Fallbacks (Do Not Copy to Jira)** section below the fenced block.
3. **`manifest.json`**:
   - Valid JSON matching `.scratch/work/_templates/manifest.schema.json` with `workflowStage` (`BLOCKED_ON_PO` if any row is `RED`, or `READY_FOR_TECH_SPEC` if all rows are `GREEN`). Before setting `READY_FOR_TECH_SPEC`, run `node scripts/audit-pending-grill.mjs <TICKET-ID> --stage=READY_FOR_TECH_SPEC`. It fails while `grill-log.md` holds a pending item (a headless run's undecided grill questions), so set `BLOCKED_ON_PO` instead and name the pending items in the reply and `brief.md`. If Jira already shows the ticket archived, closed as Won't Do, or resolved without delivery, use `CLOSED` with `closed` (`on`, `by`, `reason`) per `.wiki/invariants/workflow-guardrails.md` (Jira Drift Alerts).
   - For **child stories** under an Epic, also populate chronological hierarchy fields used by the dashboard Ticket Panel tree and Epic/UML Map:
     - `implementationOrder` (1-based build step within the parent Epic)
     - `implementationPhase` (human-readable wave label, e.g. `Wave 1: Foundation, Config & Store Feed`)
     - `dependsOn` (array of prerequisite `BS-XXXX` IDs)
     - `umlLayer` (one of `entry-points` | `page-form` | `composables-services` | `integrations` | `analytics-config`)
   - For **Epic** tickets, also populate `epicRoadmap`: an ordered array of all child stories (including those not yet scaffolded under `.scratch/work/`) with `ticketId`, `title`, `implementationOrder`, `implementationPhase`, `dependsOn`, `umlLayer`, and `statusColor` (`GREEN`/`RED`). The local dashboard merges this roadmap with scaffolded child manifests so future Epics get the same hierarchical sidebar and diagram without hardcoded ticket IDs.

---

## 5. Humanizer pass (embedded, scoped)

Read `.cursor/skills/humanizer/SKILL.md` and `.cursor/skills/humanizer/brompton-overrides.md` before Step 4. What to rewrite in Steps 4 and 5 is set by the scope table in `brompton-overrides.md`; the overrides win on conflict.

- Rewrite each scoped section in embedded mode as soon as you draft it (`brief.md` sections 1, 2, and 4 one at a time, then the `po-questions.md` fence), not in one pass at the end.
- When no question is open, the fence is one or two plain sentences (the zero-question rule in the overrides). Save `openPoQuestionsCount` first, then `node scripts/audit-po-questions.mjs <TICKET-ID>` checks that fence.
- The artifact stays clean. Add one chat line per file: `Humanizer: <file> sections <list>, <n> tells removed (§ids)`.

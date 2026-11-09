---
name: sync-ticket
description: Applies new Jira comments, story edits, and sibling contract changes to an already-refined ticket. Checks for changes (read-only), shows what changed, then surgically updates brief.md, po-questions.md, jira-tech-analysis.md, agent-tech-spec.md, implementation-plan.json and manifest.json, and resets the Jira baseline. Use when the user invokes /sync-ticket, /sync-jira, /refresh-story, clicks "Copy /sync-ticket" in the dashboard notification panel, or asks to bring a ticket up to date with Jira.
---

# `/sync-ticket` — Jira Delta Sync Skill

Brings a ticket that has already been refined (and maybe tech-specced) up to date with Jira after a Product Owner reply or a story edit. It reads Jira, shows the delta, then updates only the documents that the delta touches. Scout Mode: product repositories and Jira stay read-only.

Aliases: `/sync-jira BS-XXXX` | `/refresh-story BS-XXXX`

## 1. Model Fit Banner
The one-line tier banner from rule `00` §4 is `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code & Jira)`; nothing else goes above the delta report.

## 2. How detection works (context)
- Jira is read in two places, both through the Claude Code CLI and the read-only Atlassian MCP. There is no timed check. Each read records the result in `manifest.json` under `jiraSync`: a change sets `jiraSync.stale = true` and lists `jiraSync.pendingChanges`. The read itself never edits the markdown documents.
- **Auto-sync** (`dashboard/auto-sync.mjs`) runs when the dashboard starts and whenever someone clicks **Sync now** in the notification bell. A cheap probe finds tickets that moved, a confirm read flags them, and then this skill runs unattended (Mode 3) on tickets with a real requirement, epic, or contract change. Status-only changes and comment chatter are cleared first, without an agent. `JIRA_AUTO_SYNC=off` in `.env` skips only the startup run; Sync now still works.
- **One-ticket check** from the shell: `node dashboard/jira-sync.mjs check BS-XXXX` reads that ticket now. It is the live drift gate the other skills run.
- **Sibling contract changes** are not Jira events, so the Jira check never sees them. `node scripts/check-contracts.mjs check [BS-XXXX]` compares each `consumes` entry in a manifest with the provider's current `### Cross-story contracts` row and writes `siblingSync.stale` and `siblingSync.pendingChanges` (`SIBLING_CONTRACT_CHANGED`, `_ADDED`, `_REMOVED`). The dashboard derives the same state on every read and shows it in the bell.
- For delta content during sync, read the live ticket, comments, changelog, and parent Epic Feature Descriptions through the Atlassian MCP (read tools only). Do not post to Jira.

## 3. Modes

### Mode 1 — Check only: `/sync-ticket check [BS-XXXX]`
1. Run `node dashboard/jira-sync.mjs check BS-XXXX` and `node scripts/check-contracts.mjs check BS-XXXX`.
2. Print the alert: each change (who, when, a one-line preview) and which documents it affects. Do not edit any markdown file.

### Mode 2 — Delta sync: `/sync-ticket BS-XXXX`
```markdown
- [ ] Step 1: Read manifest.json (jiraSync), brief.md, po-questions.md, and jira-tech-analysis.md / agent-tech-spec.md / implementation-plan.json if they exist
- [ ] Step 2: Run both checks (Jira and `scripts/check-contracts.mjs check BS-XXXX`). For Jira changes, fetch the live ticket, its comments, its changelog, and the parent Epic Feature Descriptions (read-only). For each sibling change, read the provider's current contract row and the provider brief's latest Bucket A entry
- [ ] Step 3: Checkpoint — show the delta and the documents it will touch. Continue at once when the user invoked the command for a delta they already saw.
- [ ] Step 4: Delegate re-triage to the `ba-refinement-analyst` subagent (`AGENTS.md` §2 rule 8; 3 buckets, only for the changed content)
- [ ] Step 5: Update the documents surgically (rules below), then run the Humanizer pass and the relevant editorial references on the rewritten prose
- [ ] Step 5b (DevOps ownership): When the delta changes which files the fix plans to touch, run `node scripts/devops-ownership.mjs check <repo> <path>...` on the new list and update the DevOps Handoff rows and the manifest `devops` block. Keep `askedOn`, `approvedBy` and `approvedOn` unless the approved paths dropped out of the plan; a newly owned path needs a new approval, so say so loudly
- [ ] Step 6: Update manifest.json, including `openPoQuestionsCount`. Run `node scripts/audit-po-questions.mjs BS-XXXX` and `node scripts/audit-prose-tells.mjs BS-XXXX` and resolve every error. Run `node scripts/audit-implementation-blueprint.mjs BS-XXXX` when the blueprint exists and resolve every error, then reset the Jira baseline and run `node scripts/check-contracts.mjs ack BS-XXXX`
- [ ] Step 6b (Sibling fan-out): Run `node scripts/check-contracts.mjs check BS-XXXX`. It lists this ticket's contract rows and the consumers they now flag. When this sync edited a contract row, or a Jira change moves a rule another story owns, the row edit (here or on the sibling's spec) is what tells them. A sentence in this ticket's brief does not. Name each flagged consumer and ask once: "Sync BS-XXXX, BS-YYYY now in this session?" On yes, run Mode 2 for each in turn. On no, the flags stay in the dashboard bell
- [ ] Step 7: Report what changed in each file, what is still open, and one `Next: /sync-ticket BS-XXXX` line per consumer left flagged
```

### Mode 3 — Unattended: dashboard auto-sync only
Nobody types this mode. `dashboard/auto-sync.mjs` runs Mode 2 through one `ticket-syncer` subagent per ticket, with its exact instructions in `dashboard/auto-sync/ticket-syncer.md`. Other tickets are syncing at the same time, so Mode 3 changes Mode 2 in these ways:
- The subagent starts from `pendingChanges`. When nothing touches a requirement, a PO question, or a contract, it changes no document and goes straight to the baseline reset.
- Step 2 reads Jira through the MCP read tools only. The dashboard already ran both checks, and `jira-sync.mjs check`, `ack`, and `check-contracts.mjs check` are denied because they re-read Jira or rewrite other tickets' manifests.
- Step 3 and the Step 6b question are skipped. A consumer flagged by a row edit waits in the bell for the next run.
- Step 4 runs inline, because a subagent cannot launch another. That is the stated exception to `AGENTS.md` rule 8.
- Writes stay inside the ticket's folder, plus a sibling's contract row when §4 says the change belongs there. New code facts go back to the lead, which is the only `.wiki/` writer in the run.
- Step 6 resets the Jira baseline with `ack-local` (§5) instead of `ack`.

## 4. Update rules (surgical, evidence-first)
- **Answered PO question**: Remove it from the copy fence. When none remain, replace the whole fence with the closed sentence in the template. Record the author, date, and decision in `brief.md` under Bucket A and in the internal notes. Do not leave a confirmation comment in the fence. Flip the matching `RED` row in the section 3 matrix to `GREEN` and replace the Working Fallback with the confirmed decision.
- **Edited Acceptance Criteria or Story Notes**: Re-run the ladder for the changed scenarios only. Newer edits and struck-through scenarios override older text. Leave unchanged rows alone.
- **Parent Epic edit**: Check which child assumptions it affects (for example a dropped assumption) and record it in Bucket A.
- **Tech specs**: If `jira-tech-analysis.md` or `agent-tech-spec.md` exist, replace the provisional fallback with the confirmed decision, recheck Dev Total SPs, and run the complete `/technical-analysis` Section 6 editorial pipeline on the changed sections. Keep the Jira fence in the house format from that skill (§4A): system and file sections only, "Currently ..., so ..." pairs, modal change bullets with inline line numbers, one keep-as-is bullet per file, and the names on the **Names** line. Run Phase D on every section the delta touched. If the Jira fence changes, compare it with sibling analyses and run `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every error and high-confidence repetition warning. Ticket text, verified code, and an **Open choice** stay in separate bullets.
- **Implementation Blueprint**: If `implementation-plan.json` exists, regenerate every runtime node, edge, build step, or evidence block whose source changed, using `/technical-analysis` Section 4D. That includes `agent-tech-spec.md`, Dev Total SPs or tier, blockers, the Working Fallback or Specification Basis, open questions, and the QA plan. A small Jira delta does not authorize a full plan rewrite. Derive the changed plan from the updated agent spec, never from the Jira comment directly. Keep each snippet whose code still equals a current fenced block. When a fence changes, replace that snippet from the new fence before the audit. Do not delete a snippet to make the audit pass while the fence remains. Use `proposed` for a new function and `verified` for current code quoted in the spec. If the ticket has an agent spec but no plan yet, author the adaptive plan now. Leave the plan untouched when no source section changed.
- **Sibling contract change**: Treat the provider's current row as the agreed requirement and the provider as the owner of its wording. Update only what cites `BS-XXXX#Cn` here: the Section 4 and 5 rows, the matching plan nodes and evidence, the Jira fence bullet that names the prerequisite, and a Bucket A note in `brief.md` with the provider, the date, and what moved. Do not copy the rule into this ticket. If the new row contradicts this ticket's acceptance criteria, it is a `RED` row and a PO question, not a silent edit. A removed row means this story stops relying on it: delete the citation and the matching `consumes` entry goes on ack.
- **Contract this ticket provides**: When the delta changes something a sibling relies on, edit this ticket's `### Cross-story contracts` row in `agent-tech-spec.md` and add any new consumer to its Consumers cell. When the change belongs to a sibling's contract (for example BS-3799's scenario 5 sentence that BS-3812's copy key holds), edit that sibling's row. Step 6b then flags the consumers.
- **Chatter only**: If a comment changes no requirement, say so, change no document, and just reset the baseline.
- **Never** edit Jira, post comments, or touch product repositories. Keep copy-ready Product Owner questions in `po-questions.md`.
- File any new code fact back into `.wiki/` per `AGENTS.md` section 4.

## 5. Manifest and baseline reset
Update `requirementsSummary`, `openPoQuestionsCount`, `workflowStage` (`BLOCKED_ON_PO` while any row is `RED`, otherwise `READY_FOR_TECH_SPEC`, or keep a later stage), and `lastUpdated`. When the Jira read shows the ticket archived, closed as Won't Do, or resolved without delivery, set `CLOSED` and `closed` (`on`, `by`, `reason`) per `AGENTS.md` §5, whatever the earlier stage. When a `CLOSED` ticket is open in Jira again, move it to `BLOCKED_ON_PO` or `READY_FOR_TECH_SPEC` by the same rule and delete `closed`. Then reset the baseline:
- Preferred: `node dashboard/jira-sync.mjs ack BS-XXXX`. It stores the current Jira fingerprint, sets `jiraSync.stale = false`, and clears `pendingChanges`.
- Unattended runs (Mode 3): `node dashboard/jira-sync.mjs ack-local BS-XXXX` takes `jiraSync.pendingLive`, the Jira read that flagged the ticket, as the new baseline without calling Jira or taking the lock. A Jira change made after that read moves `updated` past the baseline, and the next check flags it again. It refuses a ticket with no stored read; use `ack` there.
- Sibling baseline: `node scripts/check-contracts.mjs ack BS-XXXX` stores the current row hashes in `consumes`, adds rows that name this ticket, drops removed rows, and clears `siblingSync`. A wording-only row change gets the same ack with no document edit, like Jira chatter. A `BAD_REFERENCE` error means a `consumes` entry names a ticket without a spec. Fix the entry, do not delete it to pass.
- If `ack` fails, leave `jiraSync` unchanged and say that the Jira check failed. A hand-written baseline is allowed only when a direct Jira read supplied a non-null `issueUpdated`, a `fieldsHash` for the summary, the description, the acceptance criteria, the story notes, and the epic Feature Descriptions, and the comment list. A round `lastSyncedAt` without those hashes is not a baseline.

## 6. Humanizer pass (embedded, scoped)
Read `.cursor/skills/humanizer/SKILL.md` and `brompton-overrides.md` before Step 5. For a changed Jira Technical Analysis fence, also read `references/technical-prose-signals.md`, `references/editorial-strategies.md`, and `references/jira-quality-standard.md`. What to rewrite is set by the `/sync-ticket` row of the overrides scope table: only prose this delta changed. Project or refresh code snippets first. Rewrite each changed section in embedded mode as you edit it, not in one pass at the end. The artifact stays clean. Add one chat line per file: `Humanizer: <file> sections <list>, <n> tells removed (§ids)`. Overrides win.

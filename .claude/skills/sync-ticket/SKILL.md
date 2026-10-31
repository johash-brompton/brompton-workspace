---
name: sync-ticket
description: Applies new Jira comments and story edits to an already-refined ticket. Checks for changes (read-only), shows what changed, then surgically updates brief.md, po-questions.md, jira-tech-analysis.md, agent-tech-spec.md, implementation-plan.json and manifest.json, and resets the Jira baseline. Use when the user invokes /sync-ticket, /sync-jira, /refresh-story, clicks "Copy /sync-ticket" in the dashboard notification panel, or asks to bring a ticket up to date with Jira.
---

# `/sync-ticket` — Jira Delta Sync Skill

Brings a ticket that has already been refined (and maybe tech-specced) up to date with Jira after a Product Owner reply or a story edit. It reads Jira, shows the delta, then updates only the documents that the delta touches. Scout Mode: product repositories and Jira stay read-only.

Aliases: `/sync-jira BS-XXXX` | `/refresh-story BS-XXXX`

## 1. Model Fit Banner
The one-line tier banner from rule `00` §4 is `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code & Jira)`; nothing else goes above the delta report.

## 2. How detection works (context)
- The dashboard checks Jira three times a day (morning 09:00, afternoon 14:00, night 20:00, set by optional `JIRA_CHECK_SLOTS` in `.env`) via Cursor CLI and the read-only Atlassian MCP, then records the result in each `manifest.json` under `jiraSync`. A change sets `jiraSync.stale = true` and lists `jiraSync.pendingChanges`. It never edits the markdown documents.
- The same checker runs from the shell: `node dashboard/jira-sync.mjs check [--slot-aware] [BS-XXXX]`. Without `--slot-aware` it checks now. With it, a slot that already ran makes zero MCP reads.
- For delta content during sync, read the live ticket, comments, changelog, and parent Epic Feature Descriptions through the Atlassian MCP (read tools only). Do not post to Jira.

## 3. Modes

### Mode 1 — Check only: `/sync-ticket check [BS-XXXX]`
1. Run `node dashboard/jira-sync.mjs check BS-XXXX`.
2. Print the alert: each change (who, when, a one-line preview) and which documents it affects. Do not edit any markdown file.

### Mode 2 — Delta sync: `/sync-ticket BS-XXXX`
```markdown
- [ ] Step 1: Read manifest.json (jiraSync), brief.md, po-questions.md, and jira-tech-analysis.md / agent-tech-spec.md / implementation-plan.json if they exist
- [ ] Step 2: Run the check, then fetch the live ticket, its comments, its changelog, and the parent Epic Feature Descriptions (read-only)
- [ ] Step 3: Checkpoint — show the delta and the documents it will touch. Continue at once when the user invoked the command for a delta they already saw.
- [ ] Step 4: Delegate re-triage to the `ba-refinement-analyst` subagent (`AGENTS.md` §2 rule 8; 3 buckets, only for the changed content)
- [ ] Step 5: Update the documents surgically (rules below), then run the Humanizer pass and the relevant editorial references on the rewritten prose
- [ ] Step 6: Update manifest.json, including `openPoQuestionsCount`. Run `node scripts/audit-po-questions.mjs BS-XXXX` and `node scripts/audit-prose-tells.mjs BS-XXXX` and resolve every error. Run `node scripts/audit-implementation-blueprint.mjs BS-XXXX` when the blueprint exists and resolve every error, then reset the Jira baseline
- [ ] Step 7: Report what changed in each file and what is still open
```

## 4. Update rules (surgical, evidence-first)
- **Answered PO question**: Remove it from the copy fence. When none remain, replace the whole fence with the closed sentence in the template. Record the author, date, and decision in `brief.md` under Bucket A and in the internal notes. Do not leave a confirmation comment in the fence. Flip the matching `RED` row in the section 3 matrix to `GREEN` and replace the Working Fallback with the confirmed decision.
- **Edited Acceptance Criteria or Story Notes**: Re-run the ladder for the changed scenarios only. Newer edits and struck-through scenarios override older text. Leave unchanged rows alone.
- **Parent Epic edit**: Check which child assumptions it affects (for example a dropped assumption) and record it in Bucket A.
- **Tech specs**: If `jira-tech-analysis.md` or `agent-tech-spec.md` exist, replace the provisional fallback with the confirmed decision, recheck Dev Total SPs, and run the complete `/technical-analysis` Section 6 editorial pipeline on the changed sections. Keep the Jira fence in the house format from that skill (§4A): system and file sections only, "Currently ..., so ..." pairs, modal change bullets with inline line numbers, one keep-as-is bullet per file, and the names on the **Names** line. Run Phase D on every section the delta touched. If the Jira fence changes, compare it with sibling analyses and run `node scripts/audit-jira-prose.mjs <TICKET-ID>`. Resolve every error and high-confidence repetition warning. Ticket text, verified code, and an **Open choice** stay in separate bullets.
- **Implementation Blueprint**: If `implementation-plan.json` exists, regenerate every runtime node, edge, build step, or evidence block whose source changed, using `/technical-analysis` Section 4D. That includes `agent-tech-spec.md`, Dev Total SPs or tier, blockers, the Working Fallback or Specification Basis, open questions, and the QA plan. A small Jira delta does not authorize a full plan rewrite. Derive the changed plan from the updated agent spec, never from the Jira comment directly. Keep each snippet whose code still equals a current fenced block. When a fence changes, replace that snippet from the new fence before the audit. Do not delete a snippet to make the audit pass while the fence remains. Use `proposed` for a new function and `verified` for current code quoted in the spec. If the ticket has an agent spec but no plan yet, author the adaptive plan now. Leave the plan untouched when no source section changed.
- **Chatter only**: If a comment changes no requirement, say so, change no document, and just reset the baseline.
- **Never** edit Jira, post comments, or touch product repositories. Keep copy-ready Product Owner questions in `po-questions.md`.
- File any new code fact back into `.wiki/` per `AGENTS.md` section 4.

## 5. Manifest and baseline reset
Update `requirementsSummary`, `openPoQuestionsCount`, `workflowStage` (`BLOCKED_ON_PO` while any row is `RED`, otherwise `READY_FOR_TECH_SPEC`, or keep a later stage), and `lastUpdated`. Then reset the baseline:
- Preferred: `node dashboard/jira-sync.mjs ack BS-XXXX`. It stores the current Jira fingerprint, sets `jiraSync.stale = false`, and clears `pendingChanges`.
- If `ack` fails, leave `jiraSync` unchanged and say that the Jira check failed. A hand-written baseline is allowed only when a direct Jira read supplied a non-null `issueUpdated`, a `fieldsHash` for the summary, the description, the acceptance criteria, the story notes, and the epic Feature Descriptions, and the comment list. A round `lastSyncedAt` without those hashes is not a baseline.

## 6. Humanizer pass (embedded, scoped)
Read `.cursor/skills/humanizer/SKILL.md` and `brompton-overrides.md` before Step 5. For a changed Jira Technical Analysis fence, also read `references/technical-prose-signals.md`, `references/editorial-strategies.md`, and `references/jira-quality-standard.md`. What to rewrite is set by the `/sync-ticket` row of the overrides scope table: only prose this delta changed. Project or refresh code snippets first. Rewrite each changed section in embedded mode as you edit it, not in one pass at the end. The artifact stays clean. Add one chat line per file: `Humanizer: <file> sections <list>, <n> tells removed (§ids)`. Overrides win.

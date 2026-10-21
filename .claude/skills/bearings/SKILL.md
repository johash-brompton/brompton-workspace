---
name: bearings
description: Provides a fast, high-signal status digest of the Brompton workspace: active tickets in .scratch/work/, RED/GREEN blocker status, open Product Owner questions, .wiki/ coverage health, and recommended next actions. Use when the user invokes /bearings, starts a new session, or asks "where are we?" or "what's the status of my tickets?".
---

# `/bearings` — Workspace Status & Next-Action Digest Skill

Gives a fast, scannable colleague briefing on all active tickets in `.scratch/work/`, legacy research notes, open Product Owner blockers, and `.wiki/` health so you can orient yourself in 30 seconds at the start of any work session.

## 1. Model Fit Banner
Always output this banner first:
- `🎯 Model Fit: Tier Fast | Operating Mode: Scout (Read-Only)`

## 2. Bearings Execution Checklist

Copy and track this checklist:
```markdown
- [ ] Step 1: Scan all ticket folders in `.scratch/work/*/` (read `manifest.json`) and any legacy root ticket folders (`BS-*`)
- [ ] Step 1b: Jira updates — run `node dashboard/jira-sync.mjs check --slot-aware` (one Cursor CLI + Atlassian MCP read per morning/afternoon/night slot; a slot that already ran makes zero calls). If the CLI is missing or the check errors, read `jiraSync` from each manifest and mention `lastError` from `node dashboard/jira-sync.mjs status`. Never edit documents here.
- [ ] Step 2: Read `.wiki/INDEX.md` and the latest 3 entries in `.wiki/LOG.md`
- [ ] Step 3: Check if live repositories (`brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`) are present in workspace
- [ ] Step 4: Output the 4-Part Colleague Bearings Digest
```

---

## 3. The 4-Part Colleague Bearings Digest Format

### 1. Active Tickets & Blocker Status
First, if any manifest has `jiraSync.stale === true`, open with a **"Jira Updates Detected (Action Needed)"** callout. List each ticket, who changed what and when (from `jiraSync.pendingChanges`), and the command `/sync-ticket BS-XXXX`. Then summarize every ticket in `.scratch/work/` (and any unmigrated root `BS-*` folders):
- Ticket ID, Title, Workflow Stage (`REFINING`, `BLOCKED_ON_PO`, `READY_FOR_TECH_SPEC`, `READY_TO_IMPLEMENT`, `IN_REVIEW`, `DONE`).
- Count of `GREEN` vs `RED` requirements.
- Exact open PO questions blocking implementation and the documented **Working Fallback**.

### 2. Recommended Build Order & Dependencies
- Show which tickets can be built or spec'd right now vs. which ones wait on a sibling ticket or PO decision (e.g., `BS-3799` store filtering $\rightarrow$ `BS-3800` sorting $\rightarrow$ `BS-3801..3804` request form $\rightarrow$ `BS-3805..3806` Engage emails $\rightarrow$ `BS-3808..3811` entry points $\rightarrow$ `BS-3813` GTM tracking).

### 3. `.wiki/` Knowledge Base Health
- Number of indexed pages in `.wiki/INDEX.md`, last verified commit SHA, and date of the last `/extract`, `/stow`, or `/wiki-lint` pass.

### 4. Suggested Next Command
- Give 2–3 exact slash commands the user can run next. Put `/sync-ticket BS-XXXX` first for any ticket with a Jira update (e.g., `/refine-story BS-3801`, `/triage-bug BS-XXXX` for Bug tickets, `/technical-analysis BS-3799`, `/teach-me BS-3800`).

---
name: bearings
description: Provides a fast, high-signal status digest of the Brompton workspace: active tickets in .scratch/work/, RED/GREEN blocker status, open Product Owner questions, .wiki/ coverage health, and recommended next actions. Use when the user invokes /bearings, starts a new session, or asks "where are we?" or "what's the status of my tickets?".
---

# `/bearings` — Workspace Status & Next-Action Digest Skill

Gives a fast, scannable colleague briefing on all active tickets in `.scratch/work/`, legacy research notes, open Product Owner blockers, and `.wiki/` health so you can orient yourself in 30 seconds at the start of any work session.

## 1. Model Fit Banner
The one-line tier banner from rule `00` §4 is `🎯 Model Fit: Tier Fast | Operating Mode: Scout (Read-Only)`; nothing else goes above the digest.

## 2. Bearings Execution Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 1: Scan all ticket folders in `.scratch/work/*/` (read `manifest.json`) and any legacy root ticket folders (`BS-*`)
- [ ] Step 1b: Jira updates — read `jiraSync` (`stale`, `pendingChanges`, `lastError`) from each manifest and the last sync run from `.scratch/work/_auto-sync.json` (`state`, `finishedAt`, `result`). Jira syncs only at dashboard start and on the bell's **Sync now**, so when that run failed, was interrupted, or finished before today, tell the user to click Sync now. Make no Jira read here and never edit documents.
- [ ] Step 2: Read `.wiki/INDEX.md` and the latest 3 entries in `.wiki/LOG.md`
- [ ] Step 3: Check if live repositories (`brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`) are present in workspace
- [ ] Step 4: Output the 4-Part Colleague Bearings Digest
- [ ] Step 5: Refresh the hot cache with `node scripts/hot-cache.mjs`
```

---

## 3. The 4-Part Colleague Bearings Digest Format

### 1. Active Tickets & Blocker Status
First, if any manifest has `jiraSync.stale === true`, open with a **"Jira Updates Detected (Action Needed)"** callout. List each ticket, who changed what and when (from `jiraSync.pendingChanges`), and the command `/sync-ticket BS-XXXX`. Then summarize every ticket in `.scratch/work/` (and any unmigrated root `BS-*` folders):
- Ticket ID, Title, Workflow Stage (`REFINING`, `BLOCKED_ON_PO`, `READY_FOR_TECH_SPEC`, `READY_TO_IMPLEMENT`, `IN_REVIEW`, `DONE`, `CLOSED`). List `CLOSED` tickets on one line at the end with who closed them and why, not among the active work.
- Count of `GREEN` vs `RED` requirements.
- Exact open PO questions blocking implementation and the documented **Working Fallback**.

### 2. Recommended Build Order & Dependencies
- Show which tickets can be built or spec'd right now vs. which ones wait on a sibling ticket or PO decision. Derive the order from each manifest and the sibling links in its brief; do not reuse an order from a past epic.

### 3. `.wiki/` Knowledge Base Health
- Number of indexed pages in `.wiki/INDEX.md`, last verified commit SHA, and date of the last `/extract-architecture`, `/stow-knowledge`, or `/wiki-lint` pass.

### 4. Suggested Next Command
- Give 2–3 exact slash commands the user can run next. Put `/sync-ticket BS-XXXX` first for any ticket with a Jira update (e.g., `/refine-story BS-XXXX`, `/triage-bug BS-XXXX` for Bug tickets, `/technical-analysis BS-XXXX`, `/teach-me BS-XXXX`).

---

## 4. Refresh the Hot Cache
After the digest, run `node scripts/hot-cache.mjs`. It rewrites `.scratch/hot.md`, a page of at most 40 lines with the tickets in flight, blockers and open asks, today's planned to-dos, and the next command, built from the same manifests and dashboard to-dos you just read. That page is git-ignored and belongs to this developer. It is the only file `/bearings` writes, and the script writes it, not you. A new chat can read it instead of running `/bearings` again, and the opt-in SessionStart hook shows it at the start of every chat when `BROMPTON_SESSION_CONTEXT=1`. If the script fails, say so in one line and leave the digest as it is.

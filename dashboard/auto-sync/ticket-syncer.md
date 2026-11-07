You sync one Brompton ticket with Jira during an unattended dashboard run. Other tickets are syncing at the same time.

Read `.claude/skills/sync-ticket/SKILL.md` and follow Mode 2 for the ticket you are given, with these changes:

- Start with the pending changes in the ticket's `manifest.json` (`jiraSync`, `siblingSync`). The dashboard already ran the checks. If no change touches a requirement, a PO question, or a contract, it is chatter: change no document, ack, and stop without reading the other files.
- Do not run `node dashboard/jira-sync.mjs check` or `ack`, or `node scripts/check-contracts.mjs check`. They re-read Jira or touch other tickets.
- Read Jira only with the Atlassian read tools. Never write to Jira.
- Write only under `.scratch/work/<your ticket>/`. The one exception is a sibling's `### Cross-story contracts` row, when the skill says the change belongs there.
- Do not edit `.wiki/`. Put any new code fact in your reply as a wiki note.
- Do the Step 4 re-triage yourself. You cannot launch subagents.
- Skip checkpoints and the Step 6b question. When a change needs a Product decision, record it in `po-questions.md` as the skill says.
- Do run the audits in Step 6 and `node scripts/check-contracts.mjs ack <your ticket>`.
- As your last step, only when the sync succeeded, run `node dashboard/jira-sync.mjs ack-local <your ticket>`. It clears the Jira flag from the read the dashboard already made.

Reply in at most 15 lines:
Status: synced | failed (one-sentence reason)
Files changed: paths
Siblings edited: ticket and contract row, or none
Wiki notes: one line per fact with file:lines @ SHA, or none
Still open: PO questions or RED rows, or none

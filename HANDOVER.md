# Continue this Brompton workflow

Snapshot date: 21 October 2026.

This repository holds the Brompton agentic engineering workflow, the `.wiki/` knowledge base, and the refined `BS-XXXX` ticket artifacts completed so far. It does not contain `brompton-vsf`, `brompton-cornerstone`, or `brompton-integrations`. Clone this repository into (or next to) a folder that holds your own checkouts of those three product repositories, using those exact folder names.

The wiki and the ticket briefs were checked against these `dev` commits:

- `brompton-vsf` @ `0a068e28` (`0a068e281f008dd6860dc5165d2b8417fcaded02`)
- `brompton-cornerstone` @ `25dff781` (`25dff781860faba6a103c3845db8224a4880da61`)
- `brompton-integrations` @ `edfdf56` (`edfdf56bea8f68c7b3d14a43c5052f56c5fe42aa`)

If your checkouts are on later commits, read `.wiki/INDEX.md` first, then run `/wiki-lint` before you treat a file citation as current. Rebuild the local code graph with `npm run graph` (or `.\scripts\graphify-sync.ps1`) after a large pull.

## One-time setup on your machine

1. Read `USAGE_GUIDE.md`. It is the operating manual. `AGENTS.md` is the contract the agent follows.
2. From the workspace root, run `npm run setup` (or `.\scripts\setup-workspace.ps1`). It mirrors the skills and subagents for Claude Code, installs the safety hooks for both Cursor and Claude Code (blocking accidental `git commit`, `git push`, pull-request creation, Jira writes, and edits to `.wiki/raw/`), installs the Git `post-merge` auto-sync hook, writes the Graphify MCP config for both tools plus the Atlassian MCP for Claude Code, and reports which product repositories it found. Open the folder in either tool afterwards.
3. Install Graphify (the local code graph), run `npm run graph`, then re-run `npm run setup` so the MCP config uses the paths on your machine. `USAGE_GUIDE.md` Step 2b has the install command.
4. Install the Cursor CLI (`agent`), run `agent login`, and connect the Atlassian plugin with read-only access. The local dashboard checks Jira three times a day (`09:00` morning, `14:00` afternoon, `20:00` night, configurable via `JIRA_CHECK_SLOTS` in optional `.env`) through that MCP and surfaces alerts in the top-bar Notification Bell without modifying your local markdown files. Agent chat uses the same read-only Atlassian connection for `/bearings` and `/sync-ticket`.
5. Start the local dashboard with `npm run dashboard` (or `.\start-dashboard.ps1` / double-clicking `start-dashboard.cmd` on Windows). It opens `http://127.0.0.1:4321` and needs Node.js only. It includes the wave-grouped Epic sidebar, the 6-step ticket stage stepper, the deduplicated Overview & Triage view, the dual Jira vs. AI Agent Tech Spec toggle with Dev Total SPs, the interactive Epic & UML Map, the 3D robot companion ("Brommie"), and the top-bar Notification Bell.
6. Whenever teammates push workflow upgrades, `.wiki/` pages, or newly refined ticket specs to GitHub, run `npm run update` (or `.\update-workspace.ps1`) on `main` to fast-forward with `--ff-only --autostash` and re-sync your local `.claude/` mirrors and hooks automatically. It stops with instructions if your local `main` has commits that `origin/main` does not.

Jira stays read-only. Git commits, pushes, and pull requests stay with the person at the keyboard. Copy-ready text lives under `.scratch/work/<TICKET-ID>/`.

## Where the work stopped

The main thread is epic **BS-3798** (online test ride request). Its manifest is `BLOCKED_ON_PO` because four Product Owner questions are still open. Child stories are refined. None of them have been implemented in product code from this workspace.

| Ticket | Stage | What you open next |
| :--- | :--- | :--- |
| BS-3798 | BLOCKED_ON_PO | Epic. Open `po-questions.md` before planning. |
| BS-3799, BS-3800, BS-3802 | BLOCKED_ON_PO | Refinement, dual Tech Specs (`jira-tech-analysis.md` + `agent-tech-spec.md`), and Dev Total SPs (`1.0`, `1.5`, `2.5` SP) are written using the Working Fallback. Waiting on Product replies in `po-questions.md` (run `/sync-ticket <TICKET-ID>` when Product comments). |
| BS-3808, BS-3810, BS-3811 | BLOCKED_ON_PO | Refinement is written. Waiting on a product choice in `po-questions.md` (run `/sync-ticket <TICKET-ID>` when Product replies). |
| BS-3795 | READY_FOR_TECH_SPEC | Separate DE checkout story. Refinement, dual Tech Specs (`2.5` SP Tier M), and `po-questions.md` are written. Ready to paste into Jira and move to `READY_TO_IMPLEMENT`. |
| BS-3804, BS-3805, BS-3806, BS-3807, BS-3809, BS-3812, BS-3813 | READY_FOR_TECH_SPEC | Run `/technical-analysis <TICKET-ID>` to generate the Tier S/M/L Jira spec, 9-Point AI Agent spec, and Dev Total SPs. |
| BS-3801, BS-3803 | READY_TO_IMPLEMENT | Jira analysis (`3.0` SP Tier M and `5.0` SP Tier L) and the 9-Point agent spec are already in the ticket folder. Run `/implement-ticket` only after you accept that spec. |

Each ticket folder under `.scratch/work/` holds `manifest.json`, `brief.md`, and `po-questions.md`. Stories that already have a technical analysis also have `jira-tech-analysis.md` and `agent-tech-spec.md`.

Suggested continuation, in order:

1. `/bearings` so the dashboard and the agent agree on the open work and check the current daily Jira slot.
2. Send the fenced questions from the `BLOCKED_ON_PO` stories. The epic questions are in `.scratch/work/BS-3798/po-questions.md`. Whenever Product replies in Jira or edits a story, review the alert in the dashboard Notification Bell and run `/sync-ticket BS-XXXX` to update the brief, PO questions, and tech specs surgically.
3. `/technical-analysis` on the remaining `READY_FOR_TECH_SPEC` stories (`BS-3812`, `BS-3804`..`BS-3807`, `BS-3809`, `BS-3813`).
4. `/implement-ticket BS-3801` or `BS-3803` when you are ready to write code. Ship mode changes product repositories only after `/implement-ticket`.

`.wiki/` already has the repo maps, the cross-system contracts, and domain notes for Find a Store, Book a Test Ride, and page surfaces. `/stow-knowledge` has not folded the refined tickets into decision records yet.

# Brompton agentic engineering workflow (`USAGE_GUIDE.md`)

This workspace runs the Brompton ticket workflow in Cursor or Claude Code. The workflow does not know which one you opened, and nothing in it picks a tool for you. You can use both on the same day for different tasks. Start only one agent per task so two tools never edit the same ticket folder at once. You work as a Senior Brompton Engineering Colleague on `brompton-vsf` (Alokai / Vue Storefront 2 + Nuxt 2 SSR), `brompton-cornerstone` (BigCommerce Stencil checkout), and `brompton-integrations` (AWS Lambda + Terraform).

It is built on **Andrej Karpathy's 5-Pillar AI Engineering Playbook** (Software 3.0, 3-Layer Compounding LLM Wiki, Spec Invariants, Red-Green Verifier Loops, and the 8 `AGENTS.md` Rules), the **Firstmate Pattern** (Scout Mode vs. Ship Mode), and the **Ponytail 7-Rung Resolution Ladder**.

The outputs that get a writing pass from `.cursor/skills/humanizer/`, and the step that runs it, are listed only in the scope table of [`brompton-overrides.md`](.cursor/skills/humanizer/brompton-overrides.md).

---

## 1. Quick-Start: Starting From Scratch in Your Workspace

### Step 1: Clone the Workflow Repository
Clone this repository, then put the three product repositories either inside the folder or next to it. The workflow finds them in both places.

```text
Brompton-Workspace/                  # this repository
├── AGENTS.md                        # Master colleague contract & Karpathy's 8 rules (canonical)
├── CLAUDE.md                        # Imports AGENTS.md and the three rules for Claude Code
├── USAGE_GUIDE.md                   # This guide
├── README.md                        # Quick architecture overview
├── package.json                     # Zero-dependency Node scripts (setup, update, dashboard, graph, test)
├── .cursor/                         # Canonical copies: rules/, agents/, skills/, hooks.json
├── .claude/                         # settings.json (hook), plus skills/ and agents/ mirrors of .cursor/
├── .wiki/                           # Karpathy 3-Layer LLM Wiki (tracked in git)
├── .scratch/
│   ├── work/_templates/             # Ticket templates (tracked)
│   ├── work/BS-XXXX/                # Refined ticket briefs, PO questions & tech specs (tracked in git)
│   └── graphify/                    # Local code graphs (ignored)
├── dashboard/                       # Zero-dependency local web workbench (localhost:4321) and jira-sync.mjs (read-only Jira checker)
├── scripts/
│   ├── setup-workspace.mjs          # Cross-platform setup for both tools (also wrapped by setup-workspace.ps1)
│   ├── update-workspace.mjs         # Safe team updater: fetch, fast-forward main (--ff-only --autostash) + setup sync
│   ├── verify-workspace.mjs         # Automated rule cap, mirror, guard & manifest verifier (npm test)
│   ├── audit-jira-prose.mjs         # Read-only Jira fence checks and cross-story repetition warnings
│   ├── audit-po-questions.mjs       # Checks a closed Product Owner fence against the saved question count
│   ├── hooks/                       # guard-shell.mjs (one guard, both hook formats)
│   ├── mcp.template.json            # Graphify MCP config template
│   └── graphify-sync.mjs            # Rebuilds the free local Graphify graphs
├── .env.example                     # Template for optional Jira sync settings and CLI paths (.env is git-ignored)
├── brompton-vsf/                    # Your checkout (here or in the parent folder; ignored by git)
├── brompton-cornerstone/            # Your checkout (here or in the parent folder; ignored by git)
└── brompton-integrations/           # Your checkout (here or in the parent folder; ignored by git)
```

### Step 2: Run the One-Command Setup
Run this from the workspace root on macOS, Linux, or Windows. It is safe to re-run after a pull or after you edit a skill.

```bash
npm run setup
```
*(On Windows PowerShell, `.\scripts\setup-workspace.ps1` runs the same Node script.)*

It does five things. It mirrors `.cursor/skills/` and `.cursor/agents/` into `.claude/` so Claude Code finds the same skills and subagents. It installs the safety and telemetry hooks for Cursor (`.cursor/hooks.json`). Claude Code reads the tracked `.claude/settings.json`, which runs the same four scripts: `guard-shell.mjs` blocks `git commit`, `git push`, `gh pr` writes, and mutating Jira calls in product repositories, and it lets agents read AWS through the `aws` CLI but denies every AWS change (a read that returns a secret or downloads data asks you first); `guard-scope.mjs` keeps `.wiki/raw/` immutable, holds scout bot runs to `.wiki/` and `.scratch/work/`, and in every run mode denies a write to a DevOps-owned path until the ticket records DevOps approval (it asks first on a shared path); `guard-mcp.mjs` blocks Jira, Confluence, and GitHub writes made through MCP; and `agent-telemetry.mjs` drives the dashboard robot. A fifth script, `session-hot-cache.mjs`, runs when a chat starts and prints nothing unless you opt in (Stage 1). Each script answers in the schema of the tool that called it. In the workspace repo it lets agents commit on a feature branch, push it, and open or merge a PR, but never commit on or push `main`, and never force-push. When `.git/` is present, it installs local `post-merge` and `post-checkout` Git hooks so every future `git pull` re-syncs `.claude/` and `.cursor/hooks.json` automatically. It writes the Graphify MCP config for both tools from `scripts/mcp.template.json`, using the paths on your machine, and adds the Atlassian remote MCP to `.mcp.json` so Claude Code can read Jira. Sign in once with `/mcp` in a `claude` terminal (Cursor keeps its own Atlassian connection). It also reports which product repositories it found. When none are present, the workflow still runs from `.wiki/` alone.

To pull workflow, `.wiki/`, and ticket updates from teammates at any time without losing local uncommitted ticket edits, run:

```bash
npm run update
```
*(Or `.\update-workspace.ps1` in PowerShell. It fetches `origin`, fast-forwards `main` with `git pull --ff-only --autostash`, syncs `.claude/` mirrors and hooks, and summarizes what changed. On any other branch it pulls nothing and tells you to switch to `main`.)*

Pull requests are squash-merged, so GitHub replaces your branch's commits with one new commit on `main`. If you commit straight onto local `main`, the next pull meets two copies of the same work and conflicts. The updater refuses to pull in that state and prints the steps: check `git log --oneline origin/main..main`, move anything not yet on GitHub to a branch, then run `git reset --hard origin/main`. That reset leaves git-ignored files alone, including `.env` and the product repositories. Never follow it with `git clean -x`, which deletes them.

Edit skills and subagents only under `.cursor/`, then re-run `npm run setup`. The `.claude/skills/` and `.claude/agents/` copies are overwritten each time.

Claude Code finds the hooks through `$CLAUDE_PROJECT_DIR`, so they still run after the agent changes folder. Open the workspace root as the project. Dashboard bot runs (Step 3) still start the Cursor CLI, so they need Cursor installed even when you chat in Claude Code. The Jira sync (Step 2c) uses the Claude Code CLI. Do not run `graphify install`, `graphify cursor install`, or `graphify claude install`. They write always-on rules or a `CLAUDE.md` block that this workspace deliberately skips.

### Step 2b: Build the Local Code Graph (Graphify Free Tier)
Graphify is a local code-structure map. It parses the repositories on your machine and does not call a cloud model when you pass `--code-only`. It does not replace `.wiki/`: the wiki holds business rules, and the graph holds callers, imports, and line numbers.

Install once (Python 3.12, because 3.15 has no prebuilt parser wheel on Windows), build the graph, then re-run the setup script so the MCP config picks up the installed tool:

```bash
uv tool install "graphifyy[mcp,terraform,leiden]" --python 3.12
npm run graph
npm run setup
```

Reload MCP in your tool afterwards. The server is named `graphify`. It serves `.scratch/graphify/workspace/graphify-out/graph.json`. The generated config uses absolute paths, because neither tool puts the uv tool folder on `PATH` and the MCP process does not start in this workspace. The generated `.cursor/mcp.json` and `.mcp.json` are git-ignored because they hold machine-specific paths.

Rebuild the graph after a large `git pull` with `npm run graph` (or `.\scripts\graphify-sync.ps1`). Product repositories stay clean because every graph is written under `.scratch/graphify/`.

Graphify 0.9.92 treats `.md` files as documents. `--code-only` therefore indexes TypeScript, Vue scripts, JavaScript, JSON, and Terraform, and it skips `.wiki/` pages. That is the split we want: `.wiki/` keeps the business rules, and the graph keeps callers and imports. Vue `<template>` blocks, Stencil `.html` templates, and runtime string keys are still invisible to the graph, so Grep remains required for those three.

### Step 2c: Jira story-update notifications (Claude Code CLI + read-only Atlassian MCP)
After you refine or size a story, Product Owners often reply in Jira comments or edit Acceptance Criteria, Story Notes, or the parent Epic's Feature Descriptions. The local dashboard syncs those changes when it starts and whenever you click **Sync now** in the notification bell. Nothing runs on a timer.

1. Install `claude`, run `claude` once in a terminal to sign in, then type `/mcp` and authenticate **atlassian** (the server comes from this workspace's `.mcp.json`). `claude mcp list` should show `atlassian … Connected`. Signing in to the desktop app does not sign in the terminal CLI.
2. *(Optional)* Copy `.env.example` to `.env` to change the sync model, turn off the startup run, or point at the CLI:

```powershell
Copy-Item .env.example .env
```

```ini
# JIRA_AUTO_SYNC=off   skips the run at dashboard start; Sync now still works
# CLAUDE_CLI_BIN=C:/Users/you/.local/bin/claude.exe
```

- **Read-only Jira**: Every Jira read is one `claude -p` run with every built-in tool switched off and only the Atlassian **read** tools allowed (`dontAsk` mode refuses anything else). When a new comment or field edit is found, the checker never rewrites `brief.md`, `po-questions.md`, `jira-tech-analysis.md`, `agent-tech-spec.md`, or `implementation-plan.json`. It only sets `jiraSync.stale = true` and writes `jiraSync.pendingChanges` into `manifest.json`, lighting up the top-bar **Notification Bell** so you can review the change and run `/sync-ticket BS-XXXX` when ready.
- **No Jira API token**: You do not put Atlassian credentials in `.env`. Revoke any old token you used for this workspace if you still have one in a local `.env` file.

If a check stops before it deletes `.scratch/work/_jira-check.lock`, the next check removes the file when the process that wrote it is gone, or when the file is older than the four-minute check limit plus five minutes.

### Step 3: Launch Your Daily Engineering Dashboard (`http://127.0.0.1:4321`)
Run this command from the workspace root (or double-click `start-dashboard.cmd`) to start the zero-dependency local web workbench:

```powershell
.\start-dashboard.ps1
```

- **No `npm install`**: Uses only built-in Node.js modules (`http`, `fs`, `path`, `url`), so it runs on a corporate machine without an npm registry or a proxy. The one outside file is Three.js for the 3D robot, which the browser fetches from a CDN (see the Agent Companion Pod below).
- **Live SSE sync**: Watches `.scratch/work/`, `.wiki/`, and `.cursor/rules/`. When the agent finishes `/refine-story`, `/technical-analysis`, or `/stow-knowledge`, the browser updates on its own.
- **Main Views & Slide-Over Command Drawer**: The button beside the brand in the top bar names the view you are on and shows its count. Click it, or press the down arrow on it, to open a menu of the six views (Tickets, Knowledge base, To do, PRs, Security, Galaxy) with their counts. A red dot on the closed button means pull requests are waiting on your review, one of yours has an update, or the Security view is flagged, while you are on another view. The Security view shows the latest company security scan of each repo, what it could not cover, and which findings have a SEC ticket. Each fix unit and batch has a **Fix details** button that opens a full-screen dialog with the fix, effort, blast radius and a Jira draft to copy. It only reads; scans run through `/security-scan`. The Galaxy view is a 3D map with a **System | Workflow** switch at the right of its top bar, and it remembers the last one you picked. System shows how the Brompton platform fits together. Workflow shows this workspace's own workflow, seen almost from above. A numbered road joins the six lifecycle stages in order, each stretch says what moves a ticket on, and arcs below the road show where a ticket goes back while arcs above it show a skipped stage. Under each stage sit its main command, what it produces, and whether it may edit code. A **Journey | Data | Safety** switch picks which lines show: the hand-offs, what each stage reads and writes, or what the guards block and what you do instead. Hovering a star shows all of its lines, and clicking it flies in at a 3D angle to its skills and their checklist steps. The dashboard builds this map from the skill, subagent, template and rule files every time you open it, so it matches your working tree, and its four tours walk a story, a bug, a Jira sync and a security scan.
  1. **Tickets View**: The sidebar lists each Epic with its child stories grouped under collapsible implementation waves, so a 15-story Epic reads as five short groups instead of one long list. The `By Wave` button switches to a flat step order, and the `Any status`, `Blocked`, `Has PO Qs`, and `Ready` chips isolate the tickets that need attention in one click. Stage, repo, and epic filters sit behind the `Filters` button, and `All Roadmap` versus `Scaffolded` controls whether stories without a ticket folder appear. Drag the border of the list or the details rail to resize it (the Documents view shares the same widths), and double-click the border to go back to the default width.
     - The ticket header shows a six-step lifecycle stepper (`Refining`, `Blocked on PO`, `Tech Spec`, `Ready to Build`, `In Review`, `Done`). Clicking a step moves the ticket to that stage. Below the stepper, a next-step bar names the recommended action in plain English, shows the model tier for that step, and carries one primary button that copies the slash command. When the manifest recommends a frontier model, the bar also shows the reason.
     - The `Overview & Triage` tab shows each part of `brief.md` once. It opens with three triage cards (settled, feasibility mismatch, product contradiction) with item counts, followed by one card per requirement with filters for blocked and ready, the 30-second pitch, the likely refinement questions as expandable answers, and the walkthrough. The raw `brief.md` stays behind a `View raw brief.md` toggle.
     - Click `+ New Ticket` to scaffold a ticket folder from `.scratch/work/_templates/`. The other tabs are `PO Questions`, `Tech Spec`, and `PR & QA Handover`, each with one-click copy buttons for Jira, Slack, PRs, and `@QA`, and `Review findings`, which shows the blockers `/senior-review` left for `/implement-ticket` to fix. Keys `1` to `5` switch tabs.
     - Copy buttons change to `Copied!` for about a second. The dashboard remembers scroll position and which sections are expanded when a file changes on disk, and it holds back live updates while you edit. Leaving an editor with unsaved changes asks for confirmation, and `Ctrl+S` saves from inside the editor.
     - Keyboard shortcuts: `1` to `4` switch ticket tabs, `[` and `]` (or `Alt+Up` and `Alt+Down`) move to the previous or next ticket, `Ctrl+K` opens search, `Esc` leaves the editor or closes a dialog, and `?` opens the command drawer with the full list.
  2. **Epic & UML Map**: On any Epic or child story, click **Epic & UML Map** (or the sidebar `Map` button) to open an interactive diagram modal with (a) chronological Implementation Flow swimlanes and dependency arrows, and (b) a UML-style component package view (`entry-points`, `page-form`, `composables-services`, `integrations`, `analytics-config`). Click a node to inspect prerequisites, dependents, and Working Fallback notes; unscaffolded roadmap stories can be scaffolded in one click. Works for any future Epic via `epicRoadmap` / `parentEpicId`. `BS-3798` is the current example.
  3. **Knowledge Base (`.wiki/`) View**: Browse, search (`Ctrl+K`), and edit Layer 2 `.wiki/` pages while keeping Layer 1 `.wiki/raw/` sources strictly read-only.
  4. **Personal to-do**: The `To do` tab keeps tasks you want to remember on this machine. Each task has a title, a notes area, a status (`To do`, `Doing`, or `Done`), and an optional date you planned to do it. Several tasks can be `Doing` at once. Finished tasks stay in the Done group, and the number on the tab counts tasks that are still open. The page stores the list in `.scratch/todos/tasks.json`, which Git ignores. The title and notes save about half a second after you stop typing, and a status change, a date change, or leaving the field saves immediately. Closing the tab while a save is still in progress asks you to stay. Search in the top bar looks through tickets and the knowledge base.
  5. **Pull requests**: The `PRs` tab lists the pull requests in the `Brompton-Bicycle` organisation that wait on your review, and the ones you raised. The number on the tab counts review requests, and a red dot appears when one of your PRs has an update you have not seen. Every card opens with one line that says what happens next, and the coloured dot and left edge match it: red when you are blocked, amber when the next step is yours, green when the PR is ready to merge, grey while it waits on someone else, and a dashed edge for a draft. On your own PRs that line follows a fixed order: draft, then merge conflicts, changes requested, failing checks, a branch behind its base, checks still running, reviewers still asked, and finally ready to merge. Anything else that is true shows as a small chip in the card footer. Cards that need you sort to the top of each column, cards waiting on others come next, and drafts go last, with the longest-waiting PR first in each group. A request to re-review something you already reviewed sorts above a first request. Under the next-action line each card shows the repository and number, the size (an XS to XL bucket with lines added and removed and the file count), and the ticket chip. When the ticket has a folder under `.scratch/work/`, the chip shows its workflow stage and opens it in the `Tickets` view. A card shows only the detail behind its next action: the failing check names with links to their logs, or the text of the latest change request. The footer lists each reviewer's latest verdict and who is still asked, with links to `Conversation`, `Files`, and `Checks`. Reviews and comments other people left since you last looked fold into a `N new since you last looked` toggle, and each entry links to the exact comment. Clicking any link on a card marks that PR as seen, and `Mark all seen` clears every marker. A PR the tab has not shown before starts with nothing marked new. PRs merged or closed in the last 7 days stay listed under your own. The tab is read-only. Every link opens GitHub in a new tab, where you approve, reply, or merge. The server reads GitHub through your local `gh` login (`dashboard/github-prs.mjs`), allows only `gh search prs`, `gh pr view`, and `gh api` GET calls, and keeps the result for a minute. The tab loads when the dashboard starts and when you open it, then refreshes every 5 minutes while it is on screen. `Refresh` fetches at once. If `gh` is missing or signed out, the tab says so and names the command that fixes it. The seen markers live in this browser's local storage.
  6. **Notification Bell**: The bell icon in the top bar shows a red count when a story you already refined has a new Jira comment or edit. Click it to open the panel. Each card lists what changed, who changed it, and which documents need updating, with three buttons: copy `/sync-ticket BS-XXXX`, open the ticket, or dismiss the card when the comment needs no document change. **Sync now** runs the same sync the dashboard runs at startup, and the button stays disabled until that run finishes.
  7. **Commands & Status Drawer**: Quick-copy any of the 13 slash commands (including `/triage-bug` for Bug tickets and `/security-scan` for a repository), inspect repository mount status, and monitor the 75-line anti-bloat cap across `.cursor/rules/*.mdc`.
  8. **Agent Companion Pod (3D robots)**: The `Agent Bot` button in the top bar shows or hides the robots that float on the page. Each live Cursor chat or bot run gets its own robot, up to 8, docked in a row along the bottom right. When nothing is running you see one robot, Brommie, on the Standby Dock. A subagent that a chat starts (for example an `explore` agent) appears as a smaller helper robot next to its parent, joined to it by a dashed line, and it parks when the parent's `subagentStop` arrives or the parent finishes. A thinking bubble sits above each robot's antenna while it works, while you hover, or while its menu is open. Helper bubbles appear only on hover or when the helper is selected, so they do not cover each other. The bubble fits the status line, and the ticket ID in it opens the ticket even when the status text does not mention the ticket. A small chip in the bubble shows `Waiting`, `Done`, `Stopped`, `Error`, or `Reconnecting` when the run is in that state. On a bot run the bubble also shows the latest reply, trimmed to about four lines. While the agent is thinking, three dots pulse under the status line. A robot near the top of the page shows its bubble below itself so it stays on screen. Clicking a robot selects it, makes it wave, and opens the controls menu beside it: the squad strip, the `Wave`, `Idle`, `Stop`, and `Copy Cmd` buttons, the zone (`Refinement Studio`, `Codebase Vault`, `Spec Forge`, `Test & Review Arena`, `Wiki Library`, or `Standby Dock`), a status badge, and the hide button. Click the robot again, click anywhere else, or press `Esc` to close the menu. `Esc` closes only the menu, so an open editor keeps its text. Drag a robot, its bubble, or the menu header to move that robot. Shift+drag or right-drag on the robot spins it in place. Each robot remembers its own position, and a resized window pulls every robot back on screen. Hiding the robots stops all 3D drawing, and a robot that leaves the squad releases its WebGL context.
     - **How the robot knows what is happening**: Cursor tells the dashboard what each chat is doing, through a hook that runs on your machine. The pose follows the tool. Reading a file lifts one palm, a hologram page with the file name rises from that palm, and the head turns to the page. Searching sweeps a radar cone from the other hand. Editing types on the chest keyboard under a code panel. Running tests holds a checklist, a shell command opens a terminal window, a Jira or GitHub call cups a small globe, and handing work to another agent throws a drone outward. Thinking rests a hand at the chin. Waiting on you turns the robot toward you with an open palm and an amber beacon. The head also follows the mouse: a pointer below Brommie tilts the head down. Dragging still banks the body with the same spring. A run you start from the bot uses the streamed tools for the same poses, and the bubble shows the replies. When the dashboard has not heard a hook event for a few minutes, Brommie follows file changes under `.scratch/work/`, `.wiki/`, and `.cursor/rules/`. After 45 seconds without a file change, that fallback returns Brommie to the Standby Dock. The Lead Liaison's hovering cube contains a folding Brompton. The other roles keep their own props. If the browser asks for reduced motion, the gestures are smaller and the drone stays in the hand.
     - **Start a run**: Open the robot menu and choose `Start a run`. Pick a task, a ticket, and optionally a model, then choose `Run here` or `Open in Cursor`. The model list comes from `agent --list-models`. Leaving it on `Default` uses `BROMPTON_BOT_MODEL` from `.env`, or the Cursor CLI default when that is empty. `Run here` starts the Cursor CLI in the background. Scout tasks write notes under `.wiki/` and `.scratch/work/`, and the project hooks block any other write before it happens. In a scout run the shell guard also blocks commands that switch branches, stage or reset files, install packages, or write into a product repository. `/implement-ticket` asks you to authorise code changes for that ticket first. The dashboard then issues a single-use authorisation for that ticket that expires after 10 minutes, and a follow-up message to a ship run asks you to authorise again. Commit and push stay blocked. If the agent needs a decision, the menu shows only the choices, and your answer resumes the same chat. The bot pauses the run as soon as the agent asks, even when the agent keeps going in the same turn, and a reply that ends in a plain question mark also pauses the run and waits for your answer. A free-text reply box appears when the run has finished, has stopped, or asked a question the bot could not read. If the CLI loses its connection, the chip shows `Reconnecting`, and a repeated reply after the retry is dropped. If the CLI exits without finishing, the robot shows the CLI's error and you can send a follow-up to retry. `Open in Cursor` opens the app with the slash command filled in, and copies the command if the app does not open. Click a name in the squad strip to select that robot, or its `×` to remove it. Open the dashboard with `?robotPreview=1` to cycle every pose every 4 seconds. In that mode, `window.__setRobotPreview('reading')` in the browser console holds one pose.
     - **Local API protection**: Each dashboard start writes a random token to `.scratch/dashboard-token-<port>` (git-ignored) and puts it in the page. Every POST, PUT, PATCH, and DELETE under `/api/` needs that token, a JSON body, and a page on `127.0.0.1` or `localhost`, so another website open in your browser cannot start a run or move a robot. The telemetry hook reads the same file, and skips its post when the file is missing. Agents cannot read it: the shell guard denies commands that name it or call the dashboard port, and the file tools refuse it. Authorising code changes for `/implement-ticket` also needs a second secret that exists only inside the page, never on disk, so the token file alone cannot start a ship run. `GET /api/file` serves only `.wiki/`, `.cursor/rules|skills|agents/`, `AGENTS.md`, `README.md`, and `USAGE_GUIDE.md`. After restarting the dashboard, reload the page to pick up both new secrets.
     - **Where the state lives**: `.scratch/agent-sessions.json` (git-ignored) stores the live sessions, and `.scratch/agent-runs/` stores bot transcripts. A dashboard on another port keeps its own `agent-sessions-<port>.json`. After a restart, robots for Cursor chats park and disappear within a minute, and a bot run that was mid-stream shows that it stopped, while its leftover CLI process is ended. `GET /api/agents` returns the session list, including each session's `action`, `actionLabel`, `parentId` for helpers, `model`, and `reconnecting`. `GET /api/models` returns the model list. The planned 3D Isometric World page will read that endpoint and reuse `createAgentRobotMesh()` from `dashboard/public/robot-companion.js`.
     - **Three.js stays on this machine**: Run `yarn` once. The dashboard then serves Three.js r186 from `/vendor/three/`, and that route does not expose the rest of `node_modules`. The selected robot uses the full model, at up to twice the screen's pixel density and 60 frames per second, with a small glow on the eyes and status lamp. Each other lead robot draws at 30 frames per second without that glow. A helper robot uses the simpler model at the screen's native pixel density. If the operating system asks for reduced motion, the robot holds one pose and draws again only when its state, theme, size, or a direct action such as wave, drag, or spin changes. `?robotPreview=1` cycles the poses. `?robotFrozen=1` holds the current pose still. `?robotBench=8` places eight robots so you can check the frame cost. If WebGL cannot start, the pod draws a flat robot in the same shell, visor, and brass colours, and the status text and controls keep working.
  9. **Chat panels (Office view)**: The tray at the bottom right of the Office has **New chat**, **History**, a chip for each chat, and a count of live chats against a soft limit of six (`DASHBOARD_CHAT_SOFT_LIMIT`). A chat runs in the workspace as an ordinary IDE chat, under the same hooks as Claude Desktop, and uses your own Claude login. Run `npm run chat:install` once to download the engine (about 350 MB, into `dashboard/chat-engine/`). Until then, New chat says what is missing. The new-chat screen offers two profiles. Default allows every tool, and Scout turns off the file-writing tools but keeps the shell. Below the message box you pick the model, the effort and the mode (Ask or Plan). Type `/` for skills and commands or `@` for a file, and paste up to four images. Each chat gets a floating panel that you can drag or resize. Closing a panel hides it, and the chat keeps running until you press **Stop**. When the agent wants to run a tool that asks first, the request shows in the panel and as a bubble on that chat's Brommie, with the exact file, command or guard reason. **Allow once** and **Deny** work in both places. **Allow for this chat** is only in the panel and never writes a lasting rule. A request nobody answers is denied after 15 minutes. A plan from Plan mode shows as a card. Approving it puts the chat back in Ask mode, so each edit still asks. Focusing a panel rings its Brommie and helpers, and clicking a Brommie opens its panel. **History** lists this workspace's past sessions, searches them, and resumes one. The ring beside the chat title shows how full the context window is. It turns yellow at 50% and red at 85%, and clicking it shows where the tokens go and how fast the chat is filling. When a hook denies, asks or prints a message about a tool call, the tool card shows it word for word. To go back, press ↶ beside one of your messages while the chat is idle. You choose **Conversation only** or **Conversation and files**, and nothing on disk changes until you press the button. Files that Write and Edit changed are restored. Bash changes are not.
     - **Keyboard**: `F6` and `Shift+F6` move between the open panels and the tray. `Alt+A` jumps to the oldest waiting approval, where `1`, `2` and `3` answer it (`Y`, `N` and `O` on a bubble). With a panel's title focused, the arrow keys move the panel and `Shift` with an arrow resizes it. `Shift+Left` and `Shift+Right` on a tray chip reorder the chips. `Enter` sends, `Shift+Enter` adds a line, and `Esc` interrupts a reply. A screen reader hears a short status line for each panel ("Working on a reply", "Waiting for your approval", "Reply finished") and not the reply word by word. A long chat shows its newest 200 items, and **Show earlier** loads more. The ◐ tray button switches the glass panels to solid ones. `.wiki/architecture/dashboard-chat-panels.md` explains how it works and what it guards.

---

## 2. Day-1 Setup: Extracting the Live Codebases (`/extract-architecture`)

Once you open this folder alongside your live `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` repositories, run these two commands in agent chat (**Scout mode, read-only on your repos**):

### 2.1 Macro Repository Map (`Tier A`)
Use **Tier Fast**:
```text
/extract-architecture repo-map
```
*What it does*: Runs `scripts/graphify-sync.ps1`, seeds `.wiki/architecture/` from the community hubs in `.scratch/graphify/*/graphify-out/GRAPH_REPORT.md`, then confirms `package.json`, `nuxt.config.js`, storefront types, composables, middleware, Stencil checkout scripts, and Lambda handlers. It stamps the latest `git` commit SHAs into `.wiki/architecture/` and updates `.wiki/INDEX.md`.

### 2.2 Deep Feature Slice Extraction (`Tier B`)
Whenever you start working on a feature area (for example, Store Finder, Test Ride Emails, Bloomreach CMS Config, PDP Sticky Bar, or CycleScheme Checkout), use **Tier Standard**:
```text
/extract-architecture composables/useStoreFinder
```
or:
```text
/extract-architecture integrations/src/testRide
```
*What it does*: Traces the vertical slice from Vue components $\rightarrow$ composables/`ssrRef` $\rightarrow$ server middleware $\rightarrow$ external APIs $\rightarrow$ 11-storefront config $\rightarrow$ existing `.spec.ts` unit tests, and files a permanent guide into `.wiki/domain/` and `.wiki/invariants/`.

---

## 3. Your Daily End-to-End Ticket Lifecycle

```mermaid
flowchart LR
    A["1. /bearings\n(Check active work + last Jira sync)"] --> B["2a. /refine-story\n(Story Co-BA Triage)"]
    A -.->|"Optional interview first"| B0["2a. /grill-ticket\n(One question at a time)"]
    B0 --> B
    A --> B2["2b. /triage-bug\n(Bug RCA + Fix Plan)"]
    A -.->|"If Jira comment/edit detected"| B3["2c. /sync-ticket\n(Surgical Delta Sync)"]
    B --> C["3. /teach-me\n(Deep plain-English walkthrough)"]
    B2 --> C
    B3 --> D["4. /technical-analysis\n(Jira house format + 9-Point AI Spec + Dev SPs)"]
    C --> D
    D --> E["5. /implement-ticket\n(Red-Green Verifier Loop)"]
    E --> F["6. /senior-review\n(Paged-Senior Diff Audit)"]
    F --> G["7. /stow-knowledge\n(Compound into .wiki/)"]
    G -.->|"Periodic Meta-Upgrade"| H["8. /evolve-workflow\n(Audit & Upgrade Layer 3)"]
```

---

### Stage 1: Orient Yourself at the Start of the Day (`/bearings`)
- **Recommended Model**: Tier Fast
- **Prompt**:
  ```text
  /bearings
  ```
- **What You Get**: Reads the Jira state the last sync left in each manifest, with no Jira call, and opens with a **"Jira Updates Detected (Action Needed)"** callout if any refined ticket has unread Jira comments or edits. If the last sync failed or ran before today, it tells you to click **Sync now** in the bell. Then gives a 30-second summary of all active tickets in `.scratch/work/`, which requirements are `GREEN` vs. `RED` (blocked on Product), `.wiki/` health, and the exact recommended build order.
- **Hot cache**: `/bearings` and `/daily-update` finish by running `node scripts/hot-cache.mjs`, which rewrites `.scratch/hot.md`. The page holds at most 40 lines: tickets in flight with their stage, blockers and open asks, today's planned to-dos, and the next command to run. Git ignores it, and the script replaces it on every run, so edits do not last. To start every new chat with it, set `BROMPTON_SESSION_CONTEXT=1` in your environment (for Claude Code you can also put it under `env` in `.claude/settings.local.json`) and run `npm run setup` once so Cursor's `.cursor/hooks.json` picks up the hook. It is off by default because whatever a hook prints becomes model context in every chat. The agent still opens the files before it cites anything the page says.

---

### Stage 2a (optional first step): Get Interviewed on the Ticket (`/grill-ticket`)
Use this before `/refine-story` when you want to make the ticket's decisions yourself instead of reading them in a finished brief.
- **Recommended Model**: Tier Standard (Tier Deep for an Epic)
- **Prompt**:
  ```text
  /grill-ticket BS-3799
  ```
- **What happens**: The agent reads the ticket, the wiki, and the code first, and never asks you anything those can answer. Then it asks one question per turn, each with a recommended answer you can accept by replying **yes**. If your answer is vague ("probably", "same as usual", or a case left out), it restates one concrete reading and asks you to confirm it before writing anything down. **Don't know** is fine: with your agreement it becomes a Product Owner question, and your recommendation becomes the fallback. Decisions that belong to Product are never recorded as settled, even when you answer them.
- **Glossary and ADRs**: When a term settles, or a decision is hard to reverse, surprising without context, and a real trade-off, the agent shows you a draft glossary entry or a provisional ADR and writes it only after you confirm the wording.
- **Same engine inside two skills**: `/refine-story` and `/technical-analysis` run this interview as a step of their own before writing their documents, so running `/grill-ticket` first is optional. All three keep one `grill-log.md` per ticket.
- **Files**: `.scratch/work/<TICKET-ID>/grill-log.md` holds the open, settled, and routed decisions, so you can stop and resume. When no brief exists yet, run `/refine-story` next: it reads the log. When a brief already exists, `/grill-ticket` applies the decisions to `brief.md` and `po-questions.md` itself.

### Any time: Talk an Idea Through (`/sparring`)
Use this when the idea is not one ticket yet: a design, a workflow change, a tool choice, or a hunch you want tested.
- **Recommended Model**: Tier Standard
- **Prompt**:
  ```text
  /sparring Should the Agent Office keep a history of every subagent run?
  ```
- **What happens**: The agent restates the idea and checks it has understood you. Then it asks one question per turn, with a recommended answer and the reason for it. It reads the workspace, the wiki, and the product repositories (read-only) to answer facts itself. A bare "agreed" or a hedged answer gets pushed back until you confirm one concrete reading. After you have accepted a few recommendations in a row, it spells out what the next one costs, so a yes stays a real choice.
- **Research**: When a question needs outside facts, the agent hands one narrow question to the `sparring-researcher` subagent, which runs in the background and leaves one cited file in `research/`. The interview carries on while it works.
- **Files**: `.scratch/work/_discussions/<date>-<slug>/notes.md` is rewritten after every answer, so you can stop at any point and reopen the discussion another day. Draft glossary terms and ADRs wait in `proposals.md`, and nothing reaches `.wiki/` until you approve it. When you say it's done, the agent writes a summary, marks the discussion done, and suggests a next command (a new ticket, `/refine-story`, or `/evolve-workflow`). It never runs that command itself.

---

### Stage 2a: Co-BA Dev Refinement & Question Triage (`/refine-story`)
When a **Story** ticket moves from **Backlog $\rightarrow$ Dev Refinement** without a Business Analyst:
- **Recommended Model**: Tier Standard (single story) or Tier Deep (multi-story / Epic)
- **Prompt**:
  ```text
  /refine-story BS-3799
  ```
- **How It Protects You from Random/Noisy Questions**:
  1. It reads the epic's prototype once per version. If the epic links one, Step 1b opens the newest version in a browser and writes `.scratch/work/<EPIC-ID>/design-inventory-v<version>.md` from `design-inventory.template.md`: every screen's fields, labels, required or optional, and visible copy, with the file hash and the date the epic started linking it. Later child stories reuse that file. The acceptance criteria are the requirement, and QA tests against them. The PO draws the prototype to give the team an idea of the design, so it guides layout, order and flow only where the criteria say nothing, and anything taken from it is labelled "from the prototype (indicative)".
  2. It climbs the **Ponytail 7-Rung Resolution Ladder**. It checks Jira field edit timestamps (`Feature Descriptions` vs `Story Description`), struck-through scenarios, tech lead comments, `.wiki/`, and live code.
  3. It sorts every scenario into **3 Buckets**:
     - **Bucket A (Straightforward & Settled)**: Resolved from the ticket or the code, then written into `brief.md` with the evidence, so you can answer if a teammate asks. It does not become a Product Owner question.
     - **Bucket B (Technical Feasibility Mismatch)**: Where the ticket assumes an API or behavior that doesn't exist in code. Translated into a jargon-free PO question with a concrete **Recommended Fallback**.
     - **Bucket C (True Customer Experience Contradiction)**: Where two active artefacts conflict (e.g., story AC vs. story note). Framed as a crisp **Option A vs. Option B** choice for Product. A difference between the criteria and the prototype is not one of these until you say Product must decide it.
  4. Before it writes anything, it grills you (Step 3a). It uses the same engine as `/grill-ticket`: one question per turn, a recommended answer you accept with **yes**, and no question that the wiki, an ADR, the glossary or the code already answers. It asks about every difference between the criteria and the prototype (recommended answer: the criteria win) and every other decision the ladder could not settle. Wording differences on pages whose copy comes from Bloomreach (headings, intros, button labels, help lines) come up once as a group, because editors set that copy per market and the code only keeps a UK English fallback. Your answers go into `grill-log.md`, and the brief records each one as "Decided by developer in grill, <date>". A run from the dashboard bot or auto-sync has nobody to ask, so it writes the questions to `grill-log.md` as pending and settles none of them.
- **Files Generated in `.scratch/work/<TICKET-ID>/`**:
  - `brief.md`: Connected plain-English walkthrough, embedded code snippets, Mermaid diagram, and your **"How to Defend This in Refinement"** 3-minute mental model. Its requirements matrix has a **Design (prototype vX, indicative)** column between the literal AC and the code reality, so what Jira says, what the design shows, what the code does and what we recommend stay in separate columns.
  - `po-questions.md`: Clean fenced block ready to copy-paste into Jira/Slack for the PO (zero internal variable names), plus internal fallback notes below. When no question is open, the fence is one or two plain sentences. Save `openPoQuestionsCount`, then `node scripts/audit-po-questions.mjs BS-XXXX` fails a heading, a list, a restated decision, or a confirmation note.
  - `manifest.json`: Dashboard status contract (`GREEN` vs `RED` counts) plus the initial `jiraSync` baseline (`node dashboard/jira-sync.mjs ack BS-XXXX`) so future Jira comments or edits trigger a notification. If you run `/refine-story` on a ticket that already has refined artifacts, its Step 0 Jira Drift Gate stops and routes you to `/sync-ticket BS-XXXX` instead of overwriting from scratch.

---

### Stage 2b: Bug Triage, Probable RCA & Fix Plan (`/triage-bug`)
When the Jira issue type is **Bug** (or you need a root-cause breakdown before coding a defect):
- **Recommended Model**: Tier Standard (single-repo) or Tier Deep (multi-repo / deep regression). Escalate to the largest available model for Nuxt 2 `ssrRef` hydration bugs or `brompton-cornerstone` checkout/payment defects.
- **Prompt**:
  ```text
  /triage-bug BS-XXXX
  ```
  *(Alias: `/bug-triage BS-XXXX`)*
- **What the 8-Stage Pipeline Does**:
  1. **Intake & Evidence Normalization**: Preserves raw steps, expected/actual, environment/storefront, stack traces, and redacts PII and secrets.
  2. **Validity, Noise & Duplicate Check**: Read-only JQL plus `.scratch/work/` and `.wiki/` similarity (component and failure signature, not generic words on their own).
  3. **Failure Classification & Routing**: Application, external API, env/config, data/CMS, or flaky test, then a route to `brompton-vsf`, `cornerstone`, or `integrations`.
  4. **Severity vs. Priority (kept separate)**: Severity is technical impact (`CRITICAL` to `LOW`). Priority is business urgency (`P1` to `P4`).
  5. **Symptom vs. Probable RCA**: A causal chain with Confidence, Alternatives, and a Next Verification Step. The cause stays a hypothesis until that step passes.
  6. **Bug 3-Bucket Triage & Disposition**: **A** confirmed in code, **B** missing QA, env, or upstream evidence, **C** a bug report that conflicts with the intended experience or needs a priority choice. Disposition: Immediate Fix, Schedule in Sprint, Await Clarification, or Close (Duplicate/By Design).
  7. **Surgical Fix Plan**: Three files. `jira-tech-analysis.md` uses the same house format as a story: the probable cause, then the systems and files to change. `agent-tech-spec.md` stays the full 9-point spec. The Implementation Blueprint states the probable cause, how confident we are, and the next check, plus calibrated Dev Total SPs.
  8. **Human Review Gate**: Dashboard `manifest.json` gets `ticketType: "BUG"`, `bugTriage`, and `devStoryPoints`. Jira stays read-only.
- **Files Generated in `.scratch/work/<TICKET-ID>/`**:
  - `brief.md` (from `bug-brief.template.md`): Intake, causal Mermaid, RCA hypothesis table with every hypothesis ranked by the cheapest check that could prove it wrong, defendability pitch, fix blast-radius matrix, Bug 3-Bucket summary.
  - For a security advisory (`/triage-bug SEC-<advisory-id> --advisory`), `brief.md` comes from `advisory-brief.template.md` instead: advisory intake, exposure path, a runtime and dependency inventory read from `origin/dev`, an exposure and remediation matrix, and verification steps. The manifest uses `ticketType: "SECURITY"`.
  - `po-questions.md`: Copy-ready `@QA` repro requests and/or `@PO` behavior/priority questions.
  - `jira-tech-analysis.md`: House-format root cause and fix plan for the Jira Technical Analysis field.
  - `agent-tech-spec.md`: Full 9-Point AI-Agent Spec for `/implement-ticket`.
  - `implementation-plan.json`: The adaptive interactive fix plan derived from the agent spec.
  - `manifest.json`: Includes optional `bugTriage` and `devStoryPoints`.
- **Dashboard**: Creating a ticket with Type = `Bug` scaffolds the bug brief and recommends `/triage-bug BS-XXXX` automatically.

---

### Stage 2b (security): Scan a Repository With the Company Baseline (`/security-scan`)
The company publishes a security scanner, `sec-baseline`, as a skill in `Brompton-Bicycle/brompton-sec-baseline`. It checks dependencies, secrets, risky settings, and code patterns, plus live advisory feeds, and writes a report into `<repo>/.sec-baseline/`. `/security-scan` runs it from this workspace and turns what it finds into tickets.
- **Recommended Model**: Tier Standard
- **Keep the scanner current**: The scanner lives in `~/.claude/skills/sec-baseline`, outside this repo, and two releases can carry the same version number. `node scripts/sec-baseline.mjs status` compares the installed files with the latest release on GitHub and says `current`, `outdated`, `missing`, or `unknown`. `npm run update` prints the same line. When it is not current, it prints the command to run yourself, pinned to the release tag:
  ```bash
  npx github:Brompton-Bicycle/brompton-sec-baseline#v0.1.0 setup --agents claude --scope user --yes --no-prefetch
  ```
  `/security-scan` stops before scanning until the check says `current`. Cursor reads `~/.claude/skills` too, so one install covers both tools.
- **Run it**:
  ```text
  /security-scan brompton-vsf
  ```
  The skill fetches the repo and records which commit it scanned, then follows the company skill step by step. You approve the scan plan once: which scanners run, any per-user installs, whether to install `node_modules` for Dependency-Check, and production runtime versions. The NVD key, which speeds up Dependency-Check, is something you set in your own terminal with `sec-baseline config nvd-key`.
- **Without admin rights**: Trivy, Semgrep (through `uv`), `npm audit`, `yarn audit`, and the live advisory check all install per user. Dependency-Check needs Docker or Java 11+, and SonarQube needs Docker. Until you have those, the report lists them as coverage gaps, and a gap is never a clean result. Once Docker is installed, the scanner picks it up on its own.
- **Fix details in the dashboard**: After grouping, the skill runs `node scripts/sec-units.mjs <repo> --write`. For each fix unit it reads the lockfile to find which `package.json` entry pulls the package in, whether that code runs in the live app, the build, dev tools, tests or CI, which source files import that entry, and whether a lockfile refresh, an override pin or a major upgrade is needed. It also adds a rough story-point estimate and a Jira draft. Upgrades that one lockfile change can close together become a batch. In vsf, for example, four crypto packages that all arrive through `crypto-browserify` form one batch. The skill then writes its own fix paragraph and a humanized Jira draft for P0 units and batches. On the Security view, each repo card lists its fix units and batches, and **Fix details** opens a full-screen dialog with the suggested fix, effort, blast radius, affected areas, the advisories it closes and the next command. **Copy Jira ticket** copies the draft as rich text for Jira, which you paste yourself, because Jira stays read-only from this workspace.
- **From findings to fixes**: The skill groups the P0 and P1 findings into fix units, one change each (for example, one package upgrade that closes several advisories), and asks which to open. Each one you pick becomes a local `SEC-<n>` ticket holding `sec-baseline-findings.json`. Then run `/triage-bug SEC-<n> --advisory`, `/technical-analysis`, `/implement-ticket`, and `/senior-review` as for any ticket. The fix is accepted when `sec-baseline scan --only <scanner>` lists those finding IDs as fixed.
- **DevOps first**: Before it scans, the skill lists the areas of the repo that DevOps owns or shares, such as Terraform, the deploy workflows, SAM templates, and lockfiles on the Alokai npm mirror. It then asks whether you want to tell DevOps before it starts. Each SEC ticket it opens records which DevOps files its fix would change in `manifest.json` `devops`. A fix that lives entirely in DevOps files, such as a Terraform setting, becomes a handoff: `/triage-bug --advisory` writes `devops-handoff.md`, a message you send to DevOps, in place of a fix plan. The Security view and the ticket list show a DevOps chip. The bell shows "Needs DevOps sign-off" until you record who approved the change in `devops.approvedBy`, and "Tell DevOps" until you record `devops.askedOn` for a shared file. The map is provisional until DevOps confirms it, and the workflow enforces it anyway. Details are in `.wiki/invariants/devops-ownership.md`.
- **Files**: reports stay in `<repo>/.sec-baseline/` and are never committed. The index the dashboard reads is `.scratch/work/_security/<repo>.json`, which is per machine and git-ignored.

---

### Stage 2c: Keep a Refined Ticket Current With Jira (`/sync-ticket`)
Product Owners answer questions in Jira comments, and stories get edited after refinement. The workflow notices both and asks you before it changes anything.
- **Recommended Model**: Tier Standard
- **How detection works**: The dashboard reads Jira when it starts and when you click **Sync now** in the bell, through the Claude Code CLI and the read-only Atlassian MCP. It records the result in each ticket's `manifest.json` under `jiraSync`. There is no timed check, so a dashboard left open all day only learns about new Jira edits when you click Sync now.
- **One-time setup**: Install `claude`, sign in, and authenticate `atlassian` under `/mcp` (Step 2c). `/sync-ticket` and the drift gates use the same path through `node dashboard/jira-sync.mjs check BS-XXXX`.
- **What you see**: A count on the bell icon, a "Jira updated" badge on the ticket in the sidebar, and a "Jira story updated" next step on the ticket itself.
- **What you do**: Open the bell, read the card, then copy and run:
  ```text
  /sync-ticket BS-3799
  ```
  The skill shows the changes, moves answered questions into Bucket A in `brief.md`, flips resolved `RED` rows to `GREEN`, and replaces a closed Product Owner fence with one or two plain sentences. It saves the question count, runs `node scripts/audit-po-questions.mjs BS-XXXX`, rewrites the Working Fallback in the tech specs if they exist, rebuilds the Implementation Blueprint and its diagram from the updated agent spec, and resets the Jira baseline so the notification clears.
- **Safety gate**: `/refine-story`, `/technical-analysis`, and `/implement-ticket` stop and point you to `/sync-ticket` while a ticket has an unread Jira update or a sibling contract change, so a spec or a change is never built on old requirements. A prototype change does not stop them (see below).
- **Auto-sync (startup and Sync now)**: Each time the dashboard starts, and each time you click **Sync now**, a background Claude Code run brings changed tickets up to date without you copying commands. First, one cheap Jira search asks only for each ticket's and epic's last-updated time (about 15 seconds and a few cents). The normal field read then runs on just the tickets that moved, plus any ticket that has no Jira baseline yet, so a status or assignee change does not count as a requirement change. A free triage comes next. A change that only moved a field no document uses (status, assignee, sprint) is cleared on the spot, and tickets whose only change is new comments go to one batched model call that clears chatter such as PR approvals. Only real requirement, epic, or contract changes reach an agent, at most `JIRA_AUTO_SYNC_MAX_TICKETS` (default 6) per run, and the rest wait in the bell for the next run. Tickets with a Jira or sibling change are grouped by their cross-story contracts. A lead agent runs `/sync-ticket` through one subagent per ticket: unrelated groups run in parallel, and linked tickets run one after another, provider first, because a sync can edit a sibling's contract row. Only the lead writes to `.wiki/`, after every group finishes. Each subagent clears its own ticket as its last step with `node dashboard/jira-sync.mjs ack-local BS-XXXX`, which uses the Jira read the dashboard already made, so a run that stops halfway never makes the next run sync the same tickets again. Only one run can be active on the machine at a time. The lead, its subagents, and both Jira reads all use `JIRA_AUTO_SYNC_MODEL` at `JIRA_AUTO_SYNC_EFFORT` (default `claude-sonnet-5-5` at `medium`). Progress is in `.scratch/work/_auto-sync.json` and `/api/jira/status`. Set `JIRA_AUTO_SYNC=off` in `.env` to skip the startup run and sync only when you click Sync now. Run `node dashboard/auto-sync.mjs plan` to see what it would sync.
- **From a terminal**: `node dashboard/jira-sync.mjs check BS-XXXX` reads one ticket now and flags it if Jira moved. `ack BS-XXXX` takes the current Jira state as the baseline. `node dashboard/auto-sync.mjs run` starts the full sync, the same as Sync now.
- **When a sibling story changes**: Jira only tells you about a ticket's own text. When BS-3799 changed the rule for its empty store list, BS-3803 and BS-3812 relied on that rule, and their Jira text stayed the same. To catch this, the story that builds something keeps a `### Cross-story contracts` table in its `agent-tech-spec.md`, one row per helper, copy key, or rule, naming the stories that use it. Each of those stories lists the row in `manifest.json` `consumes` with the fingerprint it last read. `node scripts/check-contracts.mjs check` compares them, and the dashboard does the same on every page load. A changed, removed, or newly added row puts a "Sibling change" card in the bell and a "Sibling story changed" next step on the consumer. `/sync-ticket` updates the consumer from the provider's row and runs `node scripts/check-contracts.mjs ack BS-XXXX`. After it edits a row itself, it names the stories that row now flags and asks whether to sync them in the same session.
- **When the prototype changes**: Product often publishes a new prototype version and points the epic at it without editing any story's acceptance criteria. That is how epic BS-3798 moved to prototype v1.8, which added an optional Message field and dropped the phone country-code picker. Each story stores the prototype it was refined against in `manifest.json` `prototype` (URL, version, file hash, inventory). `node scripts/check-prototype.mjs check` runs with every Jira check and auto-sync, compares that baseline with the prototype the epic links now and with a fresh hash of the file, and puts a "Prototype change" card in the bell for every affected story. The card is a heads-up. The prototype is indicative, so it blocks nothing: BS-3804's criteria still ask for the country-code picker, and the team builds it. The next `/refine-story`, `/technical-analysis` or `/sync-ticket` re-reads the new version and grills you on the screens that changed, then `node scripts/check-prototype.mjs ack BS-XXXX` stores the new hash. Auto-sync leaves these for you.
- **Done is not shipped**: A `DONE` ticket keeps getting Jira checks until `/stow-knowledge` sees its PR merged and records `shippedTo`. Until then, a story that depends on it shows "Built but not on dev yet" in its next step.
- **Closed in Jira**: When someone archives a ticket, closes it as Won't Do, or resolves it without a change, the next skill run sets the stage to `CLOSED` and records who closed it, when, and why. Only Jira's own record counts, never the agent's view that a ticket looks unnecessary. The dashboard shows a "Closed in Jira" note instead of the stage steps and sorts the ticket to the bottom of the list. A story that depends on it is told to decide whether it still needs that work. The Jira check still reads closed tickets for new comments and edits, but a reopen that changes only the Jira status does not reach the bell, so run `/sync-ticket BS-XXXX` yourself when you hear a ticket is back.

---
### Stage 3: Understand a flow (`/teach-me`)
Before a refinement call, or whenever a composable, SSR state (`useAsync`/`ssrRef`), or integration is unfamiliar:
- **Recommended Model**: Tier Fast (or Tier Standard for deep SSR/cross-repo flows)
- **Prompt**:
  ```text
  /teach-me BS-3799
  ```
- **What You Get**:
  1. **Layer 1 (60-Second Big Picture)**: Plain-English story of what happens for the customer (explaining every Brompton term on first use).
  2. **Layer 2 (Visual Mermaid Diagram)**: Exact sequence/data flow diagram.
  3. **Layer 3 (Guided Code Walkthrough)**: Relevant code snippets embedded directly in the chat so you never have to hunt through files manually.
  4. **Layer 4 ("How to Defend This in Refinement")**: Your 30-second pitch, why we chose this surgical approach, and ready answers to tough questions senior devs might ask.

---

### Stage 4: Technical Analysis, Implementation Blueprint, and Dev Total SPs (`/technical-analysis`)
Once you are ready to populate the Jira **Technical Analysis** field (`customfield_11167`) and size the story:
- **Recommended Model**: Tier Standard
- **Prompt**:
  ```text
  /technical-analysis BS-3799
  ```
  You can generate the Technical Analysis while Product questions are still open. The skill writes the provisional Working Fallback and the difference if Product picks the other option. If `manifest.json` has `jiraSync.stale === true` (unread Jira comments or story edits), Step 0 stops and shows the alert so you can run `/sync-ticket BS-3799` before generating the spec.
- **Developer grill (Step 4a)**: Before it writes the spec, the skill asks you, one question per turn with a recommended answer, about the approach choices the code leaves open, each cross-story contract row this story provides or relies on, and any difference between the criteria and the prototype that appeared since refinement. It checks every question against the wiki, the ADRs, the brief and `grill-log.md` first, so it never asks what is already written down. Your answers go into the spec as "Decided by developer in grill, <date>". A bot run keeps each one as an **Open choice** and writes it to `grill-log.md` as pending.
- **Dev Total SPs** (`1 SP` ≈ 4 hours tracked coding, unit tests, story testing, and PR):
  - Formula: Base Scope + UI/SDK + CMS/External + SSR/Blast-Radius (`0.5` increments)
  - Complexity Tier: **S** (`0.5–1.5`), **M** (`2.0–3.5`), **L** (`4.0+` or cross-repo)
- **What You Get**:
  1. **`jira-tech-analysis.md`**: The block you paste into the Jira Technical Analysis field. It follows the engineering manager's sample: one section for each external system or repository file this story changes, with no opening paragraph. Each bullet says what can be, should be, or will have to be changed, with the line number inline. Current state starts with "Currently" and carries its change, and one bullet per file lists what stays as it is. When another ticket must merge first, the first bullet says so. The story-point table stays under the fence and is not part of the paste. The skill compares sibling stories, runs a deletion-only pass, and runs `node scripts/audit-jira-prose.mjs BS-XXXX`. A bullet that describes code without a change (`STATE_WITHOUT_CHANGE`), more than one keep-as-is bullet (`KEEP_SPRAWL`), an "if it is already there" instruction (`CONDITIONAL_INSTRUCTION`), an unstated `dependsOn` ticket (`MISSING_DEPENDENCY`), an empty section, an unlabelled either/or, or sizing arithmetic fails that audit. Rhythm, repeated wording, an unmarked current state, and a file with no line number stay warnings. Older analyses stay in their ticket folders until you run `/technical-analysis` for that ticket again.
  2. **`agent-tech-spec.md`**: Full 9-point spec (invariants, exact files and lines, blast radius, red-green verifier) for `/implement-ticket` and `/senior-review`. Each unit-test row names the input, the result the story requires, and the changed line that test must catch.
  3. **`implementation-plan.json`**: The adaptive map for the Technical Analysis meeting. Its main spine shows how the finished change runs, while numbered build steps attach to the runtime areas they modify. Each ticket gets its own topology and concrete labels. The evidence drawer carries exact files, external systems, tests, decisions, market rules, security constraints, and any spec-backed code excerpts. `node scripts/audit-implementation-blueprint.mjs BS-XXXX` rejects generic labels and fails when the plan disagrees with the agent spec or manifest.
  4. **`manifest.json` field `devStoryPoints`**: Total, tier, four factor scores, rationale, and reference tickets. `artifacts.implementationPlan` points at the adaptive plan.
  5. **Cross-story contracts**: When another story builds on this one, `agent-tech-spec.md` holds the `### Cross-story contracts` table, and this is the only place that contract is written. When this story builds on a sibling, it cites `BS-XXXX#C1` and adds the row to `manifest.consumes`. `npm test` fails on a malformed table or a `consumes` entry that points at a ticket without a spec.
- **Dashboard**: The Tech Spec tab opens on **Implementation Blueprint**. Role presets switch between Overview, Product, Developer, QA, and Risks without changing the saved plan. Selecting a runtime node or build step opens its evidence, and Previous/Next follows the implementation sequence. Present keeps the large canvas and collapsible evidence drawer available during a call. Jira Technical Analysis shows the house-format block. **Copy for Jira** puts rich text on the clipboard, so the paste keeps headings, nested bullets, and code. When the browser refuses that rich copy, the button copies the plain markdown. The AI Agent Spec remains a separate mode.
- **Older tickets**: After an adaptive version 2 plan is authored and passes its audit, `npm run blueprint:migrate` removes the obsolete markdown blueprint and manifest key. It does not generate generic graph content.

---

### Stage 5: Implement with Karpathy's Verifier Loop (`/implement-ticket`)
When Product answers (or you decide to code against the documented **Working Fallback**):
- **Recommended Model**: Tier Standard (Single repo). Escalate to the largest available model if the change spans 2 or more repos, or a behavior check fails twice. One repair of a test that does not compile stays on Tier Standard.
- **Prompt**:
  ```text
  /implement-ticket BS-3799 using the provisional Working Fallback
  ```
- **What It Does (Ship Mode)**:
  0. **Pre-Implementation Jira Drift, DevOps & Blocker Gates**: Stops if `manifest.json` has `jiraSync.stale === true` (unread Jira comments or edits) and asks you to run `/sync-ticket BS-XXXX` first so code is never built against stale requirements. Stops too when the ticket changes a DevOps-owned file and `devops.approvedBy` is empty, and tells you to ask DevOps first. If any requirement is still `RED`, asks whether to build against the Working Fallback or `GREEN` items only.
  1. **Step 1 (Read Before Write)**: Reads target files, types, shared callers, and existing `.spec.ts` files.
  2. **Step 2 (Baseline Lock)**: Runs existing unit tests to prove untouched callers start `GREEN`.
  3. **Step 3 (Red Phase)**: Writes one behavior per new test, checks that spec for type errors, and confirms the test fails because the product behavior is missing (`RED`). The expected value comes from the spec.
  4. **Step 4 (Green Phase)**: Writes the minimal surgical code until the new and existing unit tests pass (`GREEN`). A test that fails to compile gets one repair. A behavior check that fails twice stops the loop.
  5. **Step 4b (Changed-line check)**: Reverts each changed logic line or template binding in turn. The new test must fail, and it must pass again when the line is restored. When the spec does not require that line, the run stops and asks you.
  6. **Step 5 (Lint & Postman Sync)**: Runs ESLint/TypeScript checks and updates Postman collections if API contracts changed.
  7. **Step 5b (Local browser smoke)**: After the linters pass, a chat that has browser tools opens the local storefront and runs the visible checks from the QA smoke list in `agent-tech-spec.md`. It writes pass or fail into `pr-and-qa-handover.md` with the URL, the locale, and what was on the page. `LOCALHOST_ISO_CODE` is a shop key such as `DE` or `JP`, which loads `de-DE` or `ja-JP`. A locale string such as `de-DE` leaves the page on US English. Restart the dev server to change language. One server runs one language, and the Windows hosts file can stay as it is. Do not submit a form that emails a dealer, takes a payment, or places an order. On a booking story, read the outgoing field and stop before send. Payment, financing, and a dealer email that actually sends stay with the person testing. A dashboard Run here job starts `agent -p` with no browser attached, so the handover says the page was not opened. The check looks at the copy this story changes. The map article, the store-type list, and a parked story can stay in English. On `localhost:3000` the shop name stays United States, and a foreign city or the American default city still passes.
  8. **Step 6 (Handover Generation)**: Writes the pull request description, the `@QA` steps, and the Step 5b smoke record into `.scratch/work/<TICKET-ID>/pr-and-qa-handover.md`. The description includes **Merge Danger**: whether a revert alone undoes the change (two-way) or a CMS, config, env, data, or external-system change also has to be undone (one-way), and the blast radius from the spec.
  9. **Step 6a (Manual test checklist)**: Writes `.scratch/work/<TICKET-ID>/manual-test-checklist.json` with one check per QA smoke line in the spec, plus one for each market or edge case the diff adds. Each check carries its Step 5b result as the smoke status. Only you tick a check, in the dashboard's **PR and QA handover** tab, and the ticket card shows how many you have ticked. A smoke pass does not tick anything, and an unticked check blocks no stage, `Done`, or `/stow-knowledge`.
  The agent never runs `git commit` or `git push` in a product repository. You keep control of product Git. Workflow changes in this workspace repo are different: the agent commits them on a `workflow/<slug>` branch and merges them through a PR (see `AGENTS.md` §5).

---

### Stage 6: Paged-Senior Code Review (`/senior-review`)
Before you commit and push your branch:
- **Recommended Model**: Tier Deep
- **Prompt**:
  ```text
  /senior-review BS-3799
  ```
- **What It Audits**: Reviews your local `git diff` plus the full files of untouched shared callers for accidental regressions, `ssrRef` hydration mutations, `NUXT_ENV_*` mapping traps, 11-storefront breaks, and GDPR/PII leaks in GTM `dataLayer`. It also checks that each new test asserts one behavior from the spec and would fail if that changed line were removed. The verdict is `🔴 BLOCKER`, `🟡 NIT / SMELL`, or `🟢 VERIFIED SAFE`.
- **Two reviewers, side by side**: Two subagents read your diff at the same time, each starting fresh and neither seeing the other's notes. `spec-reviewer` checks it against `agent-tech-spec.md`: every required change is there, nothing extra was added, files the spec leaves alone are untouched, contract rows hold, and each test asserts the spec's value. `blast-radius-auditor` checks it against the workspace standards: shared callers, invariants, file placement, markets, env, PII, and test shape. The main review opens every line they cite before it counts, drops anything the code does not show, and lists the spec findings and the standards findings separately. When the two disagree, the finding is a decision for you.
- **When It Finds a Blocker**: The review never fixes code itself. It writes `review-findings.md`, which opens in the ticket's **Review findings** tab, and marks the manifest `seniorReview.verdict: "BLOCKED"`. The ticket stays at `In Review`, so stories that depend on it still count it as built. The next-step bar then shows **Fix review blockers** and copies `/implement-ticket BS-3799`. That run stays on your feature branch and fixes only the listed blockers, with a failing test first for each one. It stops and asks you about any blocker marked as a decision. When it finishes, it sets the verdict to `FIXES_APPLIED`, and the bar goes back to `/senior-review` for a second look. A clean review sets `PASSED` and moves the ticket to `Done`.

---

### Stage 7: Compound Knowledge & Check Wiki Health (`/stow-knowledge` & `/wiki-lint`)
After finishing a refinement or implementation:
- **Recommended Model**: Tier Standard (for `/stow-knowledge`) or Tier Fast (for `/wiki-lint`)
- **Prompts**:
  ```text
  /stow-knowledge BS-3799
  ```
  and after pulling `dev`/`development` from teammates:
  ```text
  /wiki-lint
  ```
- **What They Do**:
  - `/stow-knowledge` folds new code citations, edge cases, and ADRs from `.scratch/work/<TICKET-ID>/` into `.wiki/` and logs the operation in `.wiki/LOG.md`. It adds settled terms to `.wiki/domain/GLOSSARY.md`, and it writes an ADR from `adr.template.md` only when a decision is hard to reverse, surprising without context, and the result of a real trade-off. When the local graph exists, it also records the verified nodes with `graphify save-result` and `graphify reflect` under `.scratch/graphify/`.
  - `/wiki-lint` runs `npm run wiki:check`, then checks `git diff` between each page's `verifiedCommit` and `HEAD`, flagging and updating any `.wiki/` page whose underlying source files were modified by teammates. It also compares Graphify `built_at_commit` with those SHAs, surfaces stale graph lessons, lists claims marked `[!unverified]` or `[!contradicted]`, and reports what a `LOG.md` fold would move.

### Reading the Wiki in Obsidian
Open the `.wiki/` folder as an Obsidian vault (Open folder as vault). The links are ordinary relative Markdown links, so the graph view and the backlinks pane work straight away: open an ADR and the backlinks pane lists every page that cites it. Obsidian keeps its own settings in `.wiki/.obsidian/`, which git ignores.

The graph also shows tickets and systems as their own nodes. `npm run wiki:concepts` writes a note for each system in `systems.json` to `.wiki/systems/` (named with the GLOSSARY name, with avoided names such as Exponea as aliases), listing what the system is, its cited data flows to other systems, and its domains. It writes a note for each ticket folder to `.wiki/tickets/` with the stage, open Product Owner questions, DevOps state, epic, dependencies, and contracts, plus a short reference note for a ticket that a page names but nobody has refined here, such as an epic. Each page then links to those notes through its properties: `tickets` holds wikilinks such as `"[[BS-3800]]"`, `systems` lists the external systems its text mentions, and `decisions` lists the ADRs it cites. Open `Randem Retail` and the backlinks pane lists every page and ADR that talks about Randem. For a clean graph, type `-file:INDEX -file:LOG -file:GLOSSARY` into the graph filter, because those three pages link to everything. Write your own notes under a generated note's `## Notes` heading; the script rebuilds everything above it on each run and never deletes a note you wrote in. When a ticket folder disappears, its note stays and is marked `status: archived`. The stand-up hub notes that `/daily-update` writes in your own vault carry a link that opens the matching ticket note here.

Obsidian shows each page's properties at the top: `category`, `repos`, `verifiedCommit` (the commit the page's citations rest on, as `repo@sha`), `verifiedOn` (the last day someone checked the page against the code), `status` (`current`, `drifted`, or `provisional`), and `tickets`. Open `wiki.base` for a table of every page with the oldest check first, and a second view of the pages that need a re-read. `/wiki-lint`, `/stow-knowledge`, and `/extract-architecture` keep these properties current, and `npm test` fails when one is missing or malformed, when a `[[link]]` does not open a note, or when a Markdown link points at a folder or a non-note file, which Obsidian would show as an empty note. `INDEX.md` keeps one line per page, so any fact that matters lives in the page body.

When a page holds a claim nobody could confirm, the claim sits under a callout such as `> [!unverified] Whether the running Alokai deployment was rebuilt on the Node 22 image (2026-11-10)`. Agents re-read the code before they rely on it, and `npm run wiki:check` lists every one.

`LOG.md` grows with every run. `npm run wiki:fold` shows which entries are older than the first day of last month, and `npm run wiki:fold -- --apply` moves them unchanged into `.wiki/log/YYYY-MM.md`, leaving one summary line per month. Run it when `LOG.md` has no uncommitted edits, then ship the change with `/ship-workspace`.

`.wiki/raw/` also holds the files `/capture` copied from your vault inbox (see Housekeeping below). Each is named `YYYY-MM-DD-<slug>-<sha8>.<ext>`, and `.wiki/raw/_captured.json` records where it came from.

---

### Stage 8: Periodic Workflow Self-Improvement (`/evolve-workflow`)
Domain pages in `.wiki/` (Layer 2) update during ticket work. The workflow files themselves (Layer 3: `AGENTS.md`, `.cursor/rules/`, `.cursor/skills/`, `.cursor/agents/`, `.scratch/work/_templates/`) stay as they are until you ask for a workflow change.
- **Recommended Model**: Tier Standard
- **Three Ways to Use It**:
  1. **Retrospective Friction Audit (After Finishing a Few Tickets)**:
     ```text
     /evolve-workflow retro
     ```
  2. **Add a Feature or Optimize the Workflow**:
     ```text
     /evolve-workflow add a field for Jira Sprint ID to manifest.schema.json and brief.template.md
     ```
  3. **Audit Rule Token Budgets (`75-Line Anti-Bloat Cap`)**:
     ```text
     /evolve-workflow lint-rules
     ```

### Housekeeping: Ship Your Workspace Changes to `main` (`/ship-workspace`)
Every refinement, sync, and wiki file-back leaves files changed in this workspace. Run this from an IDE chat when the pile builds up. It plans commit batches with `node scripts/workspace-batches.mjs` (one per ticket folder, one for the wiki, one per workflow area, and one shared commit for tickets whose only change is a synced `manifest.json`), reads each diff to write a plain-English commit message, and shows you the plan once. On your yes it commits on a `workflow/workspace-sync-<date>` branch, runs `npm test`, opens a PR, squash-merges it, and fast-forwards your local `main`. The merge also deletes the local branch; if one is ever left behind, the skill gives you the delete command, because the guard blocks `git branch -D`.
- **Recommended Model**: Tier Fast
```text
/ship-workspace
```

### Housekeeping: Write Your Stand-up Note (`/daily-update`)
When you work across several tickets and agent chats at once, it is hard to remember at stand-up what moved where. Run this from an IDE chat at any time of day. `node scripts/daily-update-gather.mjs` collects the facts read-only: ticket stages, `.wiki/LOG.md` entries, dashboard todos, your commits and PRs, and a digest of every Claude Code and Cursor chat since your last note. The skill also reads your assigned Jira issues. It then writes four short lists into `Stand-ups/<date>.md` in your Obsidian vault. **Yesterday** covers everything since the day after your previous note, so a Monday covers Friday. **Today** covers midnight to now and grows each time you run it. **Blockers** names who has to clear each one, and **Questions** are the decisions you want from someone. `node scripts/daily-update-note.mjs` merges each run into the note. It refreshes lines you have not touched, leaves edited lines alone, never brings back a line you deleted, and marks cleared blockers as resolved. The vault is found automatically under your OneDrive or Documents folder. Set `DAILY_UPDATE_VAULT` (and `DAILY_UPDATE_FOLDER`, default `Stand-ups`) to override it.

Every run also writes a hub note, `Tickets/<ID>.md` beside your `Stand-ups/` folder, for each ticket the note mentions. Stand-up lines link the hub (`[[BS-1461]] ([Jira](...)):`), so the backlinks pane on a hub lists every stand-up that mentioned the ticket, which tells you when it got stuck. The script rebuilds the hub's frontmatter (`ticket`, `stage`, `jira`, `openPoQuestions`, `devops`, `updated`) and its Status block from the ticket's `manifest.json`. The Status block ends with a link that opens the same ticket's note in the `.wiki` vault, so open that vault in Obsidian once to register it. If you edit the Status block, later runs leave it as you wrote it, and if you delete it, it stays deleted. Write your own notes under `## My notes`, which the script creates once and never touches again. Set `DAILY_UPDATE_TICKETS_FOLDER` to use another folder name. The run ends by refreshing `.scratch/hot.md` (Stage 1).
- **Recommended Model**: Tier Fast
```text
/daily-update
```

### Housekeeping: File Meeting Notes and Decisions (`/capture`)
Decisions often get made in a refinement call, a Slack thread, or a quick word with the tech lead, and never reach Jira or the wiki. Drop the note, a pasted thread, or a PDF into `Inbox/` in your Obsidian vault, then run this from an IDE chat. `node scripts/capture-inbox.mjs --dry-run` lists what is new. It recognises files already captured by their content hash, even after a rename, and refuses text files that look like they hold a token or key. The skill shows you the list and waits for your yes, because captured files are committed with the wiki and can never be edited afterwards.

On your yes, it copies each file unchanged into `.wiki/raw/` as `YYYY-MM-DD-<slug>-<hash>.<ext>` and records the original name, date, and sha256 in `.wiki/raw/_captured.json`. Your inbox is never changed, so clear it yourself when you like. For each new source it writes `.scratch/work/_capture/<date>-<slug>.md`, with what the note says, what the code does at a cited commit, and what it recommends in separate sections. The proposal lists the wiki pages, ADRs, glossary entries, and `po-questions.md` answers the note implies, and quotes the line each one rests on. The skill applies none of them. Approve the rows you agree with, then run `/stow-knowledge` or make the edit. When a note answers a Product Owner question, record that answer in Jira yourself so the next sync sees it. The skill finds the vault the same way `/daily-update` does (`DAILY_UPDATE_VAULT` overrides it), and `--inbox <folder>` picks a different folder name.
- **Recommended Model**: Tier Standard
```text
/capture
```

---

## 4. Model Selection Cheat Sheet (Tiers, Not Tools)

Skills name a capability tier. You pick the concrete model in whichever tool you opened. A suggested mapping:

| Tier | Cursor | Claude Code |
| :--- | :--- | :--- |
| **Fast** | A small or medium-effort model | Claude Haiku or Sonnet |
| **Standard** | A comparable mid-size, high-effort model | Claude Sonnet |
| **Deep** | The largest or highest-effort model on offer | Claude Opus |

| Workflow Task / Skill | Default Tier | When to Switch to Tier Deep | When to Escalate to the largest available model |
| :--- | :--- | :--- | :--- |
| `/bearings`, `/wiki-lint`, `/extract-architecture repo-map` | **Fast** | Rarely needed | Not needed |
| `/teach-me` | **Fast** | Deep multi-composable SSR hydration flows | Complex cross-repo architecture debugging |
| `/grill-ticket` | **Standard** | Interviewing across an Epic | Not needed |
| `/sparring` | **Standard** | An idea that spans several repositories or tickets | Not needed |
| `/refine-story` | **Standard** | Reconciling 3–9 sibling stories in an Epic | Reconciling **10+ stories** with conflicting prototype & edit histories |
| `/triage-bug` | **Standard** | Multi-repo regressions or deep blast-radius RCA | Nuxt 2 `ssrRef` hydration bugs, **2+ repos**, or **checkout/payment** (Adyen, CycleScheme, JobRad) defects |
| `/technical-analysis` | **Standard** | High blast-radius shared composable changes | Specs spanning **2+ repositories** (`vsf` + `cornerstone` + `integrations`) |
| `/implement-ticket` | **Standard** | Complex mocking in Jest/Vue Test Utils | If a behavior check **fails twice in a row**, or the change touches **checkout/payment state machines** (Adyen, CycleScheme, JobRad). One repair of a test that does not compile stays on Standard |
| `/senior-review` | **Deep** | Default is Deep | Second-opinion audit on checkout/payment or PII-sensitive endpoints |
| `/sync-ticket` | **Standard** | Many tickets changed at once | Not needed |
| `/security-scan` | **Standard** | Grouping a large first scan into fix units | Not needed |
| `/ship-workspace` | **Fast** | Rarely needed | Not needed |
| `/daily-update` | **Fast** | Rarely needed | Not needed |
| `/capture` | **Standard** | A long transcript that touches several tickets or wiki pages | Not needed |
| `/evolve-workflow` | **Standard** | Full-workspace retrospective across 5+ tickets | Designing a complex new multi-agent sub-pipeline |

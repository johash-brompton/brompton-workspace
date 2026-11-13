---
name: daily-update
description: Writes or refreshes the developer's stand-up note (Yesterday, Today, Blockers, Questions) in their Obsidian vault at Stand-ups/YYYY-MM-DD.md, plus a hub note per mentioned ticket at Tickets/<ID>.md, gathered from ticket manifests, .wiki/LOG.md, dashboard todos, git and PR activity, Claude Code and Cursor session transcripts, and Jira (read-only). Safe to run any time of day, again and again; it adds new items and keeps every line the developer edited. Use when the user invokes /daily-update or /standup, or asks for their stand-up, daily update, "what did I do yesterday", "what should I say in stand-up", or wants their blockers and questions for the team written down, even if they don't mention Obsidian.
---

# `/daily-update`: Stand-up Note in the Obsidian Vault

The developer jumps between tickets and several agent chats at once, so by stand-up they no longer remember what moved where. This skill reconstructs that from the trail the work leaves behind and writes a note they can read aloud in about a minute. It runs any time of day: the first run creates the day's note, and later runs fold in what happened since without touching what the developer typed. Each ticket the note mentions links to a hub note in the vault, so Obsidian backlinks show every stand-up that named it.

## 1. Model Fit Banner
`🎯 Model Fit: Tier Fast | Operating Mode: Scout (read-only everywhere except the stand-up note)`

## 2. Boundaries
- Every source is read-only. Jira is read only through the read-only Atlassian MCP tools (`searchJiraIssuesUsingJql`, `getJiraIssue`). Never comment, transition, or edit.
- The only files written outside `.scratch/` are the stand-up note and the ticket hub notes beside it (`Tickets/<ID>.md`), and only through `scripts/daily-update-note.mjs`, which keeps the developer's edits. Do not write either with the Write or Edit tool.
- The note lives outside the workspace, so run this from an IDE chat. A dashboard scout run cannot write there.
- Transcripts are private working notes. Use them to work out what happened; never quote prompts verbatim in the note.

## 3. Checklist
Track this with the todo tool; do not print it:
```markdown
- [ ] Step 1: Gather facts with the script
- [ ] Step 2: Read Jira for the same window (read-only)
- [ ] Step 3: Read today's note (if it exists) and the previous note
- [ ] Step 4: Compose the items
- [ ] Step 5: Merge them into the note with the script
- [ ] Step 6: Report in at most 8 lines
- [ ] Step 7: Refresh the hot cache
```

### Step 1: Gather
```bash
node scripts/daily-update-gather.mjs --out .scratch/tmp-daily-update.json
```
Add `--date YYYY-MM-DD` only when the user asks for another day. Read the JSON. What it holds:
- `windows.yesterday` runs from the day after the newest earlier note (else the previous working day, so Monday covers Friday) up to local midnight today. `windows.today` runs from local midnight to now. All times are the machine's local time zone.
- `vault.notePath` is the note to write, and `vault.previousNote` is the last one.
- `tickets` is the current state of every ticket folder (stage, open PO questions, DevOps approval pending, `lastUpdatedIn`).
- `log` holds `.wiki/LOG.md` entries in either window. `todos` holds dashboard tasks done in the window, planned for today, or open.
- `git` lists your commits per repository (workspace, product repos, worktrees), the current branch, and uncommitted file counts. `prs` lists your PRs updated in the window.
- `sessions` holds one digest per agent chat per window: tickets mentioned, skills run, the first prompts, the last wrap-up recaps, and any question the chat left waiting on you (`pendingAsk`).
- `gaps` lists sources that could not be read. If it says no vault was found, ask the user for the vault folder once, pass it with `--vault`, and suggest setting `DAILY_UPDATE_VAULT`.

### Step 2: Jira (read-only)
Run `searchJiraIssuesUsingJql` with `assignee = currentUser() AND updated >= "<yesterday start date>" ORDER BY updated DESC`, asking only for summary, status, and updated. Use it to confirm status moves (for example a ticket that went to QA) and to spot new comments that ask you something. If the MCP is unavailable, carry on and mention it in the report.

### Step 3: Read the notes
If `vault.noteExists`, read the note so you know what is already there and which blockers or questions no longer hold. Read `vault.previousNote` for blockers and questions that are still open (an unticked `- [ ]` or a blocker without `(resolved …)`). Carry those forward when the facts say they still apply.

### Step 4: Compose the items
Group everything by ticket first, then write one line per ticket per section. The evidence ranks like this: a wrap-up recap, merged PR, or stage change shows an outcome; a commit or LOG entry shows progress; a prompt alone shows only that you looked at something. Say "finished" only with outcome evidence, otherwise "worked on" or "started". If the facts do not say what came of a session, leave it out rather than guess.

- **Yesterday**: outcomes and progress in `windows.yesterday`. Put the outcome first ("[[SEC-2]]: triaged the axios upgrade. We are not exposed, and the fix is a 1 SP lockfile bump."). Fold all workspace tooling (evolve, ship-workspace, wiki lint, auto-sync) into one `Workflow:` line. A line that groups several tickets (`Security:`, or a test ride epic line) still names each ticket ID, so someone can ask about it. Drop quick lookups that produced nothing to report. Aim for 6 lines or fewer.
- **Today**: what got done or moved since midnight, then what is in flight (open branch, unfinished chat, today's planned todos) as "Next:" lines. This section grows through the day.
- **Blockers**: something stopping progress that someone else must clear, with who. Sources: tickets you touched in either window that are `BLOCKED_ON_PO` with open PO questions, `devopsAwaitingApproval`, failing CI, a recap that says the work is waiting on someone. Put untouched blocked tickets in one closing line ("Still waiting on PO: BS-3806, BS-3808.") rather than one line each. Write the ids as links: "Still waiting on PO: [[BS-3806]], [[BS-3808]].".
- **Questions**: decisions you want from a named person or role at stand-up (tech lead, PO, QA, DevOps). Take them from `pendingAsk` values that need someone other than you, unanswered PO questions on tickets you touched, and Jira comments that ask you something. Phrase each as the question you would actually ask. When you have to answer a question yourself, it is a Next line, not a Question.

Writing rules, because this is read aloud:
- First person and plain English. Start a ticket line with its hub link and then its Jira link: `[[BS-1461]] ([Jira](https://brompton.atlassian.net/browse/BS-1461)):`. Workspace-only tickets (`SEC-*`, `CLEANUP-*`) have no Jira page, so they start with the hub link alone: `[[SEC-2]]:`. Any other ticket named in a line is a plain hub link (`[[BS-3806]]`). The merge script turns a bare id into a hub link anyway, but write the links yourself so the Jira link is there.
- Keep each line to 25 words or fewer. No file paths, SHAs, or skill names, and no em dashes.
- Name a person only when the facts name them. Otherwise use the role.

Give each item a stable `id` so re-runs recognise it: the section letter (`y`, `t`, `b`, `q`), then the ticket in lowercase, then a short topic only if one ticket has two items in the same section. Examples: `y-bs-1461`, `t-sec-2`, `b-bs-1461-po`, `q-sec-1-bundle`, `y-workflow`, `t-next-bs-3812`. Use the same id for the same thing on every run and when carrying an item forward from the previous note. Then a refreshed line replaces the old one instead of duplicating it.

List in `resolved` the ids of blockers and questions in today's note that the facts now show are cleared.

### Step 5: Merge
Write the items to `.scratch/tmp-daily-update-items.json`:
```json
{
  "date": "2026-11-13",
  "yesterdayLabel": "<windows.yesterday.label>",
  "sections": {
    "yesterday": [{ "id": "y-sec-2", "text": "[[SEC-2]]: triaged the axios upgrade. ..." }],
    "today": [],
    "blockers": [],
    "questions": [{ "id": "q-sec-1-bundle", "text": "Tech lead: ship [[SEC-1]] alone, or bundle it with [[SEC-2]]?" }]
  },
  "resolved": []
}
```
Write the file with Node `JSON.stringify` or the Write tool, never PowerShell `Set-Content` (it adds a BOM). Then run:
```bash
node scripts/daily-update-note.mjs --note "<vault.notePath>" --items .scratch/tmp-daily-update-items.json
```
The script prints a summary to stderr. `added` items are new. `updated` items replaced lines you had not edited. `kept` items were left alone because you edited them. `skipped` items are ones you deleted earlier and stay deleted. `resolved` items were stamped or ticked. Lines without an id are never touched.

The same run writes a hub note for every ticket the finished note mentions, at `Tickets/<ID>.md` beside the stand-up folder (pass `--tickets-dir` to put it elsewhere, or `--no-hubs` to skip). Each hub has frontmatter (`ticket`, `title`, `stage`, `jira` for `BS-*` only, `openPoQuestions`, `devops`, `updated`), a Status block rebuilt from the ticket's `manifest.json` with links back to the workspace folder and to the ticket's note in the wiki vault (`obsidian://open?vault=.wiki&file=tickets%2F<ID>`), and a `## My notes` section that the script writes once and never touches again. It rebuilds the Status block only while the developer has not edited it, and a block they deleted stays deleted. The summary's `hubs` field lists the hubs `created`, `updated`, `unchanged`, `kept` (edited by the developer), and `skipped` (block deleted).

### Step 6: Report
Keep it to 8 lines or fewer: the banner, then an `obsidian://open?vault=<vault folder name>&file=<folder>%2F<date>` link, the counts from the summary (stand-up items and hubs), one line per gap (Jira unavailable, a repo unreadable), and anything you left out because the evidence was too thin, so the developer can add it by hand.

### Step 7: Refresh the hot cache
Run `node scripts/hot-cache.mjs --facts .scratch/tmp-daily-update.json`. It rewrites `.scratch/hot.md`, the short "where we left off" page a new chat can start from, using the facts you already gathered, so it also lists open chat asks and branches with uncommitted work. It writes nothing else; if it fails, say so in the report and carry on.

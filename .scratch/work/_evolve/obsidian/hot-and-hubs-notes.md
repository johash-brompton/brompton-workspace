# Ideas 3 and 4: hot cache and ticket hub notes

- **Date**: 2026-11-13
- **Branch**: `workflow/obsidian-second-brain` (no git writes made)
- **Status**: Both ideas built and unit tested. Mirrors and the installed `.cursor/hooks.json` still need `npm run setup` (see "Not done").

## Files changed

New:
- `scripts/hot-cache.mjs`: builds `.scratch/hot.md` (cap 40 lines).
- `scripts/hot-cache.test.mjs`: page content, line cap, next-command rules, and the session hook's two output schemas.
- `scripts/hooks/session-hot-cache.mjs`: opt-in SessionStart hook.
- `.cursor/skills/daily-update/evals/fresh-note-for-today/graders/08-every-ticket-the-note-names-has-a.md`
- `.cursor/skills/daily-update/evals/rerun-keeps-my-edits/graders/07-the-hub-note-for-bs-1461-exists.md`

Edited:
- `scripts/daily-update-note.mjs`: ticket links (`linkTickets`, `linkItems`), hub notes (`ticketsIn`, `hubFacts`, `renderHub`, `mergeHub`, `writeHubs`, `devopsState`), and new CLI flags `--tickets-dir`, `--workspace`, `--no-hubs`.
- `scripts/daily-update.test.mjs`: 7 new tests (22 in total).
- `scripts/verify-workspace.mjs`: adds `scripts/hot-cache.test.mjs` to the unit list, plus self-tests that the hook is wired in both hosts, stays silent when off, injects context in both schemas when on, and fails silent without writing anything.
- `scripts/hooks/hooks.json`: second `sessionStart` entry for `session-hot-cache.mjs`.
- `.claude/settings.json`: second `SessionStart` command for `session-hot-cache.mjs`.
- `scripts/setup-workspace.mjs` and `scripts/setup-workspace.ps1`: comment and log text only. The template rewrite already handles any `node scripts/hooks/<file>.mjs`, so no logic changed.
- `.gitignore`: appended `/.scratch/hot.md`.
- `.cursor/skills/bearings/SKILL.md`: Step 5 and a new section 4 that refresh the hot cache.
- `.cursor/skills/daily-update/SKILL.md`: hub notes, the new link form, and Step 7, which refreshes the hot cache with `--facts`.
- `.cursor/skills/daily-update/evals/{fresh-note-for-today,rerun-keeps-my-edits}/case.yaml`: `expected_outcome` now mentions the hubs and links. The user prompts did not change.

## Design decisions

**Hot cache**
- `scripts/hot-cache.mjs` reuses `gatherTickets`, `gatherTodos`, `computeWindows`, and `ymd` from `daily-update-gather.mjs`, so nothing new was exported there. It also reads `.scratch/work/_auto-sync.json`, the same file `/bearings` reads, to flag a Jira sync that is older than today or failed. With `--facts <daily-update facts JSON>` it adds today's `pendingAsk` values and repositories with uncommitted files. `/daily-update` passes that flag and `/bearings` runs without it, so `/bearings` stays fast and needs no git or transcript reads.
- The page has four sections: tickets in flight (any stage except `DONE` and `CLOSED`, newest `lastUpdated` first, at most 10), blockers and open asks (Jira or sibling changes, one grouped DevOps line, one grouped PO line, a stale auto-sync, waiting chats; at most 8), today's next steps (planned to-dos and dirty branches, falling back to open to-dos; at most 6), and the next command (at most 3). A final guard cuts the page at 40 lines in case the section caps ever change. A real run today produced 31 lines.
- The next command follows the stage: a Jira or sibling change gives `/sync-ticket`, `REFINING` gives `/refine-story` (or `/triage-bug`, with `--advisory` for `SEC-*`), `READY_FOR_TECH_SPEC` gives `/technical-analysis`, `READY_TO_IMPLEMENT` gives `/implement-ticket` (skipped while DevOps sign-off is pending), and `IN_REVIEW` gives `/senior-review`. A ticket in `BLOCKED_ON_PO` gets no command, because someone else has to act first.
- The page says it was built by the script and should not be edited, and that the reader must open the files before relying on a line. That keeps rule 8's rule that a cache locates evidence and never replaces the file.
- `/bearings` is a scout run, and the only thing it now writes is `.scratch/hot.md`, through a node command. `guard-shell.mjs` allows `node scripts/hot-cache.mjs` in a scout run (checked). `guard-scope.mjs` only checks Write and Edit tools, so a dashboard bot `/bearings` run can refresh the file too. No guard changed.

**SessionStart hook**
- It is off unless `BROMPTON_SESSION_CONTEXT=1`. When off it prints nothing to Claude Code and `{}` to Cursor, because Cursor expects JSON on stdout. It never writes, it catches every error, and it always exits 0.
- Cursor has a `sessionStart` hook, so both hosts are wired. Claude Code gets `hookSpecificOutput.additionalContext` and Cursor gets `additional_context`. The Cursor field name comes from Cursor's hook documentation as I know it. I could not test it in a live Cursor session, so check it once in Cursor after `npm run setup`.
- The output is capped at 6,000 characters. When `hot.md` is more than 2 days old, the context begins with a line telling the agent to run `/bearings` before trusting it.
- `BROMPTON_HOT_CACHE_FILE` overrides the page path. Only the self-tests use it, so they never touch a developer's real `hot.md`.

**Ticket hub notes**
- Link form in stand-up lines: `[[BS-1461]] ([Jira](https://brompton.atlassian.net/browse/BS-1461)):` for the ticket that opens a line, `[[SEC-2]]:` for workspace-only tickets, and a plain `[[BS-3806]]` for any other ticket in the line. In reading view this shows as "BS-1461 (Jira): ...", so it still reads aloud cleanly. Backlinks work, and the Jira page stays one click away even when hubs are off.
- As a safety net, the merge script wraps any bare ticket id in item text in `[[ ]]`. It leaves ids alone when they already sit inside a wiki link, a Markdown link (so old `[BS-1461](url)` lines keep their label and URL), or a code span. This runs before the hashes are taken, so the edit-preservation rule still holds. An unedited line in the old form is replaced by the new form on the next run. An edited line stays as it is.
- The hubs come from the finished note. That includes lines the developer typed, but leaves out the footer of block ids and code spans. Ticket prefixes come from `ticketPrefixes(.scratch/work)`, the same set the gatherer uses.
- Each part of the hub has its own owner:
  - The frontmatter keys `ticket`, `title`, `stage`, `jira` (`BS-*` only), `openPoQuestions`, and `devops` are rewritten from the manifest. Any other key the developer adds (for example `aliases`) is kept. `updated` changes only when something else changed, so an idle run does not rewrite the file.
  - The Status block sits between `%% ticket-hub start <hash> ... %%` and `%% ticket-hub end %%`. It follows the stand-up merge rule. The script replaces it only while it still hashes to what the script last wrote. An edited block is `kept`, and a deleted block is `skipped` and never comes back.
  - `# <ID>: <title>` and `## My notes` are written once, when the hub is created, and never touched again.
- The Status block lists stage, requirements GREEN and RED, open PO questions (with the working fallback), DevOps state, shipped to, closed (who, when, why), workspace last updated, the Jira link for `BS-*`, and `file:///` links to the ticket folder and to `brief.md`, `po-questions.md`, and `jira-tech-analysis.md` when those files exist. These are file links inside the vault note, not paths inside a stand-up bullet, so the stand-up rule against file paths still holds.
- A ticket with no workspace folder still gets a hub (`stage: untracked`), so backlinks work for Jira-only mentions.
- The default hub folder is `<folder above the stand-up folder>/Tickets`, which is `vault/Tickets` for the default `Stand-ups` folder. `DAILY_UPDATE_TICKETS_FOLDER` renames it and `--tickets-dir` overrides it. `--dry-run` writes neither the note nor the hubs. The stderr summary gains `ticketsDir` and `hubs: {created, updated, unchanged, kept, skipped}`.

## Test results
- `node --test scripts/daily-update.test.mjs`: 22 passed, 0 failed (7 of them new).
- `node --test scripts/hot-cache.test.mjs`: 5 passed, 0 failed.
- `npm test`: all of my checks pass, including the bot unit-test batch and 5 new hook self-tests. Two failures are not caused by this change:
  1. `.cursor/skills and .claude/skills file lists differ`. Mirrors are regenerated later by design. My new grader files and edited skills, and the other agents' new `capture` skill, all need `npm run setup`.
  2. `BS-1461: Implementation Blueprint audit: PLAN_COMMIT`. This comes from the uncommitted `BS-1461/manifest.json` edits that were already in the working tree before this work began.
- I tried the merge script on a throwaway vault in the temp folder (created, re-run, unchanged) and then deleted it. I did not run anything against the real Obsidian vault.

## Not done / for the integrator
- Run `npm run setup` (or `.\scripts\setup-workspace.ps1`). It re-mirrors `.claude/skills` and regenerates the git-ignored `.cursor/hooks.json`, which picks up the new `sessionStart` entry. Until then, Cursor does not run the hook.
- I did not edit `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, or `.wiki/LOG.md`. The exact text for each is below.
- I have not tested the Cursor `additional_context` field in a live Cursor session (see the SessionStart hook notes above).
- I did not run the skill evals. They need the skill-eval harness.

## Exact text for the integrator

### `AGENTS.md` §5, after the "Dashboard bot runs" bullet list's `guard-mcp.mjs` bullet (new bullet in the same list)
```markdown
  - `scripts/hooks/session-hot-cache.mjs` is an opt-in SessionStart hook in both tools. It prints `.scratch/hot.md` (the "where we left off" page that `scripts/hot-cache.mjs` writes at the end of `/bearings` and `/daily-update`) as context for a new chat, only when `BROMPTON_SESSION_CONTEXT=1`. Otherwise it prints nothing. It never writes a file and fails silent. The page locates work; open the files before citing it.
```

### `AGENTS.md` §1.1, replace the `/daily-update` sentence
```markdown
   - `/daily-update` is the one scout run that writes outside the workspace: through `scripts/daily-update-note.mjs` it creates or merges the developer's stand-up note in their Obsidian vault, and a hub note per ticket the note mentions (`Tickets/<ID>.md`), keeping every line they edited. It runs from an IDE chat only.
```

### `README.md`, under the `/daily-update` entry in the Workflow Slash Skills list (append a sentence)
```markdown
Each ticket the note mentions links to a hub note at `Tickets/<ID>.md` in the vault, rebuilt from the ticket's manifest, with a `## My notes` section the script never touches, so Obsidian backlinks show every stand-up that named the ticket.
```

### `README.md`, under the `/bearings` entry (append a sentence)
```markdown
It also refreshes `.scratch/hot.md`, a git-ignored "where we left off" page of at most 40 lines that a new chat can read instead of a full `/bearings`.
```

### `USAGE_GUIDE.md`, in the `/daily-update` section (new paragraph)
```markdown
**Ticket hub notes.** Every run also writes `Tickets/<ID>.md` beside your `Stand-ups/` folder for each ticket the note mentions. Stand-up lines link the hub (`[[BS-1461]] ([Jira](...)):`), so Obsidian's backlinks pane on a hub lists every stand-up that mentioned the ticket, which answers "when did this get stuck?". The frontmatter (`ticket`, `stage`, `jira`, `openPoQuestions`, `devops`, `updated`) and the Status block are rebuilt from the ticket's `manifest.json`. If you edit the Status block, later runs leave it as you wrote it, and if you delete it, it stays deleted. Write your own notes under `## My notes`. The script creates that heading once and never touches it again. Set `DAILY_UPDATE_TICKETS_FOLDER` to use another folder name.
```

### `USAGE_GUIDE.md`, in the session start or `/bearings` section (new paragraph)
```markdown
**Hot cache.** `/bearings` and `/daily-update` finish by running `node scripts/hot-cache.mjs`, which rewrites `.scratch/hot.md`: at most 40 lines covering tickets in flight with their stage, blockers and open asks, today's planned to-dos, and the next command to run. The file is git-ignored and belongs to you. To have every new chat start with it, set `BROMPTON_SESSION_CONTEXT=1` in your environment (for Claude Code you can also put it under `env` in `.claude/settings.local.json`) and run `npm run setup` once so Cursor's `.cursor/hooks.json` picks up the hook. It is off by default, because whatever a hook prints becomes model context in every chat.
```

### `.wiki/LOG.md` evolve entry (fold into the branch's combined entry if one exists)
```markdown
## [2026-11-13] evolve | Hot cache page and Obsidian ticket hub notes
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/skills/bearings/SKILL.md` and `.cursor/skills/daily-update/SKILL.md` (both refresh `.scratch/hot.md`; `/daily-update` writes `Tickets/<ID>.md` hub notes and links tickets as `[[BS-1461]] ([Jira](...))`), daily-update evals (two `case.yaml` outcomes, two new graders), `scripts/hot-cache.mjs` with its test, `scripts/hooks/session-hot-cache.mjs` (opt-in SessionStart hook, silent unless `BROMPTON_SESSION_CONTEXT=1`, wired in `.claude/settings.json` and `scripts/hooks/hooks.json`, self-tested in `scripts/verify-workspace.mjs`), `scripts/daily-update-note.mjs` with its test, setup-workspace comments, and `.gitignore` (`/.scratch/hot.md`). No guard script changed.
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)
```

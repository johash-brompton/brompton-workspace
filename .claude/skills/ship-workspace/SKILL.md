---
name: ship-workspace
description: Cleans the brompton-workspace working tree by committing every uncommitted workflow change (ticket folders in .scratch/work, .wiki pages, _evolve notes, skills, scripts, dashboard) in meaningful per-batch commits on a workflow/ branch, opening a PR to main, squash-merging it once npm test passes, and fast-forwarding local main. Use when the user invokes /ship-workspace, or asks to clean up, tidy, commit, sync or "ship" the workspace, push their ticket notes and wiki changes to main, or get local main up to date with everything they have changed. Never touches the product repositories.
---

# `/ship-workspace` — Commit, Merge, and Fast-Forward the Workspace

Ticket work in this workspace leaves a trail of uncommitted files: refreshed `manifest.json` files after every Jira sync, rewritten briefs and specs, new SEC tickets, wiki pages filed back during recon. This skill turns that pile into a short, readable history on `main`. It groups the changes into batches that each describe one thing, commits them one by one on a `workflow/` branch, ships that branch through a PR, and leaves the developer on a clean, up-to-date `main`.

It runs only in an IDE chat. Scout and `/implement-ticket` runs (and every dashboard bot run) cannot commit in this repo, and `guard-shell.mjs` will block them (`AGENTS.md` §5).

## 1. Model Fit Banner
The one-line tier banner from rule `00` §4 is `🎯 Model Fit: Tier Fast | Operating Mode: Workspace Git (IDE chat only)`.

## 2. Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 1: Pre-flight — on workspace `main`, fetch, and fast-forward local `main`
- [ ] Step 2: Plan the batches with `node scripts/workspace-batches.mjs`
- [ ] Step 3: Read each batch's diff and write its commit message
- [ ] Step 4: Checkpoint — show the batch plan and get one yes
- [ ] Step 5: Create the `workflow/` branch and commit batch by batch
- [ ] Step 6: Run `npm test`, push, and open the PR
- [ ] Step 7: Squash-merge, return to `main`, and fast-forward
- [ ] Step 8: Report what shipped and what was left behind
```

## 3. Steps

### Step 1: Pre-flight
Run git from the workspace root as plain commands; the guard denies `$(...)`, backticks, `git -c`, and `bash -c`.

1. `git rev-parse --abbrev-ref HEAD` must print `main`. If it prints a `workflow/...` branch, that branch may hold someone's unfinished work, so stop and ask whether to ship that branch instead or switch back to `main`. Never switch with uncommitted changes the switch would carry onto an unrelated branch without saying so.
2. `git fetch --prune origin`, then `git status -sb`.
   - Behind `origin/main` only: run `git pull --ff-only`. Uncommitted files are fine as long as the pull does not touch them; if git refuses because a local edit would be overwritten, stop and name the files.
   - Ahead of or diverged from `origin/main`: stop. Local `main` should never hold commits (PRs are squash-merged). Tell the developer to check `git log origin/main..main` and, if nothing there is missing from `origin/main`, run `git reset --hard origin/main` themselves. You never run it.
3. If the working tree is clean, say so and stop. There is nothing to ship.

### Step 2: Plan the batches
Run `node scripts/workspace-batches.mjs` for the JSON plan and `node scripts/workspace-batches.mjs --markdown` for the table you will show. The script groups by what a change is about:

| Batch | What it holds |
| :--- | :--- |
| `workflow:<area>` | Layer 3 files: one skill and its `.claude` mirror, agents, rules (`AGENTS.md`, `.cursor/rules/`), hooks, scripts, dashboard, templates, README and USAGE_GUIDE |
| `wiki` | `.wiki/` pages, `INDEX.md`, `LOG.md` |
| `ticket:<ID>` | Everything under one `.scratch/work/BS-*` or `SEC-*` folder |
| `sync:manifests` | Tickets whose only change is an edited `manifest.json`: Jira or sibling-contract sync bookkeeping, folded into one commit |
| `notes:<dir>` | `.scratch/work/_evolve/`, `_security/` and other underscore folders |

The script never puts these in a batch, and you never stage them: product repository folders (`brompton-vsf*`, `brompton-cornerstone*`, `brompton-integrations*`, which are separate repos) and secret or machine files (`.env*`, `.mcp.json`, `.cursor/mcp.json`, keys). If the plan lists anything under `blocked`, name it in the checkpoint so the developer can add it to `.gitignore`.

### Step 3: Read the diffs and shape the commits
The script batches by folder; you make the batches meaningful. For each batch, read `git diff --stat -- <paths>` and enough of `git diff -- <paths>` (or the new file's headings) to say what changed and why. Keep the context small: for a large brief or spec, the changed headings and the first lines of each hunk are usually enough, and for `manifest.json` the `stage`, `jiraSync`, and `siblingSync` fields tell the story.

Then adjust the plan where the folder grouping misleads:
- **Merge** batches that are one change. A new skill plus its README, USAGE_GUIDE, and `workflow.json` lines is one commit. Several sibling tickets that one `/sync-ticket` run rewrote for the same contract change, or a batch of SEC tickets opened by one `/security-scan`, read better as one commit than as five.
- **Split** a batch only when its diff clearly holds two unrelated changes, such as a wiki page filed back for one ticket and an unrelated `LOG.md` entry for another.
- **Order** commits so a reader meets causes before effects: workflow changes, then wiki, then tickets, then sync bookkeeping, then notes.

Write each message in the house style of the existing history (`git log --oneline -15`): a plain-English imperative subject under about 72 characters that says what changed for a reader, not which files moved ("Record the BS-3802 PO answer on store opening hours", not "Update brief.md"). Add a short body when the subject cannot carry the why, naming the ticket ID and the skill that produced the change. Add any commit attribution trailer your tool requires.

### Step 4: Checkpoint (the only stop)
Show the developer the batch table with your final subject line for each commit, the branch name you will use (`workflow/workspace-sync-YYYY-MM-DD`, with `-2` if that name exists on the remote), anything `blocked` or `excluded`, and the PR title. Ask one question: ship it? On a yes, run Steps 5 to 8 without stopping again unless something fails. If the developer edits the plan (drop a batch, reword a commit, merge two), apply it and continue; a dropped batch stays uncommitted in the working tree.

### Step 5: Branch and commit
1. `git switch -c workflow/workspace-sync-YYYY-MM-DD` as its own command, so the guard can see which branch you land on. The uncommitted changes come with you.
2. For each batch, in order:
   - `git add -- <path> <path> ...` with the exact paths from the plan. Never `git add -A` or `git add .`: files that appeared after you planned (the dashboard's auto-sync can write while you work) stay out of this run.
   - `git diff --cached --name-only` must list exactly that batch's paths. If it lists more, `git restore --staged -- <extra>` before committing.
   - `git commit -m "<subject>" -m "<body>"`. In a POSIX shell you may use the quoted heredoc form `-m "$(cat <<'EOF' ... EOF)"` instead; no other `$(...)` passes the guard.
3. Spell every path and message out in full. The guard reads the command as text, so a shell variable (`$W/BS-1400/...`, `-m "$T"`) or a `\` line continuation hides which repo the command targets, and the guard blocks it as a product-repo commit. Chaining several batches with `&&` works as long as each one is written out; one or two batches per command keeps a block easy to read.
4. A hook that rejects a commit is a real finding. Read its message, fix the cause (usually a stray file in the stage), and commit again. Never use `--no-verify`.

### Step 6: Test, push, open the PR
1. `npm test`. If it fails, stop and report the failing check with its output. Do not push a branch that breaks `main`'s checks. If the failure comes from a file you committed (mirror drift, a rule over its line cap), fix it in a new commit only when the fix is mechanical and obvious, such as re-running `npm run setup` for mirror parity; anything else goes back to the developer.
2. `git push -u origin workflow/workspace-sync-YYYY-MM-DD`.
3. `gh pr create --base main --title "<title>" --body "<body>"`. Title: `Sync workspace ticket notes and wiki (YYYY-MM-DD)`, or a sharper one when a workflow change leads. The body lists each commit's subject grouped as Workflow, Wiki, Tickets, Sync bookkeeping, and Notes, so the squash commit on `main` still tells the per-batch story. Add any PR attribution line your tool requires.

### Step 7: Merge and fast-forward
1. `gh pr checks <number>`. If required checks are still running, wait with `gh pr checks <number> --watch`. If one fails, stop and report it with the link; do not merge.
2. `gh pr merge <number> --squash --delete-branch`. Never `--admin`. If GitHub refuses the merge (review required, conflict), stop and report why. When the branch is checked out locally, gh also switches to `main`, fast-forwards it, and deletes the local branch, so its output ends with the `Updating <old>..<new>` / `Fast-forward` lines.
3. Check the result rather than repeating it: `git rev-parse --abbrev-ref HEAD` should print `main`, `git status -sb` should show `## main...origin/main` with no ahead or behind count, and `git branch --list workflow/workspace-sync-*` should not list this run's branch.
   - Still on the `workflow/...` branch, or `main` is behind: run `git switch main`, then `git pull --ff-only`. If the pull fails because local `main` diverged, stop and report it (Step 1.2 explains what the developer does).
   - The local branch is still listed: `git branch -d` refuses a squash-merged branch and `branch -D` is blocked, so give the developer the delete command to run themselves.

### Step 8: Report
Reply in the short status shape of `AGENTS.md` §1.3: the PR link and the merged `main` SHA, how many commits shipped in how many batches, anything left uncommitted (files that appeared mid-run, batches the developer dropped, `blocked` files), and the branch-delete command only if Step 7.3 found the local branch still there.

## 4. Guardrails
- Product repositories are never staged, committed, or pushed by this skill, even when their folders show up in `git status`.
- The only writes are to the workspace repo's git history and its remote branch; no file content is edited except a mechanical fix in Step 6.1.
- Jira stays read-only. A ticket's commit message may cite Jira, but this skill never reads or writes Jira.
- If the developer asks to ship only part of the tree, plan the whole tree, show it, and drop the batches they exclude. Never widen a batch to pick up a file the plan did not show them.

---
name: capture
description: Copies new meeting notes, Slack thread pastes, tech lead decisions, PDFs, and exports that the developer dropped into the Inbox/ folder of their Obsidian vault into .wiki/raw/ as immutable, hash-named sources, then writes a proposal for each one listing the wiki pages, ADRs, glossary entries, and ticket po-questions.md answers it implies, each backed by a quoted line from the source. Applies nothing; the developer approves and /stow-knowledge or a normal edit applies. Use when the user invokes /capture or /inbox, or asks to capture, file, or ingest a meeting note, a decision, a Slack thread, or "what's in my inbox" into the wiki.
---

# `/capture`: Inbox Notes into Layer 1, with a Proposal for Layer 2

Decisions often get made outside Jira: in a refinement call, a Slack thread, or a quick word with the tech lead. Unless a skill happens to read them, they never reach the wiki, and three weeks later nobody can say where a rule came from. This skill gives those notes one door. The developer drops a file into `Inbox/` in their Obsidian vault. The skill keeps an untouched, hash-named copy in `.wiki/raw/` so the wiki can cite it forever, and then proposes what the note should change. The developer decides what gets applied.

## 1. Model Fit Banner
`🎯 Model Fit: Tier Standard | Operating Mode: Scout (Creates .wiki/raw/ copies through the script; writes proposals only to .scratch/work/_capture/)`

## 2. Boundaries
- The inbox is read-only. Nothing in the vault is deleted, moved, renamed, or edited. The developer clears `Inbox/` when they want to; a file left there is simply skipped next time because its hash is already captured.
- New files reach `.wiki/raw/` only through `scripts/capture-inbox.mjs`, which creates each copy with an exclusive flag and never overwrites. The Write and Edit tools are denied on `.wiki/raw/` in every mode, so do not try them, and never edit a raw file or the ledger by hand.
- The skill writes proposals under `.scratch/work/_capture/` and one `.wiki/LOG.md` entry. It never changes any other `.wiki/` page, a ticket's `po-questions.md`, `brief.md`, or `manifest.json`. Applying a proposal is a separate step the developer asks for.
- Jira and the product repositories are read-only. Product code is read through `git fetch` and `git show origin/dev:<path>`, never edited.
- The vault lives outside the workspace, so run this from an IDE chat. A dashboard scout run cannot read it.
- Notes, transcripts, and Slack pastes are private. Quote them only inside the proposal file, never in the chat reply, `.wiki/LOG.md`, a commit message, or a PR description.
- Captured files are committed with the rest of the wiki by `/ship-workspace`, and a raw file can never be edited afterwards. Anything captured is visible to everyone who can read the workspace repository, so a note that should not be shared must stay out of `Inbox/`.

## 3. Checklist
Track this with the todo tool; do not print it:
```markdown
- [ ] Step 1: Dry run the capture script and show the plan
- [ ] Step 2 (Gate): Get the developer's yes before capturing
- [ ] Step 3: Capture with the script
- [ ] Step 4: Read each newly captured source
- [ ] Step 5: Locate what each source touches
- [ ] Step 6: Write one proposal per source
- [ ] Step 7: Append the LOG entry and report in at most 10 lines
```

### Step 1: Dry run
```bash
node scripts/capture-inbox.mjs --dry-run --out .scratch/tmp-capture-plan.json
```
The vault is found the same way `/daily-update` finds it: `--vault DIR` first, then the `DAILY_UPDATE_VAULT` environment variable, then the first folder holding `.obsidian` under the home, Documents, or OneDrive folders. Pass `--inbox <folder>` only if the developer uses a name other than `Inbox`. Read the JSON:
- `captured` lists what would be copied: the original name, the raw file name (`YYYY-MM-DD-<slug>-<sha8>.<ext>`), the size, and the sha256.
- `skipped` lists files left alone, with the reason: already captured (by hash, so a renamed copy still counts), an unsupported type, empty, over 25 MB, a name already taken, or a text file that looks like it holds a token or key.
- `gaps` says when no vault or no `Inbox/` folder was found. If there is no vault, ask for the folder once and suggest setting `DAILY_UPDATE_VAULT`.

If nothing would be captured, report the skipped list and stop.

### Step 2 (Gate): Ask before capturing
Show the developer the original names that would be captured and any secret-looking skips. Remind them in one sentence that the copies are committed with the wiki and can never be edited, so anything private or personal should be taken out of the inbox first. Wait for a clear yes. A file flagged as holding a secret is fixed by redacting it in the vault and running `/capture` again; there is no override.

### Step 3: Capture
```bash
node scripts/capture-inbox.mjs --out .scratch/tmp-capture.json
```
Read the result. Each new file now sits in `.wiki/raw/`, and its provenance (original name, inbox path, captured date and time, sha256, size, source modified time) is appended to `.wiki/raw/_captured.json`. Work only from the `captured` list of this run.

### Step 4: Read each source
Open each captured raw file in full. Markdown, text, CSV, JSON, HTML, email, subtitle files, and images are read directly; PDFs are read by page. If the agent cannot read a format (some `.docx`, `.pptx`, or `.xlsx` exports), keep it captured, mark it "Captured, not read" in its proposal, and ask the developer for a text or PDF export.

For each source, note who was there or who wrote it (as the source states), the date it describes, the ticket IDs it names, and each sentence that states a decision, a rule, an answer, a definition, or a fact about the code.

### Step 5: Locate what it touches
Climb the ladder in `AGENTS.md` §3 before proposing anything:
1. Read `.wiki/INDEX.md` and open the pages the source's topic points at, plus `.wiki/domain/GLOSSARY.md` and the ADRs in `.wiki/decisions/`.
2. For each ticket ID the source names, read `.scratch/work/<TICKET-ID>/po-questions.md` and `brief.md` if they exist, and find the open question the source answers, if any.
3. When the source states something about code ("the store finder already sorts by distance"), run the Repo Freshness Gate (`git fetch --all --prune`, compare `HEAD` with `origin/dev` or `origin/development`) and open the file with `git show origin/dev:<path>`. Record the SHA. When the check needs more than a few files, delegate the search to the `codebase-navigator` subagent and open what it cites. If the code was not checked, say so in the proposal rather than leave the column empty.
4. Apply the ADR admission test in `.scratch/work/_templates/adr.template.md` to every decision. A decision that fails the test is proposed for the domain page or the ticket instead.

### Step 6: Write the proposal
Write `.scratch/work/_capture/<captured date>-<slug>.md` (the raw name without the hash and extension). If that file exists from an earlier run, add `-2`, `-3`, and so on; never overwrite a proposal. Use this shape:

```markdown
# Capture proposal: <plain title of the source>

- **Source**: [`<raw file>`](../../../.wiki/raw/<raw file>), from `<inbox path>`, captured <date>, sha256 `<first 12>`
- **Describes**: <meeting or thread, date, who as named in the source>
- **Status**: Proposed. Nothing applied.

## 1. What the source says
<Numbered quotes. Each is the exact line from the raw file in quotation marks, with its line number or PDF page, followed by one plain sentence on what it decides or claims. Quote only what a proposal row relies on.>

## 2. Codebase reality
<For each quote that claims something about code: repository, `origin/dev` SHA, `path:lines`, and whether the code agrees, disagrees, or was not checked. Write "No code claims" when there are none.>

## 3. Proposed changes
| # | Target | Kind | Evidence | Proposed change | Confidence |
| :- | :- | :- | :- | :- | :- |
| 1 | `.wiki/domain/<page>.md` § <heading> | Wiki page | Quote 2 | <what to add or correct, in one or two sentences> | <Settled / Provisional, and why> |

<Kinds: Wiki page, New ADR, ADR update, Glossary entry, Ticket answer (`<TICKET-ID>` Q<n> in po-questions.md), Invariant. Mark a decision PROVISIONAL when the source shows no Product or tech lead agreement.>

## 4. Not proposed
<Statements in the source that were left out, and why: already in the wiki (cite the page), contradicted by the code (cite it), or too vague to act on.>

## 5. How to apply
<Which rows the developer can hand to `/stow-knowledge`, which are a normal edit, and, for each Ticket answer, a reminder that the developer records the decision in Jira themselves so the next sync sees it.>
```

Keep the three kinds of statement apart, as `AGENTS.md` §1.2 requires: section 1 holds only what the source says, section 2 only what the code does at a cited SHA, and section 3 only recommendations. A recommendation never appears as a quote, and a quote never appears without its line.

### Step 7: Log and report
Append to `.wiki/LOG.md`, without quoting any source:
```markdown
## [YYYY-MM-DD] capture | <n> sources from the vault inbox
- **Captured**: `<raw file>`, `<raw file>`
- **Proposals**: `.scratch/work/_capture/<file>.md`, ...
- **Skipped**: <count and reasons, or "none">
```
Then report in at most 10 lines: the banner, one line per captured source with its proposal path and the number of proposed rows, the skipped files with reasons, any file captured but not read, and the next command (`/stow-knowledge` with the approved rows, or a normal edit). Quote nothing from the sources in the reply.

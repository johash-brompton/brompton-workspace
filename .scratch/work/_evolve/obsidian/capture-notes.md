# `/capture` (proposal idea 5): build notes for the integrator

- **Date**: 2026-11-13
- **Branch**: `workflow/obsidian-second-brain` (no git writes made)
- **Status**: Built and unit-tested. The mirror, `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, `.wiki/INDEX.md`, and `.wiki/LOG.md` rows are left for the integrator, with exact text below.

## Files changed
| File | Change |
| :- | :- |
| `.cursor/skills/capture/SKILL.md` | New skill. Banner `Tier Standard`, Scout. Seven-step checklist with a Step 2 gate before anything is copied. |
| `scripts/capture-inbox.mjs` | New deterministic script: vault inbox to `.wiki/raw/`, create-only, append-only ledger, dry run. |
| `scripts/capture-inbox.test.mjs` | New, 10 tests (naming, byte-identical copy, ledger row, inbox untouched, hash dedupe across renames, dedupe against raw files with no ledger row, no overwrite, dry run writes nothing, type/size/empty/dot-folder skips, secret refusal, missing inbox gap). |
| `scripts/verify-workspace.mjs` | One line: `scripts/capture-inbox.test.mjs` added to the section 6 unit file list, right after `daily-update.test.mjs`. |
| `.wiki/workflow.json` | One line: `"capture": "compound"` in `skillStages`, so the workflow galaxy build has a stage for the new skill. |

## Design decisions
1. **Vault resolution is imported, not duplicated.** `findVault`, `WORKSPACE`, and `ymd` are exported from `scripts/daily-update-gather.mjs`, and that module only runs its CLI behind a main-module guard, so importing it has no side effects. Order: `--vault`, then `DAILY_UPDATE_VAULT`, then the auto-find (identical to `/daily-update`). `daily-update-gather.mjs` was not edited. A dry run against the real machine found the vault at `OneDrive - Brompton Bicycle Ltd\Documents\Brompton` and reported that it has no `Inbox/` folder yet.
2. **Provenance lives in a sidecar ledger, `.wiki/raw/_captured.json`, not in frontmatter.** Frontmatter only works for Markdown, and inbox drops include PDFs and images. Adding frontmatter would also change the bytes, so the copy's sha256 would no longer match the source and nobody could re-verify a raw file. With a ledger, every raw copy is byte-identical to what the developer dropped, and `sha256(raw file) == ledger.sha256` is checkable forever. The ledger is append-only, written only by the script, and holds no absolute paths (only the vault-relative `Inbox/...` path), so the developer's home folder does not leak into git. The cost: it is the one file in `.wiki/raw/` that changes after creation, and two branches that both capture will conflict on it (resolve by keeping both rows). If that matters more than PDF support, the alternative is a create-only per-file sidecar (`<raw name>.provenance.json`).
3. **Dedupe is by sha256 against both the ledger and a re-hash of every file already in `.wiki/raw/`.** A renamed inbox file is still recognised, and a lost ledger row never causes a duplicate copy.
4. **Never overwrite.** Copies are written with the `wx` flag, and a name collision with different content is reported and skipped. If a copy fails mid-run, the ledger still records the copies that succeeded (try/finally), so no raw file is left without provenance.
5. **Name format** `YYYY-MM-DD-<slug>-<sha8>.<ext>`. The date is the capture date (deterministic, matches "captured date"); the source's modified time is kept in the ledger as `sourceModified`. The slug is ASCII-folded, lowercase, at most 50 characters, and falls back to `note`.
6. **Guard rails the brief did not ask for, kept small:** an extension allowlist (md, txt, pdf, docx, pptx, xlsx, csv, json, html, eml, vtt, srt, common images), a 25 MB cap (`--max-mb`), empty files skipped, dot entries (`.obsidian`, `.trash`) ignored, and a refusal for text files that look like they hold an AWS key, private key, Slack, GitHub, or Atlassian token, or a long bearer token. Raw files are committed and can never be edited, so a pasted token could not be taken back out. There is no override flag; the developer redacts in the vault and drops it again.
7. **Privacy and the commit path.** `.wiki/raw/` is git-tracked and `/ship-workspace` commits it under the `wiki` batch, while `.scratch/work/_capture/` falls into a `notes:_capture` batch (`scripts/workspace-batches.mjs` handles underscore folders already, and the dashboard and Jira sync ignore them). So a captured note becomes readable by everyone with access to the workspace repo. The skill therefore has a Step 2 gate: it shows the dry-run list, reminds the developer of this in one sentence, and waits for a yes before copying. Quotes from sources appear only inside the proposal file, never in the reply, the LOG entry, commits, or PRs.
8. **The skill writes one `.wiki/LOG.md` entry per run** (`capture | <n> sources`), listing raw file names and proposal paths only, with no quotes. That keeps the house rule that every wiki change is logged, and lets `/daily-update` see captures. The skill edits no other wiki page; applying proposals is `/stow-knowledge` or a normal edit after the developer approves.
9. **Writes to `.wiki/raw/` go only through the script.** `scripts/hooks/write-scope.mjs` denies Write and Edit tool calls on `.wiki/raw/` in every mode (verified in `verify-workspace.mjs`), and that stays true. The script runs as a shell command, which `guard-scope.mjs` does not path-check, so the skill says plainly never to try the edit tools there. No hook was changed.
10. **Stage `compound`** in the workflow galaxy, next to `/stow-knowledge`, because the skill feeds the wiki rather than orienting on a ticket. Its Step 5 names `codebase-navigator` for broad code checks, which adds one `delegates` edge.

## Test results
- `node --test scripts/capture-inbox.test.mjs`: 10 of 10 pass.
- `node scripts/workflow-galaxy-build.mjs --check`: no errors (one pre-existing warning about `colleague-teacher`).
- `npm test`: section 6 unit tests pass (including the new file and `workflow-galaxy-build.test.mjs`). Two failures, neither from logic in this change:
  1. **Mirror parity**: `.cursor/skills` and `.claude/skills` differ by `capture/SKILL.md`. Expected, since this agent may not touch `.claude/skills`. Fixed by running `.\scripts\setup-workspace.ps1` (or `npm run setup`).
  2. **BS-1461 Implementation Blueprint audit** (`PLAN_COMMIT`, plan `verifiedCommit` does not match `manifest.json`). Caused by the uncommitted BS-1461 manifest edits that were already in the working tree before this run.

## Not done
- `.claude/skills/capture/` mirror (integrator runs setup).
- `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, `.wiki/INDEX.md`, `.wiki/LOG.md` (text below).
- No eval cases under `.cursor/skills/capture/evals/` (the `/daily-update` evolve shipped three). Worth adding later: a meeting note that answers an open PO question, a note whose code claim the code contradicts, and a Slack paste holding a token.
- Not exercised end to end against a real inbox, because the vault has no `Inbox/` folder yet. The developer creates it.
- Humanizer file-mode pass on the README and USAGE_GUIDE prose below (sync matrix "Prose edit" row) is for the integrator once the text is pasted.

## Exact text for the integrator

### `AGENTS.md` §1.1 Scout Mode list
Replace the first bullet's skill list so it ends:
```markdown
   - Used during `/extract-architecture`, `/grill-ticket`, `/refine-story`, `/triage-bug`, `/technical-analysis`, `/teach-me`, `/wiki-lint`, `/bearings`, `/sync-ticket`, `/security-scan`, `/daily-update`, `/capture`, and `/evolve-workflow`.
```
Add this bullet after the `/daily-update` bullet:
```markdown
   - `/capture` is the one scout run that adds files to `.wiki/raw/`, and only through `scripts/capture-inbox.mjs`: it copies new files from the developer's Obsidian `Inbox/` into create-only, hash-named raw files with an append-only provenance ledger (`.wiki/raw/_captured.json`), then writes proposals to `.scratch/work/_capture/` that the developer approves before anything in Layer 2 changes. It never edits the inbox and runs from an IDE chat only.
```

### `AGENTS.md` §6 Tier Routing, Tier Standard line
```markdown
- **Tier Standard**: Best for `/grill-ticket`, single-story `/refine-story`, single-repo `/triage-bug`, `/technical-analysis`, Tier B `/extract-architecture <domain>`, single-repo `/implement-ticket`, `/stow-knowledge`, `/capture`, `/sync-ticket`, `/security-scan`, and `/evolve-workflow`.
```

### `.cursor/rules/00-core-colleague-and-safety.mdc` §4 banner list
No change needed. §4 ("Tier Banner") states the banner format and points to `AGENTS.md` §6 for routing; it lists no skills. The new skill's banner already follows it: `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Creates .wiki/raw/ copies through the script; writes proposals only to .scratch/work/_capture/)`. Rule budget stays `00-core` 33/75.

### `README.md` Workflow slash skills
Append ` | /capture` to the skill list line, so it ends `` `/ship-workspace` | `/daily-update` | `/capture` ``. Add this bullet after the `/daily-update` bullet:
```markdown
  - `/capture` (IDE chat only) files what you drop into `Inbox/` in your Obsidian vault, such as meeting notes, Slack threads, tech lead decisions, or PDFs. It copies each new file unchanged into `.wiki/raw/` under a dated, hash-stamped name and records where it came from, then writes a proposal in `.scratch/work/_capture/` listing the wiki pages, ADRs, glossary entries, and ticket answers the note implies, each with the line it rests on. Nothing in the wiki or a ticket changes until you approve a row. It never edits your inbox, and it asks before copying, because captured files are committed and can never be edited.
```

### `USAGE_GUIDE.md` step guide (after the `/daily-update` housekeeping section)
```markdown
### Housekeeping: File Meeting Notes and Decisions (`/capture`)
Decisions often get made in a refinement call, a Slack thread, or a quick word with the tech lead, and never reach Jira or the wiki. Drop the note, a pasted thread, or a PDF into `Inbox/` in your Obsidian vault, then run this from an IDE chat. `node scripts/capture-inbox.mjs --dry-run` lists what is new. Files already captured are recognised by their content hash, even after a rename, and text files that look like they hold a token or key are refused. The skill shows you the list and waits for your yes, because captured files are committed with the wiki and can never be edited afterwards. It then copies each file unchanged into `.wiki/raw/` as `YYYY-MM-DD-<slug>-<hash>.<ext>` and records the original name, date, and sha256 in `.wiki/raw/_captured.json`. Your inbox is never changed, so clear it yourself when you like. For each new source it writes `.scratch/work/_capture/<date>-<slug>.md`, which keeps what the note says, what the code does at a cited commit, and what it recommends in separate sections. The proposal lists the wiki pages, ADRs, glossary entries, and `po-questions.md` answers the note implies, each quoting the line it rests on. Nothing is applied. Approve the rows you agree with, then run `/stow-knowledge` or make the edit. When a note answers a Product Owner question, record that answer in Jira yourself so the next sync sees it. The vault is found the same way as for `/daily-update` (`DAILY_UPDATE_VAULT` overrides it), and `--inbox <folder>` picks a different folder name.
- **Recommended Model**: Tier Standard
```text
/capture
```
```

### `USAGE_GUIDE.md` Section 4 cheat sheet row (after the `/daily-update` row)
```markdown
| `/capture` | **Standard** | A long transcript that touches several tickets or wiki pages | Not needed |
```

### `.wiki/INDEX.md` Layer 1 note
Replace the italic line under `## Layer 1: Immutable Raw Sources (`.wiki/raw/`)` with:
```markdown
*Never edited or overwritten by agents. Files named `YYYY-MM-DD-<slug>-<sha8>.<ext>` were copied byte for byte from the developer's Obsidian `Inbox/` by `/capture` (`scripts/capture-inbox.mjs`). Their original name, captured date, and sha256 are in the append-only ledger [`raw/_captured.json`](raw/_captured.json), so they get no row here; cite them by file name. Proposals that came from them live in `.scratch/work/_capture/`.*
```

### `.wiki/LOG.md` evolve entry
```markdown
## [2026-11-13] evolve | Add `/capture` to file vault inbox notes into Layer 1 with a reviewed proposal
- **Mode**: `feature`
- **Why**: decisions from refinement calls, Slack threads, and tech lead conversations reached the wiki only when a skill happened to read them, so later readers could not trace where a rule came from. `/capture` copies what the developer drops into the Obsidian `Inbox/` into `.wiki/raw/` as byte-identical, create-only files named `YYYY-MM-DD-<slug>-<sha8>.<ext>`, records provenance in the append-only `.wiki/raw/_captured.json`, and writes a proposal per source to `.scratch/work/_capture/` with quoted evidence kept apart from codebase reality and recommendations. Nothing in Layer 2 or a ticket changes until the developer approves; the inbox is never edited, already-captured files are skipped by hash, and secret-looking text files are refused because raw files cannot be edited once committed.
- **Layer 3 Files Updated**: `.cursor/skills/capture/SKILL.md`, `scripts/capture-inbox.mjs`, `scripts/capture-inbox.test.mjs`, `scripts/verify-workspace.mjs`, `.wiki/workflow.json` (`compound` stage), `AGENTS.md` (§1.1, §6), `README.md`, `USAGE_GUIDE.md`, `.wiki/INDEX.md` (Layer 1 note).
- **Rule Line Budgets**: `00-core` (33/75), `01-arch` (45/75), `02-triage` (26/75)
```
(Recount the rule budgets at integration time in case another idea in this branch changed a rule file.)

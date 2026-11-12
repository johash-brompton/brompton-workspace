# Obsidian as a second brain: ideas from `claude-obsidian`

- **Status**: Proposal only. No Layer 3 file has changed. Waiting on the developer to pick ideas.
- **Date**: 2026-11-13
- **Source read**: `AgriciDaniel/claude-obsidian` v3.0.1 (README, `skills/wiki/SKILL.md`, `docs/compound-vault-guide.md`, `hooks/README.md`, and the agent and hook listings). Its frontmatter schema, the other skill bodies, and the sample vault were not read.
- **Rule budgets today**: `00-core` 33/75, `01-arch` 45/75, `02-triage` 26/75. None of the ideas below adds an always-on rule line.

## What the project is, and how it compares to ours

`claude-obsidian` is a Claude Code plugin that keeps a Markdown wiki inside an Obsidian vault, following the same Karpathy "LLM Wiki" pattern that our `.wiki/` already uses. Its loop is Capture (sources go into `inbox/`, an untouched copy into `.raw/`), Ground (every important claim links to its source in a claim ledger), and Compound (query, research, and lint all read what the vault already knows). It ships skills for ingest, query, save, lint, log fold, Bases tables and Canvas boards, three read-only subagents (ingest, lint, verifier), and two opt-in hooks.

We already have most of the skeleton: `.wiki/raw/` is Layer 1, `INDEX.md` and `LOG.md` are its index and log, `/wiki-lint` is its lint, `/stow-knowledge` is its compounding step, and `/daily-update` already writes into an Obsidian vault. So the gain is not the plugin. It is a handful of its ideas, applied to the wiki and the vault we already run.

**Do not install the plugin.** Its write path refuses native Windows (it needs WSL), it would create a second wiki next to `.wiki/`, and its transaction core would bypass our `guard-scope.mjs` hook model. Ollama reranking and `autoresearch` also add nothing that Graphify and grep do not already cover here.

## Ideas, ranked by value for effort

### 1. Open `.wiki/` as an Obsidian vault (zero code)
Obsidian can open any Markdown folder. Opened on `.wiki/`, the graph view shows which ADRs, invariants, and domain pages link to each other, and the backlinks pane answers "which pages cite ADR-001?" without a grep. The only workspace change is adding `.wiki/.obsidian/` to `.gitignore` so personal layout settings stay out of git. Our wiki uses relative Markdown links, which Obsidian already resolves, so no page has to change.
- **Files**: `.gitignore`, one paragraph in `USAGE_GUIDE.md`.

### 2. Frontmatter properties on every `.wiki/` page, and a slimmer `INDEX.md`
Today the verified commit, repo, and date of each page live in prose inside `INDEX.md` table rows, and some rows have grown past 300 words (the `find-a-store.md` row is the clearest case). `claude-obsidian` keeps those facts in YAML properties instead. If each page carried `repo`, `verifiedCommit`, `verifiedOn`, `category`, `tickets`, and `status`, three things follow. `/wiki-lint` reads a stale SHA from one field instead of parsing sentences. `INDEX.md` rows shrink back to one line, which saves context on every skill that reads the index first. An Obsidian Bases table (`.wiki/wiki.base`) shows every page sorted by staleness.
- **Files**: `.wiki/` pages (a one-off migration), `/wiki-lint`, `/stow-knowledge`, `/extract-architecture` (they write the fields), `wiki-cartographer` subagent, a test in `scripts/` that every page has the fields.

### 3. A bounded "hot cache" page for session start
`claude-obsidian` keeps `wiki/hot.md`: a short, size-capped page of "where we left off", read at session start through an opt-in hook. Our `/bearings` rebuilds that picture from scratch each time. A `.scratch/hot.md` written by `/bearings` and `/daily-update` (capped at about 40 lines: tickets in flight, open asks, the next command) would let a new chat start oriented for a few hundred tokens. An opt-in `SessionStart` hook could inject it, off by default like theirs, since hook output becomes model context.
- **Files**: `/bearings` and `/daily-update` skills, optionally `.claude/settings.json` plus `scripts/hooks/` and the Cursor hook wiring (hook change row of the sync matrix).

### 4. Ticket hub notes in the personal vault
`/daily-update` already writes `Stand-ups/YYYY-MM-DD.md`, and its lines start with ticket links. If the same script kept a `Tickets/BS-1461.md` note per ticket (stage, open PO questions, DevOps state from `manifest.json`, plus a link back to the workspace folder), the stand-up lines could link `[[BS-1461]]`. Obsidian backlinks would then show every stand-up that mentioned a ticket, which is the history you want when a PO asks "when did this get stuck?". The hub note is regenerated from the manifest, with one free-text section the developer owns and the script never touches, the same merge rule the stand-up note already follows.
- **Files**: `scripts/daily-update-note.mjs` and its test, `/daily-update` skill, `USAGE_GUIDE.md`.

### 5. An inbox for meeting notes and decisions
`.wiki/raw/` has one file. Refinement calls, Slack threads, and tech lead decisions currently reach the wiki only if a skill happens to read them. A vault `Inbox/` folder plus a `/capture` step (or a mode of `/stow-knowledge`) would copy a dropped note into `.wiki/raw/` with its date and a content hash, never edited after, and propose the wiki or ADR updates it implies for the developer to approve. This is their Capture step, scoped to things a person chose to drop in.
- **Files**: new skill or a `/stow-knowledge` mode (new-skill row of the sync matrix: `AGENTS.md`, `00-core` banner list, `README.md`, `USAGE_GUIDE.md`).

### 6. Fold `LOG.md`
`.wiki/LOG.md` is 1,435 lines. Their `wiki-fold` rolls old entries into short monthly summaries and keeps the detail in an archive. A `/wiki-lint fold` step that moves entries older than a month to `.wiki/log/YYYY-MM.md` and leaves a three-line summary per month would keep the live log readable for agents that scan it (`/daily-update` reads it every run).
- **Files**: `/wiki-lint` skill, `dashboard/server.mjs` if it parses the log, any script that reads `LOG.md`.

### 7. Claim states on wiki facts (larger, later)
Their claim ledger marks each claim as supported, unsupported, or contradicted, and needs two independent sources for risky claims. That matches our Strict Epistemic Separation rule. A light version is a `verified: false` marker on individual claims (as `systems.json` already does for four data flows) that `/wiki-lint` lists and the subagents treat as "re-read before use". Worth doing only after idea 2.

## Not recommended
- Installing `claude-obsidian` itself (Windows write refusal, a second wiki, bypasses our guards).
- Canvas boards for ticket blast radius: the dashboard Galaxy view already does this, with citations.
- Local embedding retrieval (Ollama): Graphify and grep already locate evidence, and opening the file is the rule anyway.

## Suggested order
Idea 1 today (minutes). Ideas 2 and 4 next, as one `workflow/obsidian-wiki` branch, because they share the frontmatter convention. Ideas 3, 5, and 6 as separate evolutions after that.

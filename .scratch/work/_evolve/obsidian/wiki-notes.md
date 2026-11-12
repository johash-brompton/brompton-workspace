# Obsidian second brain: wiki ideas 1, 2, 6, 7 (integration notes)

- **Date**: 2026-11-13
- **Branch**: `workflow/obsidian-second-brain` (nothing staged or committed)
- **Scope**: idea 1 (open `.wiki/` as a vault), idea 2 (frontmatter and a slim `INDEX.md`), idea 6 (fold `LOG.md`), idea 7 (claim states). Proposal: `.scratch/work/_evolve/obsidian-second-brain-proposal.md`.

## Files changed

New:
- `scripts/check-wiki-frontmatter.mjs` and `scripts/check-wiki-frontmatter.test.mjs` (11 tests)
- `scripts/wiki-log-fold.mjs` and `scripts/wiki-log-fold.test.mjs` (7 tests)
- `.wiki/wiki.base` (Obsidian Bases table: "Oldest first" and "Needs a re-read" views, sorted by `verifiedOn`)

Edited:
- `.gitignore`: `/.wiki/.obsidian/`
- `package.json`: `wiki:check` and `wiki:fold` scripts
- `scripts/verify-workspace.mjs`: new section 4e runs the frontmatter check on the real wiki; both new test files added to the unit test list
- All 15 Layer 2 pages: frontmatter block added at the top. Body changes: `domain/find-a-store.md` gains a "BS-1461 merge" header bullet (the `524ef2c5` fact lived only in INDEX); `invariants/cross-system-contracts.md` "Last Verified" line gains the `2026-11-10` GTM and `2026-11-11` Junction re-read dates (also INDEX-only before); two `[!unverified]` callouts (see idea 7)
- `.wiki/INDEX.md`: rewritten to one line per page (Page, Category, Verified, Summary); maintenance rule now names the frontmatter and the check script
- `.scratch/work/_templates/adr.template.md`: frontmatter block for new ADRs
- `dashboard/server.mjs`: the wiki preview skips the frontmatter block
- `dashboard/public/app.js`: the Knowledge base reader hides the frontmatter and shows Status, Verified on, Verified commit and Tickets in the rail (checked in the browser on `country-selector.md`)
- Skills: `wiki-lint` (Step 1 runs `wiki:check`, Step 3 reads `verifiedCommit`, Step 5 updates frontmatter, new Step 6 fold dry run, claim re-read rule, two new report lines), `stow-knowledge` (Step 6 frontmatter, Page Properties and Claim States rules), `extract-architecture` (Tier A item 3, Tier B Step 5), `teach-me`, `technical-analysis`, `grill-ticket` (Step 1 claim line)
- Subagents: `wiki-cartographer` (Page Properties, Claim States, Mode 3 steps 1 and 4), `codebase-navigator` (wiki trust gate reads frontmatter and callouts; JIT file-back updates frontmatter), `colleague-teacher`, `ba-refinement-analyst`, `blast-radius-auditor` (one claim line each)

Not touched: `AGENTS.md`, `README.md`, `USAGE_GUIDE.md`, rules, `.wiki/LOG.md`, `.wiki/workflow.json`, `.wiki/tours/`, `.wiki/raw/`, `.claude/` mirrors, `daily-update`, `bearings`, `scripts/hooks/`.

## Idea 1: `.wiki/` as an Obsidian vault

`.gitignore` ignores `/.wiki/.obsidian/`. Every relative Markdown link in `.wiki/` resolves on disk (checked by script; no wikilinks exist). One link leaves the vault: the INDEX link to `../.scratch/work/_templates/adr.template.md`, which Obsidian cannot open in-vault but which works on GitHub and in the dashboard; left as is. The check script now fails on any broken relative link, except in `raw/` and `log/` archives (neither may be rewritten).

## Idea 2: frontmatter schema

```yaml
---
category: domain            # architecture | invariant | domain | decision; must match the folder
repos:                      # brompton-vsf | brompton-cornerstone | brompton-integrations | workspace | external
  - brompton-vsf
verifiedCommit:             # "<repo>@<sha>", one per product repo in repos; [] when there is none
  - brompton-vsf@0a068e28
verifiedOn: 2026-11-11      # last day the page was checked against live code (full or partial)
status: current             # current | drifted | provisional
tickets:                    # BS-<n> or SEC-<id>; may be []
  - BS-1461
aliases:                    # optional
  - ADR-001
---
```

Rules the check enforces (`node scripts/check-wiki-frontmatter.mjs`, also `npm test` section 4e):
- Scope: every `.wiki/**/*.md` in a subfolder except `raw/`, `log/` and `.obsidian/`. `INDEX.md` and `LOG.md` are out of scope.
- The six required properties exist; values are valid; `verifiedOn` is a real date; each product repo in `repos` has exactly one `verifiedCommit` entry and no entry names a repo outside `repos`. Unknown keys only warn, so Obsidian's own keys (`cssclasses`, `tags`) pass.
- Lists are written in block style (`  - item`), which is what Obsidian writes when you edit properties; flow lists (`[a, b]`) also parse. No YAML comments (the dashboard title finder reads the first `# ` line).
- Every page has a row in `INDEX.md`.

Semantics chosen:
- `verifiedCommit` is the **base** commit the page's citations still rest on, so a drift diff starts there. A partial re-read on a later commit moves `verifiedOn`, not `verifiedCommit`; the SHA moves only when every citation for that repo was re-read. This keeps the field conservative (example: `find-a-store.md` is `brompton-vsf@0a068e28` with `verifiedOn: 2026-11-11`, because only the `useStoreFinder` files were re-read on `5c262cf7`).
- `status: drifted` means the page carries a drift note (only `brompton-cornerstone.md` today). `provisional` means not confirmed by its owner or seeded without re-reading code (`devops-ownership.md`, `GLOSSARY.md`).
- ADRs: `status` is the wiki freshness state; the decision status stays in the body.
- `tickets` was taken from every `BS-`/`SEC-` id the page mentions, plus INDEX-only ones (BS-3800 on `brompton-vsf.md`, SEC-2 on `devops-ownership.md`, `SEC-CVE-2026-111497` on `runtime-versions.md`).
- No `summary` property: the one-sentence summary lives only in the INDEX row, so it cannot drift from a second copy.

INDEX slimming: before trimming, every backticked token and named phrase in each long row was searched for in its page. Only two facts lived solely in INDEX (the `524ef2c5` merge on find-a-store, and the `2026-11-10`/`2026-11-11` re-read dates on cross-system-contracts); both were moved into the page bodies. Verified dates now live in frontmatter. The non-Markdown rows (`systems.json`, `tours/`, `workflow.json`, `tours/workflow/`) keep a one-line summary; their dropped counts (15 systems, 19 flows, stop counts) are derivable from the files and printed by `npm run galaxy -- --check`. The long "Last Wiki Update" history was dropped from INDEX because each step is already a `LOG.md` entry.

Consumers checked: `dashboard/server.mjs` (wiki walk, preview, `parseWikiLogEntries`), `dashboard/public/app.js` (reader), `scripts/audit-prose-tells.mjs` (reads `GLOSSARY.md` `**Term**:` lines; unaffected), `scripts/devops-ownership.test.mjs` (matches table rows in `devops-ownership.md`; unaffected), `scripts/workflow-galaxy-build.mjs` (cites text in skills; the cite "Step 6: Update `.wiki/INDEX.md`" in `stow-knowledge` is kept), `.wiki/systems.json` (paths only). Nothing parses INDEX columns.

## Idea 6: LOG fold

`node scripts/wiki-log-fold.mjs [--before YYYY-MM-DD] [--apply]` (also `npm run wiki:fold`). Default cutoff is the first day of the previous month, so today it folds nothing; `--before 2026-11-01` would move 80 October entries and leave 54. It is a dry run unless `--apply`.
- Each entry (heading to next heading, separator included) moves byte for byte into `.wiki/log/YYYY-MM.md`. A simulation on a copy of the real log kept all 134 entries byte for byte (live or archive), and a second apply changed nothing.
- LOG.md gets an `## Archived months` block above the first live entry, one line per month: count, date range, operation counts, and ticket ids from headings. The block has no `[date]` heading, so `dashboard/server.mjs` `parseWikiLogEntries` and `scripts/daily-update-gather.mjs` `parseLog` never read it as an entry (a test proves both regexes).
- **Not run with `--apply`** on the real `LOG.md`, which has uncommitted developer edits. The wiki-lint skill now reports the dry run; the developer applies it.

Reader impact:
- `daily-update-gather.mjs` reads only yesterday and today, which are never folded. No change needed.
- The dashboard Activity Log (`logEntries`) will show only live entries after a fold; archives still appear in the Knowledge base file list (category `log`, "Activity Log"). Acceptable; if the dashboard should show archived entries, `loadWikiAndLayer3Health` could also parse `log/*.md`.
- `bearings` reads the latest three entries and `evolve-workflow retro` reads recent ones: unaffected.
- One LOG entry links `domain/back-in-stock.md` relative to `.wiki/`; once that month is archived under `log/`, the link would need `../`. Byte-for-byte preservation wins, so `log/` is excluded from the link check.

## Idea 7: claim states

Convention: an Obsidian callout directly under the claim.

```markdown
> [!unverified] <what is not confirmed> (YYYY-MM-DD)
> <one or two sentences: why, and what to read before relying on it>
```

`> [!contradicted] <what disagrees> (YYYY-MM-DD)` marks two sources that disagree. The date is required (the check fails without it). `node scripts/check-wiki-frontmatter.mjs --claims` lists them; `npm test` prints the count. Marked only claims the pages already called unchecked:
- `invariants/runtime-versions.md`: whether the running Alokai deployment was rebuilt on the Node 22 image.
- `architecture/brompton-cornerstone.md`: whether the BS-1189 logo hint changes dev-store LCP (medians not recorded).

The four `verified: false` flows in `systems.json` already carry their own flag and are not duplicated.

## Test results

- `node --test scripts/check-wiki-frontmatter.test.mjs`: 11 pass. `node --test scripts/wiki-log-fold.test.mjs`: 7 pass.
- `npm test`: section 4e passes (15 pages, 2 marked claims); all unit tests in section 6 pass. It still fails with 7 errors, none caused by these changes: 6 mirror-parity errors because `.claude/` was not re-mirrored (the integrator runs `npm run setup`; the skills list also differs because another agent added `.cursor/skills/capture/`), and the pre-existing `BS-1461: Implementation Blueprint audit: PLAN_COMMIT` failure from the developer's uncommitted BS-1461 edits (it failed the same way before any change here).

## Not done / for others

- `.claude/` mirrors: run `npm run setup` (or `.\scripts\setup-workspace.ps1`) after all three agents finish.
- `bearings` (not mine): Step 2 could run `npm run wiki:check` and report drifted pages and marked claims instead of reading verified commits from INDEX.
- `daily-update-*` (not mine): no change needed.
- `AGENTS.md` §2 rule 5 and rule 8 still say "Verified Commit" and "Claims taken from .wiki without re-reading"; text below.
- A `.wiki/LOG.md` evolve entry is the integrator's job; text below.

## Exact text for the integrator

### `AGENTS.md`

§2 rule 5, replace the "Wiki trust gate" bullet with:

```markdown
   - **Wiki trust gate**: Each `.wiki/` page opens with frontmatter (`verifiedCommit`, `verifiedOn`, `status`). If a page's `verifiedCommit` is behind `origin/dev`, or its `status` is `drifted` or `provisional`, re-read the cited lines before relying on them. A claim under a `> [!unverified]` or `> [!contradicted]` callout is never evidence until you re-read the code.
```

§4, add after rule 6 (Citation Standard), renumbering 7:

```markdown
7. **Page Properties, Claim States, and Log Fold**:
   - Every page outside `raw/` opens with YAML frontmatter: `category`, `repos`, `verifiedCommit` (`<repo>@<sha>`), `verifiedOn`, `status` (`current`, `drifted`, `provisional`), and `tickets`. `node scripts/check-wiki-frontmatter.mjs` (part of `npm test`) checks them, checks that every page has a one-line `INDEX.md` row, and fails on a broken relative link. Facts go in the page body, never only in an `INDEX.md` row.
   - A single unconfirmed or contradicted claim gets an Obsidian callout under it: `> [!unverified] <reason> (YYYY-MM-DD)` or `> [!contradicted] <reason> (YYYY-MM-DD)`. `/wiki-lint` lists them with `npm run wiki:check`.
   - `npm run wiki:fold` moves `LOG.md` entries older than the first day of last month into `.wiki/log/YYYY-MM.md`, byte for byte, and leaves one summary line per month. It is a dry run; the developer adds `-- --apply`.
   - `.wiki/` opens as an Obsidian vault; `.wiki/.obsidian/` is git-ignored, and `.wiki/wiki.base` lists pages by `verifiedOn`.
```

### `README.md`

Add to the knowledge base section (or after the `/wiki-lint` line in the skills list):

```markdown
- **Open the wiki in Obsidian**: open `.wiki/` as a vault. Graph view and backlinks show how ADRs, invariants, and domain pages link, and `wiki.base` lists every page with its verified commit, date, and status, oldest first. Your Obsidian settings stay out of git.
- **Wiki checks**: `npm run wiki:check` checks every page's frontmatter and INDEX row and lists claims marked `[!unverified]` or `[!contradicted]`. `npm run wiki:fold` shows which old `LOG.md` entries would move to monthly archives under `.wiki/log/`; add `-- --apply` to move them.
```

### `USAGE_GUIDE.md`

Add a subsection near the `/wiki-lint` and `/stow-knowledge` guidance:

```markdown
### Reading the wiki in Obsidian

Open the `.wiki/` folder as an Obsidian vault (Open folder as vault). The links are ordinary relative Markdown links, so the graph view and the backlinks pane work straight away: open an ADR and the backlinks pane lists every page that cites it. Obsidian keeps its own settings in `.wiki/.obsidian/`, which git ignores.

Each page starts with properties that Obsidian shows at the top: `category`, `repos`, `verifiedCommit` (the commit the page's citations rest on, as `repo@sha`), `verifiedOn` (the last day someone checked the page against the code), `status` (`current`, `drifted`, or `provisional`), and `tickets`. Open `wiki.base` for a table of every page, oldest check first, with a second view of pages that need a re-read. `/wiki-lint`, `/stow-knowledge`, and `/extract-architecture` keep these properties current, and `npm test` fails when one is missing or malformed.

When a page holds a claim nobody could confirm, it sits under a callout such as `> [!unverified] Whether the running Alokai deployment was rebuilt on the Node 22 image (2026-11-10)`. Agents re-read the code before relying on such a claim. `npm run wiki:check -- --claims` lists every one.

`LOG.md` grows with every run. `npm run wiki:fold` shows which entries are older than the first day of last month; `npm run wiki:fold -- --apply` moves them, unchanged, into `.wiki/log/YYYY-MM.md` and leaves one summary line per month. Run it when `LOG.md` has no uncommitted edits, then ship the change with `/ship-workspace`.
```

### `.wiki/LOG.md` (evolve entry details)

```markdown
## [2026-11-13] evolve | Open the wiki in Obsidian: page properties, slim INDEX, claim callouts, LOG fold
- **Mode**: `feature`
- **Layer 3 Files Updated**: `.cursor/skills/wiki-lint/SKILL.md`, `.cursor/skills/stow-knowledge/SKILL.md`, `.cursor/skills/extract-architecture/SKILL.md`, `.cursor/skills/teach-me/SKILL.md`, `.cursor/skills/technical-analysis/SKILL.md`, `.cursor/skills/grill-ticket/SKILL.md`, `.cursor/agents/wiki-cartographer.md`, `.cursor/agents/codebase-navigator.md`, `.cursor/agents/colleague-teacher.md`, `.cursor/agents/ba-refinement-analyst.md`, `.cursor/agents/blast-radius-auditor.md`, `.scratch/work/_templates/adr.template.md`
- **Scripts and dashboard**: new `scripts/check-wiki-frontmatter.mjs` and `scripts/wiki-log-fold.mjs` with tests, `npm test` section 4e, `wiki:check` and `wiki:fold` npm scripts; the dashboard Knowledge base hides the frontmatter and shows status and verified commit in the rail.
- **Wiki**: frontmatter on all 15 Layer 2 pages; `INDEX.md` rows cut to one line after moving the two INDEX-only facts (find-a-store `524ef2c5` merge, cross-system re-read dates) into the pages; `wiki.base` added; `[!unverified]` callouts on the Alokai Node 22 rebuild (`runtime-versions.md`) and the BS-1189 LCP effect (`brompton-cornerstone.md`); `.wiki/.obsidian/` git-ignored.
- **Not applied**: the LOG fold (dry run would move 80 October entries with `--before 2026-11-01`; the default cutoff moves none today).
- **Rule Line Budgets**: `00-core` (XX/75), `01-arch` (XX/75), `02-triage` (XX/75) (no rule file changed by these ideas)
```

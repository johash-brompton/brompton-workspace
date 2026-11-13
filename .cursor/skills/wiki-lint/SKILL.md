---
name: wiki-lint
description: Health-checks and lints the 3-Layer LLM Wiki (.wiki/) against recent git log / branch diffs in brompton-vsf, brompton-cornerstone, and brompton-integrations. Flags stale commit SHAs, modified files, contradictions across wiki pages, broken links, or orphan pages. Use when the user invokes /wiki-lint or asks to check if .wiki/ is up to date.
---

# `/wiki-lint` — LLM Wiki Drift & Contradiction Health-Check Skill

Audits `.wiki/` against recent git history in `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` as well as internal consistency across `.wiki/INDEX.md`, `.wiki/architecture/`, `.wiki/invariants/`, `.wiki/domain/`, and `.wiki/decisions/`.

## 1. Model Fit Banner
The one-line tier banner from rule `00` §4 is `🎯 Model Fit: Tier Fast | Operating Mode: Scout (Read-Only Product Code)`; nothing else goes above the report.

## 2. Wiki Lint Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 0b (Repo Freshness Gate): Follow `AGENTS.md` §2 rule 5: `git fetch --all --prune` in each repo you cite, compare `HEAD` with `origin/dev` (or `origin/development`), record both SHAs in the `Verified Codebase` header, and re-read any `.wiki/` citation whose `Verified Commit` is behind.
- [ ] Step 1: Read `.wiki/INDEX.md`, list all files under `.wiki/`, run `npm run wiki:concepts` (refreshes the generated `systems/` and `tickets/` notes and the page `systems` and `decisions` properties), then run `npm run wiki:check` (page frontmatter, INDEX rows, broken and phantom links, unresolved `[[wikilinks]]`, and claims marked `[!unverified]` or `[!contradicted]`)
- [ ] Step 2: Check for Orphan Pages (files in `.wiki/` not listed in `.wiki/INDEX.md`; the `log/` archives are linked from `LOG.md` instead, and the generated `systems/` and `tickets/` notes share one INDEX row per folder) and Broken Links
- [ ] Step 3: Check Git-Diff Drift in `brompton-vsf`, `brompton-cornerstone`, and `brompton-integrations` against each page's `verifiedCommit` frontmatter list (`<repo>@<sha>`)
- [ ] Step 3b: Compare each per-repo `graph.json` field `built_at_commit` (`.scratch/graphify/vsf`, `cornerstone`, `integrations`) with `.wiki/INDEX.md`. The merged workspace graph often has no single commit. Then run `graphify reflect --memory-dir .scratch/graphify/workspace/graphify-out/memory --graph .scratch/graphify/workspace/graphify-out/graph.json --out .scratch/graphify/workspace/graphify-out/reflections/LESSONS.md`
- [ ] Step 4: Check Cross-Page Contradictions (e.g., `.wiki/domain/` vs `.wiki/decisions/` vs `.scratch/work/<TICKET-ID>/`)
- [ ] Step 5: Auto-heal verifiable drift, update each healed page's frontmatter and its one-line `.wiki/INDEX.md` row, and append lint report to `.wiki/LOG.md`
- [ ] Step 6 (Fold): Run `npm run wiki:fold` (a dry run) and report how many `LOG.md` entries older than the first day of last month would move to `.wiki/log/YYYY-MM.md`. Never pass `--apply` yourself: the developer runs `npm run wiki:fold -- --apply` once `LOG.md` has no uncommitted edits
```

---

## 3. Drift Detection & Auto-Healing Protocol

1. **Git-Diff Drift Check**:
   - If the live repositories (`brompton-vsf`, `brompton-cornerstone`, `brompton-integrations`) are present locally, run read-only `git diff --name-only <last-verified-sha>..HEAD` in each repo.
   - Cross-reference modified files against file citations inside `.wiki/architecture/`, `.wiki/domain/`, and `.wiki/invariants/`.
   - If cited files changed, read the updated lines and refresh the `.wiki/` citations and line numbers. Then update the page frontmatter: set `verifiedOn` to today, move that repo's `verifiedCommit` entry to the new SHA only when every citation for that repo was re-read, and set `status` to `drifted` when some cited lines changed and were not re-read (back to `current` once they are). Keep the page's INDEX row to one line.
   - Re-read the claim under each `[!unverified]` or `[!contradicted]` callout that `npm run wiki:check` lists. When the code settles it, fix the claim and delete the callout. When two pages disagree and the code cannot settle it, add `> [!contradicted] <what disagrees> (YYYY-MM-DD)` under the claim and report it as a contradiction.
2. **Graphify Commit & Lesson Check** (when `.scratch/graphify/workspace/graphify-out/graph.json` exists):
   - Compare `built_at_commit` inside each per-repo `graph.json` (`.scratch/graphify/vsf`, `cornerstone`, `integrations`) with the SHAs in `.wiki/INDEX.md`. The merged workspace graph usually has no single commit, because it combines three repositories. A mismatch means that structural graph is older or newer than the wiki citations.
   - Run `graphify reflect --memory-dir .scratch/graphify/workspace/graphify-out/memory --graph .scratch/graphify/workspace/graphify-out/graph.json --out .scratch/graphify/workspace/graphify-out/reflections/LESSONS.md` and report lessons marked contested or stale. Graphify 0.9.92 has no `--if-stale` flag.
3. **Contradiction & Provisional Fallback Audit**:
   - Check whether any provisional Working Fallbacks in `.wiki/` have since been answered by Product in `.scratch/work/<TICKET-ID>/`.
4. **Output Health Report**:
   - Report:
     - `🟢 Pages Verified Fresh`
     - `🟡 Pages Auto-Updated From Git Diff`
     - `🔴 Contradictions Requiring Human Decision`
     - `⚪ Marked Claims` (each open `[!unverified]` or `[!contradicted]` callout, with its page and date)
     - `📦 Log Fold` (the dry-run line from Step 6)
   - Append `## [YYYY-MM-DD] lint | Wiki Health & Drift Check` to `.wiki/LOG.md`.

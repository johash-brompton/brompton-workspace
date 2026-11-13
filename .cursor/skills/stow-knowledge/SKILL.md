---
name: stow-knowledge
description: Post-ticket knowledge compounding skill. Sweeps newly discovered codebase facts, cross-system invariants, edge cases, and Architecture Decision Records (ADRs) from a refined or completed ticket (.scratch/work/<TICKET-ID>/) into the 3-Layer LLM Wiki (.wiki/) and logs the update in .wiki/LOG.md. Use when the user invokes /stow, /stow-knowledge, or finishes refining/implementing a ticket.
---

# `/stow-knowledge` — Post-Ticket Knowledge Compounding Skill

Compounds knowledge from `.scratch/work/<TICKET-ID>/` and recent codebase exploration into the persistent **Layer 2 Karpathy LLM Wiki** (`.wiki/`) so every future ticket starts smarter.

## 1. Model Fit Banner
The one-line tier banner from rule `00` §4 is `🎯 Model Fit: Tier Standard | Operating Mode: Scout (Writes Only to .wiki/ and .scratch/work/)`; nothing else goes above the report.

## 2. Knowledge Compounding Checklist

Track this checklist with the todo tool; do not print it in the reply:
```markdown
- [ ] Step 1: Read `.scratch/work/<TICKET-ID>/` (`brief.md`, `po-questions.md`, `jira-tech-analysis.md`, `pr-and-qa-handover.md`)
- [ ] Step 2: Read `.wiki/INDEX.md` and target `.wiki/architecture/`, `.wiki/domain/`, `.wiki/invariants/`, and `.wiki/decisions/` files
- [ ] Step 3: Fold new module citations, call flows, and edge cases into `.wiki/architecture/` and `.wiki/domain/`. When the ticket settled a term or used two words for one thing, add or update its entry in `.wiki/domain/GLOSSARY.md` (what it is, plus an `_Avoid_` alias line), following that page's format
- [ ] Step 4: Fold new cross-system boundaries or traps into `.wiki/invariants/cross-system-contracts.md`
- [ ] Step 5: For each settled decision, apply the ADR admission test in `.scratch/work/_templates/adr.template.md`: hard to reverse, surprising without context, and the result of a real trade-off. Only when all three hold, create or update `.wiki/decisions/ADR-NNN-<slug>.md` from that template. A decision that fails the test goes into the domain page instead
- [ ] Step 6: Update `.wiki/INDEX.md` (one line per page), the frontmatter of every page you touched (add the ticket to `tickets` as a wikilink, `"[[BS-3800]]"`; update `verifiedCommit`, `verifiedOn`, and `status` only for lines you re-read), run `npm run wiki:concepts` (it refreshes the `.wiki/tickets/` and `.wiki/systems/` notes and each page's `systems` and `decisions` properties) and then `npm run wiki:check`, append to `.wiki/LOG.md`, and mark `wikiStowed: true` in `.scratch/work/<TICKET-ID>/manifest.json`
- [ ] Step 6a (Shipped): When the handover names a PR, read its `state`, `mergeCommit`, and `baseRefName` with a read-only `gh pr view --json` call. If `state` is `MERGED`, set `shippedTo` in the manifest to `"<baseRefName> @ <first 8 of mergeCommit.oid> (<repo short name> #<number>)"`. The Jira check stops reading the ticket only once this is set, and dependent stories stop seeing it as built-but-not-shipped. Leave `shippedTo` unset for an open or closed PR, and say so
- [ ] Step 6b: If the ticket added or renamed product code and the repository is present, run `.\scripts\graphify-sync.ps1` first, so the new functions and components exist as nodes before Step 7 names them.
- [ ] Step 7: If `.scratch/graphify/workspace/graphify-out/graph.json` exists, record verified nodes from the workspace root:
  `graphify save-result --question "<ticket topic>" --answer "<summary>" --nodes <key_node_ids> --outcome useful --memory-dir .scratch/graphify/workspace/graphify-out/memory`
  then `graphify reflect --memory-dir .scratch/graphify/workspace/graphify-out/memory --graph .scratch/graphify/workspace/graphify-out/graph.json --out .scratch/graphify/workspace/graphify-out/reflections/LESSONS.md`
  Lessons stay under `.scratch/graphify/`, never inside a product repository. Installed Graphify 0.9.92 has no `--if-stale` flag and `save-result` has no `--graph` flag.
```

---

## 3. Rules for High-Signal Wiki Updates
- **Never Touch `.wiki/raw/`**: Layer 1 files are immutable.
- **Page Properties**: Every page outside `raw/` opens with the YAML frontmatter that `scripts/check-wiki-frontmatter.mjs` documents (`category`, `repos`, `verifiedCommit` as `<repo>@<sha>`, `verifiedOn`, `status`, `tickets`). `tickets` values are wikilinks (`"[[BS-3800]]"`), so Obsidian draws each page as linked to its ticket notes. `npm run wiki:concepts` owns the `systems` and `decisions` lists and everything in `.wiki/systems/` and `.wiki/tickets/` except their `## Notes` sections, so never edit those by hand. A new page copies that block from a sibling page. Facts go in the page body; the INDEX row stays one sentence.
- **Claim States**: A claim the ticket could not confirm gets `> [!unverified] <what is unconfirmed> (YYYY-MM-DD)` under it. Do not mark claims you did not check yourself.
- **Cite Every Fact**: Include repository name, branch/commit SHA, file path, and line numbers (e.g., ``brompton-vsf` @ `c95612fb` — `composables/useStoreFinder/helpers/index.ts:59-119``).
- **Uncommitted Work**: Agents never commit, so code from `/implement-ticket` may not be on any commit yet. Cite it as `<repo> @ <base-sha> + working tree (<TICKET-ID>) — <path>:<lines>`, and replace it with the real SHA after the developer commits. Never attribute a new file or shifted line range to the base commit.
- **Separate Settled Decisions from Open Questions**: Only record settled decisions as active rules in `.wiki/decisions/`; clearly label any provisional Working Fallbacks as `PROVISIONAL (Pending PO confirmation on <TICKET-ID>)`.
- **Append Audit Entry in `.wiki/LOG.md`**:
  Use the standard format:
  ```markdown
  ## [YYYY-MM-DD] stow | <TICKET-ID> — <Short Summary>
  - **Pages Updated**: ...
  - **Key Knowledge Compounded**: ...
  ```

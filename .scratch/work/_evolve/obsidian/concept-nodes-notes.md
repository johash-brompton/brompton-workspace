# Wiki concept nodes: tickets and systems as Obsidian graph nodes (integration notes)

- **Date**: 2026-11-13
- **Branch**: `workflow/wiki-concept-nodes` (nothing staged or committed)
- **Scope**: build steps 1 to 8 of the approved `/evolve-workflow` change.

## Changed and new paths

New:
- `scripts/wiki-concepts.mjs`, `scripts/wiki-concepts.test.mjs` (6 tests)
- `.wiki/systems/*.md` (15 notes) and `.wiki/tickets/*.md` (36 notes), generated
- this file

Edited:
- `package.json` (`wiki:concepts`), `scripts/verify-workspace.mjs` (section 4f, test list, 4e message)
- `scripts/check-wiki-frontmatter.mjs` and its test (15 tests, 4 new)
- `scripts/daily-update-note.mjs` and `scripts/daily-update.test.mjs` (hub link to the wiki vault)
- `dashboard/server.mjs` (wiki preview), `dashboard/public/app.js` (rail and reader), `dashboard/public/index.html` (Systems and Ticket notes filter options)
- `.wiki/INDEX.md` (phantom links to inline code, Layer 2E rows for `systems/` and `tickets/`, last-update line), the 14 Layer 2 pages with tickets or system mentions (frontmatter only; `dashboard-robot.md` had nothing to add), `.wiki/LOG.md` (one evolve entry appended at the end; every earlier line byte-identical, checked against a copy)
- Deleted: `.wiki/tours/workflow.md` (0-byte Obsidian artifact, untracked)
- `AGENTS.md` §4 rule 7, `README.md`, `USAGE_GUIDE.md`
- Canonical skills: `stow-knowledge`, `wiki-lint`, `extract-architecture`, `teach-me`, `technical-analysis`, `grill-ticket`, `daily-update`; subagents `wiki-cartographer`, `codebase-navigator`; mirrored to `.claude/` by `npm run setup`
- `.scratch/work/_templates/adr.template.md` (tickets as `"[[<TICKET-ID>]]"`)

Not touched: `.cursor/rules/*.mdc`, `.wiki/raw/`, `.wiki/.obsidian/`, `.wiki/systems.json`, product repositories, the developer's vaults, and the developer's own edits (`.scratch/work/BS-1461/*`, `.scratch/skill-evals/*`, `.scratch/work/CLEANUP-1/`, `.scratch/work/_evolve/dashboard-parser-contract-proposal.md`).

## What was generated

- **15 system notes**, one per system in `systems.json`. File names use the GLOSSARY preferred name when an entry exists (BigCommerce, Bloomreach CMS, Bloomreach Engage, Randem Retail, CycleScheme, JobRad), otherwise the `systems.json` name. The three repositories would clash with the architecture pages of the same name (`[[brompton-vsf]]` would be ambiguous), so a clashing name gets its kind appended: `brompton-vsf (repo)`, and the note links to the architecture page. Each note holds the `about` text, the GLOSSARY definition, every cited flow as `Calls [[X]]` or `Called by [[X]]` with flow, label, citation, and an unverified flag, and its domains with links to the domain pages. Frontmatter: `category: system`, `kind`, `repos` and `verifiedCommit` from the cited flows and `systems.json` `verifiedAt`, `verifiedOn` from `systems.json` `updated`, `status`, and `aliases` (GLOSSARY `_Avoid_` names, such as Exponea).
- **36 ticket notes**: 29 from `.scratch/work/<ID>/manifest.json` (`_` folders skipped) with `status: current`, and 7 `status: reference` notes for ids that pages or manifests name without a folder (BS-1083, BS-1443, BS-1516, BS-1544, BS-2503, BS-268, BS-3994), so every `[[ID]]` resolves and epics become hubs. Frontmatter: `category: ticket`, `title`, `stage`, `status`, `jira` (BS only), `repos`, `tickets` (epic then `dependsOn`), `providers` and `consumers` (from `consumes`), `decisions` (ADRs whose `tickets` list names the ticket). The block adds stage and type, open PO questions, DevOps state (the same `devopsState` the hub notes use), epic, dependencies, child tickets, contracts with their ids, ADRs, closed and shipped facts, the Jira link, and the workspace folder as an inline-code path (a link outside the vault would itself be a phantom note).
- Each note keeps its generated part between `%% wiki-concepts start ... %%` and `%% wiki-concepts end %%`, then a `## Notes` heading written once. Owned frontmatter keys are rebuilt; keys a person adds (`tags`) stay. A ticket whose folder disappears is marked `status: archived` and keeps its last facts. A reference note nobody names any more, or a system removed from `systems.json`, is deleted only while it has no text under `## Notes`; otherwise it is archived. A second run changes nothing.

## How systems were matched to pages

- Only `kind: external` systems are matched. Repositories are left out because nearly every page names one and the page already lists it under `repos`; the visitor browser is left out because it is never named in prose.
- Match terms per system: the `systems.json` name, the GLOSSARY name, its `_Avoid_` aliases, and the first word of the name when the system has a GLOSSARY entry and no other system starts with that word (so `Randem` counts for Randem Retail, `Bloomreach` alone counts for neither). `Salesforce` alone does not count for Salesforce Knowledge, because the pages use it for Salesforce field names on Randem records.
- A term matches case-insensitively in the page body (frontmatter excluded), bounded by a non-letter, non-digit, non-underscore character, so `useExponea` does not count but `integrations/src/jobRad/` does.
- `decisions` lists ADRs whose `ADR-NNN` id appears in the body, except the page itself. Empty `systems` and `decisions` lists are left out of the frontmatter.
- Result: brompton-vsf links 9 systems, find-a-store 4, ADR-001 1 (Randem Retail), country-selector and dashboard-robot none.

## Checks added

`scripts/check-wiki-frontmatter.mjs` now: accepts `systems/` (`category: system`) and `tickets/` (`category: ticket`) with their own required keys and statuses (`current|archived`, `current|reference|archived`); requires `tickets`, `systems`, `decisions`, `providers`, `consumers` values to be wikilinks that resolve; checks body `[[links]]` outside code; fails when two notes share a file name; fails on a Markdown link to a folder, a file outside the vault, or a non-note file type (`.md`, `.base`, `.canvas`, images, and PDF pass); and wants one INDEX row naming each generated folder in inline code instead of one row per generated note. `npm test` section 4f runs the generator in check mode and only prints when notes are stale, so auto-sync editing a manifest never fails the suite.

## Consumers checked

- Dashboard: the rail shows `BS-3800`, `Randem Retail`, `ADR-001-nearest-store-order` (checked in the browser on `tickets/BS-3800.md` and `domain/find-a-store.md`), the reader hides the `%%` lines and shows wikilinks as plain names, the file list preview strips both, and the section filter lists Systems and Ticket notes.
- `scripts/workflow-galaxy-build.mjs`: its cite "Step 6: Update `.wiki/INDEX.md`" in `stow-knowledge` is kept; `npm test` passes the cite checks. `scripts/galaxy-build.mjs` reads `systems.json` only.
- No other script reads wiki frontmatter `tickets`. `daily-update-gather.mjs`, `hot-cache.mjs`, and the dashboard search only read text.

## npm test

Fails with 1 error, the expected pre-existing one: `BS-1461: Implementation Blueprint audit: PLAN_COMMIT` (developer's uncommitted BS-1461 edits, not touched). Section 2 mirror parity passes, 4e passes (66 pages, 2 marked claims), 4f reports 15 system and 36 ticket notes, all up to date, and every unit test in section 6 passes, including the new and updated tests.

## Not done

- `INDEX.md` still links `wiki.base` (a real Bases file Obsidian opens, so it is not a phantom).
- Ticket notes are not linked to systems; only pages are. Adding `systems` to tickets would need a mention scan of `brief.md`, which was out of scope.
- The `obsidian://` hub link assumes the wiki vault is registered under the name `.wiki`; a developer who opened it under another name needs to rename the vault or edit `WIKI_VAULT` in `scripts/daily-update-note.mjs`.
- Ticket notes go stale when auto-sync edits a manifest until someone runs `npm run wiki:concepts` (by design: `/stow-knowledge` and `/wiki-lint` run it, and `npm test` only prints).
